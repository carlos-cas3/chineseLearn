#!/usr/bin/env python3
"""Genera un mp3 por palabra con Azure Speech (texto a voz) y llena word.audio_url.

Requiere una clave de un recurso Speech del plan Standard S0: el plan gratuito F0
permite generar audio, pero sus terminos no conceden derecho a publicarlo.

Variables de entorno:
    AZURE_SPEECH_KEY       clave 1 del recurso Speech
    AZURE_SPEECH_REGION    region del recurso, por ejemplo eastus

Las de PostgreSQL (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE) o DATABASE_URL,
solo si se leen las palabras de la base.

Uso:
    python scripts/generate_audio.py --dry-run
    python scripts/generate_audio.py
    python scripts/generate_audio.py --limit 5 --force
    python scripts/generate_audio.py --csv palabras.csv --no-db
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"
DEFAULT_OUT = Path("audio") / "hsk1"
OUTPUT_FORMAT = "audio-24khz-48kbitrate-mono-mp3"
URL_TEMPLATE = "https://{region}.tts.speech.microsoft.com/cognitiveservices/v1"
USD_PER_CHAR = 15 / 1_000_000


def build_ssml(text: str, voice: str, rate: str | None) -> str:
    prosody = f'<prosody rate="{rate}">' if rate else ""
    close = "</prosody>" if rate else ""
    return (
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>"
        f"<voice name='{voice}'>{prosody}{escape(text)}{close}</voice>"
        "</speak>"
    )


def synth(ssml: str, key: str, region: str, retries: int = 3) -> bytes:
    req = urllib.request.Request(
        URL_TEMPLATE.format(region=region),
        data=ssml.encode("utf-8"),
        headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
            "User-Agent": "chineseLearn-audio",
        },
        method="POST",
    )
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except urllib.error.HTTPError as err:
            detail = err.read().decode("utf-8", "replace")[:300]
            if err.code in (429, 500, 502, 503) and attempt < retries:
                time.sleep(2 * attempt)
                continue
            raise RuntimeError(f"HTTP {err.code}: {detail}") from err
        except urllib.error.URLError as err:
            if attempt < retries:
                time.sleep(2 * attempt)
                continue
            raise RuntimeError(f"red: {err.reason}") from err
    raise RuntimeError("sin respuesta")


def words_from_db() -> list[tuple[int, str]]:
    cmd = ["psql", "-tA", "-F", "\t", "-c", "select id, hanzi from word order by freq_rank, id;"]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, check=True, encoding="utf-8")
    except FileNotFoundError:
        sys.exit("No encontre psql. Usa --csv palabras.csv o define PGHOST/PGUSER/PGDATABASE.")
    except subprocess.CalledProcessError as err:
        sys.exit(f"psql fallo: {err.stderr.strip()}")
    rows = []
    for line in out.stdout.splitlines():
        if "\t" in line:
            wid, hanzi = line.split("\t", 1)
            rows.append((int(wid), hanzi.strip()))
    return rows


def words_from_csv(path: Path) -> list[tuple[int, str]]:
    with path.open(encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        return [(int(r["id"]), r["hanzi"].strip()) for r in reader]


def update_urls(pairs: list[tuple[int, str]]) -> None:
    if not pairs:
        return
    stmts = "".join(f"update word set audio_url = '{url}' where id = {wid};" for wid, url in pairs)
    sql = "begin;" + stmts + "commit;"
    try:
        subprocess.run(["psql", "-v", "ON_ERROR_STOP=1", "-q", "-c", sql], check=True)
    except subprocess.CalledProcessError as err:
        sys.exit(f"No pude actualizar audio_url: {err}")
    print(f"audio_url actualizado en {len(pairs)} filas.")


def load_env_file() -> None:
    """Carga KEY=VALUE de un .env cercano, sin sobreescribir lo que ya este en el entorno."""
    candidates = [Path.cwd() / ".env", Path(__file__).resolve().parent.parent / ".env"]
    for candidate in candidates:
        if not candidate.is_file():
            continue
        for raw in candidate.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip("'").strip('"'))
        return


def credentials() -> tuple[str, str]:
    key = os.environ.get("AZURE_SPEECH_KEY", "")
    region = os.environ.get("AZURE_SPEECH_REGION", "")
    if not key or not region:
        sys.exit("Faltan AZURE_SPEECH_KEY y/o AZURE_SPEECH_REGION.")
    return key, region


def main() -> None:
    ap = argparse.ArgumentParser(description="Genera audio de las palabras con Azure Speech.")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--voice", default=DEFAULT_VOICE)
    ap.add_argument("--rate", default=None, help="velocidad SSML, por ejemplo -10%%")
    ap.add_argument("--csv", type=Path, help="CSV con columnas id,hanzi")
    ap.add_argument("--no-db", action="store_true", help="no escribir audio_url en la base")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--force", action="store_true", help="regenerar aunque el mp3 exista")
    ap.add_argument("--dry-run", action="store_true", help="no llama a Azure ni escribe nada")
    args = ap.parse_args()

    load_env_file()
    words = words_from_csv(args.csv) if args.csv else words_from_db()
    if args.limit:
        words = words[: args.limit]
    if not words:
        sys.exit("No hay palabras.")

    key, region = credentials() if not args.dry_run else ("", "")

    args.out.mkdir(parents=True, exist_ok=True)
    total_chars = sum(len(w) for _, w in words)
    print(
        f"{len(words)} palabras, {total_chars} caracteres "
        f"(~{total_chars * USD_PER_CHAR:.4f} USD), voz {args.voice}, salida {args.out}"
    )

    pending = [(wid, hz) for wid, hz in words if args.force or not (args.out / f"{wid:04d}.mp3").exists()]
    print(f"por generar: {len(pending)}; ya existian: {len(words) - len(pending)}")
    if not pending:
        return

    if args.dry_run:
        for wid, hz in pending[:5]:
            print(f"  {args.out / f'{wid:04d}.mp3'}  <-  {build_ssml(hz, args.voice, args.rate)}")
        if len(pending) > 5:
            print(f"  ... y {len(pending) - 5} mas")
        return

    done: list[tuple[int, str]] = []
    for i, (wid, hz) in enumerate(pending, 1):
        ssml = build_ssml(hz, args.voice, args.rate)
        try:
            audio = synth(ssml, key, region)
        except RuntimeError as err:
            sys.exit(f"Fallo en {hz} (id {wid}): {err}")
        target = args.out / f"{wid:04d}.mp3"
        target.write_bytes(audio)
        done.append((wid, target.as_posix()))
        print(f"[{i}/{len(pending)}] {hz} -> {target} ({len(audio) // 1024} KB)")
        time.sleep(0.2)

    if not args.no_db:
        update_urls(done)

    meta = {
        "provider": "Azure Speech",
        "voice": args.voice,
        "rate": args.rate,
        "region": region,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(done),
        "note": "Generado con un recurso Standard S0; ver docs/decisiones-tecnicas.md, D6.",
    }
    (args.out / "provenance.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nListo: {len(done)} archivos. Metadatos en {args.out / 'provenance.json'}")


if __name__ == "__main__":
    main()
