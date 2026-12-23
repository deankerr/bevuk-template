import { BunServices, BunSocketServer } from "@effect/platform-bun";
import { assert, describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Schema } from "effect";
import { NetAddress } from "effect/net";
import { TestClock } from "effect/testing";

import * as Address from "./Address.ts";
import { readDaemonStatus } from "./daemon-client.ts";

describe("readDaemonStatus", () => {
  it.effect("fails with NoAnswer when what listens answers nothing", () =>
    Effect.gen(function* () {
      // Accepts connections and, as it is never run, answers none of them.
      const silentServer = yield* BunSocketServer.make({
        host: "127.0.0.1",
        port: 0,
      });

      assert(NetAddress.isInetAddress(silentServer.address));

      const address = yield* Schema.decodeEffect(Address.Address)({
        hostname: "127.0.0.1",
        port: silentServer.address.port,
      });

      const statusFiber = yield* Effect.forkChild(
        Effect.flip(readDaemonStatus(address))
      );

      // The call is made, and still unanswered, before its time is up.
      yield* TestClock.withLive(Effect.sleep("100 millis"));

      expect(statusFiber.pollUnsafe()).toBeUndefined();

      yield* TestClock.adjust("5 seconds");

      const failure = yield* Fiber.join(statusFiber);

      expect(failure._tag).toBe("NoAnswer");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});
