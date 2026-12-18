import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Random, Result, Schedule, Schema } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";

import * as Daemon from "./Daemon.ts";
import * as DaemonServer from "./DaemonServer.ts";

const Echo = RpcGroup.make(
  Rpc.make("Echo", { payload: { text: Schema.String }, success: Schema.String })
);

const serveEcho = (address: typeof Daemon.Address.Type) =>
  DaemonServer.serve({
    address,
    group: Echo,
    buildId: "test",
    handlers: Echo.toLayer({ Echo: ({ text }) => Effect.succeed(text) }),
  });

// A port of its own for each test, below the ports systems give outgoing
// connections (from 32768 on Linux, 49152 on macOS), which could hold it.
const randomAddress = Effect.flatMap(
  Random.nextIntBetween(20_000, 30_000),
  (port) => Schema.decodeEffect(Daemon.Address)({ hostname: "127.0.0.1", port })
);

const statusOnceListening = (address: typeof Daemon.Address.Type) =>
  Daemon.status(address).pipe(
    Effect.retry({ schedule: Schedule.spaced("10 millis"), times: 100 })
  );

describe("DaemonServer.serve", () => {
  it.live("serves its actions and status at a port until stopped", () =>
    Effect.gen(function* () {
      const address = yield* randomAddress;
      const fiber = yield* Effect.forkChild(serveEcho(address));

      expect(yield* statusOnceListening(address)).toStrictEqual({
        buildId: "test",
        pid: process.pid,
      });

      const echoed = yield* Effect.flatMap(RpcClient.make(Echo), (echo) =>
        echo.Echo({ text: "hello" })
      ).pipe(Effect.scoped, Effect.provide(Daemon.connect(address)));

      expect(echoed).toBe("hello");

      expect(yield* Daemon.stop(address)).toStrictEqual({
        buildId: "test",
        pid: process.pid,
      });

      yield* Fiber.join(fiber);

      const failure = yield* Effect.flip(Daemon.status(address));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.provide(BunServices.layer))
  );

  it.live("fails when its port is taken", () =>
    Effect.gen(function* () {
      const address = yield* randomAddress;
      const fiber = yield* Effect.forkChild(serveEcho(address));

      yield* statusOnceListening(address);

      const second = yield* Effect.result(serveEcho(address));

      expect(Result.isFailure(second)).toBeTruthy();

      yield* Daemon.stop(address);
      yield* Fiber.join(fiber);
    }).pipe(Effect.provide(BunServices.layer))
  );
});
