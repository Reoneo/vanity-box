import { describe, expect, it } from "bun:test";
import { cardImageUrl, cardSvg, defaultBannerUrl, isPreviewFetcher, parseProfileName, previewHtml, sniffImageType } from "./share-preview.js";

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

  it("draws the avatar centred with rounded corners, 10% smaller than before, on the header banner", () => {
    const svg = cardSvg("data:image/jpeg;base64,AAAA", "data:image/jpeg;base64,BBBB");
    expect(svg).toContain('x="387" y="102" width="426" height="426"'); // 473px less 10%, centred on 1200x630
    expect(svg).toContain('rx="58"');
    expect(svg).toContain('clip-path="url(#round)"');
    expect(svg).toContain('<image x="0" y="0" width="1200" height="630" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/jpeg;base64,BBBB"/>');
    expect(svg).not.toContain('fill="url(#gold)"');
  });

  it("falls back to the site's gold gradient when no banner can be loaded", () => {
    const svg = cardSvg("data:image/jpeg;base64,AAAA", null);
    expect(svg).toContain('fill="url(#gold)"');
    expect(svg).toContain('width="426" height="426"');
  });

  it("uses the profile page's default banner when a profile has none of its own", () => {
    expect(defaultBannerUrl("vitalik.eth")).toBe("https://vanity.box/share/default-ens-header.jpg");
    expect(defaultBannerUrl("mrs.vanity")).toBe("https://vanity.box/share/default-header.jpg");
  });

  it("names a JPG rendering of the card and only embeds images it recognises", () => {
    expect(new URL(cardImageUrl("vitalik.eth")).searchParams.get("url")).toBe("id.vanity.box/card/vitalik.eth.svg?v=4");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});
