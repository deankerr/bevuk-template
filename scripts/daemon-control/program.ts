import { Option, Schema } from "effect";

// The daemon program, as these scripts run it. It mirrors `apps/daemon`
// without importing it: the build script in its `package.json`, and the
// commands, flags and `status` line in `src/main.ts`. A change to either is
// made here too.

export const build = {
  directory: "apps/daemon",
  output: "apps/daemon/dist/daemon.js",
  run: ["bun", "run", "build"],
  // `bun build --env 'BUILD_*'` writes it into the bundle.
  version: "BUILD_VERSION",
} as const;

export const Flags = Schema.Struct({
  home: Schema.String,
  hostname: Schema.String,
  port: Schema.Int,
});

type Flags = typeof Flags.Type;

const at = (flags: Flags) => [
  "--hostname",
  flags.hostname,
  "--port",
  `${flags.port}`,
];

export const serve = (bundle: string, flags: Flags) =>
  [
    process.execPath,
    bundle,
    "serve",
    ...at(flags),
    "--home",
    flags.home,
  ] as const;

export const status = (bundle: string, flags: Flags) =>
  [process.execPath, bundle, "status", ...at(flags)] as const;

export const stop = (bundle: string, flags: Flags) =>
  [process.execPath, bundle, "stop", ...at(flags)] as const;

// The process that `status` says answered: `version=<version> pid=<pid>`.
export const pidOf = (printed: string) =>
  Option.fromNullishOr(/ pid=(?<pid>\d+)$/u.exec(printed)?.groups?.pid).pipe(
    Option.map(Number)
  );
