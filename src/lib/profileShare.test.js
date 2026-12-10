import { describe, expect, it } from "bun:test";
import { profilePreviewImageUrl, profileShareUrl } from "./profileShare";

describe("profileShareUrl", () => {
  it("shares the profile's own vanity.box address, ending with a slash so previews load", () => {
    expect(profileShareUrl("vitalik.eth")).toBe("https://vanity.box/vitalik.eth/");
  });
  it("normalises slashes and casing", () => {
    expect(profileShareUrl("/Mrs.Vanity/")).toBe("https://vanity.box/mrs.vanity/");
  });
});

describe("profilePreviewImageUrl", () => {
  it("keys the preview image on the lowercase name only", () => {
    const url = new URL(profilePreviewImageUrl("Vitalik.eth"));
    expect(url.origin).toBe("https://wsrv.nl");
    expect(url.searchParams.get("url")).toBe("id.vanity.box/card/vitalik.eth.svg");
    expect(url.searchParams.get("output")).toBe("jpg");
  });
});
