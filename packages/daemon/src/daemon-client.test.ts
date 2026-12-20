import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Schema } from "effect";
import { TestClock } from "effect/testing";

import * as Address from "./Address.ts";
import { readDaemonStatus } from "./daemon-client.ts";

describe("readDaemonStatus", () => {
  it.effect("fails with NoAnswer when what listens answers nothing", () =>
    Effect.gen(function* () {
      // Takes what is sent to it, and sends nothing, at a port of its own.
      const silentListener = yield* Effect.acquireRelease(
        Effect.sync(() =>
          Bun.listen({
            hostname: "127.0.0.1",
            port: 0,
            socket: { data: () => {} },
          })
        ),
        (listener) =>
          Effect.sync(() => {
            listener.stop(true);
          })
      );

      const address = yield* Schema.decodeEffect(Address.Address)({
        hostname: silentListener.hostname,
        port: silentListener.port,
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
