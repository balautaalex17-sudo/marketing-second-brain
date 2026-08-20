# Local Development

## What is automatic and what you must provide

`npm install` installs the application, local Supabase CLI, test runner, and format/lint tools. Docker is still required because the Supabase CLI starts local PostgreSQL, Auth, Storage, and test services inside containers.

You must create `.env.local` from `.env.example` and fill the Supabase values after the local stack starts, or use values from an approved hosted Supabase project. Never put a real service-role key in browser code, Git, Markdown, or logs.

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

`lib/supabase/database.types.ts` is a checked-in temporary type definition because type generation cannot run until the local database starts. After the commands above succeed, regenerate it with the project-local CLI:

```powershell
npm exec -- supabase gen types typescript --local --schema public > lib/supabase/database.types.ts
```

Generation has not been completed in this workspace; inspect and commit the generated result only after local Supabase is running.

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
