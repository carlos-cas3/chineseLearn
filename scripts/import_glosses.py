#!/usr/bin/env python3
"""Importa las glosas en inglés de las 300 palabras del HSK 1 desde CC-CEDICT (D5).

Genera db/glosses_cc-cedict.sql: un script SQL reejecutable que llena word.gloss_en
emparejando por (hanzi, pinyin). Con --apply lo ejecuta en la base apuntada por
DATABASE_URL (variable de entorno o archivo .env de la raíz).

Uso:
    python scripts/import_glosses.py --cedict cedict.txt
    python scripts/import_glosses.py --cedict cedict.txt.gz --apply
    python scripts/import_glosses.py --cedict cedict.txt --only-report

Descarga de CC-CEDICT:
    https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz

Licencia de CC-CEDICT: CC BY-SA 4.0 (https://cc-cedict.org). Ver LICENSE-DATA.
"""

from __future__ import annotations

import argparse
import gzip
import os
import re
import subprocess
import sys
import unicodedata
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SEED = REPO / "db" / "seed_hsk1.sql"
DEFAULT_SQL = REPO / "db" / "glosses_cc-cedict.sql"
CEDICT_URL = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz"

COMBINING_TONES = {"\u0304": "1", "\u0301": "2", "\u030c": "3", "\u0300": "4"}

SEED_RE = re.compile(r"\('([^']+)', '([^']+)', (?:'[^']*'|null), 1, \d+\)")
CEDICT_RE = re.compile(r"^(\S+) (\S+) \[([^\]]+)\] /(.*)/\s*$")


def load_seed_words(path: Path) -> list[tuple[str, str]]:
    text = path.read_text(encoding="utf-8")
    return SEED_RE.findall(text)


def load_cedict(path: Path):
    header: dict[str, str] = {}
    entries: list[tuple[str, str, str, str]] = []
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as fh:
        for line in fh:
            if line.startswith("#"):
                m = re.match(r"#! (\w+)=(.*)", line.strip())
                if m:
                    header[m.group(1)] = m.group(2)
                continue
            m = CEDICT_RE.match(line)
            if m:
                entries.append((m.group(1), m.group(2), m.group(3), m.group(4)))
    return entries, header


def build_syllable_set(entries) -> set[str]:
    valid = set()
    for _, _, pinyin, _ in entries:
        for token in pinyin.replace("u:", "v").lower().split():
            base = re.sub(r"\d+$", "", token)
            if base:
                valid.add(base)
    return valid


def split_toned(token: str):
    """Convierte una sílaba o palabra con marcas de tono en letras y tonos por letra.

    Devuelve (letras, tonos) donde tonos[i] es '1'..'4', '5' si no lleva marca.
    """
    letters: list[str] = []
    tones: list[str] = []
    for ch in unicodedata.normalize("NFD", token):
        if ch in COMBINING_TONES:
            if tones:
                tones[-1] = COMBINING_TONES[ch]
            continue
        if ch == "\u0308":  # diéresis: ü -> v
            if letters and letters[-1].lower() == "u":
                letters[-1] = "v" if letters[-1].islower() else "V"
            continue
        if not ch.isalpha():
            continue
        letters.append(ch)
        tones.append("5")
    return "".join(letters), tones


def segment(letters: str, tones: str, valid: set[str]):
    """Trocea las letras en sílabas pinyin válidas, asignando el tono de cada sílaba."""
    n = len(letters)

    @lru_cache(maxsize=None)
    def go(i: int):
        if i == n:
            return ()
        for j in range(min(n, i + 6), i, -1):
            part = letters[i:j]
            if part.lower() in valid:
                rest = go(j)
                if rest is not None:
                    tone = "5"
                    for t in tones[i:j]:
                        if t != "5":
                            tone = t
                    return ((part, tone),) + rest
        if i == n - 1 and letters[i].lower() == "r":
            return (("r", "5"),)
        return None

    return go(0)


