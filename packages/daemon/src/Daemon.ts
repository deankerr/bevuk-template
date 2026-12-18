import { BunSocket } from "@effect/platform-bun";
import { Effect, Layer, Schedule, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import type { RpcClientError } from "effect/rpc";

import * as Wire from "./internal/Wire.ts";

// A long-running process that is the one way to a resource, as whatever asks
// it sees it: where it is, what it runs, and how to stop it.
// `DaemonServer.serve` is the process itself.

// How long a daemon asked to stop may still answer, and how often it is
// asked whether it does.
const stopTimeout = "10 seconds";
const stopPollInterval = "50 millis";

export interface Address {
  readonly hostname: string;
  readonly port: number;
}

export const formatAddress = ({ hostname, port }: Address) =>
  `${hostname}:${port}`;

export const formatStatus = ({ buildId, pid }: typeof Wire.Status.Type) =>
  `build ${buildId} (pid ${pid})`;

// An RPC protocol to the daemon at the address, for `RpcClient.make`. With
// nothing listening, a call fails with `RpcClientError`.
export const connect = ({ hostname, port }: Address) =>
  RpcClient.layerProtocolSocket().pipe(
    Layer.provide(BunSocket.layerNet({ host: hostname, port })),
    Layer.provide(Wire.serialization)
  );

const makeControl = RpcClient.make(Wire.Control);

// Calls the daemon at the address, over a connection for this call alone.
const ask = <A>(
  address: Address,
  call: (
    control: Effect.Success<typeof makeControl>
  ) => Effect.Effect<A, RpcClientError.RpcClientError>
) =>
  Effect.flatMap(makeControl, call).pipe(
    Effect.scoped,
    Effect.provide(connect(address))
  );

// Nothing listens at the address.
class NotRunning extends Schema.TaggedError<
  NotRunning,
  { readonly brand: unique symbol }
>()("NotRunning", { hostname: Schema.String, port: Schema.Int }) {
  override get message() {
    return `No daemon is running at ${formatAddress(this)}`;
  }
}

// A daemon asked to stop that still answers when stopping gives up on it.
class StillRunning extends Schema.TaggedError<
  StillRunning,
  { readonly brand: unique symbol }
>()("StillRunning", { hostname: Schema.String, port: Schema.Int }) {
  override get message() {
    return `The daemon at ${formatAddress(this)} did not stop within ${stopTimeout}`;
  }
}

// What the daemon at the address runs. Fails with `NotRunning` when nothing
// listens there, and with `RpcClientError` when what does is no daemon.
export const status = (address: Address) =>
  ask(address, (control) => control.DaemonStatus()).pipe(
    // Only a connection that does not open means nothing is there: a
    // process that answers in some other way is still in the way.
    Effect.catchReason("RpcClientError", "SocketOpenError", () =>
      Effect.fail(new NotRunning(address))
    )
  );

// Asks the daemon to stop, waits until nothing answers, so that its port is
// free, and gives what it ran. Fails as `status` does, and with
// `StillRunning` when it answers for longer than `stopTimeout`.
export const stop = Effect.fn("Daemon.stop")(function* (address: Address) {
  const stopped = yield* status(address);

  // A connection the daemon closes as it ends interrupts the call, which
  // is then over either way.
  yield* Effect.exit(ask(address, (control) => control.DaemonStop()));
  yield* status(address).pipe(
    Effect.repeat(Schedule.spaced(stopPollInterval)),
    Effect.catchTags({
      NotRunning: () => Effect.void,
      RpcClientError: () => Effect.void,
    }),
    Effect.timeoutOrElse({
      duration: stopTimeout,
      orElse: () => Effect.fail(new StillRunning(address)),
    })
  );

  return stopped;
});
