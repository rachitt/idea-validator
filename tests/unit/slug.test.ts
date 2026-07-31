import { describe, expect, it } from "vitest";

import { slugify, uniqueSlug } from "@/lib/utils/slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Prospect Intelligence for Agencies")).toBe(
      "prospect-intelligence-for-agencies",
    );
  });

  it("strips punctuation and collapses separators", () => {
    expect(slugify("A/B  test — round #2!")).toBe("a-b-test-round-2");
  });

  it("returns an empty string when nothing usable remains", () => {
    expect(slugify("!!! ???")).toBe("");
  });

  it("caps length so slugs stay readable in URLs", () => {
    expect(slugify("a".repeat(200)).length).toBe(60);
  });
});

describe("uniqueSlug", () => {
  it("returns the base when it is free", () => {
    expect(uniqueSlug("acme", new Set())).toBe("acme");
  });

  it("skips past every taken suffix", () => {
    expect(uniqueSlug("acme", new Set(["acme", "acme-2", "acme-3"]))).toBe(
      "acme-4",
    );
  });
});
