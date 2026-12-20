import type * as Address from "@template/daemon/Address";
import { formatDaemonAddressArguments } from "@template/daemon/daemon-cli";
import { Console, Effect, String } from "effect";

import { deployedProgramName } from "../daemon-control.config.ts";
import {
  launchDetached,
  runAttached,
  runForOutput,
} from "./child-processes.ts";

// How daemon-control builds and starts the program, which it mirrors without
// importing: the root `build` script, the bundle's name in its `build.ts`,
// and the `serve` command and its flags in its `main.ts`.

export const programBundleName = `${deployedProgramName}.js`;

// Which build of the source as it is: when, and from what commit.
const sourceBuildId = Effect.gen(function* () {
  const buildTime = yield* runForOutput(["date", "-u", "+%Y%m%d-%H%M%S"]);

  const commit = yield* runForOutput(["git", "rev-parse", "--short", "HEAD"]);

  const uncommittedChanges = yield* runForOutput([
    "git",
    "status",
    "--porcelain",
  ]);

  return `${buildTime}-${commit}${String.isEmpty(uncommittedChanges) ? "" : "-dirty"}`;
});

// Checks and builds the source as it is, on this terminal, and gives the
// directory it was built into: the bundle, and what it needs beside it.
export const buildProgram = Effect.fn("buildProgram")(function* () {
  const buildId = yield* sourceBuildId;

  yield* Console.log(`Building ${buildId}`);
  yield* runAttached(["bun", "run", "build", buildId]);

  return `apps/${deployedProgramName}/dist`;
});

// Starts the bundle's daemon in the background, and gives its process id.
export const launchProgramDaemon = (daemon: {
  readonly address: Address.Address;
  readonly bundlePath: string;
  readonly dataDirectory: string;
  readonly outputPath: string;
}) =>
  launchDetached(
    [
      process.execPath,
      daemon.bundlePath,
      "serve",
      ...formatDaemonAddressArguments(daemon.address),
      "--data-dir",
      daemon.dataDirectory,
    ],
    daemon.outputPath
  );
