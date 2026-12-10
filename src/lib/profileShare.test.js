import { describe, expect, it } from "bun:test";
import { profilePreviewImageUrl, profileShareUrl } from "./profileShare";

describe("profileShareUrl", () => {
  it("shares profiles through the preview address", () => {
    expect(profileShareUrl("vitalik.eth")).toBe("https://id.vanity.box/vitalik.eth");
  });
  it("normalises slashes and casing", () => {
    expect(profileShareUrl("/Mrs.Vanity/")).toBe("https://id.vanity.box/mrs.vanity");
  });
});

describe("profilePreviewImageUrl", () => {
  it("keys the preview image on the lowercase name only", () => {
    expect(profilePreviewImageUrl("Vitalik.eth")).toBe("https://id.vanity.box/og/vitalik.eth.jpg");
  });
});
