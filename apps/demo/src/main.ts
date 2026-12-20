#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { counterCommand } from "@template/counter/counter-cli";
import { counterHandlersLayer } from "@template/counter/counter-handlers";
import { counterRpcs } from "@template/counter/counter-protocol";
import { CounterClient } from "@template/counter/CounterClient";
import {
  daemonAddressFlags,
  makeDaemonCommands,
  resolveDaemonAddress,
} from "@template/daemon/daemon-cli";
import {
  formatDaemonClientError,
  makeDaemonProtocol,
} from "@template/daemon/daemon-client";
import { BuildId } from "@template/daemon/daemon-protocol";
import {
  daemonConsoleLogger,
  serveDaemon,
} from "@template/daemon/daemon-server";
import { Console, Effect, Layer } from "effect";
import { Command, Flag } from "effect/cli";
import { KeyValueStore } from "effect/persistence";

// The program, put together from its packages: what `serve` serves and
// where that keeps its data, and the commands that ask it.
// `scripts/daemon-control/program.ts` mirrors how it is built and served,
// for deployed instances.

// `build.ts` writes the value into the bundle. Run from source, there is
// none.
const buildId = BuildId.make(
  // oxlint-disable-next-line effecttsgo/process-env -- Bun replaces only this exact expression.
  process.env.BUILD_ID ?? "dev"
);

const defaultDataDirectory = ".data";

const demoCommand = Command.make("demo").pipe(
  Command.withDescription("Named counters, kept by a background daemon"),
  Command.withSharedFlags(daemonAddressFlags)
);

// Where the daemon is, by the flags.
const daemonAddress = Effect.gen(function* () {
  return yield* resolveDaemonAddress(yield* demoCommand);
});

const serveCommand = Command.make(
  "serve",
  {
    dataDirectory: Flag.String("data-dir").pipe(
      Flag.withDescription(
        `Directory where the daemon stores its data (default: ${defaultDataDirectory})`
      ),
      Flag.withDefault(defaultDataDirectory)
    ),
  },
  ({ dataDirectory }) =>
    Effect.gen(function* () {
      yield* serveDaemon({
        address: yield* daemonAddress,
        buildId,
        handlers: counterHandlersLayer.pipe(
          Layer.provide(
            KeyValueStore.layerFileSystem(`${dataDirectory}/counter`)
          )
        ),
        rpcs: counterRpcs,
      });
    }).pipe(Effect.provide(daemonConsoleLogger))
).pipe(Command.withDescription("Run the daemon in the foreground"));

const connectedCounterCommand = counterCommand.pipe(
  Command.provide(
    Layer.unwrap(
      Effect.map(daemonAddress, (address) =>
        CounterClient.layer.pipe(Layer.provide(makeDaemonProtocol(address)))
      )
    )
  )
);

// Prints the message, and has the program end with code 1.
const reportFailure = (message: string) =>
  Console.error(message).pipe(
    Effect.andThen(Effect.sync(() => (process.exitCode = 1)))
  );

BunRuntime.runMain(
  demoCommand.pipe(
    Command.withSubcommands([
      serveCommand,
      ...makeDaemonCommands(daemonAddress),
      connectedCounterCommand,
    ]),
    Command.run({ version: buildId }),
    Effect.catchTags({
      ListenFailure: (error) =>
        reportFailure(`Could not start the daemon: ${error.message}`),
      NoAnswer: (error) => reportFailure(error.message),
      NotRunning: (error) => reportFailure(error.message),
      RpcClientError: (error) =>
        reportFailure(
          `Could not reach the daemon: ${formatDaemonClientError(error)}`
        ),
      StillRunning: (error) => reportFailure(error.message),
      StoreFailure: (error) =>
        reportFailure(
          `The daemon could not read or write its data: ${error.message}`
        ),
    }),
    Effect.provide(BunServices.layer)
  )
);
