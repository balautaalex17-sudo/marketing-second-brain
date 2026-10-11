import { bundle } from "@remotion/bundler";
import path from "node:path";
await bundle({
  entryPoint: "workers/render/composition.tsx",
  outDir: path.resolve(process.argv[2] ?? "bundle"),
  publicDir: null,
});
