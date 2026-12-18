import * as Daemon from "@bevuk-template/daemon/Daemon";
import { Effect, FileSystem, Option, Schedule, Schema, String } from "effect";

import * as StartRecord from "./Instance/StartRecord.ts";
import { attached, isAlive } from "./process.ts";
import * as Program from "./Program.ts";

// A deployment of the program, whose daemon runs in the background from the
// build last deployed to it.

// What an instance keeps in its directory, beside its build and its start
// record.
const logName = "output.log";
const dataName = "data";

// How long a daemon that was started may take to answer, and how often it
// is asked.
const startTimeout = "30 seconds";
const startPollInterval = "100 millis";

export interface Instance {
  // Where it keeps its build, its start record, its log and its data.
  readonly directory: string;
  // Where its daemon listens.
  readonly address: typeof Daemon.Address.Type;
}

const bundleOf = ({ directory }: Instance) =>
  `${directory}/${Program.bundleName}`;

const logOf = ({ directory }: Instance) => `${directory}/${logName}`;

// The instance could not be started. The message says why.
class StartFailure extends Schema.TaggedError<
  StartFailure,
  { readonly brand: unique symbol }
>()("StartFailure", { message: Schema.String }) {}

// Where its daemon was started, or else where it would be.
const addressInUse = (instance: Instance) =>
  Effect.map(
    StartRecord.read(instance.directory),
    Option.match({
      onNone: () => instance.address,
      onSome: ({ address }) => address,
    })
  );

// What the instance's daemon runs. Fails with `NotRunning` when it does not
// run.
export const status = (instance: Instance) =>
  Effect.flatMap(addressInUse(instance), Daemon.status);

// Stops the instance's daemon, and gives what it ran, or nothing when it did
// not run.
export const stop = Effect.fn("Instance.stop")(function* (instance: Instance) {
  const stopped = yield* Daemon.stop(yield* addressInUse(instance)).pipe(
    Effect.asSome,
    Effect.catchTag("NotRunning", () => Effect.succeedNone)
  );

  yield* StartRecord.remove(instance.directory);

  return stopped;
});

// How much the instance has printed, in bytes.
const logSize = Effect.fn("Instance.logSize")(function* (instance: Instance) {
  const files = yield* FileSystem.FileSystem;

  return yield* files.stat(logOf(instance)).pipe(
    Effect.map((info) => Number(info.size)),
    Effect.orElseSucceed(() => 0)
  );
});

// Starts the daemon in the background, records it, and gives its process id.
const launchRecorded = Effect.fn("Instance.launchRecorded")(function* (
  instance: Instance
) {
  const { address, directory } = instance;
  const files = yield* FileSystem.FileSystem;

  yield* files.makeDirectory(directory, { recursive: true });

  const pid = yield* Program.serve(bundleOf(instance), {
    address,
    dataDir: `${directory}/${dataName}`,
    log: logOf(instance),
  });

  yield* StartRecord.write(directory, { address, pid });

  return pid;
});

// The status of the process, or nothing while it does not answer.
const answerOf = (instance: Instance, pid: number) =>
  Daemon.status(instance.address).pipe(
    Effect.map((answered) =>
      Option.liftPredicate(answered, () => answered.pid === pid)
    ),
    Effect.catchTags({
      NoAnswer: () => Effect.succeedNone,
      NotRunning: () => Effect.succeedNone,
      RpcClientError: () => Effect.succeedNone,
    })
  );

// The status of the process, once it answers, or nothing when it ends first.
// Fails when it neither answers nor ends in `startTimeout`.
const firstAnswerOf = (instance: Instance, pid: number) =>
  Effect.all({ alive: isAlive(pid), answer: answerOf(instance, pid) }).pipe(
    Effect.repeat({
      schedule: Schedule.spaced(startPollInterval),
      until: ({ alive, answer }) => Option.isSome(answer) || !alive,
    }),
    Effect.map(({ answer }) => answer),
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

// Fails with what an instance that ended before it answered logged after
// its log was `logSizeBefore` bytes, and drops its start record.
const endedEarly = Effect.fn("Instance.endedEarly")(function* (
  instance: Instance,
  logSizeBefore: number
) {
  const files = yield* FileSystem.FileSystem;
  const logContents = yield* files.readFile(logOf(instance));

  yield* StartRecord.remove(instance.directory);

  return yield* new StartFailure({
    message: `exited before it was ready. Its output:\n${String.trim(new TextDecoder().decode(logContents.subarray(logSizeBefore)))}`,
  });
});

// Starts the instance in the background, and waits until the process it
// started answers, or ends. A daemon that already answers there is left as
// it is. Fails when no build has been deployed to it.
export const start = Effect.fn("Instance.start")(function* (
  instance: Instance
) {
  const running = yield* status(instance).pipe(
    Effect.asSome,
    Effect.catchTag("NotRunning", () => Effect.succeedNone)
  );

  if (Option.isSome(running)) {
    return { ...running.value, wasRunning: true };
  }

  const files = yield* FileSystem.FileSystem;

  if (!(yield* files.exists(bundleOf(instance)))) {
    return yield* new StartFailure({
      message: "nothing has been deployed yet; run deploy first",
    });
  }

  const logSizeBefore = yield* logSize(instance);
  const pid = yield* launchRecorded(instance);
  const answer = yield* firstAnswerOf(instance, pid);

  if (Option.isNone(answer)) {
    return yield* endedEarly(instance, logSizeBefore);
  }

  return { ...answer.value, wasRunning: false };
});

// Builds the source as it is, stops the instance, puts the build where the
// instance runs it from, and starts it again. Gives what was stopped, when
// it ran, and what was started.
export const deploy = Effect.fn("Instance.deploy")(function* (
  instance: Instance
) {
  const files = yield* FileSystem.FileSystem;
  const built = yield* Program.build();
  const stopped = yield* stop(instance);

  yield* files.makeDirectory(instance.directory, { recursive: true });
  yield* files.copyFile(built, bundleOf(instance));

  return { started: yield* start(instance), stopped };
});

// Prints the latest lines the instance has printed on this terminal, and,
// to follow it, each line after them as it is written.
export const logs = (
  instance: Instance,
  { follow, lines }: { readonly follow: boolean; readonly lines: number }
) =>
  attached([
    "tail",
    "-n",
    `${lines}`,
    ...(follow ? ["-F"] : []),
    logOf(instance),
  ]);
