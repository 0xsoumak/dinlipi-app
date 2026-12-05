import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { toast } from "./helpers";

const writeBox = (page: Page) => page.getByRole("textbox", { name: "Write" });

test.describe("a page, start to finish", () => {
  test("write → put down → feeling → calendar → edit → delete → undo", async ({ page }) => {
    const words = `e2e: the kettle sang ${Date.now()}`;
    await page.goto("/");

    // Write and put it down; the page clears and asks how it felt.
    await writeBox(page).fill(words);
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Put it down" }).click();
    await expect(writeBox(page)).toHaveValue("");
    const ask = page.getByRole("dialog");
    await expect(ask).toContainText("How did that feel?");
    await ask.getByRole("button", { name: "Good" }).click();
    await expect(ask).toContainText("Noted: good.");

    // Today in the calendar has it, with the feeling.
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Calendar" })
      .click();
    const card = page.getByRole("link", { name: new RegExp(words) });
    await expect(card).toBeVisible();
    await expect(card).toContainText("Good");

    // Edit: changes save as you type.
    await card.click();
    await page.getByRole("button", { name: "Edit" }).click();
    const entry = page.getByRole("textbox", { name: "Entry" });
    await entry.fill(`${words}, and then it rained`);
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await entry.blur();

    // Delete, then Undo brings it back.
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/calendar/);
    await expect(toast(page)).toContainText("Entry deleted.");
    await expect(page.getByRole("link", { name: new RegExp(words) })).toBeHidden();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("link", { name: /and then it rained/ })).toBeVisible();
  });

  test("a draft survives a reload", async ({ page }) => {
    await page.goto("/");
    await writeBox(page).fill("half a thought");
    await page.reload();
    await expect(writeBox(page)).toHaveValue("half a thought");
    await writeBox(page).fill("");
  });

  test("offline: put down, then saved once the connection is back", async ({ page, context }) => {
    const words = `e2e offline ${Date.now()}`;
    await page.goto("/");
    await expect(writeBox(page)).toBeVisible();
    await context.setOffline(true);
    await writeBox(page).fill(words);
    await page.getByRole("button", { name: "Put it down" }).click();
    await expect(page.getByText("1 page waiting to sync")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Skip" }).click();
    await context.setOffline(false);
    await expect(page.getByText("1 page waiting to sync")).toBeHidden({ timeout: 15_000 });
    await page.goto("/search?q=" + encodeURIComponent(words));
    await expect(page.getByRole("link", { name: new RegExp(words) })).toBeVisible();
  });
});

test.describe("keyboard", () => {
  test("Ctrl + Enter puts the page down; arrows turn the calendar", async ({ page }) => {
    await page.goto("/");
    await writeBox(page).fill("e2e keyboard page");
    await writeBox(page).press("Control+Enter");
    await expect(writeBox(page)).toHaveValue("");
    await page.getByRole("dialog").getByRole("button", { name: "Skip" }).click();

    await page.goto("/calendar");
    const title = page.getByRole("heading", { level: 1 });
    const before = await title.textContent();
    await page.keyboard.press("ArrowLeft");
    await expect(title).not.toHaveText(before!);
    await page.keyboard.press("ArrowRight");
    await expect(title).toHaveText(before!);
  });
});

test.describe("with years of pages", () => {
  test("the year view and search stay quick", async ({ page }) => {
    let start = Date.now();
    await page.goto("/calendar?view=year");
    await expect(page.locator(".year-grid:not([aria-busy])")).toBeVisible();
    await expect(page.locator(".year-grid .dt[style]").first()).toBeVisible();
    expect(Date.now() - start).toBeLessThan(4000);

    start = Date.now();
    await page.goto("/search?q=rain");
    await expect(page.locator(".entry").first()).toBeVisible();
    expect(Date.now() - start).toBeLessThan(4000);
  });
});

test.describe("accessibility (axe)", () => {
  // Checked at rest: fades and staggered cells would be caught half-drawn.
  test.use({ reducedMotion: "reduce" });

  const pages: [string, string][] = [
    ["write", "/"],
    ["calendar", "/calendar"],
    ["year", "/calendar?view=year"],
    ["search", "/search?q=rain"],
    ["security", "/security"],
  ];
  for (const [name, path] of pages) {
    test(`${name} has no axe violations`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test("dark: calendar and an entry have no axe violations", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/calendar");
    await page.waitForLoadState("networkidle");
    const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    await page.locator(".entry").first().click();
    await expect(page.getByRole("button", { name: "Delete" })).toBeVisible();
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  });

  test("an entry has no axe violations", async ({ page }) => {
    await page.goto("/calendar");
    await page.locator(".entry").first().click();
    await expect(page.getByRole("button", { name: "Delete" })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test("the look panel has no axe violations", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Look and feel" }).click();
    const results = await new AxeBuilder({ page }).include("#look").analyze();
    expect(results.violations).toEqual([]);
  });

  test("sign-in has no axe violations", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto("/sign-in");
    await expect(page.getByLabel("Email")).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    await ctx.close();
  });
});
