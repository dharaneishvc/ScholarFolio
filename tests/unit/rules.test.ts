import { describe, expect, it } from "vitest";
import { isCollegeEmail, keepMe, maySignIn, nameWords, nextSlug, normDoi, personSlug, placeIds, plainText, researchSlug, safeCell, safeNext, webUrl } from "@/lib/rules";

describe("Fill from DOI keeps the signed-in person", () => {
  type Draft = { key: number; person_id: number | null; role: string | null; matches: { id: number }[] };
  const me: Draft = { key: 0, person_id: 7, role: "Editor", matches: [{ id: 7 }] };
  const author = (key: number, ids: number[]): Draft => ({ key, person_id: null, role: null, matches: ids.map((id) => ({ id })) });
  it("links them on the first author line that lists them", () => {
    expect(keepMe([author(1, [3]), author(2, [7, 3]), author(3, [7])], me).map((p) => p.person_id)).toEqual([null, 7, null]);
  });
  it("adds them at the end, as they were, when no author line lists them", () => {
    expect(keepMe([author(1, [3])], me)).toEqual([author(1, [3]), me]);
  });
});

describe("stable page addresses", () => {
  it("removes titles from people and falls back for non-Latin titles", () => {
    expect(personSlug("Dr. Asha V. Menon")).toBe("asha-v-menon");
    expect(researchSlug("മലയാളം", "Publication", 2024)).toBe("publication-2024");
    expect(nextSlug("paper", ["paper", "paper-2"])).toBe("paper-3");
  });
});

describe("DOI, URLs and institute email", () => {
  it("normalises DOI forms and rejects invalid values", () => {
    expect(normDoi("https://doi.org/10.1234/AbC")).toBe("10.1234/abc");
    expect(normDoi("doi: 10.1234/abc")).toBe("10.1234/abc");
    expect(normDoi("not-a-doi")).toBeNull();
  });
  it("accepts only exact configured mail domains and web protocols", () => {
    expect(isCollegeEmail("a@sample.edu", ["sample.edu"])).toBe(true);
    expect(isCollegeEmail("a@evil-sample.edu", ["sample.edu"])).toBe(false);
    expect(webUrl("linkedin.com/in/a")).toBe("https://linkedin.com/in/a");
    expect(webUrl("javascript:alert(1)")).toBeNull();
  });
  it("signs in a college email, or an outside one only when it is on the access list", () => {
    expect(maySignIn("a@sample.edu", ["sample.edu"], false)).toBe(true);
    expect(maySignIn("a@gmail.com", ["sample.edu"], false)).toBe(false);
    expect(maySignIn("a@gmail.com", ["sample.edu"], true)).toBe(true);
    expect(maySignIn("a@gmail.com", [], false)).toBe(true);
  });
});

describe("literal search and place anchors", () => {
  it("escapes wildcard characters and drops titles", () => {
    expect(nameWords("Dr. Asha_% Menon")).toEqual(["%Asha\\_\\%%", "%Menon%"]);
  });
  it("keeps same-named departments unique across schools", () => {
    const ids = placeIds([
      { school: "Computing", department: "AI" },
      { school: "Engineering", department: "AI" },
      { school: "Computing", department: null },
    ]);
    expect(ids.get("Computing|AI")).toBe("computing-ai");
    expect(ids.get("Engineering|AI")).toBe("engineering-ai");
    expect(ids.get("Computing|")).toBe("computing");
  });
});

describe("link previews", () => {
  it("turns Markdown into plain words, and does not cut an emoji in half", () => {
    expect(plainText("## Aim\n**Bold**, _soft_ and [a link](https://x.org) with `code`.\n- one\n<b>tag</b> snake_case")).toBe("Aim Bold, soft and a link with code. one tag snake_case");
    expect(plainText("😀".repeat(10), 5)).toBe("😀😀😀😀…");
  });
});

describe("redirect and CSV safety", () => {
  it("allows only local next paths and protects spreadsheet formulas", () => {
    expect(safeNext("/people/asha?x=1#top")).toBe("/people/asha?x=1#top");
    // Browsers drop tabs and line breaks, so "/<tab>/evil" is "//evil" to them.
    for (const bad of ["//example.com", "/\\example.com", "/\t/example.com", "/\n\\example.com", "https://example.com", "", null]) expect(safeNext(bad)).toBe("/me");
    expect(safeCell("=1+1")).toBe("'=1+1");
  });
});
