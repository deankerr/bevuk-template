import { Console, Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";

import * as Counter from "./Counter.ts";

// The `counter` commands, which ask `Counter.Client`. A program that has
// them gives the client its connection.

const name = Argument.String("name").pipe(Argument.withSchema(Counter.Name));

const get = Command.make("get", { name }, (input) =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    yield* Console.log(yield* counters.Get(input));
  })
).pipe(Command.withDescription("Prints a counter's count"));

const add = Command.make(
  "add",
  {
    amount: Flag.Int("amount").pipe(
      Flag.withDescription("What to add, which may be negative"),
      Flag.withDefault(1)
    ),
    name,
  },
  (input) =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;

      yield* Console.log(yield* counters.Add(input));
    })
).pipe(Command.withDescription("Adds to a counter, and prints its count"));

const remove = Command.make("remove", { name }, (input) =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    yield* counters.Remove(input);
  })
).pipe(Command.withDescription("Removes a counter, which then counts 0 again"));

const list = Command.make("list", {}, () =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    for (const counter of yield* counters.List()) {
      yield* Console.log(`${counter.name}\t${counter.count}`);
    }
  })
).pipe(Command.withDescription("Prints every counter and its count"));

export const command = Command.make("counter").pipe(
  Command.withDescription("Counters, kept by the daemon"),
  Command.withSubcommands([get, add, remove, list])
);
