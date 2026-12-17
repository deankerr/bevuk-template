import type { Settings } from "./Program.ts";

// The instances deployed on this machine, and the settings each is started
// with. Ports from 7700 to 8699 are those of daemons run from source.
export const instances = {
  live: {
    dataDir: ".daemon-control/live/data",
    hostname: "127.0.0.1",
    port: 7600,
  },
} as const satisfies Record<string, typeof Settings.Type>;
