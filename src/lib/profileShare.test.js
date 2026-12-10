import { describe, expect, it } from "bun:test";
import { profilePreviewImageUrl, profileShareUrl } from "./profileShare";

describe("profileShareUrl", () => {
  it("ends dotted profile names with a slash so the link opens", () => {
    expect(profileShareUrl("https://vanity.box", "vitalik.eth")).toBe("https://vanity.box/vitalik.eth/");
  });
  it("does not double slashes", () => {
    expect(profileShareUrl("https://vanity.box/", "/mrs.vanity/")).toBe("https://vanity.box/mrs.vanity/");
  });
});

describe("profilePreviewImageUrl", () => {
  it("keys the preview image on the lowercase name only", () => {
    expect(profilePreviewImageUrl("https://x.supabase.co", "Vitalik.eth")).toBe(
      "https://x.supabase.co/functions/v1/og-image?username=vitalik.eth",
    );
  });
});
