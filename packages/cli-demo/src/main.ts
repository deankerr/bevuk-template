#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Console, Effect, Layer, Option } from "effect";
import { Argument, Command, Flag } from "effect/cli";

import * as Greetings from "./Greetings.ts";
import * as Name from "./Name.ts";

const command = Command.make(
  "bevuk-template",
  {
    name: Argument.String("name").pipe(
      Argument.withDescription("Who to greet")
    ),
    language: Flag.String("language").pipe(
      Flag.withAlias("l"),
      Flag.withDescription(
        "Greeting language (defaults to $BEVUK_LANGUAGE or en)"
      ),
      Flag.optional
    ),
  },
  Effect.fn(function* ({ name: input, language }) {
    const name = yield* Name.decode(input);

    const message = yield* Greetings.greet(name, language).pipe(
      Effect.catchTag("UnsupportedLanguage", (error) =>
        Console.warn(
          `No greeting for "${error.language}", falling back to English`
        ).pipe(Effect.andThen(Greetings.greet(name, Option.some("en"))))
      )
    );

    yield* Console.log(message);
  })
).pipe(Command.withDescription("Greets someone, in a few languages"));

BunRuntime.runMain(
  command.pipe(
    Command.run({ version: "0.0.0" }),
    Effect.provide(Layer.mergeAll(Greetings.Greetings.layer, BunServices.layer))
  )
);
