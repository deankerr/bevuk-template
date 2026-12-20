import { Console, Effect } from "effect";
import { Argument, Command, Flag } from "effect/cli";

import { CounterName } from "./counter-protocol.ts";
import { CounterClient } from "./CounterClient.ts";

// The `counter` commands, which ask `CounterClient`. A program that has
// them gives the client its connection.

const defaultAmount = 1;

const nameArgument = Argument.String("name").pipe(
  Argument.withDescription("Name of the counter"),
  Argument.withSchema(CounterName)
);

const getCommand = Command.make("get", { name: nameArgument }, (input) =>
  Effect.gen(function* () {
    const counters = yield* CounterClient;

    yield* Console.log(yield* counters.Get(input));
  })
).pipe(Command.withDescription("Print a counter's value"));

const addCommand = Command.make(
  "add",
  {
    amount: Flag.Int("amount").pipe(
      Flag.withDescription(
        `Amount to add, which may be negative (default: ${defaultAmount})`
      ),
      Flag.withDefault(defaultAmount)
    ),
    name: nameArgument,
  },
  (input) =>
    Effect.gen(function* () {
      const counters = yield* CounterClient;

      yield* Console.log(yield* counters.Add(input));
    })
).pipe(Command.withDescription("Add to a counter and print its new value"));

const removeCommand = Command.make("remove", { name: nameArgument }, (input) =>
  Effect.gen(function* () {
    const counters = yield* CounterClient;

    yield* counters.Remove(input);
  })
).pipe(Command.withDescription("Delete a counter, resetting its value to 0"));

const listCommand = Command.make("list", {}, () =>
  Effect.gen(function* () {
    const counters = yield* CounterClient;

    for (const counter of yield* counters.List()) {
      yield* Console.log(`${counter.name}\t${counter.count}`);
    }
  })
).pipe(Command.withDescription("List every counter and its value"));

export const counterCommand = Command.make("counter").pipe(
  Command.withDescription("Read and change counters"),
  Command.withSubcommands([getCommand, addCommand, removeCommand, listCommand])
);
