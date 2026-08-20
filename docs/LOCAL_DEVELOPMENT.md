# Local Development

## What is automatic and what you must provide

`npm install` installs the application, local Supabase CLI, test runner, and format/lint tools. Docker is still required because the Supabase CLI starts local PostgreSQL, Auth, Storage, and test services inside containers.

You must create `.env.local` from `.env.example` and fill the Supabase values after the local stack starts, or use values from an approved hosted Supabase project. This workspace currently has ignored public values and a server secret for the empty hosted development project. `SUPABASE_SERVICE_ROLE_KEY` must contain a server-only `sb_secret_...` value, never an `sb_publishable_...` value. Never put the secret in browser code, Git, Markdown, chat, or logs.

## First local setup

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:start
```

The CLI prints local API URL, anonymous key, and service-role key. Copy them into `.env.local` using the exact variable names from `.env.example`. Set `NEXT_PUBLIC_APP_URL=http://localhost:3000` for local development.

Then apply the schema and run its RLS checks:

```powershell
npm run db:reset
npm run db:test
```

`db:reset` recreates the local development database and applies every file in `supabase/migrations`. It is safe only for local disposable data, not a hosted project with real customer data.

`lib/supabase/database.types.ts` is generated from the current hosted development schema. After a local reset or any schema migration, regenerate it from the matching database. For a local stack:

```powershell
npm exec -- supabase gen types typescript --local --schema public > lib/supabase/database.types.ts
```

Inspect the generated diff before committing it. Generated database files describe schema types; they do not bypass RLS or grant permissions.

## Project-scoped Supabase MCP

The checked-in `.mcp.json` scopes its Supabase connection to this project only and exposes database, debugging, development, and documentation capabilities. The file contains no database secret. On a new computer or account, connect the Supabase plugin in Codex and approve this project's MCP connection before using it.

## Run the application

```powershell
npm run dev
```

Open `http://localhost:3000`. Create an account at `/signup`, confirm it through the local SMTP inbox when email confirmation is enabled, sign in at `/login`, and create a workspace at `/onboarding`. `/dashboard` is protected by a server-side session and membership check.

To inspect or run the durable job endpoint locally in another terminal:

```powershell
npm run inngest:dev
```

The application serves the function registration endpoint at `http://localhost:3000/api/inngest`. Inngest credentials are optional until events are sent to Inngest Cloud.

## Quality checks

```powershell
npm run docs:check
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run check
```

`npm run check` runs documentation validation, formatting, linting, TypeScript, unit tests, and a production build. It does not run database tests because Docker may not be available; run `npm run db:test` separately after starting Supabase.

## Stop the local stack

```powershell
npm run db:stop
```

## Hosted Supabase and deployment

For an approved hosted project, apply the migration through the project’s controlled migration workflow and configure the same environment variables in the hosting provider. Do not use `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable. Configure email delivery, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, and optional `SENTRY_DSN` before relying on those integrations in production.
