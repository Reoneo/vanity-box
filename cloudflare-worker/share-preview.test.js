import { describe, expect, it, spyOn } from "bun:test";
import { buildCard, pageMedia, vanityMedia, cardImageUrl, cardSvg, defaultBannerUrl, isPreviewFetcher, parseProfileName, previewHtml, cleanBio, udBio, sniffImageType, embeddedRaster, udAvatar, socialAvatar, rasterImageUrl } from "./share-preview.js";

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

  it("titles the preview Web3 Profile: <name> and points back to the profile", () => {
    const html = previewHtml("vitalik.eth", "https://img.example/card.jpg");
    expect(html).toContain('<meta property="og:image" content="https://img.example/card.jpg" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('<meta property="og:title" content="Web3 Profile: Vitalik.Eth" />');
    expect(html).toContain('<link rel="canonical" href="https://vanity.box/vitalik.eth/" />');
  });

  it("follows the title with the bio, and shows only the title when there is no bio", () => {
    const withBio = previewHtml("nick.eth", "https://img.example/card.jpg", "Lead developer\n of ENS");
    expect(withBio).toContain('<meta property="og:description" content="Lead developer of ENS" />');
    expect(withBio).toContain('<meta name="twitter:description" content="Lead developer of ENS" />');
    const noBio = previewHtml("nick.eth", "https://img.example/card.jpg");
    expect(noBio).not.toContain("description");
  });

  it("keeps a long bio to 200 characters and reads Unstoppable bios from the profile or its records", () => {
    expect(cleanBio("a".repeat(300))).toHaveLength(200);
    expect(udBio({ profile: { description: "Hello" } })).toBe("Hello");
    expect(udBio({ profile: {}, records: { "social.bio.value": "From records" } })).toBe("From records");
    expect(udBio(null)).toBe("");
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
    expect(cardImageUrl("vitalik.eth")).toBe("https://vanity.box/api/public/og/vitalik.eth.jpg?v=13");
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});

describe(".vanity preview images", () => {
  it("selects IPFS avatar and header from authoritative records over stale profile images", () => {
    const media = vanityMedia({ profile: { imagePath: "https://old.example/avatar.jpg", coverPath: "https://old.example/header.jpg" }, records: { "social.picture.value": "ipfs://old" } }, { properties: { records: { "social.picture.value": "ipfs://avatar/image.png", "social.cover.value": "ipfs://header/banner.jpg" } } });
    expect(media.avatar).toBe("https://ipfs.io/ipfs/avatar/image.png");
    expect(media.banner).toBe("https://ipfs.io/ipfs/header/banner.jpg");
  });

  it("reads IPFS images stored directly in the public profile", () => {
    expect(vanityMedia({ profile: { imagePath: "ipfs://ipfs/avatar", coverPath: "ipfs://header" } }, null)).toEqual({ avatar: "https://ipfs.io/ipfs/avatar", banner: "https://ipfs.io/ipfs/header" });
  });

  it("renders only the default header when no owner-set images exist", async () => {
    const requested = [];
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requested.push(url);
      if (url.includes("/profile/public/")) return Response.json({ profile: { imageType: "default", imagePath: "https://api.unstoppabledomains.com/metadata/image-src/mrs.vanity?withOverlay=false" }, records: {} });
      if (url.includes("/metadata/")) return Response.json({ image: "https://api.unstoppabledomains.com/metadata/image-src/mrs.vanity.svg" });
      if (url === defaultBannerUrl("mrs.vanity")) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
      throw new Error(`Unexpected image request: ${url}`);
    });
    try {
      const card = await buildCard("mrs.vanity");
      expect(card?.svg.match(/<image /g)?.length).toBe(1);
      expect(card?.svg).toContain('width="1200" height="630" preserveAspectRatio="xMidYMid slice"');
      expect(requested).toContain(defaultBannerUrl("mrs.vanity"));
      expect(requested.some((url) => url.includes("default-avatar") || url.includes("og-image"))).toBe(false);
    } finally { fetchMock.mockRestore(); }
  });
  it("uses the linked Vanity profile's avatar and header, as the profile page does", async () => {
    const jpg = () => new Response(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    const wallet = `0x${"1c".repeat(32)}`;
    const requested = [];
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requested.push(url);
      if (url.includes("/profile/public/")) return Response.json({ profile: { imageType: "default" }, metadata: { owner: "0xF47eca860a1ff9ad4c7fa832fbc05a4eb0e8329f" }, records: {} });
      if (url.includes("/metadata/")) return Response.json({});
      if (url.endsWith("/get-iota-name-by-evm")) {
        expect(JSON.parse(init.body).evmAddresses).toEqual(["0xf47eca860a1ff9ad4c7fa832fbc05a4eb0e8329f"]);
        return Response.json({ success: true, iotaName: `${wallet}.iota` });
      }
      if (url.endsWith("/verify-profile-integrity")) {
        expect(JSON.parse(init.body).iotaName).toBe(wallet);
        return Response.json({ verified: true, profile: { avatarUrl: "https://img.example/avatar.jpg", headerUrl: "https://img.example/header.jpg" } });
      }
      if (url.startsWith("https://img.example/")) return jpg();
      throw new Error(`Unexpected request: ${url}`);
    });
    try {
      const card = await buildCard("mrs.vanity");
      expect(card?.svg.match(/<image /g)?.length).toBe(2);
      expect(requested).toContain("https://img.example/avatar.jpg");
      expect(requested).toContain("https://img.example/header.jpg");
      expect(requested).not.toContain(defaultBannerUrl("mrs.vanity"));
    } finally { fetchMock.mockRestore(); }
  });

  it("puts the linked profile's avatar first and the name's own header first, like the profile page", () => {
    const own = { avatar: "https://own/avatar", banner: "https://own/header" };
    const linked = { avatar: "https://linked/avatar", banner: "https://linked/header" };
    expect(pageMedia(own, linked)).toEqual({ avatar: "https://linked/avatar", avatarFallback: own.avatar, banner: "https://own/header" });
    expect(pageMedia({ avatar: null, banner: null }, linked)).toEqual({ ...linked, avatarFallback: null });
    expect(pageMedia(own, { avatar: null, banner: null })).toEqual({ ...own, avatarFallback: null });
  });
});

