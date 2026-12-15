import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Random, Result, Schedule, Schema } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";

import * as Daemon from "./Daemon.ts";

const Echo = RpcGroup.make(
  Rpc.make("Echo", { payload: { text: Schema.String }, success: Schema.String })
);

const serving = (address: Daemon.Address) =>
  Daemon.serve({
    address,
    group: Echo,
    handlers: Echo.toLayer({ Echo: ({ text }) => Effect.succeed(text) }),
    version: "test",
  });

// A port of its own for each test, so that they can run at once.
const anAddress = Effect.map(Random.nextIntBetween(40_000, 50_000), (port) => ({
  hostname: "127.0.0.1",
  port,
}));

// Its status, once it listens.
const answering = (address: Daemon.Address) =>
  Daemon.status(address).pipe(
    Effect.retry({ schedule: Schedule.spaced("10 millis"), times: 100 })
  );

describe("Daemon.serve", () => {
  it.live("serves its actions and status at a port until stopped", () =>
    Effect.gen(function* () {
      const address = yield* anAddress;
      const running = yield* Effect.forkChild(serving(address));

      expect(yield* answering(address)).toStrictEqual({
        pid: process.pid,
        version: "test",
      });

      const echoed = yield* Effect.flatMap(RpcClient.make(Echo), (echo) =>
        echo.Echo({ text: "hello" })
      ).pipe(Effect.scoped, Effect.provide(Daemon.connect(address)));

      expect(echoed).toBe("hello");

      yield* Daemon.stop(address);
      yield* Fiber.join(running);

      expect(
        Result.isFailure(yield* Effect.result(Daemon.status(address)))
      ).toBeTruthy();
    }).pipe(Effect.provide(BunServices.layer))
  );

  it.live("fails when another process has the port", () =>
    Effect.gen(function* () {
      const address = yield* anAddress;
      const running = yield* Effect.forkChild(serving(address));

      yield* answering(address);

      const second = yield* Effect.result(serving(address));

      expect(Result.isFailure(second)).toBeTruthy();

      yield* Daemon.stop(address);
      yield* Fiber.join(running);
    }).pipe(Effect.provide(BunServices.layer))
  );
});
