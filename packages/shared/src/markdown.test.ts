import { describe, expect, it } from "vitest";
import {
  continueList,
  escapeHtml,
  markdownToPlain,
  renderMarkdown,
  renderMarkdownInline,
} from "./markdown";

describe("renderMarkdown", () => {
  it("makes paragraphs and keeps single line breaks", () => {
    expect(renderMarkdown("one\ntwo\n\nthree")).toBe("<p>one<br>two</p><p>three</p>");
  });

  it("renders bold and italic", () => {
    expect(renderMarkdown("**so** tired, *really*")).toBe(
      "<p><strong>so</strong> tired, <em>really</em></p>",
    );
  });

  it("leaves lone stars and maths alone", () => {
    expect(renderMarkdown("2 * 3 * 4")).toBe("<p>2 * 3 * 4</p>");
    expect(renderMarkdown("snake_case_word")).toBe("<p>snake_case_word</p>");
  });

  it("renders bullet and numbered lists, keeping the start number", () => {
    expect(renderMarkdown("- milk\n* eggs\n• tea")).toBe(
      "<ul><li>milk</li><li>eggs</li><li>tea</li></ul>",
    );
    expect(renderMarkdown("3. three\n4) four")).toBe(
      '<ol start="3"><li>three</li><li>four</li></ol>',
    );
    expect(renderMarkdown("- a\n1. b")).toBe("<ul><li>a</li></ul><ol><li>b</li></ol>");
  });

  it("renders quotes", () => {
    expect(renderMarkdown("> she said\n> it's fine\nand it was")).toBe(
      "<blockquote>she said<br>it&#39;s fine</blockquote><p>and it was</p>",
    );
  });

  it("links [text](url) and bare URLs, opening in a new tab", () => {
    expect(renderMarkdown("[a song](https://example.com/x)")).toBe(
      '<p><a href="https://example.com/x" target="_blank" rel="noopener noreferrer">a song</a></p>',
    );
    expect(renderMarkdown("see https://www.example.com/page.")).toBe(
      '<p>see <a href="https://www.example.com/page" target="_blank" rel="noopener noreferrer">example.com/page</a>.</p>',
    );
  });

  it("handles Windows line endings", () => {
    expect(renderMarkdown("a\r\nb")).toBe("<p>a<br>b</p>");
  });
});

describe("HTML safety", () => {
  it("escapes everything that could be markup", () => {
    expect(renderMarkdown(`<script>alert("x")</script> & 'q'`)).toBe(
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;q&#39;</p>",
    );
    expect(renderMarkdown("<img src=x onerror=alert(1)>")).not.toContain("<img");
  });

  it("never links javascript: or data: URLs", () => {
    const html = renderMarkdown("[click](javascript:alert(1)) [x](data:text/html,hi)");
    expect(html).not.toContain("<a");
    expect(html).not.toContain('href="javascript');
  });

  it("cannot break out of an href attribute", () => {
    const html = renderMarkdown('https://example.com/"onmouseover="alert(1)');
    expect(html).not.toMatch(/"\s*onmouseover=/);
    expect(html).toContain("&quot;onmouseover=&quot;");
  });

  it("escapes markup inside link text and list items", () => {
    expect(renderMarkdown("[<b>x</b>](https://e.com)")).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(renderMarkdown("- <i>")).toBe("<ul><li>&lt;i&gt;</li></ul>");
  });

  it("escapes the five special characters", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
});

describe("renderMarkdownInline", () => {
  it("keeps marks, shows links without making them clickable", () => {
    expect(renderMarkdownInline("**hi** https://example.com\n- item\n> q")).toBe(
      '<strong>hi</strong> <span class="link">example.com</span>\n• item\n<em>q</em>',
    );
  });
});

describe("markdownToPlain", () => {
  it("strips marks for search results and previews", () => {
    expect(markdownToPlain("**bold** and *soft* [a](https://e.com)\n- one\n> two")).toBe(
      "bold and soft a\n• one\ntwo",
    );
  });
});

describe("continueList", () => {
  it("continues bullets and counts numbers up", () => {
    expect(continueList("- milk")).toEqual({ next: "- " });
    expect(continueList("  * nested")).toEqual({ next: "  * " });
    expect(continueList("9. nine")).toEqual({ next: "10. " });
    expect(continueList("2) two")).toEqual({ next: "3) " });
  });

  it("ends the list on an empty item, ignores plain lines", () => {
    expect(continueList("- ")).toEqual({ end: true });
    expect(continueList("just text")).toBeNull();
  });
});

describe("placeholders", () => {
  it("never mistake ordinary text for a held link", () => {
    expect(renderMarkdown("E000 0 E000 and https://e.com")).toBe(
      '<p>E000 0 E000 and <a href="https://e.com" target="_blank" rel="noopener noreferrer">e.com</a></p>',
    );
  });
});
