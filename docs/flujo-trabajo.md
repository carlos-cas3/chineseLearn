# Flujo de trabajo: ramas, entornos y CI

Estado: 2026-12-22. Este documento describe cómo se avanza en el repositorio. Acompaña a `docs/pruebas.md` (qué se prueba) y a `docs/decisiones-tecnicas.md` (qué se construye).

## La idea en una frase

`main` es la única rama permanente: siempre verde y siempre mostrable. Cada cambio nace en una rama corta y entra por un pull request (PR) que la CI debe aprobar. Las versiones se marcan con etiquetas, no con ramas paralelas.

## Por qué no hay ramas de preproducción ni de producción

El modelo clásico (`develop` → `release` → `main`, con ramas espejo de preproducción y producción) sirve cuando varios equipos publican en momentos distintos y alguien aprueba cada paso. Aquí hay un solo autor y el despliegue todavía es local: dos o tres ramas largas se desactualizarían entre sí y cada cambio habría que fusionarlo dos veces. En su lugar:

| Momento | Cómo se representa | Ejemplo |
|---|---|---|
| Desarrollo (integración y demo local) | `main` | cada merge |
| Preproducción (candidato a piloto) | etiqueta `vX.Y.Z-rc.N` en `main`, publicada como pre-release | `v0.2.0-rc.1` |
| Producción (versión del piloto o de la tesis) | etiqueta `vX.Y.Z` en `main`, publicada como release | `v0.2.0` |

Hoy `main` *es* la demo: se corre en local como explica el README. Cuando exista un servidor (por ejemplo Vercel para Angular y Render para el backend), los mismos tags disparan los entornos de GitHub: `v*-rc*` a `preprod` y `v*` a `produccion`. La rama `main` no cambia de papel.

## Ramas

| Rama | Papel | Sale de | Vive |
|---|---|---|---|
| `main` | Integración; protegida | — | siempre |
| `feat/<tema>` | Funcionalidad nueva | `main` | hasta el merge |
| `fix/<tema>` | Corrección de un defecto | `main` | hasta el merge |
| `docs/<tema>` | Documentación | `main` | hasta el merge |
| `chore/<tema>` | CI, dependencias, configuración | `main` | hasta el merge |
| `release/<x.y>` | Solo si hay que estabilizar un piloto congelado mientras `main` sigue avanzando | tag de la versión anterior | hasta publicar el tag; se fusiona de vuelta a `main` |
| `hotfix/<tema>` | Arreglo urgente sobre una versión ya publicada | tag de producción | se fusiona a `main` y al tag |

Regla: una rama, un tema. Si aparece otra cosa, se abre otra rama desde `main`.

## Ciclo diario

```bash
git switch main && git pull
git switch -c feat/audio-en-tarjeta

# primera prueba que falla -> código -> verde (docs/pruebas.md)
cd backend && go test ./... && go vet ./...
cd frontend && npx ng test --watch=false && npm run build

git add <solo los archivos del tema>
git commit -m "feat(audio): muestra el botón solo si audio_url existe"
git push -u origin feat/audio-en-tarjeta
gh pr create --base main --fill
```

Después, en la web: se espera a que `Validar backend` y `Validar frontend` queden en verde, se fusiona el PR y se borra la rama. En local: `git switch main && git pull`.

Prefijos de mensaje: `feat:` funcionalidad, `fix:` defecto, `docs:` documentación, `chore:` mantenimiento. En español o inglés, pero constantes.

## Protección de `main`

El ruleset `proteger-main` (activo, sin excepciones, así que también se aplica al autor) exige:

- entrar por pull request (0 aprobaciones, porque no hay un segundo revisor);
- los checks `Validar backend` y `Validar frontend` en verde;
- no permitir force push ni borrar la rama.

Comprobarlo:

```bash
gh api repos/carlos-cas3/chineseLearn/rules/branches/main
gh pr view <número> --json mergeStateStatus,statusCheckRollup
```

`mergeStateStatus` vale `BLOCKED` mientras falte un check y `CLEAN` cuando el PR ya puede fusionarse. Un push directo a `main` se rechaza en el servidor.

## Qué corre la CI

`.github/workflows/ci.yml` se dispara en todo push a `main` y en todo PR a `main`, sin filtros por carpeta: el check tiene que existir siempre para poder exigirlo.

| Job | Qué hace |
|---|---|
| `Validar backend` | Go según `backend/go.mod`; `go test -race ./...`, `go vet ./...` y las pruebas de integración con `-tags=integration` contra un PostgreSQL 17 de servicio |
| `Validar frontend` | Node 24; `npm ci`, pruebas de unidad con Vitest (`ng test --watch=false`) y build de producción con los presupuestos de `angular.json` |

Las pruebas de E2E con Playwright (carpeta `e2e/`, ver `docs/pruebas.md`) todavía no existen; cuando se agreguen, su job entra aquí y pasa a ser check requerido. Los runs de un repositorio público no consumen cuota de Actions; cada job tiene `timeout-minutes: 15` y un push nuevo cancela el run anterior del mismo PR.

## Etiquetas y releases

```bash
# cuando la rebanada vertical quede como hito
git switch main && git pull
git tag -a v0.1.0 -m "Rebanada vertical: repaso, FSRS y tarjeta"
git push origin v0.1.0
gh release create v0.1.0 --generate-notes

# candidato a piloto (preproducción)
git tag -a v0.2.0-rc.1 -m "Candidato a piloto"
git push origin v0.2.0-rc.1
gh release create v0.2.0-rc.1 --prerelease --generate-notes
```

Los tags no se mueven: si algo sale mal en una versión publicada, se corrige y se publica otra (`v0.2.1`).

## Si el piloto se congela

Con participantes usando una versión estable, `main` puede seguir recibiendo trabajo nuevo. Solo entonces se crea `release/0.2` desde el tag `v0.2.0`; los arreglos que deban llegar al piloto se hacen en esa rama, se publican (`v0.2.1`) y se fusionan de vuelta a `main` (o se escogen con `git cherry-pick`). Cuando el piloto termina, la rama se borra.
