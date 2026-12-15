import { Console, Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";

import * as Counter from "./Counter.ts";

// The `counter` commands, which ask `Counter.Client`. A program that has
// them gives the client its connection.

const name = Argument.String("name").pipe(Argument.withSchema(Counter.Name));

const get = Command.make("get", { name }, (input) =>
  Effect.gen(function* () {
    const counter = yield* Counter.Client;

    yield* Console.log(yield* counter.Get(input));
  })
).pipe(Command.withDescription("Prints a counter's count"));

const increment = Command.make(
  "increment",
  {
    by: Flag.Int("by").pipe(
      Flag.withDescription("What to add"),
      Flag.withDefault(1)
    ),
    name,
  },
  (input) =>
    Effect.gen(function* () {
      const counter = yield* Counter.Client;

      yield* Console.log(yield* counter.Increment(input));
    })
).pipe(Command.withDescription("Adds to a counter, and prints its count"));

const clear = Command.make("clear", { name }, (input) =>
  Effect.gen(function* () {
    const counter = yield* Counter.Client;

    yield* counter.Clear(input);
  })
).pipe(Command.withDescription("Sets a counter back to 0"));

const list = Command.make("list", {}, () =>
  Effect.gen(function* () {
    const counter = yield* Counter.Client;

    for (const entry of yield* counter.List()) {
      yield* Console.log(`${entry.name}\t${entry.count}`);
    }
  })
).pipe(Command.withDescription("Prints every counter and its count"));

export const command = Command.make("counter").pipe(
  Command.withDescription("Counters, kept by the daemon"),
  Command.withSubcommands([get, increment, clear, list])
);
