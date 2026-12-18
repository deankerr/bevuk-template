#!/usr/bin/env bun
import * as Daemon from "@bevuk-template/daemon/Daemon";
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Array, Console, Effect, Option, Record, Struct } from "effect";
import { Argument, CliError, Command, Flag } from "effect/cli";

import { instances } from "../../daemon-control.config.ts";
import * as Instance from "./Instance.ts";

// Deploys the instances `daemon-control.config.ts` lists, and runs each one's
// daemon in the background.

// Where every instance has its directory.
const root = ".daemon-control";

const defaultLogLines = 40;

type Name = keyof typeof instances;

const names = Record.keys(instances);

const instanceNamed = (name: Name): Instance.Instance => ({
  address: Struct.get(instances, name),
  directory: `${root}/${name}`,
});

const say = (name: Name, text: string) => Console.log(`${name}: ${text}`);

const sayStarted = (
  name: Name,
  started: Effect.Success<ReturnType<typeof Instance.start>>
) =>
  say(
    name,
    `${started.wasRunning ? "already running" : "started"} ${Daemon.formatStatus(started)}`
  );

const sayStopped = (
  name: Name,
  stopped: Effect.Success<ReturnType<typeof Instance.stop>>
) =>
  say(
    name,
    Option.match(stopped, {
      onNone: () => "not running, nothing to stop",
      onSome: (status) => `stopped ${Daemon.formatStatus(status)}`,
    })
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
  Argument.withDescription(`Name of the instance: ${Array.join(names, ", ")}`)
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
          Effect.map((status) => `running ${Daemon.formatStatus(status)}`),
          Effect.catchTags({
            NoAnswer: (error) => Effect.succeed(error.message),
            NotRunning: () => Effect.succeed("not running"),
            RpcClientError: (error) => Effect.succeed(error.message),
          }),
          Effect.flatMap((text) => say(name, text))
        ),
      { discard: true }
    )
).pipe(
  Command.withDescription(
    "Show which build each instance is running, or just one"
  )
);

const start = Command.make("start", { instance }, ({ instance: name }) =>
  Instance.start(instanceNamed(name)).pipe(
    Effect.flatMap((started) => sayStarted(name, started)),
    Effect.catchTags({
      NoAnswer: failAs(name),
      RpcClientError: failAs(name),
      StartFailure: failAs(name),
    })
  )
).pipe(Command.withDescription("Start an instance in the background"));

const stop = Command.make("stop", { instance }, ({ instance: name }) =>
  Instance.stop(instanceNamed(name)).pipe(
    Effect.flatMap((stopped) => sayStopped(name, stopped)),
    Effect.catchTags({
      NoAnswer: failAs(name),
      RpcClientError: failAs(name),
      StillRunning: failAs(name),
    })
  )
).pipe(Command.withDescription("Stop an instance"));

const logs = Command.make(
  "logs",
  {
    follow: Flag.Boolean("follow").pipe(
      Flag.withAlias("f"),
      Flag.withDescription("Keep printing new lines as they are written"),
      Flag.withDefault(false)
    ),
    instance,
    lines: Flag.Int("lines").pipe(
      Flag.withAlias("n"),
      Flag.withDescription(
        `Number of most recent lines to print (default: ${defaultLogLines})`
      ),
      Flag.withDefault(defaultLogLines)
    ),
  },
  ({ follow, instance: name, lines }) =>
    Instance.logs(instanceNamed(name), { follow, lines }).pipe(
      Effect.catchTag("ProcessFailure", failAs(name))
    )
).pipe(Command.withDescription("Print an instance's log output"));

const deploy = Command.make("deploy", { instance }, ({ instance: name }) =>
  Instance.deploy(instanceNamed(name)).pipe(
    Effect.tap(({ stopped }) => sayStopped(name, stopped)),
    Effect.flatMap(({ started }) => sayStarted(name, started)),
    Effect.catchTags({
      NoAnswer: failAs(name),
      ProcessFailure: failAs(name),
      RpcClientError: failAs(name),
      StartFailure: failAs(name),
      StillRunning: failAs(name),
    })
  )
).pipe(
  Command.withDescription(
    "Check and build the current source, then restart the instance on the new build"
  )
);

BunRuntime.runMain(
  Command.make("daemon-control").pipe(
    Command.withDescription(
      "Deploy and run the program's instances on this machine"
    ),
    Command.withSubcommands([status, start, stop, logs, deploy]),
    Command.run({ version: "0.0.0" }),
    Effect.provide(BunServices.layer)
  )
);
