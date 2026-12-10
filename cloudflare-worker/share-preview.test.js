import { describe, expect, it } from "bun:test";
import { cardImageUrl, cardSvg, isPreviewFetcher, parseProfileName, previewHtml, sniffImageType } from "./share-preview.js";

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

  it("draws the avatar 25% smaller, with rounded corners, on the site's gold gradient", () => {
    const svg = cardSvg("data:image/jpeg;base64,AAAA");
    expect(svg).toContain('width="473" height="473"'); // 75% of the 630px card height
    expect(svg).toContain('rx="64"');
    expect(svg).toContain('stop-color="#D4AF37"');
    expect(svg).toContain('stop-color="#F4E4BC"');
    expect(svg).toContain('clip-path="url(#round)"');
  });

  it("names a JPG rendering of the card and only embeds images it recognises", () => {
    expect(new URL(cardImageUrl("vitalik.eth")).searchParams.get("url")).toBe("id.vanity.box/card/vitalik.eth.svg");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});
