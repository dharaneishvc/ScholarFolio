import { describe, expect, it } from "vitest";
import { apa, bibtex, ieee } from "@/lib/citations";

const input = {
  type: "Journal Article",
  title: "A useful paper",
  year: 2024,
  venue: "Example Journal",
  doi: "10.1234/example",
  url: null,
  details: { volume: "12", issue: "3", pages: "10-20" },
  people: [{ name: "Dr. Asha V. Menon", role: null }, { name: "Ravi Kumar", role: "Editor" }],
};

describe("generated citations", () => {
  it("separates authors and editors and includes DOI consistently", () => {
    expect(ieee(input)).toContain("A. V. Menon");
    expect(apa(input)).toContain("https://doi.org/10.1234/example");
    expect(bibtex(input)).toContain("editor = {Kumar, Ravi}");
    expect(bibtex(input)).toContain("doi = {10.1234/example}");
  });
});
