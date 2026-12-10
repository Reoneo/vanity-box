import { describe, expect, it } from "vitest";
import { farcasterProfileTarget } from "./farcaster";
import type { FarcasterUser } from "@/types/farcaster";

const user = (extra: Partial<FarcasterUser>): FarcasterUser => ({ fid: 1, username: "dwr", display_name: "Dan", pfp_url: "", ...extra });
const WALLET = "0xD7029BDEa1c17493893AAfE29AAD69EF892B8ff2";

describe("farcasterProfileTarget", () => {
  it("opens the .eth name when the username is one", () => {
    expect(farcasterProfileTarget(user({ username: "Vitalik.eth", custody_address: WALLET }))).toBe("vitalik.eth");
  });
  it("opens the verified wallet for plain usernames", () => {
    expect(farcasterProfileTarget(user({ verified_addresses: { eth_addresses: [WALLET] } }))).toBe(WALLET.toLowerCase());
  });
  it("has no profile to open without a name or wallet", () => {
    expect(farcasterProfileTarget(user({}))).toBeNull();
  });
});
