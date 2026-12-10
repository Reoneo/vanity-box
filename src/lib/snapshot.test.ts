import { describe, expect, it } from "vitest";
import { describeChoice } from "./snapshot";

const choices = ["For", "Against", "Abstain"];

describe("describeChoice", () => {
  it("names a single choice", () => {
    expect(describeChoice(2, choices)).toBe("Against");
  });
  it("names the first of a ranked or approval vote and counts the rest", () => {
    expect(describeChoice([3, 1], choices)).toBe("Abstain +1");
    expect(describeChoice([1], choices)).toBe("For");
  });
  it("names the heaviest option of a weighted vote", () => {
    expect(describeChoice({ "1": 1, "2": 5 }, choices)).toBe("Against +1");
  });
  it("falls back for private or unknown votes", () => {
    expect(describeChoice("0xencrypted", choices)).toBe("Voted");
    expect(describeChoice(9, choices)).toBe("Voted");
  });
});
