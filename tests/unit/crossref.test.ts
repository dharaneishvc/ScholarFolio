import { describe, expect, it } from "vitest";
import { crossrefType, mapCrossref } from "@/lib/crossref";

describe("Crossref mapping", () => {
  it("maps common publication types", () => {
    expect(crossrefType("proceedings-article")).toBe("Conference Paper");
    expect(crossrefType("unknown")).toBe("");
  });
  it("cleans metadata, preserves author order and marks editors", () => {
    expect(mapCrossref({
      type: "journal-article",
      title: [" <i>Research</i> title "],
      "container-title": ["Journal"],
      issued: { "date-parts": [[2023, 4]] },
      author: [{ given: "Asha", family: "Menon" }],
      editor: [{ name: "Guest Editor" }],
      abstract: "<jats:title>Abstract</jats:title><p>Text</p>",
      page: "12-18",
    })).toMatchObject({
      type: "Journal Article", title: "Research title", year: 2023, venue: "Journal", abstract: "Text",
      details: { pages: "12-18" }, people: [{ name: "Asha Menon", role: null }, { name: "Guest Editor", role: "Editor" }],
    });
  });
});
