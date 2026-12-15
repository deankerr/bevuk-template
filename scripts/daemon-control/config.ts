import type { Flags } from "./program.ts";

// The daemons deployed on this machine, and the flags each is started with.
// Ports from 7700 to 8699 are those of daemons run from source.
export const instances = {
  live: { home: ".daemons/live/home", hostname: "127.0.0.1", port: 7600 },
} as const satisfies Record<string, typeof Flags.Type>;
