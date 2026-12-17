#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import {
  Array,
  Console,
  Effect,
  FileSystem,
  Option,
  Record,
  Schedule,
  Schema,
  String,
  Struct,
} from "effect";
import { Argument, Command, Flag } from "effect/cli";

import { instances } from "./config.ts";
import { attached, failed, launch, output } from "./process.ts";
import * as Program from "./Program.ts";

// Deploys the instances `config.ts` lists, and runs each one's daemon in the
// background from the build last deployed to it.

type Name = keyof typeof instances;

const names = Record.keys(instances);

// What an instance was started with, kept while it may run, so that
// stopping and asking it reach that daemon whatever `config.ts` now says.
const StartRecord = Schema.fromJsonString(
  Schema.Struct({ pid: Schema.Int, settings: Program.Settings })
);

// Where an instance keeps its build, its start record and its log.
const instanceNamed = (name: Name) => {
  const directory = `.daemon-control/${name}`;

  return {
    bundle: `${directory}/${Program.bundleName}`,
    directory,
    log: `${directory}/output.log`,
    name,
    record: `${directory}/start.json`,
    settings: Struct.get(instances, name),
  };
};

type Instance = ReturnType<typeof instanceNamed>;

const say = (instance: Instance, text: string) =>
  Console.log(`${instance.name}: ${text}`);

const recordOf = Effect.fn("recordOf")(function* (instance: Instance) {
  const files = yield* FileSystem.FileSystem;

  return yield* files
    .readFileString(instance.record)
    .pipe(Effect.flatMap(Schema.decodeEffect(StartRecord)), Effect.option);
});

// The settings the instance was started with, or else those it would be.
const settingsOf = (instance: Instance) =>
  Effect.map(
    recordOf(instance),
    Option.match({
      onNone: () => instance.settings,
      onSome: (record) => record.settings,
    })
  );

const status = (instance: Instance) =>
  Effect.flatMap(settingsOf(instance), (settings) =>
    output(Program.status(instance.bundle, settings))
  );

const stop = Effect.fn("stop")(function* (instance: Instance) {
  const files = yield* FileSystem.FileSystem;
  const settings = yield* settingsOf(instance);

  yield* say(instance, yield* output(Program.stop(instance.bundle, settings)));
  yield* files.remove(instance.record, { force: true });
});

// Signal 0 delivers nothing, and fails when there is no such process.
const isAlive = (pid: number) =>
  Effect.try(() => process.kill(pid, 0)).pipe(Effect.isSuccess);

// Whether the process that printed a status line is the one the start
// record names.
const isRecordedProcess = (
  record: Option.Option<typeof StartRecord.Type>,
  statusLine: string
) =>
  Option.exists(record, (it) =>
    Option.contains(Program.pidOf(statusLine), it.pid)
  );

// What starting an instance that already answers comes to: nothing to do
// when daemon-control started it, and a failure when some other process is
// in its place.
const alreadyAnswered = Effect.fn("alreadyAnswered")(function* (
  instance: Instance,
  statusLine: string
) {
  if (isRecordedProcess(yield* recordOf(instance), statusLine)) {
    return yield* say(instance, `already running, ${statusLine}`);
  }

  return yield* failed(
    `${instance.name}: a process daemon-control did not start answers there, ${statusLine}`
  );
});

// How much the instance has printed, in bytes.
const logSize = Effect.fn("logSize")(function* (instance: Instance) {
  const files = yield* FileSystem.FileSystem;

  return yield* files.stat(instance.log).pipe(
    Effect.map((info) => Number(info.size)),
    Effect.orElseSucceed(() => 0)
  );
});

// Starts the instance's daemon in the background, records it, and gives
// its process id.
const launchRecorded = Effect.fn("launchRecorded")(function* (
  instance: Instance
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.makeDirectory(instance.directory, { recursive: true });

  const pid = yield* launch(
    Program.serve(instance.bundle, instance.settings),
    instance.log
  );

  yield* files.writeFileString(
    instance.record,
    yield* Schema.encodeEffect(StartRecord)({
      pid,
      settings: instance.settings,
    })
  );

  return pid;
});

// The status line of the process, once it answers, or nothing when it ends
// first. Fails when it neither answers nor ends in 30 seconds.
const answerFrom = (instance: Instance, pid: number) => {
  const ours = (statusLine: string) =>
    Option.contains(Program.pidOf(statusLine), pid);

  return Effect.all({
    alive: isAlive(pid),
    answered: Effect.option(
      output(Program.status(instance.bundle, instance.settings))
    ),
  }).pipe(
    Effect.repeat({
      schedule: Schedule.spaced("100 millis"),
      until: ({ alive, answered }) => Option.exists(answered, ours) || !alive,
    }),
    Effect.map(({ answered }) => Option.filter(answered, ours)),
    Effect.timeoutOrElse({
      duration: "30 seconds",
      orElse: () =>
        failed(
          `${instance.name}: started process ${pid}, which has not answered in 30 seconds. See its logs.`
        ),
    })
  );
};

