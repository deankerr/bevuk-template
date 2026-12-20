#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { formatDaemonStatus } from "@template/daemon/daemon-protocol";
import { Array, Console, Effect, Option, Record, Struct } from "effect";
import { Argument, CliError, Command, Flag } from "effect/cli";

import { instanceAddresses } from "../daemon-control.config.ts";
import * as Instance from "./Instance.ts";

const instancesDirectory = ".daemon-control";

const defaultOutputLineCount = 40;

type InstanceName = keyof typeof instanceAddresses;

const instanceNames = Record.keys(instanceAddresses);

const makeInstance = (instanceName: InstanceName): Instance.Instance => ({
  address: Struct.get(instanceAddresses, instanceName),
  directory: `${instancesDirectory}/${instanceName}`,
});

const printAbout = (instanceName: InstanceName, text: string) =>
  Console.log(`${instanceName}: ${text}`);

const printStarted = (
  instanceName: InstanceName,
  started: Effect.Success<ReturnType<typeof Instance.start>>
) =>
  printAbout(
    instanceName,
    `${started.wasRunning ? "already running" : "started"} ${formatDaemonStatus(started)}`
  );

const printStopped = (
  instanceName: InstanceName,
  stopped: Effect.Success<ReturnType<typeof Instance.stop>>
) =>
  printAbout(
    instanceName,
    Option.match(stopped, {
      onNone: () => "not running, nothing to stop",
      onSome: (daemonStatus) => `stopped ${formatDaemonStatus(daemonStatus)}`,
    })
  );

// Shows a failure as its message alone, after the name of the instance.
const failAbout = (instanceName: InstanceName) => (error: Error) =>
  Effect.fail(
    new CliError.UserError({
      cause: error,
      userMessage: `${instanceName}: ${error.message}`,
    })
  );

const instanceArgument = Argument.Literals("instance", instanceNames).pipe(
  Argument.withDescription(
    `Name of the instance: ${Array.join(instanceNames, ", ")}`
  )
);

const describeRunning = (instanceName: InstanceName) =>
  Instance.readStatus(makeInstance(instanceName)).pipe(
    Effect.map((daemonStatus) => `running ${formatDaemonStatus(daemonStatus)}`),
    Effect.catchTags({
      NoAnswer: (error) => Effect.succeed(error.message),
      NotRunning: () => Effect.succeed("not running"),
      RpcClientError: (error) => Effect.succeed(error.message),
    })
  );

const statusCommand = Command.make(
  "status",
  { instance: Argument.optional(instanceArgument) },
  ({ instance }) =>
    Effect.forEach(
      Option.match(instance, {
        onNone: () => instanceNames,
        onSome: Array.of,
      }),
      (instanceName) =>
        Effect.flatMap(describeRunning(instanceName), (text) =>
          printAbout(instanceName, text)
        ),
      { discard: true }
    )
).pipe(
  Command.withDescription(
    "Show which build each instance is running, or just one"
  )
);

const startCommand = Command.make(
  "start",
  { instance: instanceArgument },
  ({ instance: instanceName }) =>
    Instance.start(makeInstance(instanceName)).pipe(
      Effect.flatMap((started) => printStarted(instanceName, started)),
      Effect.catchTags({
        NoAnswer: failAbout(instanceName),
        RpcClientError: failAbout(instanceName),
        StartFailure: failAbout(instanceName),
      })
    )
).pipe(Command.withDescription("Start an instance in the background"));

const stopCommand = Command.make(
  "stop",
  { instance: instanceArgument },
  ({ instance: instanceName }) =>
    Instance.stop(makeInstance(instanceName)).pipe(
      Effect.flatMap((stopped) => printStopped(instanceName, stopped)),
      Effect.catchTags({
        NoAnswer: failAbout(instanceName),
        RpcClientError: failAbout(instanceName),
        StillRunning: failAbout(instanceName),
      })
    )
).pipe(Command.withDescription("Stop an instance"));

const logsCommand = Command.make(
  "logs",
  {
    follow: Flag.Boolean("follow").pipe(
      Flag.withAlias("f"),
      Flag.withDescription("Keep printing new lines as they are written"),
      Flag.withDefault(false)
    ),
    instance: instanceArgument,
    lines: Flag.Int("lines").pipe(
      Flag.withAlias("n"),
      Flag.withDescription(
        `Number of most recent lines to print (default: ${defaultOutputLineCount})`
      ),
      Flag.withDefault(defaultOutputLineCount)
    ),
  },
  ({ follow, instance: instanceName, lines }) => {
    const printOutput = follow
      ? Instance.followOutput
      : Instance.printLatestOutput;

    return printOutput(makeInstance(instanceName), lines).pipe(
      Effect.catchTag("ProcessFailure", failAbout(instanceName))
    );
  }
).pipe(Command.withDescription("Print an instance's log output"));

const deployCommand = Command.make(
  "deploy",
  { instance: instanceArgument },
  ({ instance: instanceName }) =>
    Instance.deploy(makeInstance(instanceName)).pipe(
      Effect.tap(({ stopped }) => printStopped(instanceName, stopped)),
      Effect.flatMap(({ started }) => printStarted(instanceName, started)),
      Effect.catchTags({
        NoAnswer: failAbout(instanceName),
        ProcessFailure: failAbout(instanceName),
        RpcClientError: failAbout(instanceName),
        StartFailure: failAbout(instanceName),
        StillRunning: failAbout(instanceName),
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
    Command.withSubcommands([
      statusCommand,
      startCommand,
      stopCommand,
      logsCommand,
      deployCommand,
    ]),
    Command.run({ version: "0.0.0" }),
    Effect.provide(BunServices.layer)
  )
);
