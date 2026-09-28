import "server-only";

import { getPublicEnv, parseServerEnv, type ServerEnv } from "./env";

// Server credentials are checked only by the server route or action that needs them.
export function getServerEnv(): ServerEnv {
  // Next injects configured public values into direct references, not process.env enumeration.
  return parseServerEnv({ ...process.env, ...getPublicEnv() });
}
