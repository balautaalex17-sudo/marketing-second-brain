import "server-only";

import { parseServerEnv, type ServerEnv } from "./env";

// Server credentials are checked only by the server route or action that needs them.
export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
