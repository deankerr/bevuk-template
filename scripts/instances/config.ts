import type { Settings } from "./Program.ts";

// The instances deployed on this machine, and the settings each is started
// with. Ports from 7700 to 8699 are those of daemons run from source.
export const instances = {
  live: { data: ".instances/live/data", hostname: "127.0.0.1", port: 7600 },
} as const satisfies Record<string, typeof Settings.Type>;