// Fails with what an instance that ended before it answered logged after
// its log was `logSizeBefore` bytes, and drops its start record.
const endedEarly = Effect.fn("endedEarly")(function* (
  instance: Instance,
  logSizeBefore: number
) {
  const files = yield* FileSystem.FileSystem;
  const logContents = yield* files.readFile(instance.log);

  yield* files.remove(instance.record, { force: true });

  return yield* failed(
    `${instance.name}: ended before it answered. It printed:\n${String.trim(new TextDecoder().decode(logContents.subarray(logSizeBefore)))}`
  );
});

// Starts the instance in the background, and waits until the process it
// started answers, or ends.
const start = Effect.fn("start")(function* (instance: Instance) {
  const answering = yield* Effect.option(status(instance));

  if (Option.isSome(answering)) {
    return yield* alreadyAnswered(instance, answering.value);
  }

  const logSizeBefore = yield* logSize(instance);
  const pid = yield* launchRecorded(instance);
  const answer = yield* answerFrom(instance, pid);

  if (Option.isNone(answer)) {
    return yield* endedEarly(instance, logSizeBefore);
  }

  yield* say(instance, `started, ${answer.value}`);
});

// Builds the source as it is, stops the instance, puts the build where the
// instance runs it from, and starts it again.
const deploy = Effect.fn("deploy")(function* (instance: Instance) {
  const files = yield* FileSystem.FileSystem;
  const builtAt = yield* output(["date", "-u", "+%Y%m%d-%H%M%S"]);
  const commit = yield* output(["git", "rev-parse", "--short", "HEAD"]);
  const changes = yield* output(["git", "status", "--porcelain"]);
  const dirty = String.isEmpty(changes) ? "" : "-dirty";
  const version = `${builtAt}-${commit}${dirty}`;

  yield* Console.log(`building ${version}`);
  yield* attached(Program.build.run, {
    cwd: Program.build.directory,
    env: Program.build.env(version),
  });

  // The build it replaces stops it, so that a change to how a daemon is
  // stopped takes effect from the next deploy.
  if (yield* files.exists(instance.bundle)) {
    yield* stop(instance);
  }

  yield* files.makeDirectory(instance.directory, { recursive: true });
  yield* files.copyFile(Program.build.output, instance.bundle);
  yield* start(instance);
});

const instanceName = Argument.Literals("instance", names).pipe(
  Argument.withDescription(`One of: ${Array.join(names, ", ")}`)
);

// A command's handler, from what it does to the instance it names.
const byName =
  <E, R>(operation: (instance: Instance) => Effect.Effect<unknown, E, R>) =>
  (input: { readonly instance: Name }) =>
    operation(instanceNamed(input.instance));

const statusCommand = Command.make(
  "status",
  { instance: Argument.optional(instanceName) },
  (input) =>
    Effect.forEach(
      Option.match(input.instance, {
        onNone: () => names,
        onSome: (name) => [name],
      }),
      Effect.fn(function* (name) {
        const instance = instanceNamed(name);
        const record = yield* recordOf(instance);

        const printed = yield* status(instance).pipe(
          Effect.catchTag("UserError", (error) => Effect.succeed(error.message))
        );

        const stranger =
          Option.isSome(Program.pidOf(printed)) &&
          !isRecordedProcess(record, printed);

        yield* say(
          instance,
          stranger
            ? `${printed}, not a process daemon-control started`
            : printed
        );
      }),
      { discard: true }
    )
).pipe(Command.withDescription("Says what each instance, or one, is running"));

const logs = Command.make(
  "logs",
  {
    follow: Flag.Boolean("follow").pipe(
      Flag.withAlias("f"),
      Flag.withDescription("Print each line as it is written"),
      Flag.withDefault(false)
    ),
    instance: instanceName,
    lines: Flag.Int("lines").pipe(
      Flag.withAlias("n"),
      Flag.withDescription("How many of the latest lines to print"),
      Flag.withDefault(40)
    ),
  },
  (input) =>
    attached([
      "tail",
      "-n",
      `${input.lines}`,
      ...(input.follow ? ["-F"] : []),
      instanceNamed(input.instance).log,
    ])
).pipe(Command.withDescription("Prints what an instance has printed"));

const command = Command.make("daemon-control").pipe(
  Command.withDescription("Deploys and runs the instances on this machine"),
  Command.withSubcommands([
    statusCommand,
    Command.make("start", { instance: instanceName }, byName(start)).pipe(
      Command.withDescription("Starts an instance in the background")
    ),
    Command.make("stop", { instance: instanceName }, byName(stop)).pipe(
      Command.withDescription("Stops an instance")
    ),
    logs,
    Command.make("deploy", { instance: instanceName }, byName(deploy)).pipe(
      Command.withDescription(
        "Checks and builds the source, then replaces what the instance runs"
      )
    ),
  ])
);

BunRuntime.runMain(
  command.pipe(
    Command.run({ version: "0.0.0" }),
    Effect.provide(BunServices.layer)
  )
);
