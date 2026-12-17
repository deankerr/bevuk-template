#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Array, Console, Effect, Option, Record, Struct } from "effect";
import { Argument, CliError, Command, Flag } from "effect/cli";

import { instances } from "./config.ts";
import * as Instance from "./Instance.ts";
import * as Program from "./Program.ts";

// Deploys the instances `config.ts` lists, and runs each one's daemon in the
// background.

type Name = keyof typeof instances;

const names = Record.keys(instances);

const instanceNamed = (name: Name): Instance.Instance => ({
  directory: `.daemon-control/${name}`,
  settings: Struct.get(instances, name),
});

const say = (name: Name, text: string) => Console.log(`${name}: ${text}`);

const sayStarted = (
  name: Name,
  started: Effect.Success<ReturnType<typeof Instance.start>>
) =>
  say(
    name,
    `${started.wasRunning ? "already running" : "started"}, ${Program.formatStatus(started)}`
  );

// Shows a failure as its message alone, after the name of the instance.
const failAs = (name: Name) => (error: Error) =>
  Effect.fail(
    new CliError.UserError({
      cause: error,
      userMessage: `${name}: ${error.message}`,
    })
  );

const instance = Argument.Literals("instance", names).pipe(
  Argument.withDescription(`One of: ${Array.join(names, ", ")}`)
);

const status = Command.make(
  "status",
  { instance: Argument.optional(instance) },
  (input) =>
    Effect.forEach(
      Option.match(input.instance, {
        onNone: () => names,
        onSome: (name) => [name],
      }),
      (name) =>
        Instance.status(instanceNamed(name)).pipe(
          Effect.map((running) =>
            running.isRecorded
              ? Program.formatStatus(running)
              : `${Program.formatStatus(running)}, not a process daemon-control started`
          ),
          Effect.catchTags({
            ProcessFailure: (error) => Effect.succeed(error.message),
            UnreadableStatus: (error) => Effect.succeed(error.message),
          }),
          Effect.flatMap((text) => say(name, text))
        ),
      { discard: true }
    )
).pipe(Command.withDescription("Says what each instance, or one, is running"));

const start = Command.make("start", { instance }, ({ instance: name }) =>
  Instance.start(instanceNamed(name)).pipe(
    Effect.flatMap((started) => sayStarted(name, started)),
    Effect.catchTags({
      StartFailure: failAs(name),
      UnreadableStatus: failAs(name),
    })
  )
).pipe(Command.withDescription("Starts an instance in the background"));

const stop = Command.make("stop", { instance }, ({ instance: name }) =>
  Instance.stop(instanceNamed(name)).pipe(
    Effect.flatMap((said) => say(name, said)),
    Effect.catchTag("ProcessFailure", failAs(name))
  )
).pipe(Command.withDescription("Stops an instance"));

const logs = Command.make(
  "logs",
  {
    follow: Flag.Boolean("follow").pipe(
      Flag.withAlias("f"),
      Flag.withDescription("Print each line as it is written"),
      Flag.withDefault(false)
    ),
    instance,
    lines: Flag.Int("lines").pipe(
      Flag.withAlias("n"),
      Flag.withDescription("How many of the latest lines to print"),
      Flag.withDefault(40)
    ),
  },
  ({ follow, instance: name, lines }) =>
    Instance.logs(instanceNamed(name), { follow, lines }).pipe(
      Effect.catchTag("ProcessFailure", failAs(name))
    )
).pipe(Command.withDescription("Prints what an instance has printed"));

const deploy = Command.make("deploy", { instance }, ({ instance: name }) =>
  Instance.deploy(instanceNamed(name)).pipe(
    Effect.tap(({ stopped }) =>
      Effect.forEach(Option.toArray(stopped), (said) => say(name, said))
    ),
    Effect.flatMap(({ started }) => sayStarted(name, started)),
    Effect.catchTags({
      ProcessFailure: failAs(name),
      StartFailure: failAs(name),
      UnreadableStatus: failAs(name),
    })
  )
).pipe(
  Command.withDescription(
    "Checks and builds the source, then replaces what the instance runs"
  )
);

BunRuntime.runMain(
  Command.make("daemon-control").pipe(
    Command.withDescription("Deploys and runs the instances on this machine"),
    Command.withSubcommands([status, start, stop, logs, deploy]),
    Command.run({ version: "0.0.0" }),
    Effect.provide(BunServices.layer)
  )
);
