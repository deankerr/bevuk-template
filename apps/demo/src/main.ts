#!/usr/bin/env bun
import * as Counter from "@bevuk-template/counter/Counter";
import * as CounterCli from "@bevuk-template/counter/CounterCli";
import * as CounterHandlers from "@bevuk-template/counter/CounterHandlers";
import * as Daemon from "@bevuk-template/daemon/Daemon";
import * as DaemonCli from "@bevuk-template/daemon/DaemonCli";
import * as DaemonServer from "@bevuk-template/daemon/DaemonServer";
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Console, Effect, Layer, Predicate } from "effect";
import { Command, Flag } from "effect/cli";
import { KeyValueStore } from "effect/persistence";

// The program, put together from its packages: what `serve` serves and
// where that keeps its data, and the commands that ask it.
// `scripts/daemon-control/Program.ts` mirrors how it is built and served,
// for deployed instances.

// `bun build --env 'BUILD_*'` writes the value into the bundle.
// oxlint-disable-next-line effecttsgo/process-env -- Bun replaces only this exact expression.
const buildId = process.env.BUILD_ID ?? "dev";

const defaultDataDir = ".data";

const demo = Command.make("demo").pipe(
  Command.withDescription("Named counters, kept by a background daemon"),
  Command.withSharedFlags(DaemonCli.addressFlags)
);

// Where the daemon is, by the flags.
const address = Effect.gen(function* () {
  return yield* DaemonCli.address(yield* demo);
});

const serve = Command.make(
  "serve",
  {
    dataDir: Flag.String("data-dir").pipe(
      Flag.withDescription(
        `Directory where the daemon stores its data (default: ${defaultDataDir})`
      ),
      Flag.withDefault(defaultDataDir)
    ),
  },
  ({ dataDir }) =>
    Effect.gen(function* () {
      yield* DaemonServer.serve({
        address: yield* address,
        buildId,
        group: Counter.Rpcs,
        handlers: CounterHandlers.layer.pipe(
          Layer.provide(KeyValueStore.layerFileSystem(`${dataDir}/counter`))
        ),
      });
    }).pipe(Effect.provide(DaemonServer.logger))
).pipe(Command.withDescription("Run the daemon in the foreground"));

const counter = CounterCli.command.pipe(
  Command.provide(
    Layer.unwrap(
      Effect.map(address, (at) =>
        Counter.Client.layer.pipe(Layer.provide(Daemon.connect(at)))
      )
    )
  )
);

// A socket that fails says why only in the innermost error, such as
// `connect ECONNREFUSED 127.0.0.1:7700`.
const innermost = (error: Error): Error =>
  Predicate.isError(error.cause) ? innermost(error.cause) : error;

// Prints the message, and has the program end with code 1.
const reportFailure = (message: string) =>
  Console.error(message).pipe(
    Effect.andThen(Effect.sync(() => (process.exitCode = 1)))
  );

BunRuntime.runMain(
  demo.pipe(
    Command.withSubcommands([serve, ...DaemonCli.commands(address), counter]),
    Command.run({ version: buildId }),
    Effect.catchTags({
      NoAnswer: (error) => reportFailure(error.message),
      NotRunning: (error) => reportFailure(error.message),
      RpcClientError: (error) =>
        reportFailure(
          `Could not reach the daemon: ${innermost(error.reason).message}`
        ),
      SocketServerError: (error) =>
        reportFailure(
          `Could not start the daemon: ${innermost(error).message}`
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