def normalize_tone(base: str, tone: str) -> str:
    # 一 yī yí yì yǐ yī yì yí yí yì: arena tonal de 一 y 不 en la semilla.
    # Para emparejar con CC-CEDICT (que usa el tono de cita) se ignora el tono
    # de estas dos sílabas.
    if base.lower() in ("yi", "bu"):
        return ""
    return tone


def seed_canonical(toned_pinyin: str, valid: set[str]) -> list[tuple[str, str]]:
    """Devuelve las formas canónicas (con mayúsculas, en minúsculas) de las alternativas."""
    results: list[tuple[str, str]] = []
    for alternative in re.split(r"[\s/]+", toned_pinyin.strip()):
        token = alternative.replace("'", "").replace("’", "")
        if not token:
            continue
        letters, tones = split_toned(token)
        sylls = segment(letters, tones, valid)
        if not sylls:
            continue
        if len(sylls) > 1 and sylls[-1] == ("r", "5"):
            sylls = sylls[:-1]
        cs = "".join(base + normalize_tone(base, tone) for base, tone in sylls)
        ci = cs.lower()
        results.append((cs, ci))
    return results


def cedict_canonical(pinyin: str) -> tuple[str, str]:
    cs_parts: list[str] = []
    for token in pinyin.replace("u:", "v").split():
        m = re.match(r"^([A-Za-zÜü:]+)([0-5])?$", token)
        if not m:
            continue
        base, tone = m.group(1), m.group(2) or "5"
        if base.lower() == "r" and tone == "5":
            continue
        cs_parts.append(base + normalize_tone(base, tone))
    cs = "".join(cs_parts)
    return cs, cs.lower()


def gloss_from_defs(defs: str) -> list[str]:
    parts = [p.strip() for p in defs.split("/") if p.strip()]
    return parts


def find_entry(word, cands, valid, stats, problems):
    hanzi, toned = word
    keys = seed_canonical(toned, valid)
    seed_cs = {k[0] for k in keys}
    seed_ci = {k[1] for k in keys}
    seed_toneless = {re.sub(r"\d", "", k[1]) for k in keys}

    defs_of = lambda c: tuple(sorted(gloss_from_defs(c[3])))

    with_cs = [c for c in cands if cedict_canonical(c[2])[0] in seed_cs]
    if with_cs:
        stats["pinyin_exacto"] += 1
        return with_cs
    with_ci = [c for c in cands if cedict_canonical(c[2])[1] in seed_ci]
    if with_ci:
        stats["pinyin_sin_mayusculas"] += 1
        return with_ci
    # Diferencia solo de tono átono (p. ej. 那里 nàlǐ frente a na4 li5): se acepta
    # únicamente si todas las candidatas dicen exactamente lo mismo.
    toneless = [c for c in cands if re.sub(r"\d", "", cedict_canonical(c[2])[1]) in seed_toneless]
    if toneless and len({defs_of(c) for c in toneless}) == 1:
        stats["mismo_significado_sin_tono"] += 1
        return toneless
    if len(cands) == 1:
        stats["unico_por_hanzi"] += 1
        return cands
    stats["ambiguo"] += 1
    problems.append((hanzi, toned, [c[2] for c in cands]))
    return []


def read_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip("'\"")
    return values


def apply_sql(sql_path: Path) -> None:
    env_file = read_dotenv(REPO / ".env")
    conninfo = os.environ.get("DATABASE_URL") or env_file.get("DATABASE_URL", "")
    if not conninfo:
        sys.exit("Falta DATABASE_URL en el entorno o en .env; no puedo aplicar el SQL.")
    cmd = ["psql", conninfo, "-v", "ON_ERROR_STOP=1", "-q", "-f", str(sql_path)]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        sys.exit(f"psql fallo: {(result.stderr or result.stdout).strip()}")
    print("Glosas aplicadas con psql.")


