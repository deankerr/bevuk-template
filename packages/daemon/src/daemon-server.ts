import { BunSocketServer } from "@effect/platform-bun";
import { Deferred, Effect, Layer, Logger, Schema, String } from "effect";
import { RpcServer } from "effect/rpc";
import type { Rpc, RpcGroup } from "effect/rpc";

import type * as Address from "./Address.ts";
import {
  daemonControlRpcs,
  daemonRpcSerialization,
} from "./daemon-protocol.ts";
import type { BuildId } from "./daemon-protocol.ts";
import { RecentLog } from "./daemon-server/RecentLog.ts";
import { findInnermostError } from "./innermost-error.ts";

// The daemon itself: a long-running process that is the one way to a
// resource. It serves an RPC group, with status, log and stop beside it, at
// a port, which no other process can take while it runs.

// logfmt lines on the console, without the fiber, which tells a reader
// nothing.
export const daemonConsoleLogger = Logger.layer([
  Logger.withConsoleLog(
    Logger.map(Logger.formatLogFmt, String.replace(/ fiber=#\d+/u, ""))
  ),
]);

// The daemon could not listen at its address, such as when another process
// has the port.
class ListenFailure extends Schema.TaggedError<
  ListenFailure,
  { readonly brand: unique symbol }
>()("ListenFailure", { message: Schema.String }) {}

type SocketServer = Layer.Success<ReturnType<typeof BunSocketServer.layer>>;

const listenAt = ({ hostname, port }: Address.Address) =>
  BunSocketServer.layer({ host: hostname, port }).pipe(
    Layer.catchTag("SocketServerError", (error) =>
      Layer.effectContext<SocketServer, ListenFailure, never>(
        Effect.fail(
          new ListenFailure({ message: findInnermostError(error).message })
        )
      )
    )
  );

const makeControlHandlers = (control: {
  readonly buildId: BuildId;
  readonly recentLog: RecentLog;
  readonly stopRequest: Deferred.Deferred<void>;
}) =>
  daemonControlRpcs.toLayer({
    DaemonLog: ({ count }) =>
      Effect.sync(() => control.recentLog.readLatestEntries(count)),
    DaemonStatus: () =>
      Effect.succeed({ buildId: control.buildId, pid: process.pid }),
    DaemonStop: () =>
      Effect.asVoid(Deferred.succeed(control.stopRequest, undefined)),
  });

interface DaemonOptions<Rpcs extends Rpc.Any, E, R> {
  readonly address: Address.Address;
  readonly buildId: BuildId;
  // What the daemon is for: its actions, and what does each.
  readonly rpcs: RpcGroup.RpcGroup<Rpcs>;
  readonly handlers: Layer.Layer<Rpc.ToHandler<Rpcs>, E, R>;
}

// Serves until asked to stop, or interrupted.
export const serveDaemon = Effect.fn("serveDaemon")(function* <
  Rpcs extends Rpc.Any,
  E,
  R,
>({ address, buildId, handlers, rpcs }: DaemonOptions<Rpcs, E, R>) {
  const stopRequest = yield* Deferred.make<void>();
  const recentLog = new RecentLog();

  yield* Effect.gen(function* () {
    yield* Layer.build(
      RpcServer.layer(daemonControlRpcs.merge(rpcs)).pipe(
        Layer.provide(makeControlHandlers({ buildId, recentLog, stopRequest })),
        Layer.provide(handlers),
        Layer.provide(RpcServer.layerProtocolSocketServer),
        Layer.provide(listenAt(address)),
        Layer.provide(daemonRpcSerialization)
      )
    );

    yield* Effect.logInfo("daemon started").pipe(
      Effect.annotateLogs({
        build: buildId,
        hostname: address.hostname,
        pid: process.pid,
        port: address.port,
      })
    );
    yield* Deferred.await(stopRequest);
    yield* Effect.logInfo("daemon stopped");
  }).pipe(
    Effect.scoped,
    Effect.provide(
      Logger.layer([recentLog.logger], { mergeWithExisting: true })
    )
  );
});