describe("Unstoppable name pictures", () => {
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

  it("takes the real picture out of the drawing Unstoppable wraps it in", () => {
    const image = embeddedRaster(`<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,${png}"/></svg>`);
    expect(image.type).toBe("image/png");
    expect(image.bytes.length).toBeGreaterThan(40);
    expect(embeddedRaster("<svg><text>brad.crypto</text></svg>")).toBeNull();
    expect(embeddedRaster(`not a drawing data:image/png;base64,${png}`)).toBeNull();
  });

  it("uses the owner's picture, else the name's Unstoppable artwork, and nothing for other names", () => {
    expect(udAvatar("sandy.nft", { profile: { imagePath: "https://storage.example/sandy.png" } })).toBe("https://storage.example/sandy.png");
    expect(udAvatar("matt.x", { profile: {} })).toBe("https://api.unstoppabledomains.com/metadata/image-src/matt.x?withOverlay=false");
    expect(udAvatar("someone.lens", null)).toBeNull();
  });

  it("uses the linked account's picture when the name has none of its own", () => {
    const entries = [
      { identity: "spydansr.base.eth", platform: "basenames", avatar: null },
      { identity: "spydansr.base.eth", platform: "farcaster", avatar: "https://res.example/spyda.jpg" },
    ];
    expect(socialAvatar("spydansr.base.eth", entries)).toBe("https://res.example/spyda.jpg");
    expect(socialAvatar("a.eth", [{ identity: "other", avatar: "https://x.example/o.png" }, { identity: "a.eth", avatar: "ipfs://abc" }])).toBe("https://ipfs.io/ipfs/abc");
    expect(socialAvatar("a.eth", [{ identity: "a.eth", avatar: null }])).toBeNull();
    expect(socialAvatar("a.eth", null)).toBeNull();
  });
});

describe("renderer-compatible avatar pictures", () => {
  it("requests JPEG for Cloudinary automatic-format and phone-photo images without changing other hosts", () => {
    expect(rasterImageUrl("https://res.cloudinary.com/base-app/image/upload/f_auto/v123/avatar.jpg"))
      .toBe("https://res.cloudinary.com/base-app/image/upload/f_jpg/f_jpg/v123/avatar.jpg");
    expect(rasterImageUrl("https://res.cloudinary.com/demo/image/upload/v123/photo.heic"))
      .toBe("https://res.cloudinary.com/demo/image/upload/f_jpg/v123/photo.heic");
    expect(rasterImageUrl("https://other.example/avatar.png")).toBe("https://other.example/avatar.png");
  });

  it("embeds Spydansr's social avatar as JPEG in the actual card instead of automatic WebP", async () => {
    const avatar = "https://res.cloudinary.com/base-app/image/upload/f_auto/v123/spyda.jpg";
    const requested = [];
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requested.push(url);
      if (url.includes("api.web3.bio/profile/")) return Response.json([
        { identity: "spydansr.base.eth", platform: "basenames", avatar: null },
        { identity: "spydansr.base.eth", platform: "farcaster", avatar },
      ]);
      if (url.includes("/og-image")) return new Response("<svg/>");
      if (url === rasterImageUrl(avatar) || url === defaultBannerUrl("spydansr.base.eth")) return new Response(jpg);
      throw new Error(`Unexpected request: ${url}`);
    });
    try {
      const card = await buildCard("spydansr.base.eth");
      expect(requested).toContain(rasterImageUrl(avatar));
      expect(requested).not.toContain(avatar);
      expect(requested.some((url) => url.includes("default-avatar"))).toBe(false);
      expect(card.svg.match(/data:image\/jpeg;base64,/g)?.length).toBe(2);
    } finally { fetchMock.mockRestore(); }
  });
});