def main() -> None:
    ap = argparse.ArgumentParser(description="Genera (y opcionalmente aplica) glosas en inglés desde CC-CEDICT.")
    ap.add_argument("--cedict", type=Path, required=True, help="archivo cedict_ts.u8 .txt o .txt.gz")
    ap.add_argument("--sql", type=Path, default=DEFAULT_SQL, help=f"SQL de salida (por defecto {DEFAULT_SQL})")
    ap.add_argument("--apply", action="store_true", help="ejecuta el SQL con psql usando DATABASE_URL")
    ap.add_argument("--no-write", action="store_true", help="solo informa, sin escribir el SQL")
    args = ap.parse_args()

    if not args.cedict.is_file():
        sys.exit(f"No existe el archivo de CC-CEDICT: {args.cedict}\nDescárgalo de {CEDICT_URL}")

    words = load_seed_words(SEED)
    entries, header = load_cedict(args.cedict)
    valid = build_syllable_set(entries)

    by_simp: dict[str, list] = {}
    by_trad: dict[str, list] = {}
    for entry in entries:
        by_simp.setdefault(entry[1], []).append(entry)
        by_trad.setdefault(entry[0], []).append(entry)

    stats = {
        "pinyin_exacto": 0, "pinyin_sin_mayusculas": 0, "mismo_significado_sin_tono": 0,
        "unico_por_hanzi": 0, "ambiguo": 0, "sin_entrada": 0,
    }
    problems = []
    rows = []

    for word in words:
        hanzi, toned = word
        cands = by_simp.get(hanzi) or by_trad.get(hanzi) or []
        if not cands:
            stats["sin_entrada"] += 1
            problems.append((hanzi, toned, []))
            continue
        chosen = find_entry(word, cands, valid, stats, problems)
        if not chosen:
            continue
        senses: list[str] = []
        for entry in chosen:
            for sense in gloss_from_defs(entry[3]):
                if sense not in senses:
                    senses.append(sense)
        rows.append((hanzi, toned, "; ".join(senses)))

    print(f"Palabras en la semilla: {len(words)}")
    print(f"CC-CEDICT: {header.get('entries', len(entries))} entradas, versión {header.get('date', 'sin fecha')}")
    for key, value in stats.items():
        print(f"  {key}: {value}")
    if problems:
        print("Problemas:")
        for hanzi, toned, pinyins in problems:
            print(f"  {hanzi} ({toned}) -> {pinyins or 'sin entrada'}")
        sys.exit("Hay palabras sin glosa resuelta; revisa los emparejamientos antes de generar el SQL.")

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    out = [
        "-- Glosas en inglés del HSK 1 tomadas de CC-CEDICT (D5).",
        "-- Fuente: CC-CEDICT, https://cc-cedict.org (descargado desde mdbg.net)",
        f"-- Versión de CC-CEDICT: date={header.get('date', 'desconocida')} entries={header.get('entries', 'desconocido')}",
        "-- Licencia: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)",
        f"-- Generado por scripts/import_glosses.py el {now}.",
        "-- Cambios: se extrajo la definición en inglés de cada palabra del HSK 1 (gloss_en)",
        "-- y se unieron las acepciones con «; »; esta tabla de glosas queda bajo CC BY-SA 4.0.",
        "-- Reejecutable: actualiza por (hanzi, pinyin_toned).",
        "",
        "begin;",
        "",
    ]
    for hanzi, toned, gloss in rows:
        h = hanzi.replace("'", "''")
        p = toned.replace("'", "''")
        g = gloss.replace("'", "''")
        out.append(f"update word set gloss_en = '{g}' where hanzi = '{h}' and pinyin_toned = '{p}';")
    out += ["", "commit;", ""]

    if not args.no_write:
        args.sql.write_text("\n".join(out), encoding="utf-8")
        print(f"Escrito {args.sql} con {len(rows)} glosas.")
        if args.apply:
            apply_sql(args.sql)


if __name__ == "__main__":
    main()
