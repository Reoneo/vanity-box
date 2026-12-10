import { beforeEach, describe, expect, it } from "vitest";
import { previousProfile, recordStep, resetTrail } from "./profileTrail";

describe("dock back arrow rule", () => {
  beforeEach(resetTrail);

  it("offers back when a profile was opened from another profile", () => {
    recordStep(0, "/");
    recordStep(1, "/brantly.eth");
    recordStep(2, "/meganmichelle.eth");
    expect(previousProfile(2, "/meganmichelle.eth")).toBe("brantly.eth");
  });

  it("offers nothing for a profile opened from the home page or directly", () => {
    recordStep(0, "/");
    recordStep(1, "/brantly.eth");
    expect(previousProfile(1, "/brantly.eth")).toBeNull();
    resetTrail();
    recordStep(0, "/nick.eth/");
    expect(previousProfile(0, "/nick.eth/")).toBeNull();
  });

  it("offers nothing after going back, or when the address of the same profile was only rewritten", () => {
    recordStep(1, "/brantly.eth");
    recordStep(2, "/nick.eth");
    recordStep(1, "/brantly.eth");
    expect(previousProfile(1, "/brantly.eth")).toBeNull();
    recordStep(2, "/Brantly.eth/");
    expect(previousProfile(2, "/Brantly.eth/")).toBeNull();
  });

  it("offers nothing on pages that are not profiles", () => {
    recordStep(1, "/brantly.eth");
    recordStep(2, "/messages");
    expect(previousProfile(2, "/messages")).toBeNull();
  });
});
