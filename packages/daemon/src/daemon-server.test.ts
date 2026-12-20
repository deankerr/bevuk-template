import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Random, Schedule, Schema } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";

import * as Address from "./Address.ts";
import {
  makeDaemonProtocol,
  readDaemonStatus,
  stopDaemon,
} from "./daemon-client.ts";
import { BuildId, daemonControlRpcs } from "./daemon-protocol.ts";
import { serveDaemon } from "./daemon-server.ts";

const echoRpcs = RpcGroup.make(
  Rpc.make("Echo", { payload: { text: Schema.String }, success: Schema.String })
);

const serveEcho = (address: Address.Address) =>
  serveDaemon({
    address,
    buildId: BuildId.make("test"),
    handlers: echoRpcs.toLayer({
      Echo: ({ text }) =>
        Effect.as(
          Effect.logInfo("echoed").pipe(Effect.annotateLogs({ text })),
          text
        ),
    }),
    rpcs: echoRpcs,
  });

// A port of its own for each test, below the ports systems give outgoing
// connections (from 32768 on Linux, 49152 on macOS), which could hold it.
const randomAddress = Effect.flatMap(
  Random.nextIntBetween(20_000, 30_000),
  (port) =>
    Schema.decodeEffect(Address.Address)({ hostname: "127.0.0.1", port })
);

const readStatusOnceListening = (address: Address.Address) =>
  readDaemonStatus(address).pipe(
    Effect.retry({ schedule: Schedule.spaced("10 millis"), times: 100 })
  );

describe("serveDaemon", () => {
  it.live("serves its actions and status at a port until stopped", () =>
    Effect.gen(function* () {
      const address = yield* randomAddress;
      const daemonFiber = yield* Effect.forkChild(serveEcho(address));

      expect(yield* readStatusOnceListening(address)).toStrictEqual({
        buildId: "test",
        pid: process.pid,
      });

      const echoedText = yield* Effect.flatMap(
        RpcClient.make(echoRpcs),
        (echoClient) => echoClient.Echo({ text: "hello" })
      ).pipe(Effect.scoped, Effect.provide(makeDaemonProtocol(address)));

      expect(echoedText).toBe("hello");

      expect(yield* stopDaemon(address)).toStrictEqual({
        buildId: "test",
        pid: process.pid,
      });

      yield* Fiber.join(daemonFiber);

      const failure = yield* Effect.flip(readDaemonStatus(address));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.provide(BunServices.layer))
  );

  it.live("fails when its port is taken", () =>
    Effect.gen(function* () {
      const address = yield* randomAddress;
      const daemonFiber = yield* Effect.forkChild(serveEcho(address));

      yield* readStatusOnceListening(address);

      const failure = yield* Effect.flip(serveEcho(address));

      expect(failure._tag).toBe("ListenFailure");

      yield* stopDaemon(address);
      yield* Fiber.join(daemonFiber);
    }).pipe(Effect.provide(BunServices.layer))
  );

  it.live("answers with the latest lines it has logged", () =>
    Effect.gen(function* () {
      const address = yield* randomAddress;
      const daemonFiber = yield* Effect.forkChild(serveEcho(address));

      yield* readStatusOnceListening(address);

      const logEntries = yield* Effect.gen(function* () {
        const echoClient = yield* RpcClient.make(echoRpcs);
        const controlClient = yield* RpcClient.make(daemonControlRpcs);

        yield* echoClient.Echo({ text: "hello" });

        return yield* controlClient.DaemonLog({ count: 1 });
      }).pipe(Effect.scoped, Effect.provide(makeDaemonProtocol(address)));

      expect(logEntries).toMatchObject([
        { annotations: { text: "hello" }, level: "INFO", message: "echoed" },
      ]);

      yield* stopDaemon(address);
      yield* Fiber.join(daemonFiber);
    }).pipe(Effect.provide(BunServices.layer))
  );
});
