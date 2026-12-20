import { Schema } from "effect";

// Where a daemon listens, and is reached.

// A port a daemon can listen at and be reached at, which 0 is not.
export const Port = Schema.Int.pipe(
  Schema.check(Schema.isBetween({ maximum: 65_535, minimum: 1 })),
  Schema.brand("Port")
);

export type Port = typeof Port.Type;

export const Address = Schema.Struct({ hostname: Schema.String, port: Port });

export type Address = typeof Address.Type;

export const format = ({ hostname, port }: Address) => `${hostname}:${port}`;
