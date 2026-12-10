import { describe, expect, it } from "vitest";
import { pageHead, profileHead } from "./seo";

const tag = (head: ReturnType<typeof pageHead>, key: string) =>
  head.meta.find((m) => ("property" in m && m.property === key) || ("name" in m && m.name === key)) as
    | { content: string }
    | undefined;

describe("profile preview tags", () => {
  it("names the profile and points at its avatar card", () => {
    const head = profileHead("vitalik.eth");
    expect(tag(head, "og:title")?.content).toBe("vitalik.eth — Vanity ID | Web3 Profile");
    expect(tag(head, "og:url")?.content).toBe("https://vanity.box/vitalik.eth/");
    expect(tag(head, "og:image")?.content).toContain("https://vanity.box/api/public/og/vitalik.eth.jpg");
    expect(tag(head, "twitter:image")?.content).toBe(tag(head, "og:image")?.content);
  });

  it("never includes a bio, only the generic profile line", () => {
    expect(tag(profileHead("nick.eth"), "og:description")?.content).toBe(
      "Explore nick.eth's Vanity ID: linked blockchain wallets, social links, NFTs and Web3 activity on Vanity.box.",
    );
  });

  it("keeps the homepage banner for the homepage and unreadable names", () => {
    expect(tag(pageHead("/"), "og:image")?.content).toContain("vanity-sharing-full.jpg");
    expect(tag(profileHead("bad name!"), "og:title")?.content).toBe("Wallet iD's & Blockchain Profiles");
  });
});
