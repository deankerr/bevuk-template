import type * as Address from "@template/daemon/Address";
import { readDaemonStatus, stopDaemon } from "@template/daemon/daemon-client";
import { Effect, FileSystem, Option, Schedule, Schema, String } from "effect";

import { isProcessAlive, runAttached } from "./child-processes.ts";
import * as StartRecord from "./Instance/StartRecord.ts";
import {
  buildProgram,
  launchProgramDaemon,
  programBundleName,
} from "./program.ts";

// A deployment of the program, whose daemon runs in the background from the
// build last deployed to it.

const buildDirectoryName = "build";
const outputFileName = "output.log";
const dataDirectoryName = "data";

const startTimeout = "30 seconds";
const startPollInterval = "100 millis";

export interface Instance {
  readonly directory: string;
  readonly address: Address.Address;
}

const buildDirectoryOf = ({ directory }: Instance) =>
  `${directory}/${buildDirectoryName}`;

const bundlePathOf = (instance: Instance) =>
  `${buildDirectoryOf(instance)}/${programBundleName}`;

const outputPathOf = ({ directory }: Instance) =>
  `${directory}/${outputFileName}`;

class StartFailure extends Schema.TaggedError<
  StartFailure,
  { readonly brand: unique symbol }
>()("StartFailure", { message: Schema.String }) {}

// Where its daemon was started, or else where it would be.
const readAddressInUse = (instance: Instance) =>
  Effect.map(
    StartRecord.find(instance.directory),
    Option.match({
      onNone: () => instance.address,
      onSome: (startRecord) => startRecord.address,
    })
  );

export const readStatus = (instance: Instance) =>
  Effect.flatMap(readAddressInUse(instance), readDaemonStatus);

// Gives what the daemon ran, or nothing when it did not run.
export const stop = Effect.fn("Instance.stop")(function* (instance: Instance) {
  const statusBeforeStop = yield* stopDaemon(
    yield* readAddressInUse(instance)
  ).pipe(
    Effect.asSome,
    Effect.catchTag("NotRunning", () => Effect.succeedNone)
  );

  yield* StartRecord.remove(instance.directory);

  return statusBeforeStop;
});

const readOutputSize = Effect.fn("Instance.readOutputSize")(function* (
  instance: Instance
) {
  const files = yield* FileSystem.FileSystem;

  return yield* files.stat(outputPathOf(instance)).pipe(
    Effect.map((fileInfo) => Number(fileInfo.size)),
    Effect.orElseSucceed(() => 0)
  );
});

// Gives the process id of the daemon, started in the background.
const launchRecordedDaemon = Effect.fn("Instance.launchRecordedDaemon")(
  function* (instance: Instance) {
    const { address, directory } = instance;
    const files = yield* FileSystem.FileSystem;

    yield* files.makeDirectory(directory, { recursive: true });

    const pid = yield* launchProgramDaemon({
      address,
      bundlePath: bundlePathOf(instance),
      dataDirectory: `${directory}/${dataDirectoryName}`,
      outputPath: outputPathOf(instance),
    });

    yield* StartRecord.write(directory, { address, pid });

    return pid;
  }
);

// Empty while the process does not answer at the instance's address.
const findStatusOfProcess = (instance: Instance, pid: number) =>
  readDaemonStatus(instance.address).pipe(
    Effect.map((daemonStatus) =>
      Option.liftPredicate(daemonStatus, () => daemonStatus.pid === pid)
    ),
    Effect.catchTags({
      NoAnswer: () => Effect.succeedNone,
      NotRunning: () => Effect.succeedNone,
      RpcClientError: () => Effect.succeedNone,
    })
  );

// The status of the process, once it answers, or nothing when it ends first.
const awaitStatusOfProcess = (instance: Instance, pid: number) =>
  Effect.all({
    isAlive: isProcessAlive(pid),
    status: findStatusOfProcess(instance, pid),
  }).pipe(
    Effect.repeat({
      schedule: Schedule.spaced(startPollInterval),
      until: ({ isAlive, status }) => Option.isSome(status) || !isAlive,
    }),
    Effect.map(({ status }) => status),
    Effect.timeoutOrElse({
      duration: startTimeout,
      orElse: () =>
        Effect.fail(
          new StartFailure({
            message: `process ${pid} started but did not respond within ${startTimeout}; check its logs`,
          })
        ),
    })
  );

// Fails with what a daemon that ended before it answered has printed since
// it was started.
const failWithOutputSince = Effect.fn("Instance.failWithOutputSince")(
  function* (instance: Instance, outputSizeBeforeStart: number) {
    const files = yield* FileSystem.FileSystem;
    const outputBytes = yield* files.readFile(outputPathOf(instance));

    const outputSinceStart = new TextDecoder().decode(
      outputBytes.subarray(outputSizeBeforeStart)
    );

    yield* StartRecord.remove(instance.directory);

    return yield* new StartFailure({
      message: `exited before it was ready. Its output:\n${String.trim(outputSinceStart)}`,
    });
  }
);

// Waits until the process it starts answers, or ends.
const startDeployedBuild = Effect.fn("Instance.startDeployedBuild")(function* (
  instance: Instance
) {
  const files = yield* FileSystem.FileSystem;

  if (!(yield* files.exists(bundlePathOf(instance)))) {
    return yield* new StartFailure({
      message: "nothing has been deployed yet; run deploy first",
    });
  }

  const outputSizeBeforeStart = yield* readOutputSize(instance);
  const pid = yield* launchRecordedDaemon(instance);
  const answeredStatus = yield* awaitStatusOfProcess(instance, pid);

  if (Option.isNone(answeredStatus)) {
    return yield* failWithOutputSince(instance, outputSizeBeforeStart);
  }

  return answeredStatus.value;
});

// Starts the instance's daemon in the background. A daemon that already
// answers there is left as it is.
export const start = Effect.fn("Instance.start")(function* (
  instance: Instance
) {
  const runningStatus = yield* readStatus(instance).pipe(
    Effect.asSome,
    Effect.catchTag("NotRunning", () => Effect.succeedNone)
  );

  if (Option.isSome(runningStatus)) {
    return { ...runningStatus.value, wasRunning: true };
  }

  return { ...(yield* startDeployedBuild(instance)), wasRunning: false };
});

const replaceBuild = Effect.fn("Instance.replaceBuild")(function* (
  instance: Instance,
  newBuildDirectory: string
) {
  const files = yield* FileSystem.FileSystem;
  const buildDirectory = buildDirectoryOf(instance);

  yield* files.makeDirectory(instance.directory, { recursive: true });
  yield* files.remove(buildDirectory, { force: true, recursive: true });
  yield* files.copy(newBuildDirectory, buildDirectory);
});

export const deploy = Effect.fn("Instance.deploy")(function* (
  instance: Instance
) {
  const newBuildDirectory = yield* buildProgram();
  const stopped = yield* stop(instance);

  yield* replaceBuild(instance, newBuildDirectory);

  return { started: yield* start(instance), stopped };
});

const tailOutput = (instance: Instance, tailOptions: Array<string>) =>
  runAttached(["tail", ...tailOptions, outputPathOf(instance)]);

export const printLatestOutput = (instance: Instance, lineCount: number) =>
  tailOutput(instance, ["-n", `${lineCount}`]);

// Prints the latest lines, and then each new one as it is written.
export const followOutput = (instance: Instance, lineCount: number) =>
  tailOutput(instance, ["-n", `${lineCount}`, "-F"]);
