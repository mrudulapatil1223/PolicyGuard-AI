import type { Page } from "@playwright/test";
import { demoPassword } from "../fixtures/data";
export class Assistant {
  constructor(readonly page: Page) {}
  async signIn(role: string, password = demoPassword) {
    await this.page.goto("/");
    await this.page.getByLabel("Username").fill(role);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign in" }).click();
  }
  async ask(question: string) {
    await this.page.getByLabel("Policy question").fill(question);
    await this.page.getByRole("button", { name: "Send" }).click();
  }
}
