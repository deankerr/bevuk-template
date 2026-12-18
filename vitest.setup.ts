import { addEqualityTesters } from "@effect/vitest";

// `toEqual` and `toStrictEqual` compare `Option`, `Exit`, `Data` and Schema
// classes by Effect's `Equal`.
addEqualityTesters();
