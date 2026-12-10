import { describe, expect, it } from "bun:test";
import { isPreviewFetcher, parseProfileName, previewHtml } from "./share-preview.js";

describe("share link worker", () => {
  it("gives every chat app the preview page and sends people to the profile", () => {
    for (const ua of [
      "TelegramBot (like TwitterBot)",
      "Twitterbot/1.0",
      "WhatsApp/2.23.20.0",
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)",
      "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "",
    ]) expect(isPreviewFetcher(ua)).toBe(true);
    expect(isPreviewFetcher("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36")).toBe(false);
    expect(isPreviewFetcher("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
  });

  it("accepts profile names and rejects anything else", () => {
    expect(parseProfileName("Vitalik.eth")).toBe("vitalik.eth");
    expect(parseProfileName("%3Cscript%3E")).toBeNull();
    expect(parseProfileName("a/b")).toBeNull();
  });

  it("previews the avatar card, never the bio, and points back to the profile", () => {
    const html = previewHtml("vitalik.eth", "https://img.example/card.jpg");
    expect(html).toContain('<meta property="og:image" content="https://img.example/card.jpg" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('<meta property="og:title" content="Vitalik.Eth — Vanity ID | Web3 Profile" />');
    expect(html).toContain('<link rel="canonical" href="https://vanity.box/vitalik.eth/" />');
  });
});
