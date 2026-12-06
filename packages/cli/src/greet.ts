import { Effect, Schema } from "effect";
import type { Option } from "effect";

import { InvalidName, Name } from "./domain.ts";
import { Greetings } from "./Greetings.ts";

export const greet = Effect.fn("greet")(function* (
  input: string,
  language: Option.Option<string>
) {
  const name = yield* Schema.decodeEffect(Name)(input).pipe(
    Effect.mapError(() => new InvalidName({ input }))
  );

  const greetings = yield* Greetings;
  const template = yield* greetings.template(language);

  return `${template}, ${name}!`;
});
