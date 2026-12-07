import { expect, test } from "../fixtures/test";
import { leave, restricted } from "../fixtures/data";

for (const [id, role] of [
  ["UI-001", "employee"],
  ["UI-002", "manager"],
]) {
  test(id + " authenticates " + role, async ({ assistant, page }) => {
    await assistant.signIn(role);
    await expect(page.getByText("Signed in as " + role)).toBeVisible();
  });
}
test("UI-003 rejects invalid credentials", async ({ assistant, page }) => {
  await assistant.signIn("employee", "wrong");
  await expect(page.getByRole("alert")).toHaveText("Invalid demo credentials");
});
test.describe("authenticated assistant", () => {
  test.beforeEach(async ({ assistant }) => {
    await assistant.signIn("employee");
  });
  test("UI-004 exposes chat controls and demo mode", async ({ page }) => {
    await expect(page.getByLabel("Policy question")).toBeVisible();
    await expect(page.getByText(/Offline demo/)).toBeVisible();
  });
  test("UI-005 submits the entered policy question", async ({
    assistant,
    page,
  }) => {
    const sent = page.waitForRequest(
      (r) => r.url().endsWith("/api/chat") && r.method() === "POST",
    );
    await assistant.ask(leave);
    expect((await sent).postDataJSON()).toEqual({ question: leave });
  });
  test("UI-006 renders answer and measured latency", async ({
    assistant,
    page,
  }) => {
    await assistant.ask(leave);
    await expect(page.getByRole("log")).toContainText(
      "24 paid annual leave days",
    );
    await expect(page.getByText(/Response time: [\d.]+ ms/)).toBeVisible();
  });
  test("UI-007 cites the active policy version", async ({
    assistant,
    page,
  }) => {
    await assistant.ask(leave);
    await expect(page.getByText("Annual leave · v2.0")).toBeVisible();
  });
  test("UI-008 exposes loading and recovers when the response arrives", async ({
    assistant,
    page,
  }) => {
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/chat", async (route) => {
      await barrier;
      await route.continue();
    });
    try {
      await assistant.ask(leave);
      await expect(page.getByRole("status")).toBeVisible();
      await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
    } finally {
      release();
    }
    await expect(page.getByRole("status")).toBeHidden();
    await expect(page.getByRole("log")).toContainText(leave);
  });
  test("UI-009 persists session history across reload and clears it", async ({
    assistant,
    page,
  }) => {
    await assistant.ask(leave);
    await expect(page.getByRole("log")).toContainText(leave);
    await page.reload();
    await expect(page.getByRole("log")).toContainText(leave);
    await page.getByRole("button", { name: "Clear conversation" }).click();
    await expect(page.getByRole("log")).toBeEmpty();
  });
  test("UI-010 restricts management policy in chat and library", async ({
    assistant,
    page,
  }) => {
    await assistant.ask(restricted);
    await expect(page.getByRole("log")).toContainText(
      "policies available to you",
    );
    await page.getByRole("button", { name: "Policy library" }).click();
    await expect(page.getByRole("list")).toContainText("Annual leave");
    await expect(page.getByRole("list")).not.toContainText(
      "Confidential management policy",
    );
  });
});
