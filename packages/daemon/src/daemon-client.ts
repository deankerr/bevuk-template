import { BunSocket } from "@effect/platform-bun";
import { Effect, Layer, Schedule, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import type { RpcClientError } from "effect/rpc";

import * as Address from "./Address.ts";
import {
  daemonControlRpcs,
  daemonRpcSerialization,
} from "./daemon-protocol.ts";
import { findInnermostError } from "./innermost-error.ts";

// A daemon as whatever asks it sees it: how to reach it, what it runs, and
// how to stop it. `serveDaemon` is the process itself.

const stopTimeout = "10 seconds";

const stopPollInterval = "50 millis";

const answerTimeout = "5 seconds";

class NotRunning extends Schema.TaggedError<
  NotRunning,
  { readonly brand: unique symbol }
>()("NotRunning", Address.Address.fields) {
  override get message() {
    return `No daemon is running at ${Address.format(this)}`;
  }
}

class StillRunning extends Schema.TaggedError<
  StillRunning,
  { readonly brand: unique symbol }
>()("StillRunning", Address.Address.fields) {
  override get message() {
    return `The daemon at ${Address.format(this)} did not stop within ${stopTimeout}`;
  }
}

class NoAnswer extends Schema.TaggedError<
  NoAnswer,
  { readonly brand: unique symbol }
>()("NoAnswer", Address.Address.fields) {
  override get message() {
    return `What listens at ${Address.format(this)} did not answer within ${answerTimeout}`;
  }
}

export const makeDaemonProtocol = ({ hostname, port }: Address.Address) =>
  RpcClient.layerProtocolSocket().pipe(
    Layer.provide(BunSocket.layerNet({ host: hostname, port })),
    Layer.provide(daemonRpcSerialization)
  );

export const formatDaemonClientError = (error: RpcClientError.RpcClientError) =>
  findInnermostError(error.reason).message;

const makeControlClient = RpcClient.make(daemonControlRpcs);

type ControlClient = Effect.Success<typeof makeControlClient>;

// Over a connection for this call alone.
const callDaemon = <Answer>(
  address: Address.Address,
  callControl: (
    controlClient: ControlClient
  ) => Effect.Effect<Answer, RpcClientError.RpcClientError>
) =>
  Effect.flatMap(makeControlClient, callControl).pipe(
    Effect.scoped,
    Effect.provide(makeDaemonProtocol(address)),
    Effect.timeoutOrElse({
      duration: answerTimeout,
      orElse: () => Effect.fail(new NoAnswer(address)),
    })
  );

export const readDaemonStatus = (address: Address.Address) =>
  callDaemon(address, (controlClient) => controlClient.DaemonStatus()).pipe(
    // Only a connection that does not open means nothing is there: a
    // process that answers in some other way is still in the way.
    Effect.catchReason("RpcClientError", "SocketOpenError", () =>
      Effect.fail(new NotRunning(address))
    )
  );

const awaitNoAnswer = (address: Address.Address) =>
  readDaemonStatus(address).pipe(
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

export const stopDaemon = Effect.fn("stopDaemon")(function* (
  address: Address.Address
) {
  const statusBeforeStop = yield* readDaemonStatus(address);

  // A connection the daemon closes as it ends interrupts the call, which
  // is then over either way.
  yield* Effect.exit(
    callDaemon(address, (controlClient) => controlClient.DaemonStop())
  );
  yield* awaitNoAnswer(address);

  return statusBeforeStop;
});
