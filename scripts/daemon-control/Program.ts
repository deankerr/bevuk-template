import { Option, Schema } from "effect";

// The program, as daemon-control runs it. It mirrors `apps/demo`
// without importing it: the build script in its `package.json`, and the
// commands, flags and `status` line in `src/main.ts`. A change to either is
// made here too.

const name = "demo";

// The file the program is bundled into.
export const bundleName = `${name}.js`;

export const build = {
  directory: `apps/${name}`,
  // `bun build --env 'BUILD_*'` writes the version into the bundle.
  env: (version: string) => ({ BUILD_VERSION: version }),
  output: `apps/${name}/dist/${bundleName}`,
  run: ["bun", "run", "build"],
} as const;

// What an instance's daemon is started with, each as the flag of the same
// name: `dataDir` is `--data-dir`.
export const Settings = Schema.Struct({
  dataDir: Schema.String,
  hostname: Schema.String,
  port: Schema.Int,
});

type Settings = typeof Settings.Type;

const addressFlags = (settings: Settings) => [
  "--hostname",
  settings.hostname,
  "--port",
  `${settings.port}`,
];

export const serve = (bundle: string, settings: Settings) =>
  [
    process.execPath,
    bundle,
    "serve",
    ...addressFlags(settings),
    "--data-dir",
    settings.dataDir,
  ] as const;

export const status = (bundle: string, settings: Settings) =>
  [process.execPath, bundle, "status", ...addressFlags(settings)] as const;

export const stop = (bundle: string, settings: Settings) =>
  [process.execPath, bundle, "stop", ...addressFlags(settings)] as const;

// The process that answered, from the line `status` prints:
// `version=<version> pid=<pid>`.
export const pidOf = (statusLine: string) =>
  Option.fromNullishOr(/ pid=(?<pid>\d+)$/u.exec(statusLine)?.groups?.pid).pipe(
    Option.map(Number)
  );
