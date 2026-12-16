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
// not asked by another's commands. `scripts/instances/Program.ts`
// mirrors the commands and flags, for deployed instances.

// `bun build --env 'BUILD_*'` writes the value into the bundle.
// oxlint-disable-next-line effecttsgo/process-env -- Bun replaces only this exact expression.
const version = process.env.BUILD_VERSION ?? "dev";

const daemon = Command.make("daemon").pipe(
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

// The daemon the flags name.
const addressFromFlags = Effect.gen(function* () {
  const { hostname, port } = yield* daemon;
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
    data: Flag.String("data").pipe(
      Flag.withDescription("The directory the daemon keeps its data in"),
      Flag.withDefault(".data")
    ),
  },
  ({ data }) =>
    Effect.gen(function* () {
      yield* Daemon.serve({
        address: yield* addressFromFlags,
        group: Counter.Rpcs,
        handlers: CounterHandlers.layer.pipe(
          Layer.provide(KeyValueStore.layerFileSystem(`${data}/counter`))
        ),
        version,
      });
    }).pipe(Effect.provide(Daemon.logger))
).pipe(Command.withDescription("Runs the daemon until it is stopped"));

const status = Command.make("status", {}, () =>
  Effect.gen(function* () {
    const running = yield* Daemon.status(yield* addressFromFlags);

    yield* Console.log(`version=${running.version} pid=${running.pid}`);
  })
).pipe(Command.withDescription("Says what the daemon is running"));

const stop = Command.make("stop", {}, () =>
  Effect.gen(function* () {
    const address = yield* addressFromFlags;
    const endpoint = `${address.hostname}:${address.port}`;

    yield* Daemon.stop(address).pipe(
      Effect.andThen(Console.log(`stopped the daemon at ${endpoint}`)),
      // Only a connection that does not open means nothing is there: a
      // process that answers in some other way is still in the way.
      Effect.catchReason("RpcClientError", "SocketOpenError", () =>
        Console.log(`no daemon was running at ${endpoint}`)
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
      Effect.map(addressFromFlags, (address) =>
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
const exitWithError = (error: Error) =>
  Console.error(innermost(error).message).pipe(
    Effect.andThen(Effect.sync(() => (process.exitCode = 1)))
  );

BunRuntime.runMain(
  daemon.pipe(
    Command.withSubcommands([serve, status, stop, counter]),
    Command.run({ version }),
    Effect.catchTags({
      RpcClientError: (error) => exitWithError(error.reason),
      SocketServerError: exitWithError,
      StillRunning: exitWithError,
      StoreFailure: exitWithError,
    }),
    Effect.provide(BunServices.layer)
  )
);
