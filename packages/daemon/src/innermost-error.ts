import { Predicate } from "effect";

// A socket that fails says why only in the innermost error, such as
// `connect ECONNREFUSED 127.0.0.1:7700`.
export const findInnermostError = (error: Error): Error =>
  Predicate.isError(error.cause) ? findInnermostError(error.cause) : error;
