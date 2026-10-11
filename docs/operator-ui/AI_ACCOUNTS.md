# Personal AI accounts in Channels

Implemented 2026-09-20 in `operator-experience-v1`.

Channels now includes ChatGPT and Claude account cards with sign-in, status, cancel and disconnect. The reasoning form chooses a provider. Each new saved reasoning run pins that provider and the initiating Second Brain user. Workers use that user's connection, never the viewing user's or a shared API key. Legacy API runs are not silently switched to a subscription. Existing business membership, consent, evaluated-model, call/token/deadline and review gates still apply.

## Service setup

Run `node workers/agent-bridge/server.mjs` on a persistent Node 22+ host with the unmodified `codex` and `claude` binaries installed. Development protocol checks used Codex 0.153.4 and the locally installed Claude Code. The service defaults to loopback port 4319. For a remote web application, put it behind an authenticated HTTPS reverse proxy. Vercel alone cannot host this long-lived process or durable credential storage.

Provide the same private `AGENT_BRIDGE_URL` and random `AGENT_BRIDGE_SECRET` (at least 32 characters) to the Next.js app and Inngest worker. Set the secret on the service too. Set `AGENT_BRIDGE_STORAGE` on the service to an absolute private directory outside the repository, web root and deployment bundles. Run under a dedicated OS account; enforce private directory ACLs on Windows and encrypt the disk/backups. Do not use an existing personal Codex or Claude configuration directory. One service instance owns a storage directory; do not share it between live replicas.

Credentials are managed by vendor binaries in separate hashed tenant/user directories. The app never receives access or refresh tokens. Only official authorization URLs, device codes, account identity and connection state return to the browser. Child processes receive a minimal environment without API keys or existing OAuth tokens. Claude Code uses safe mode, empty tools and strict empty MCP configuration. Codex uses ephemeral threads, no selected environments/capabilities, disabled shell/apps/plugins/hooks/agents and rejects client tool requests. No business evidence is sent until the requesting user's connection has been checked.

ChatGPT uses the official device-code flow. Claude invokes `claude auth login`, then exposes only the official URL printed by that unmodified binary. Claude's callback needs to finish on the computer running the service; this is a personal-host workflow, not a generic remote Claude OAuth callback implemented by Second Brain. For a hosted multi-user Claude service, provide each user access to their own isolated vendor sign-in environment before enabling it. Do not collect tokens or authorization codes in Second Brain.

## Models and usage

Set `AI_JUDGMENT_ENABLED=true` only after existing business consent/policy and worker setup are ready. Configure `AGENT_MODEL_ROUTES` as a JSON array using `modelRouteSchema`. Use `provider: "openai"` for ChatGPT or `"anthropic"` for Claude and exact, verified model IDs. Retain evaluated tasks, capability claims, token limits and a genuine review expiry (`pricingValidUntil`, retained for compatibility). Use zero for both per-million API prices. References must be official OpenAI/Claude documentation. No model, evaluation or consent is fabricated by this feature.

Zero API charge does not mean unlimited or free subscription usage. Token receipts, business call limits, deadlines and provider limits still apply. The service never purchases credits or falls back to an API key. A durable exclusive operation marker prevents repeat dispatch after interruption or restart; uncertain operations require reconciliation, not deletion of markers to retry. Old cost reservations and the database tenant budget guard remain unchanged.

This integration covers reasoning agents. The separate image-generation and video-rendering engines retain their existing explicit settings and spend safeguards; they are not claimed to be covered by either subscription.

## Verification and remaining activation

Local workspace setup: the ignored `.env.local` now points to the loopback service, and `.operator-ui/agent-bridge.env` contains its private startup settings. Restart it locally with `node --env-file=.operator-ui/agent-bridge.env workers/agent-bridge/server.mjs`. Storage is under the current user's local application data directory, outside the repository. The app is available at `http://127.0.0.1:4310/app/businesses` for this session. No inference flag, evaluated route or business policy was enabled. Both live service status endpoints returned HTTP 200 / disconnected for disposable identities.

Disposable bridge tests cover identity isolation, secret enforcement, input validation, blocked disconnected inference, duplicate dispatch across restarts and RPC request denial. App tests cover same-origin protection, membership and authenticated scope, configuration and connection gating. Fresh isolated CLI status checks require no sign-in or inference.

Results: 7 bridge tests and 50 focused app/regression tests pass; TypeScript, scoped ESLint, production build and documentation validation pass. Mocked browser checks pass for ChatGPT login/status/logout, Claude login/cancel, error/recovery and 390px layout with no page errors. Direct installed-Codex checks verified temporary thread creation with a read-only, network-disabled sandbox and successful unsubscribe; no model turn was started. Installed-Claude checks verified disconnected status and logout in isolated disposable storage.

Live account sign-in and a consented reasoning run require the user and a configured persistent service. No real login, paid inference, database migration, production configuration change or deployment is performed by these tests.

## Sources

- [Codex App Server](https://learn.chatgpt.com/docs/app-server): managed login, account state and structured turns.
- [Claude Code authentication and hosting](https://code.claude.com/docs/en/legal-and-compliance): unmodified binary, individual credentials and vendor-owned sign-in.
- [Claude plan usage](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan): the June 15 changes were paused; published plan limits still govern the supported flow. Recheck before activation because provider terms and limits can change.
