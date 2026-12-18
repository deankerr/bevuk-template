import { Console, Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";

import * as Counter from "./Counter.ts";

// The `counter` commands, which ask `Counter.Client`. A program that has
// them gives the client its connection.

const defaultAmount = 1;

const name = Argument.String("name").pipe(
  Argument.withDescription("Name of the counter"),
  Argument.withSchema(Counter.Name)
);

const get = Command.make("get", { name }, (input) =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    yield* Console.log(yield* counters.Get(input));
  })
).pipe(Command.withDescription("Print a counter's value"));

const add = Command.make(
  "add",
  {
    amount: Flag.Int("amount").pipe(
      Flag.withDescription(
        `Amount to add, which may be negative (default: ${defaultAmount})`
      ),
      Flag.withDefault(defaultAmount)
    ),
    name,
  },
  (input) =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;

      yield* Console.log(yield* counters.Add(input));
    })
).pipe(Command.withDescription("Add to a counter and print its new value"));

const remove = Command.make("remove", { name }, (input) =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    yield* counters.Remove(input);
  })
).pipe(Command.withDescription("Delete a counter, resetting its value to 0"));

const list = Command.make("list", {}, () =>
  Effect.gen(function* () {
    const counters = yield* Counter.Client;

    for (const counter of yield* counters.List()) {
      yield* Console.log(`${counter.name}\t${counter.count}`);
    }
  })
).pipe(Command.withDescription("List every counter and its value"));

export const command = Command.make("counter").pipe(
  Command.withDescription("Read and change counters"),
  Command.withSubcommands([get, add, remove, list])
);
