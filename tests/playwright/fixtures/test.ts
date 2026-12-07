import { test as base } from "@playwright/test";
import { Assistant } from "../pages/assistant";
import { demoPassword } from "./data";

export const test = base.extend<{
  assistant: Assistant;
  login: (
    role?: string,
    password?: string,
  ) => ReturnType<import("@playwright/test").APIRequestContext["post"]>;
}>({
  assistant: async ({ page }, use) => {
    await use(new Assistant(page));
  },
  login: async ({ request }, use) => {
    await use((username = "employee", password = demoPassword) =>
      request.post("/api/login", { data: { username, password } }),
    );
  },
});
export { expect } from "@playwright/test";
