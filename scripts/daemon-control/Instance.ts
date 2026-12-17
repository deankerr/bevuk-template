import { Effect, FileSystem, Option, Schedule, Schema, String } from "effect";

import * as StartRecord from "./Instance/StartRecord.ts";
import { attached, isAlive } from "./process.ts";
import * as Program from "./Program.ts";

// A deployment of the program, whose daemon runs in the background from the
// build last deployed to it.

export interface Instance {
  // Where it keeps its build, its start record and its log.
  readonly directory: string;
  readonly settings: typeof Program.Settings.Type;
}

const bundleOf = ({ directory }: Instance) =>
  `${directory}/${Program.bundleName}`;

const logOf = ({ directory }: Instance) => `${directory}/output.log`;

// The instance could not be started. The message says why.
class StartFailure extends Schema.TaggedError<
  StartFailure,
  { readonly brand: unique symbol }
>()("StartFailure", { message: Schema.String }) {}

// The settings its daemon was started with, or else those it would be.
const settingsInUse = (
  instance: Instance,
  record: Effect.Success<ReturnType<typeof StartRecord.read>>
) =>
  Option.match(record, {
    onNone: () => instance.settings,
    onSome: ({ settings }) => settings,
  });

// What answers where the instance runs, and whether that is the process its
// start record names. Fails with `ProcessFailure` when nothing does.
export const status = Effect.fn("Instance.status")(function* (
  instance: Instance
) {
  const record = yield* StartRecord.read(instance.directory);

  const { pid, version } = yield* Program.status(
    bundleOf(instance),
    settingsInUse(instance, record)
  );

  return {
    isRecorded: Option.exists(record, (started) => started.pid === pid),
    pid,
    version,
  };
});

// Gives what the program said of stopping. Nothing to stop is no failure.
export const stop = Effect.fn("Instance.stop")(function* (instance: Instance) {
  const record = yield* StartRecord.read(instance.directory);

  const said = yield* Program.stop(
    bundleOf(instance),
    settingsInUse(instance, record)
  );

  yield* StartRecord.remove(instance.directory);

  return said;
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
  const { directory, settings } = instance;
  const files = yield* FileSystem.FileSystem;

  yield* files.makeDirectory(directory, { recursive: true });

  const pid = yield* Program.serve(
    bundleOf(instance),
    settings,
    logOf(instance)
  );

  yield* StartRecord.write(directory, { pid, settings });

  return pid;
});

// The status of the process, or nothing while it does not answer.
const answerOf = (instance: Instance, pid: number) =>
  Program.status(bundleOf(instance), instance.settings).pipe(
    Effect.map((answered) =>
      Option.liftPredicate(answered, () => answered.pid === pid)
    ),
    Effect.catchTag("ProcessFailure", () => Effect.succeedNone)
  );

// The status of the process, once it answers, or nothing when it ends first.
// Fails when it neither answers nor ends in 30 seconds.
const firstAnswerOf = (instance: Instance, pid: number) =>
  Effect.all({ alive: isAlive(pid), answer: answerOf(instance, pid) }).pipe(
    Effect.repeat({
      schedule: Schedule.spaced("100 millis"),
      until: ({ alive, answer }) => Option.isSome(answer) || !alive,
    }),
    Effect.map(({ answer }) => answer),
    Effect.timeoutOrElse({
      duration: "30 seconds",
      orElse: () =>
        Effect.fail(
          new StartFailure({
            message: `started process ${pid}, which has not answered in 30 seconds. See its logs.`,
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
    message: `ended before it answered. It printed:\n${String.trim(new TextDecoder().decode(logContents.subarray(logSizeBefore)))}`,
  });
});

// Starts the instance in the background, and waits until the process it
// started answers, or ends. One that already runs is left as it is.
export const start = Effect.fn("Instance.start")(function* (
  instance: Instance
) {
  const running = yield* status(instance).pipe(
    Effect.asSome,
    Effect.catchTag("ProcessFailure", () => Effect.succeedNone)
  );

  if (Option.isSome(running)) {
    const { isRecorded, pid, version } = running.value;

    if (!isRecorded) {
      return yield* new StartFailure({
        message: `a process daemon-control did not start answers there, ${Program.formatStatus(running.value)}`,
      });
    }

    return { pid, version, wasRunning: true };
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
// instance runs it from, and starts it again. Gives what was said of
// stopping, where there was a build to stop, and what was started.
export const deploy = Effect.fn("Instance.deploy")(function* (
  instance: Instance
) {
  const files = yield* FileSystem.FileSystem;
  const built = yield* Program.build();
  const bundle = bundleOf(instance);

  // The build it replaces stops it, so that a change to how a daemon is
  // stopped takes effect from the next deploy.
  const stopped = (yield* files.exists(bundle))
    ? Option.some(yield* stop(instance))
    : Option.none();

  yield* files.makeDirectory(instance.directory, { recursive: true });
  yield* files.copyFile(built, bundle);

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
