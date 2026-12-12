import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFarcasterFeed } from "./farcasterFeed.server";

const wallet = "0xf3cAd35Ac37c651bFcB6C020B800930d8785F5A1";
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
afterEach(() => vi.restoreAllMocks());

describe("Farcaster feed account lookup", () => {
  it("returns an empty feed when the supplied wallet has no Farcaster account", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(reply({ [wallet.toLowerCase()]: [] }));
    expect(await fetchFarcasterFeed({ walletAddress: wallet }, "test-key")).toEqual({ casts: [], next: null, error: null });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[0])).toContain(`addresses=${wallet.toLowerCase()}`);
  });
  it("resolves a wallet to its FID before requesting its posts", async () => {
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(reply({ [wallet.toLowerCase()]: [{ fid: 123 }] }))
      .mockResolvedValueOnce(reply({ casts: [{ hash: "cast", embeds: [{ url: "https://image.example/picture" }] }], next: { cursor: "next" } }));
    const result = await fetchFarcasterFeed({ walletAddress: wallet, limit: 25 }, "test-key");
    expect(result.error).toBeNull();
    expect(result.casts[0]?.hash).toBe("cast");
    expect(result.next?.cursor).toBe("next");
    expect(String(fetch.mock.calls[1]?.[0])).toContain("fid=123&limit=25");
  });
  it("treats a username not found as an empty feed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(reply({}, 404));
    expect(await fetchFarcasterFeed({ username: "missing" }, "test-key")).toEqual({ casts: [], next: null, error: null });
  });
  it("keeps service failures distinct from accounts with no posts", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(reply({}, 429));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await fetchFarcasterFeed({ walletAddress: wallet }, "test-key")).error).toBe("Farcaster feed is temporarily unavailable");
  });
  it("uses the FID and cursor directly for subsequent pages", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(reply({ casts: [], next: null }));
    expect((await fetchFarcasterFeed({ fid: 123, cursor: "next/+", limit: 25 }, "test-key")).error).toBeNull();
    const url = new URL(String(fetch.mock.calls[0]?.[0]));
    expect(url.searchParams.get("fid")).toBe("123");
    expect(url.searchParams.get("cursor")).toBe("next/+");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("makes no request without an identifier", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    expect(await fetchFarcasterFeed({}, "test-key")).toEqual({ casts: [], next: null, error: null });
    expect(fetch).not.toHaveBeenCalled();
  });
});