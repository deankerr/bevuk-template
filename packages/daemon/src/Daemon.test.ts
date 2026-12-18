import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Schema } from "effect";
import { TestClock } from "effect/testing";

import * as Daemon from "./Daemon.ts";

describe("Daemon.Address", () => {
  it.effect.each([0, 65_536, 80.5])("has no port %d", (port) =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(
        Schema.decodeEffect(Daemon.Address)({ hostname: "127.0.0.1", port })
      );

      expect(failure._tag).toBe("SchemaError");
    })
  );
});

describe("Daemon.status", () => {
  it.effect("fails with NoAnswer when what listens answers nothing", () =>
    Effect.gen(function* () {
      // Takes what is sent to it, and sends nothing, at a port of its own.
      const listener = yield* Effect.acquireRelease(
        Effect.sync(() =>
          Bun.listen({
            hostname: "127.0.0.1",
            port: 0,
            socket: { data: () => {} },
          })
        ),
        (listening) =>
          Effect.sync(() => {
            listening.stop(true);
          })
      );

      const address = yield* Schema.decodeEffect(Daemon.Address)({
        hostname: listener.hostname,
        port: listener.port,
      });

      const fiber = yield* Effect.forkChild(
        Effect.flip(Daemon.status(address))
      );

      // The call is made, and still unanswered, before its time is up.
      yield* TestClock.withLive(Effect.sleep("100 millis"));

      expect(fiber.pollUnsafe()).toBeUndefined();

      yield* TestClock.adjust("5 seconds");

      const failure = yield* Fiber.join(fiber);

      expect(failure._tag).toBe("NoAnswer");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});
