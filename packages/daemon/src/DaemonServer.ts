import { BunSocketServer } from "@effect/platform-bun";
import { Deferred, Effect, Layer, Logger, String } from "effect";
import { RpcServer } from "effect/rpc";
import type { Rpc, RpcGroup } from "effect/rpc";

import type * as Daemon from "./Daemon.ts";
import * as Wire from "./internal/Wire.ts";

// The daemon itself. It serves an RPC group, with status and stop beside it,
// at a port, which no other process can take while it runs.

// logfmt lines on the console, without the fiber, which tells a reader
// nothing.
export const logger = Logger.layer([
  Logger.withConsoleLog(
    Logger.map(Logger.formatLogFmt, String.replace(/ fiber=#\d+/u, ""))
  ),
]);

export interface Options<Rpcs extends Rpc.Any, E, R> {
  readonly address: typeof Daemon.Address.Type;
  // Which build of the program it runs, as `Daemon.status` reports it.
  readonly buildId: string;
  // What the daemon is for: its actions, and what does each.
  readonly group: RpcGroup.RpcGroup<Rpcs>;
  readonly handlers: Layer.Layer<Rpc.ToHandler<Rpcs>, E, R>;
}

// Serves until asked to stop, or interrupted. It fails at once when another
// process has the port.
export const serve = Effect.fn("DaemonServer.serve")(function* <
  Rpcs extends Rpc.Any,
  E,
  R,
>(options: Options<Rpcs, E, R>) {
  const { hostname, port } = options.address;
  const stopped = yield* Deferred.make<void>();

  const control = Wire.Control.toLayer({
    DaemonStatus: () =>
      Effect.succeed({ buildId: options.buildId, pid: process.pid }),
    DaemonStop: () => Effect.asVoid(Deferred.succeed(stopped, undefined)),
  });

  yield* Layer.build(
    RpcServer.layer(Wire.Control.merge(options.group)).pipe(
      Layer.provide(control),
      Layer.provide(options.handlers),
      Layer.provide(RpcServer.layerProtocolSocketServer),
      Layer.provide(BunSocketServer.layer({ host: hostname, port })),
      Layer.provide(Wire.serialization)
    )
  );

  yield* Effect.logInfo("daemon started").pipe(
    Effect.annotateLogs({
      build: options.buildId,
      hostname,
      pid: process.pid,
      port,
    })
  );
  yield* Deferred.await(stopped);
  yield* Effect.logInfo("daemon stopped");
}, Effect.scoped);
