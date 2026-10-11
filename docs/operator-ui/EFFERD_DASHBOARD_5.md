# Efferd Dashboard 5 installation

Date: 2026-10-04. Scope: install the requested registry block into the existing project. It has not replaced the Research interface or been deployed.

Subsequent user-directed integration: [Dashboard 5 combined with Research](RESEARCH_EFFERD_5_COMBINATION.md) now reuses the installed ShareBarList and wide/compact layout in the real Research briefing. The demonstration `Dashboard` export remains unmounted. The combined production build also required quoting five hexadecimal attribute values in the generated Chart primitive; this removes invalid-selector warnings without changing chart behavior.

## Setup and commands

A shadcn skill was already available through the installed Vercel plugin. The project already contained `components.json`, with style `radix-nova`, Tailwind prefix `sb`, and the exact requested registry:

```json
{
  "registries": {
    "@efferd": "https://efferd.com/r/{style}/{name}.json"
  }
}
```

No duplicate skill installation, shadcn initialization or registry edit was necessary. Ran the official block installation from the project root after previewing its changes:

```powershell
npx --yes shadcn@latest add @efferd/dashboard-5 --dry-run
npx --yes shadcn@latest add @efferd/dashboard-5 --yes
```

The installer created 32 files and skipped ten existing files. Existing custom Table, Sidebar and `use-mobile` files were retained at the overwrite prompts. Hash comparisons confirm all 12 pre-existing UI/hook files, `components.json` and the scoped Research stylesheet were preserved.

## Added source and dependencies

The `Dashboard` export lives in [components/dashboard.tsx](../../components/dashboard.tsx). Its nine regions are visitors, online users, top pages, top countries, traffic sources, audience mix, browser share, top referrers and Web Vitals.

The install also includes share-bar and delta helpers, an app shell/header/sidebar/search, navigation/user/theme controls, a formatter and a keypress hook. New shadcn primitives include Badge, Chart, Avatar, Breadcrumb, Dropdown Menu, Textarea, Kbd and Input Group.

New direct dependencies:

- `recharts`: `^3.8.0`.
- `next-themes`: `^0.4.6`.

The existing `cn` dependency was reused. `package.json` and `package-lock.json` record the install.

## Compatibility repairs

The downloaded block did not initially pass this project's checks. Applied only the repairs needed to make it compatible:

- Added [lib/ui-utils.ts](../../lib/ui-utils.ts), re-exporting the existing `cn` helper at the alias already declared in `components.json`.
- Corrected the generated sidebar's `offExamples` value and matching selector to the supported `offcanvas` mode.
- Corrected the online-users component's broken indicator import. Installed the missing free dependency with `npx --yes shadcn@latest add @efferd/indicator --yes`, creating [components/indicator.tsx](../../components/indicator.tsx).
- Applied the configured `sb` prefix to the indicator's array-based classes, which the installer had not transformed, and added reduced-motion handling.
- Used `next/image` for the generated small remote SVG country flags, with explicit dimensions and `unoptimized`, so no new image-optimizer host configuration is needed.
- Formatted only the newly added source files to match this repository.

The block created 32 files, the indicator installer created one more, and the utility bridge is one additional local file. Existing business services, navigation, roles, source permissions and research controls were not changed.

## Verification

- Full project TypeScript check passed.
- Scoped ESLint passed without warnings for all 34 new source files.
- Existing-file hashes matched the saved pre-install snapshot.
- The block is installed source; it is not wired to a product page, real analytics or a hosted release. No browser behavior or live analytics outcome is claimed by these checks.

## Use and next steps

Import the dashboard into the intended page:

```tsx
import { Dashboard } from "@/components/dashboard";

export default function AnalyticsPage() {
  return <Dashboard />;
}
```

Use the existing product shell when integrating with Second Brain. If choosing the bundled `AppShell`, replace its demonstration brand/navigation links, and provide `TooltipProvider` plus the `next-themes` provider for its theme control. Configure the required chart/theme tokens in that page's scope.

The block retains Efferd's hard-coded demonstration data. Replace those arrays and example metrics with real application data before presenting it as business analytics. The install itself does not create a route or change the existing Research briefing.

## Source and license

Source: [Efferd Dashboard blocks](https://efferd.com/blocks/dashboard), [resolved Dashboard 5 registry](https://efferd.com/r/radix-nova/dashboard-5.json), and [indicator registry](https://efferd.com/r/radix-nova/indicator.json).

Dashboard 5 is listed as free. Efferd's [terms](https://efferd.com/terms) permit the free blocks in personal and commercial/client projects under their stated conditions. This is Efferd's product license, not an assertion that its source is MIT. No account, paid plan or registry token was used. The existing shadcn primitives and the new Recharts/next-themes packages retain their respective upstream licenses.
