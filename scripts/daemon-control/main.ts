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
import * as Program from "./program.ts";

// Deploys the daemons `config.ts` lists, and runs each in the background
// from the build last deployed to it.

type Name = keyof typeof instances;

const names = Record.keys(instances);

// What an instance was started with, kept while it may run, so that
// stopping and asking it reach that daemon whatever `config.ts` now says.
const Started = Schema.fromJsonString(
  Schema.Struct({ flags: Program.Flags, pid: Schema.Int })
);

// Where an instance keeps its build, its record and what it prints.
const instance = (name: Name) => {
  const directory = `.daemons/${name}`;

  return {
    bundle: `${directory}/daemon.js`,
    directory,
    flags: Struct.get(instances, name),
    name,
    output: `${directory}/output.log`,
    record: `${directory}/instance.json`,
  };
};

type Instance = ReturnType<typeof instance>;

const say = (target: Instance, text: string) =>
  Console.log(`${target.name}: ${text}`);

const started = Effect.fn("started")(function* (target: Instance) {
  const files = yield* FileSystem.FileSystem;

  return yield* files
    .readFileString(target.record)
    .pipe(Effect.flatMap(Schema.decodeEffect(Started)), Effect.option);
});

// The flags the instance was started with, or else those it would be.
const flagsOf = (target: Instance) =>
  Effect.map(
    started(target),
    Option.match({
      onNone: () => target.flags,
      onSome: (record) => record.flags,
    })
  );

const status = (target: Instance) =>
  Effect.flatMap(flagsOf(target), (flags) =>
    output(Program.status(target.bundle, flags))
  );

const stop = Effect.fn("stop")(function* (target: Instance) {
  const files = yield* FileSystem.FileSystem;
  const flags = yield* flagsOf(target);

  yield* say(target, yield* output(Program.stop(target.bundle, flags)));
  yield* files.remove(target.record, { force: true });
});

// Signal 0 delivers nothing, and fails when there is no such process.
const isAlive = (pid: number) =>
  Effect.try(() => process.kill(pid, 0)).pipe(Effect.isSuccess);

// Whether the process that printed a status line is the one the record
// says daemon-control started.
const startedBy = (
  record: Option.Option<typeof Started.Type>,
  printed: string
) =>
  Option.exists(record, (it) =>
    Option.contains(Program.pidOf(printed), it.pid)
  );

// What starting an instance that already answers comes to: nothing to do
// when daemon-control started it, and a failure when some other process is
// in its place.
const alreadyAnswered = Effect.fn("alreadyAnswered")(function* (
  target: Instance,
  printed: string
) {
  if (startedBy(yield* started(target), printed)) {
    return yield* say(target, `already running, ${printed}`);
  }

  return yield* failed(
    `${target.name}: a process daemon-control did not start answers there, ${printed}`
  );
});

// How much the instance has printed, in bytes.
const outputSize = Effect.fn("outputSize")(function* (target: Instance) {
  const files = yield* FileSystem.FileSystem;

  return yield* files.stat(target.output).pipe(
    Effect.map((info) => Number(info.size)),
    Effect.orElseSucceed(() => 0)
  );
});

// Starts the instance's daemon in the background, records it, and gives
// its process id.
const launchRecorded = Effect.fn("launchRecorded")(function* (
  target: Instance
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.makeDirectory(target.directory, { recursive: true });

  const pid = yield* launch(
    Program.serve(target.bundle, target.flags),
    target.output
  );

  yield* files.writeFileString(
    target.record,
    yield* Schema.encodeEffect(Started)({ flags: target.flags, pid })
  );

  return pid;
});

// The status line of the process, once it answers, or nothing when it ends
// first. Fails when it neither answers nor ends in 30 seconds.
const answerFrom = (target: Instance, pid: number) => {
  const ours = (printed: string) =>
    Option.contains(Program.pidOf(printed), pid);

  return Effect.all({
    alive: isAlive(pid),
    answered: Effect.option(
      output(Program.status(target.bundle, target.flags))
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
          `${target.name}: started process ${pid}, which has not answered in 30 seconds. See its logs.`
        ),
    })
  );
};

