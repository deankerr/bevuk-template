import { Console, Effect, Schema, String } from "effect";

import { attached, launch, output } from "./process.ts";

// The program, as daemon-control builds and runs it. It mirrors `apps/demo`
// without importing it: the build script in its `package.json`, and the
// commands, flags and `status` line in `src/main.ts`. A change to either is
// made here too.

const name = "demo";

// The file the program is bundled into.
export const bundleName = `${name}.js`;

// What a daemon is started with, each as the flag of the same name:
// `dataDir` is `--data-dir`.
export const Settings = Schema.Struct({
  dataDir: Schema.String,
  hostname: Schema.String,
  port: Schema.Int,
});

type Settings = typeof Settings.Type;

// Which build of the source as it is: when, and from what commit.
const sourceVersion = Effect.gen(function* () {
  const builtAt = yield* output(["date", "-u", "+%Y%m%d-%H%M%S"]);
  const commit = yield* output(["git", "rev-parse", "--short", "HEAD"]);
  const changes = yield* output(["git", "status", "--porcelain"]);

  return `${builtAt}-${commit}${String.isEmpty(changes) ? "" : "-dirty"}`;
});

// Checks and bundles the source as it is, on this terminal, and gives the
// path of the bundle.
export const build = Effect.fn("Program.build")(function* () {
  const version = yield* sourceVersion;
  const directory = `apps/${name}`;

  yield* Console.log(`building ${version}`);
  yield* attached(["bun", "run", "build"], {
    cwd: directory,
    // `bun build --env 'BUILD_*'` writes the version into the bundle.
    env: { BUILD_VERSION: version },
  });

  return `${directory}/dist/${bundleName}`;
});

const addressFlags = ({ hostname, port }: Settings) => [
  "--hostname",
  hostname,
  "--port",
  `${port}`,
];

// Starts the daemon in the background, and gives its process id.
export const serve = (bundle: string, settings: Settings, log: string) =>
  launch(
    [
      process.execPath,
      bundle,
      "serve",
      ...addressFlags(settings),
      "--data-dir",
      settings.dataDir,
    ],
    log
  );

const Status = Schema.Struct({
  pid: Schema.FiniteFromString,
  version: Schema.String,
});

const decodeStatus = Schema.decodeUnknownEffect(Status);

// A status as the line the program prints.
export const formatStatus = ({ pid, version }: typeof Status.Type) =>
  `version=${version} pid=${pid}`;

// The program answered, but not as this module mirrors it.
class UnreadableStatus extends Schema.TaggedError<
  UnreadableStatus,
  { readonly brand: unique symbol }
>()("UnreadableStatus", { printed: Schema.String }) {
  override get message() {
    return `answered with a status that daemon-control cannot read: ${this.printed}`;
  }
}

// What the daemon is running. Fails with `ProcessFailure` when no daemon
// answers.
export const status = Effect.fn("Program.status")(function* (
  bundle: string,
  settings: Settings
) {
  const printed = yield* output([
    process.execPath,
    bundle,
    "status",
    ...addressFlags(settings),
  ]);

  return yield* decodeStatus(
    /version=(?<version>\S+) pid=(?<pid>\d+)$/u.exec(printed)?.groups
  ).pipe(Effect.mapError(() => new UnreadableStatus({ printed })));
});

// Stops the daemon, and gives what the program said of it. Nothing to stop
// is no failure.
export const stop = (bundle: string, settings: Settings) =>
  output([process.execPath, bundle, "stop", ...addressFlags(settings)]);
