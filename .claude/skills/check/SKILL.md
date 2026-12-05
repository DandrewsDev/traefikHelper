---
name: check
description: Verify changes in traefikHelper by running the Go and/or frontend checks for whichever side changed. Use after editing backend/ or frontend/ code, before handing work back.
---

Work out which sides changed with `git status --porcelain` and `git diff --name-only HEAD`. If the user passed `$ARGUMENTS` (`backend`, `frontend`, or `all`), use that instead.

## Backend (any change under `backend/`)
Run from `backend/`, in order, and stop at the first failure:
1. `go build ./...`
2. `go vet ./...`
3. `staticcheck ./...` (at `~/go/bin/staticcheck` if it isn't on PATH)
4. `go test ./...`
   - `internal/store` connects to a LAN Redis and skips when it can't reach it. A skip is not a failure; say it happened.

## Frontend (any change under `frontend/`)
Run from `frontend/`. If `node_modules/` is missing, run `npm ci` first. Its `prepare` script downloads Cypress, which is slow.
1. `npm run type-check`
2. `npx vitest run`. Never use `npm run test:unit`, which starts watch mode.
3. `npx eslint .`. Never use `npm run lint`, which runs `--fix` and rewrites files.

Skip Cypress e2e: the only spec is unmodified scaffold and fails.

## Report
Give one line per check (pass, fail or skip). For any failure, add the relevant error output and fix it if it came from the current change.
