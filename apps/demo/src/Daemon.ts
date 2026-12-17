import { BunSocket, BunSocketServer } from "@effect/platform-bun";
import {
  Deferred,
  Effect,
  Layer,
  Logger,
  Schedule,
  Schema,
  String,
} from "effect";
import {
  Rpc,
  RpcClient,
  RpcGroup,
  RpcSerialization,
  RpcServer,
} from "effect/rpc";
import type { RpcClientError } from "effect/rpc";

// A long-running process that is the one way to a resource. It serves an RPC
// group, with status and stop beside it, at a port, which no other process
// can take while it runs.

export interface Address {
  readonly hostname: string;
  readonly port: number;
}

export const formatAddress = ({ hostname, port }: Address) =>
  `${hostname}:${port}`;

const Status = Schema.Struct({
  pid: Schema.Int,
  version: Schema.String,
});

// Prefixed, since they are served in one group with what the daemon is for.
const Control = RpcGroup.make(
  Rpc.make("DaemonStatus", { success: Status }),
  // Ends the daemon, which may close the connection before it answers.
  Rpc.make("DaemonStop")
);

// Both ends write each message as a line of JSON.
const serialization = RpcSerialization.layerNdjson;

// An RPC protocol to the daemon at the address, for `RpcClient.make`. With
// nothing listening, a call fails with `RpcClientError`.
export const connect = ({ hostname, port }: Address) =>
  RpcClient.layerProtocolSocket().pipe(
    Layer.provide(BunSocket.layerNet({ host: hostname, port })),
    Layer.provide(serialization)
  );

const makeControl = RpcClient.make(Control);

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

export const status = (address: Address) =>
  ask(address, (control) => control.DaemonStatus());

// A daemon asked to stop that still answers when stopping gives up on it.
class StillRunning extends Schema.TaggedError<
  StillRunning,
  { readonly brand: unique symbol }
>()("StillRunning", { hostname: Schema.String, port: Schema.Int }) {
  override get message() {
    return `the daemon at ${formatAddress(this)} still answers after being asked to stop`;
  }
}

// Asks the daemon to stop, and waits until nothing answers, so that its
// port is free. Fails with `RpcClientError` when nothing answered at all,
// and with `StillRunning` when it answers for longer than ten seconds.
export const stop = Effect.fn("Daemon.stop")(function* (address: Address) {
  yield* status(address);
  // A connection the daemon closes as it ends interrupts the call, which
  // is then over either way.
  yield* Effect.exit(ask(address, (control) => control.DaemonStop()));
  yield* status(address).pipe(
    Effect.repeat(Schedule.spaced("50 millis")),
    Effect.catchTag("RpcClientError", () => Effect.void),
    Effect.timeoutOrElse({
      duration: "10 seconds",
      orElse: () => Effect.fail(new StillRunning(address)),
    })
  );
});

// logfmt lines on the console, without the fiber, which tells a reader
// nothing.
export const logger = Logger.layer([
  Logger.withConsoleLog(
    Logger.map(Logger.formatLogFmt, String.replace(/ fiber=#\d+/u, ""))
  ),
]);

export interface Options<Rpcs extends Rpc.Any, E, R> {
  readonly address: Address;
  // Which code it runs, as `status` reports it.
  readonly version: string;
  // What the daemon is for: its actions, and what does each.
  readonly group: RpcGroup.RpcGroup<Rpcs>;
  readonly handlers: Layer.Layer<Rpc.ToHandler<Rpcs>, E, R>;
}

// Serves until asked to stop, or interrupted. It fails at once when another
// process has the port.
export const serve = Effect.fn("Daemon.serve")(function* <
  Rpcs extends Rpc.Any,
  E,
  R,
>(options: Options<Rpcs, E, R>) {
  const { hostname, port } = options.address;
  const stopped = yield* Deferred.make<void>();

  const control = Control.toLayer({
    DaemonStatus: () =>
      Effect.succeed({ pid: process.pid, version: options.version }),
    DaemonStop: () => Effect.asVoid(Deferred.succeed(stopped, undefined)),
  });

  yield* Layer.build(
    RpcServer.layer(Control.merge(options.group)).pipe(
      Layer.provide(control),
      Layer.provide(options.handlers),
      Layer.provide(RpcServer.layerProtocolSocketServer),
      Layer.provide(BunSocketServer.layer({ host: hostname, port })),
      Layer.provide(serialization)
    )
  );

  yield* Effect.logInfo("daemon started").pipe(
    Effect.annotateLogs({
      hostname,
      pid: process.pid,
      port,
      version: options.version,
    })
  );
  yield* Deferred.await(stopped);
  yield* Effect.logInfo("daemon stopped");
}, Effect.scoped);
