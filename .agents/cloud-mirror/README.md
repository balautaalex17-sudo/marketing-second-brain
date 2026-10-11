# Current Codex setup in Cloud

This is a credential-free snapshot of the currently installed local skill catalog.
It includes 170 skill entrypoints plus their scripts, references, templates, and
shared plugin files. Installed package caches, generated outputs, and Windows
binaries are excluded. The source package layout is preserved so relative
references keep working.

From the repository root in Linux, run:

```sh
python3 .agents/cloud-mirror/install.py
python3 .agents/cloud-mirror/install.py --verify
```

The installer verifies the archive and every file, then creates repository skill
links in `.agents/skills`. It leaves existing skill folders intact. Run it during
Cloud setup and verify it at startup. Codex can discover the new skills on the
next turn; start a new Cloud task if the current task's catalog stays stale.

`catalog.json` records the exact transferred files. `integrations.json` records
the known account connectors and local tool limitations. Copying a skill or
plugin manifest does not install an MCP server, authorize an account, or grant
service access. Check the actual tools available in the Cloud task before claiming
an integration works. Preserve current account permissions and approval settings.

Vercel deployment guidance is available through
`.agents/skills/mirror-vercel-vercel-cli/SKILL.md` and
`.agents/skills/mirror-vercel-deployments-cicd/SKILL.md` after installation.
Keep deployment credentials in the platform connection or Cloud secret store.
Never copy desktop credential files into this package or commit them.

Desktop browser, native Windows, live Excel, Blender, and custom router skills
retain their source instructions but depend on services that may be unavailable
in Cloud. Use supported Cloud equivalents where possible; do not claim those
desktop services were moved. Skills do not authorize deployments, database
changes, payments, messaging, or changes to security settings on their own.
