import * as Address from "@template/daemon/Address";
import { Schema } from "effect";

const parseAddress = Schema.decodeSync(Address.Address);

// The app in `apps/` whose build is deployed.
export const deployedProgramName = "demo";

// One instance for each name, deployed on this machine. Ports from 7700 to
// 8699 are those of daemons run from source.
export const instanceAddresses = {
  live: parseAddress({ hostname: "127.0.0.1", port: 7600 }),
};
