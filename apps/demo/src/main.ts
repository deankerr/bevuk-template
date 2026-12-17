#!/usr/bin/env bun
import * as Counter from "@bevuk-template/counter/Counter";
import * as CounterCli from "@bevuk-template/counter/CounterCli";
import * as CounterHandlers from "@bevuk-template/counter/CounterHandlers";
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Console, Effect, Hash, Layer, Option, Path, Predicate } from "effect";
import { Command, Flag } from "effect/cli";
import { KeyValueStore } from "effect/persistence";

import * as Daemon from "./Daemon.ts";

// The daemon, and the commands that ask it, at `--hostname` and `--port`.
// By default the port is derived from the working directory, so that a
// daemon run from source in one checkout, keeping its data in `.data`, is
// not asked by another's commands. `scripts/daemon-control/Program.ts`
// mirrors the commands and flags, for deployed instances.

// `bun build --env 'BUILD_*'` writes the value into the bundle.
// oxlint-disable-next-line effecttsgo/process-env -- Bun replaces only this exact expression.
const version = process.env.BUILD_VERSION ?? "dev";

const demo = Command.make("demo").pipe(
  Command.withDescription("Counters, kept by a daemon"),
  Command.withSharedFlags({
    hostname: Flag.String("hostname").pipe(
      Flag.withDescription("Where the daemon listens"),
      Flag.withDefault("127.0.0.1")
    ),
    port: Flag.Int("port").pipe(
      Flag.withDescription(
        "The port the daemon listens on, which it holds. By default one from 7700 to 8699, derived from the working directory"
      ),
      Flag.optional
    ),
  })
);

// Where the daemon listens, by the flags or else the defaults.
const daemonAddress = Effect.gen(function* () {
  const { hostname, port } = yield* demo;
  const paths = yield* Path.Path;

  return {
    hostname,
    port: Option.getOrElse(
      port,
      () => 7700 + (Math.abs(Hash.string(paths.resolve("."))) % 1000)
    ),
  };
});

const serve = Command.make(
  "serve",
  {
    dataDir: Flag.String("data-dir").pipe(
      Flag.withDescription("The directory the daemon keeps its data in"),
      Flag.withDefault(".data")
    ),
  },
  ({ dataDir }) =>
    Effect.gen(function* () {
      yield* Daemon.serve({
        address: yield* daemonAddress,
        group: Counter.Rpcs,
        handlers: CounterHandlers.layer.pipe(
          Layer.provide(KeyValueStore.layerFileSystem(`${dataDir}/counter`))
        ),
        version,
      });
    }).pipe(Effect.provide(Daemon.logger))
).pipe(Command.withDescription("Runs the daemon until it is stopped"));

const status = Command.make("status", {}, () =>
  Effect.gen(function* () {
    const daemonStatus = yield* Daemon.status(yield* daemonAddress);

    yield* Console.log(
      `version=${daemonStatus.version} pid=${daemonStatus.pid}`
    );
  })
).pipe(Command.withDescription("Says what the daemon is running"));

const stop = Command.make("stop", {}, () =>
  Effect.gen(function* () {
    const address = yield* daemonAddress;

    yield* Daemon.stop(address).pipe(
      Effect.andThen(
        Console.log(`stopped the daemon at ${Daemon.formatAddress(address)}`)
      ),
      // Only a connection that does not open means nothing is there: a
      // process that answers in some other way is still in the way.
      Effect.catchReason("RpcClientError", "SocketOpenError", () =>
        Console.log(`no daemon was running at ${Daemon.formatAddress(address)}`)
      )
    );
  })
).pipe(
  Command.withDescription(
    "Stops the daemon, and waits until its port is free. Nothing to stop is no error"
  )
);

const counter = CounterCli.command.pipe(
  Command.provide(
    Layer.unwrap(
      Effect.map(daemonAddress, (address) =>
        Counter.Client.layer.pipe(Layer.provide(Daemon.connect(address)))
      )
    )
  )
);

// A socket that does not open says why only in the innermost error, such as
// `connect ECONNREFUSED 127.0.0.1:7700`, which is all that is printed.
const innermost = (error: Error): Error =>
  Predicate.isError(error.cause) ? innermost(error.cause) : error;

// Prints the error, and has the program end with code 1.
const reportFailure = (error: Error) =>
  Console.error(innermost(error).message).pipe(
    Effect.andThen(Effect.sync(() => (process.exitCode = 1)))
  );

BunRuntime.runMain(
  demo.pipe(
    Command.withSubcommands([serve, status, stop, counter]),
    Command.run({ version }),
    Effect.catchTags({
      RpcClientError: (error) => reportFailure(error.reason),
      SocketServerError: reportFailure,
      StillRunning: reportFailure,
      StoreFailure: reportFailure,
    }),
    Effect.provide(BunServices.layer)
  )
);