// Fails with what an instance that ended before it answered printed since
// `printedBefore` bytes, and drops its record.
const endedEarly = Effect.fn("endedEarly")(function* (
  target: Instance,
  printedBefore: number
) {
  const files = yield* FileSystem.FileSystem;
  const printed = yield* files.readFile(target.output);

  yield* files.remove(target.record, { force: true });

  return yield* failed(
    `${target.name}: ended before it answered. It printed:\n${String.trim(new TextDecoder().decode(printed.subarray(printedBefore)))}`
  );
});

// Starts the instance in the background, and waits until the process it
// started answers, or ends.
const start = Effect.fn("start")(function* (target: Instance) {
  const running = yield* Effect.option(status(target));

  if (Option.isSome(running)) {
    return yield* alreadyAnswered(target, running.value);
  }

  const printedBefore = yield* outputSize(target);
  const pid = yield* launchRecorded(target);
  const answer = yield* answerFrom(target, pid);

  if (Option.isNone(answer)) {
    return yield* endedEarly(target, printedBefore);
  }

  yield* say(target, `started, ${answer.value}`);
});

// Builds the source as it is, stops the instance, puts the build where the
// instance runs it from, and starts it again.
const deploy = Effect.fn("deploy")(function* (target: Instance) {
  const files = yield* FileSystem.FileSystem;
  const built = yield* output(["date", "-u", "+%Y%m%d-%H%M%S"]);
  const commit = yield* output(["git", "rev-parse", "--short", "HEAD"]);
  const changes = yield* output(["git", "status", "--porcelain"]);
  const dirty = String.isEmpty(changes) ? "" : "-dirty";
  const version = `${built}-${commit}${dirty}`;

  yield* Console.log(`building ${version}`);
  yield* attached(Program.build.run, {
    cwd: Program.build.directory,
    env: { [Program.build.version]: version },
  });

  // The build it replaces stops it, so that a change to how a daemon is
  // stopped takes effect from the next deploy.
  if (yield* files.exists(target.bundle)) {
    yield* stop(target);
  }

  yield* files.makeDirectory(target.directory, { recursive: true });
  yield* files.copyFile(Program.build.output, target.bundle);
  yield* start(target);
});

const named = Argument.Literals("instance", names).pipe(
  Argument.withDescription(`One of: ${Array.join(names, ", ")}`)
);

const on =
  <E, R>(operation: (target: Instance) => Effect.Effect<unknown, E, R>) =>
  (input: { readonly instance: Name }) =>
    operation(instance(input.instance));

const statusCommand = Command.make(
  "status",
  { instance: Argument.optional(named) },
  (input) =>
    Effect.forEach(
      Option.match(input.instance, {
        onNone: () => names,
        onSome: (name) => [name],
      }),
      Effect.fn(function* (name) {
        const target = instance(name);
        const record = yield* started(target);

        const printed = yield* status(target).pipe(
          Effect.catchTag("UserError", (error) => Effect.succeed(error.message))
        );

        const stranger =
          Option.isSome(Program.pidOf(printed)) && !startedBy(record, printed);

        yield* say(
          target,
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
    instance: named,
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
      instance(input.instance).output,
    ])
).pipe(Command.withDescription("Prints what an instance has printed"));

const control = Command.make("daemon-control").pipe(
  Command.withDescription("Deploys and runs the daemons on this machine"),
  Command.withSubcommands([
    statusCommand,
    Command.make("start", { instance: named }, on(start)).pipe(
      Command.withDescription("Starts an instance in the background")
    ),
    Command.make("stop", { instance: named }, on(stop)).pipe(
      Command.withDescription("Stops an instance")
    ),
    logs,
    Command.make("deploy", { instance: named }, on(deploy)).pipe(
      Command.withDescription(
        "Checks and builds the source, then replaces what the instance runs"
      )
    ),
  ])
);

BunRuntime.runMain(
  control.pipe(
    Command.run({ version: "0.0.0" }),
    Effect.provide(BunServices.layer)
  )
);
