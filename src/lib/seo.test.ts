import { describe, expect, it } from "vitest";
import { pageHead, profileHead } from "./seo";

const tag = (head: ReturnType<typeof pageHead>, key: string) =>
  head.meta.find((m) => ("property" in m && m.property === key) || ("name" in m && m.name === key)) as
    | { content: string }
    | undefined;

describe("profile preview tags", () => {
  it("names the profile and points at its avatar card", () => {
    const head = profileHead("vitalik.eth");
    expect(tag(head, "og:title")?.content).toBe("Web3 Profile: Vitalik.Eth");
    expect(tag(head, "og:url")?.content).toBe("https://vanity.box/vitalik.eth/");
    expect(tag(head, "og:image")?.content).toContain("https://vanity.box/api/public/og/vitalik.eth.jpg");
    expect(tag(head, "twitter:image")?.content).toBe(tag(head, "og:image")?.content);
  });

  it("follows the title with the bio", () => {
    const head = profileHead("nick.eth", "Lead developer\n of ENS");
    expect(tag(head, "og:title")?.content).toBe("Web3 Profile: Nick.Eth");
    expect(tag(head, "og:description")?.content).toBe("Lead developer of ENS");
    expect(tag(head, "description")?.content).toBe("Lead developer of ENS");
  });

  it("shows only the title when the profile has no bio", () => {
    const head = profileHead("nick.eth");
    expect(tag(head, "og:description")).toBeUndefined();
    expect(tag(head, "twitter:description")).toBeUndefined();
    expect(tag(head, "description")).toBeUndefined();
  });

  it("keeps the homepage banner for the homepage and unreadable names", () => {
    expect(tag(pageHead("/"), "og:image")?.content).toContain("vanity-sharing-full.jpg");
    expect(tag(profileHead("bad name!"), "og:title")?.content).toBe("Wallet iD's & Blockchain Profiles");
  });
});
