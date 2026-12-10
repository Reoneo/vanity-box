import { describe, expect, it } from "bun:test";
import { profileNameFromPath, profilePreviewImageUrl, profileShareUrl } from "./profileShare";

describe("profileShareUrl", () => {
  it("shares the profile's own vanity.box address, ending with a slash so previews load", () => {
    expect(profileShareUrl("vitalik.eth")).toBe("https://vanity.box/vitalik.eth/");
  });
  it("normalises slashes and casing", () => {
    expect(profileShareUrl("/Mrs.Vanity/")).toBe("https://vanity.box/mrs.vanity/");
  });
});

describe("profilePreviewImageUrl", () => {
  it("names a JPG rendering of the profile's current card", () => {
    // A plain .jpg file on vanity.box itself, like the homepage picture.
    expect(profilePreviewImageUrl("Vitalik.eth")).toMatch(/^https:\/\/vanity\.box\/api\/public\/og\/vitalik\.eth\.jpg\?v=\d+$/);
  });
});

describe("profileNameFromPath", () => {
  it("reads the profile name from a profile address, with or without the slash", () => {
    expect(profileNameFromPath("/vitalik.eth/")).toBe("vitalik.eth");
    expect(profileNameFromPath("/Mrs.Vanity")).toBe("Mrs.Vanity");
  });
  it("treats the homepage and other pages as not a profile", () => {
    expect(profileNameFromPath("/")).toBeNull();
    expect(profileNameFromPath("/messages")).toBeNull();
    expect(profileNameFromPath("/a/b")).toBeNull();
  });
});
