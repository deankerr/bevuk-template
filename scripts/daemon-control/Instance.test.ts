import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import * as Address from "@template/daemon/Address";
import { Effect, FileSystem, Option, Path, Random, Schema } from "effect";

import * as Instance from "./Instance.ts";
import { programBundleName } from "./program.ts";

// Runs the program from source, in place of a bundle of it, so that these
// tests also show that `program.ts` still mirrors it.
const sourceBundle = Effect.map(
  Path.Path,
  (paths) =>
    `import "${paths.resolve(import.meta.dirname, "../../apps/demo/src/main.ts")}";`
);

// Below the ports systems give outgoing connections, and apart from those
// the tests of `@template/daemon` use, which may run at the same time.
const randomAddress = Effect.flatMap(
  Random.nextIntBetween(10_000, 20_000),
  (port) =>
    Schema.decodeEffect(Address.Address)({ hostname: "127.0.0.1", port })
);

// An instance in a directory of its own, with this bundle deployed to it. It
// is stopped when the test ends, however it ends.
const deployBundle = Effect.fn("deployBundle")(function* (
  bundleSource: string,
  address: Address.Address
) {
  const files = yield* FileSystem.FileSystem;
  const directory = yield* files.makeTempDirectoryScoped();

  const instance = { address, directory };

  yield* files.makeDirectory(`${directory}/build`);
  yield* files.writeFileString(
    `${directory}/build/${programBundleName}`,
    bundleSource
  );
  yield* Effect.addFinalizer(() => Effect.ignore(Instance.stop(instance)));

  return instance;
});

describe("Instance.start", () => {
  it.live("starts a daemon once, which runs until stopped", () =>
    Effect.gen(function* () {
      const instance = yield* deployBundle(
        yield* sourceBundle,
        yield* randomAddress
      );

      const { buildId, pid } = yield* Instance.start(instance);

      expect(yield* Instance.readStatus(instance)).toStrictEqual({
        buildId,
        pid,
      });
      expect(yield* Instance.start(instance)).toStrictEqual({
        buildId,
        pid,
        wasRunning: true,
      });

      expect(yield* Instance.stop(instance)).toStrictEqual(
        Option.some({ buildId, pid })
      );
      expect(yield* Instance.stop(instance)).toStrictEqual(Option.none());

      const failure = yield* Effect.flip(Instance.readStatus(instance));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails when nothing has been deployed", () =>
    Effect.gen(function* () {
      const files = yield* FileSystem.FileSystem;

      const instance = {
        address: yield* randomAddress,
        directory: yield* files.makeTempDirectoryScoped(),
      };

      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure.message).toBe(
        "nothing has been deployed yet; run deploy first"
      );
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails with what a program that ends at once printed", () =>
    Effect.gen(function* () {
      const instance = yield* deployBundle(
        `console.error("no such luck"); process.exit(1);`,
        yield* randomAddress
      );

      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure.message).toBe(
        "exited before it was ready. Its output:\nno such luck"
      );
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});

describe("Instance.stop", () => {
  it.live("reaches the daemon after its address changes", () =>
    Effect.gen(function* () {
      const startedInstance = yield* deployBundle(
        yield* sourceBundle,
        yield* randomAddress
      );

      const { pid } = yield* Instance.start(startedInstance);

      const movedInstance = {
        ...startedInstance,
        address: {
          ...startedInstance.address,
          port: Address.Port.make(startedInstance.address.port + 1),
        },
      };

      expect(yield* Instance.readStatus(movedInstance)).toMatchObject({ pid });

      yield* Instance.stop(movedInstance);

      const failure = yield* Effect.flip(Instance.readStatus(startedInstance));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});
