import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./Markdown";

const html = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe("Markdown", () => {
  it("renders paragraphs, line breaks, bold, italic and lists", () => {
    const out = html("First **bold** and *italic*\nsame paragraph\n\nSecond\n\n- a\n- b");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>italic</em>");
    expect(out).toContain("<br/>");
    expect(out.match(/<p>/g)).toHaveLength(2);
    expect(out).toMatch(/<ul[^>]*>\s*<li>a<\/li>/);
  });
  it("opens links to other sites in a new tab, but not links within the site", () => {
    expect(html("[eBird](https://ebird.org/profile/x)")).toMatch(/<a href="https:\/\/ebird.org\/profile\/x" target="_blank" rel="noopener noreferrer"/);
    const internal = html("[albums](/albums)");
    expect(internal).toContain('href="/albums"');
    expect(internal).not.toContain("target=");
  });
  it("never renders raw HTML: it shows as text", () => {
    const out = html("<script>alert(1)</script> <img src=x onerror=alert(1)>");
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
  });
  it("drops unsafe links", () => {
    for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x"]) {
      expect(html(`[x](${url})`)).not.toMatch(/href="\s*(javascript|data|vbscript):/i);
    }
  });
  it("shows headings and images as plain text", () => {
    const out = html("# Big\n\n![alt](https://x/y.jpg)");
    expect(out).not.toMatch(/<h1|<img/);
    expect(out).toContain("Big");
  });
  it("renders nothing for empty text", () => {
    expect(html("  \n ")).toBe("");
  });
});
