import type * as Daemon from "@bevuk-template/daemon/Daemon";
import * as DaemonCli from "@bevuk-template/daemon/DaemonCli";
import { Console, Effect, String } from "effect";

import { program } from "../../daemon-control.config.ts";
import { attached, launch, output } from "./process.ts";

// The program `daemon-control.config.ts` names, as daemon-control builds and
// starts it. It mirrors the program without importing it: the build script
// in its `package.json`, and the `serve` command and its flag in
// `src/main.ts`. A change to either is made here too.

const sourceDirectory = `apps/${program}`;

// The file the program is bundled into.
export const bundleName = `${program}.js`;

// Which build of the source as it is: when, and from what commit.
const sourceBuildId = Effect.gen(function* () {
  const builtAt = yield* output(["date", "-u", "+%Y%m%d-%H%M%S"]);
  const commit = yield* output(["git", "rev-parse", "--short", "HEAD"]);
  const changes = yield* output(["git", "status", "--porcelain"]);

  return `${builtAt}-${commit}${String.isEmpty(changes) ? "" : "-dirty"}`;
});

// Checks and bundles the source as it is, on this terminal, and gives the
// path of the bundle.
export const build = Effect.fn("Program.build")(function* () {
  const buildId = yield* sourceBuildId;

  yield* Console.log(`Building ${buildId}`);
  yield* attached(["bun", "run", "build"], {
    cwd: sourceDirectory,
    // `bun build --env 'BUILD_*'` writes the build id into the bundle.
    env: { BUILD_ID: buildId },
  });

  return `${sourceDirectory}/dist/${bundleName}`;
});

// Starts the daemon in the background, and gives its process id. What it
// prints is added to the log.
export const serve = (
  bundle: string,
  options: {
    readonly address: typeof Daemon.Address.Type;
    readonly dataDir: string;
    readonly log: string;
  }
) =>
  launch(
    [
      process.execPath,
      bundle,
      "serve",
      ...DaemonCli.addressArguments(options.address),
      "--data-dir",
      options.dataDir,
    ],
    options.log
  );
