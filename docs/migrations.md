# Database releases

Run commands in `server/` after `npm ci`. The root package also exposes the three commands. Use PostgreSQL 14+ and export the target's **direct** `DATABASE_URL` in the process environment. The runner intentionally ignores .env files. Use the provider's TLS settings in the URL and keep credentials out of source, shell history and logs.

| Command | Effect |
| --- | --- |
| `npm run migrate:validate` | Offline checks for ordering, filenames, the pinned initial checksum and allowed SQL forms. PostgreSQL checks syntax in CI. |
| `npm run migrate:status` | Read-only history and checksum check. Lists pending files. An untracked database shows all files pending. |
| `npm run migrate -- --dry-run` | Executes pending SQL and baseline checks, then rolls back. Use a restored copy for rehearsal. This takes locks and sequence increments can survive rollback. |
| `npm run migrate` | Applies the pending batch and records names, SHA-256 checksums and execution times in public.schema_migrations in one transaction. |

## First production release

1. Before merging, confirm the Railway database and branch, take a recoverable production backup and rehearse restoration in an isolated, access-controlled environment. Never import Neon development data. Keep production credentials and backups out of Actions.
2. On that restored copy, use the proposed server build. Check status, run the preview, apply, then repeat and expect zero applied. Compare record counts, appointments, service relationships, billing history and inbox records before and after. Review application behavior with both backend versions.
3. The migration role needs access to public, ownership or alteration rights on the application objects, permission to create a schema in the database and `pg_trgm` installed in public or permission to install it. Reserve the name `migration_reference`. Use a trusted public schema without untrusted writers.
4. Schedule a quiet window. Configure the backend service as described below **before** the first main deployment. If changing settings triggers an old build, pause auto-deploy while staging the new build and command together. The old package lacks this command. The first pre-deploy run performs the production baseline automatically. Do not insert ledger rows by hand.
5. Confirm the pre-deploy log and check status using the same build in the production environment. Verify the same business records and monitor backend health. Re-enable automatic deployments if paused.

### What the baseline accepts

The old initializer could continue after errors. The runner builds a reference from `001_initial.sql` inside a savepoint and rolls that schema back. It compares PostgreSQL catalog definitions for required columns, types, nullability, defaults, validated constraints, indexes, functions and triggers. Extra objects are allowed. A complete legacy installation needs only tracking. On fresh or compatible partial installations, the runner creates missing objects and adds known legacy columns, then verifies the result before recording success. Only the singleton booking settings and default Main Clinic are initialized if absent. No demo records, role rewrites, timestamp conversions or historical backfills run.

A mismatch blocks deployment. For example, the old base schema used `ON DELETE SET NULL` for appointment services, while the service-history upgrade requires `RESTRICT`. Review the actual foreign key, snapshot coverage and affected bookings on the restored copy. Prepare and approve a targeted repair separately. Likewise, verify the timezone of legacy deadlines before converting them. Never rerun the old SQL bundle or mark an incomplete migration applied. Legacy SQL outside `db/migrations/` remains for historical reference and tests.

## Deployment configuration

- Railway backend source branch `main`, root directory `/server`, production PostgreSQL service reference in `DATABASE_URL`. In service settings under Deploy, set [Pre-Deploy Command](https://docs.railway.com/deployments/pre-deploy-command) to **`npm run migrate`**. Keep the start command `npm start`. Railway runs the command after build and blocks deployment on a nonzero exit.
- Require the GitHub **Database CI / migrations** check and review on PRs to main before merge. The push check runs independently of Railway. Actions uses only a disposable PostgreSQL 17 service with synthetic fixtures. It needs no secrets. Protect changes to the workflow, runner and SQL with required review.
- For dev, apply the same files to the development database separately before releasing dependent Vercel code. Neither the frontend nor normal backend startup migrates. The demo doctor command is development-only and never part of deployment.

## Adding a migration

Append the next consecutive file, for example `server/db/migrations/002_add_notes.sql`. Use three digits, lowercase letters, digits and underscores. Never edit, reorder or remove applied files. Checksums normalize CRLF to LF.

```sql
ALTER TABLE appointments ADD COLUMN internal_notes text;
```

Use one statement per file. The guard allows simple nullable columns, new tables and ordinary indexes. Use unqualified names and whole-line `--` comments. Avoid long locks and volatile expressions. The guard is a review aid, not a SQL security boundary. Review every file for side effects, lock duration and compatibility with the running backend. Add a regression case and run validation plus CI. Backfill separately in reviewed batches. Retire old application usage in a later release. Destructive changes require explicit database-owner approval, a tested recovery plan and a separate supervised operation outside this deployment path.

To run integration tests locally, point `MIGRATION_TEST_URL` only at an isolated disposable PostgreSQL cluster on 127.0.0.1 with a password and database creation privileges. Run `node --test tests/migrations.test.js` from server. The suite creates independent databases. Dispose of that test cluster afterwards.

## Failure and recovery

- A transaction advisory lock serializes runners. Lock waits over 10 seconds or statements over 120 seconds abort the batch. Check for competing releases or busy tables before retrying. Do not kill application sessions automatically.
- On failure, check the last filename and SQLSTATE or mismatch in the logs. Verify status before retrying, especially after a lost connection during commit. PostgreSQL rolls back uncommitted schema and history together. Restore any changed applied file from version control. Reproduce errors on the restored copy, review a fix, rerun CI and redeploy explicitly.
- If the application fails after commit, keep the expanded schema and roll back the application using a compatible build with the current migration files. An older runner with missing files rejects newer history. Prefer a forward fix. For data incidents, pause writes and follow the approved backup or point-in-time recovery procedure into an isolated database, verify it and reconcile intervening writes before switching over.
