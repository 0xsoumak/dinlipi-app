// Signs the writer in once through the real flow; the other specs reuse its
// cookies (session + trusted device) via storageState.
import { expect, test as setup } from "@playwright/test";
import { WRITER } from "./fixtures";
import { signInNewDevice } from "./helpers";

setup("sign in: email → authenticator → PIN", async ({ page }) => {
  await signInNewDevice(page, WRITER);
  await expect(page.getByRole("textbox", { name: "Write" })).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/writer.json" });
});
