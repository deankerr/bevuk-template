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

// How long whatever listens at an address may take to answer a call.
const answerTimeout = "5 seconds";

// A port a daemon can listen at and be reached at, which 0 is not.
export const Port = Schema.Int.pipe(
  Schema.check(Schema.isBetween({ maximum: 65_535, minimum: 1 })),
  Schema.brand("Port")
);

export const Address = Schema.Struct({ hostname: Schema.String, port: Port });

export const formatAddress = ({ hostname, port }: typeof Address.Type) =>
  `${hostname}:${port}`;

export const formatStatus = ({ buildId, pid }: typeof Wire.Status.Type) =>
  `build ${buildId} (pid ${pid})`;

// An RPC protocol to the daemon at the address, for `RpcClient.make`. With
// nothing listening, a call fails with `RpcClientError`.
export const connect = ({ hostname, port }: typeof Address.Type) =>
  RpcClient.layerProtocolSocket().pipe(
    Layer.provide(BunSocket.layerNet({ host: hostname, port })),
    Layer.provide(Wire.serialization)
  );

const makeControl = RpcClient.make(Wire.Control);

// Nothing listens at the address.
class NotRunning extends Schema.TaggedError<
  NotRunning,
  { readonly brand: unique symbol }
>()("NotRunning", Address.fields) {
  override get message() {
    return `No daemon is running at ${formatAddress(this)}`;
  }
}

// A daemon asked to stop that still answers when stopping gives up on it.
class StillRunning extends Schema.TaggedError<
  StillRunning,
  { readonly brand: unique symbol }
>()("StillRunning", Address.fields) {
  override get message() {
    return `The daemon at ${formatAddress(this)} did not stop within ${stopTimeout}`;
  }
}

// Something listens at the address, and answers no call.
class NoAnswer extends Schema.TaggedError<
  NoAnswer,
  { readonly brand: unique symbol }
>()("NoAnswer", Address.fields) {
  override get message() {
    return `What listens at ${formatAddress(this)} did not answer within ${answerTimeout}`;
  }
}

// Calls the daemon at the address, over a connection for this call alone.
// Fails with `NoAnswer` when the call takes longer than `answerTimeout`.
const ask = <A>(
  address: typeof Address.Type,
  call: (
    control: Effect.Success<typeof makeControl>
  ) => Effect.Effect<A, RpcClientError.RpcClientError>
) =>
  Effect.flatMap(makeControl, call).pipe(
    Effect.scoped,
    Effect.provide(connect(address)),
    Effect.timeoutOrElse({
      duration: answerTimeout,
      orElse: () => Effect.fail(new NoAnswer(address)),
    })
  );

// What the daemon at the address runs. Fails with `NotRunning` when nothing
// listens there, with `RpcClientError` when what does is no daemon, and with
// `NoAnswer` when it answers nothing.
export const status = (address: typeof Address.Type) =>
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
export const stop = Effect.fn("Daemon.stop")(function* (
  address: typeof Address.Type
) {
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
