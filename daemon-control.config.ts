import type * as Daemon from "@bevuk-template/daemon/Daemon";

// The program that is deployed: `apps/<program>`, bundled into
// `<program>.js`.
export const program = "demo";

// The instances deployed on this machine, and where the daemon of each
// listens. Ports from 7700 to 8699 are those of daemons run from source.
export const instances = {
  live: { hostname: "127.0.0.1", port: 7600 },
} as const satisfies Record<string, Daemon.Address>;
