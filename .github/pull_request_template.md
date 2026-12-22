## Qué cambia

<!-- Una o dos frases; si resuelve una decisión, cita D#. -->

## Cómo se verificó

- [ ] `cd backend && go test ./... && go vet ./...`
- [ ] `cd backend && TEST_DATABASE_URL=... go test -tags=integration ./...`
- [ ] `cd frontend && npx ng test --watch=false && npm run build`
- [ ] Prueba nueva que falla sin el cambio (TDD)
