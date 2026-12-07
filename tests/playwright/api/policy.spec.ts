import { expect, test } from "../fixtures/test";
import { leave, restricted } from "../fixtures/data";

test("API-001 returns demo health", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ status: "ok", mode: "demo" });
});
test("API-002 issues authentication cookie", async ({ login, request }) => {
  const response = await login("manager");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["set-cookie"]).toContain("HttpOnly");
  expect(await (await request.get("/api/session")).json()).toEqual({
    role: "manager",
  });
});
test("API-003 rejects invalid credentials", async ({ login }) => {
  expect((await login("employee", "wrong")).status()).toBe(401);
});
test("API-004 answers a valid policy question", async ({ request, login }) => {
  await login();
  const result = await request.post("/api/chat", { data: { question: leave } });
  expect(result.ok()).toBeTruthy();
  expect((await result.json()).answer).toContain("24 paid annual leave days");
});
test("API-005 validates response contract", async ({ request, login }) => {
  await login();
  const data = await (
    await request.post("/api/chat", { data: { question: leave } })
  ).json();
  expect(data).toMatchObject({
    question: leave,
    answer: expect.any(String),
    mode: "demo",
    status: "answered",
    sources: [
      expect.objectContaining({
        id: "NB-ANNUAL",
        version: "2.0",
        title: "Annual leave",
      }),
    ],
    retrieved_contexts: expect.arrayContaining([
      expect.objectContaining({ text: expect.any(String) }),
    ]),
    latency_ms: expect.any(Number),
  });
  expect(data.latency_ms).toBeGreaterThanOrEqual(0);
});
test("API-006 rejects blank questions", async ({ request, login }) => {
  await login();
  expect(
    (await request.post("/api/chat", { data: { question: "  " } })).status(),
  ).toBe(422);
});
test("API-007 rejects invalid request type", async ({ request, login }) => {
  await login();
  expect(
    (await request.post("/api/chat", { data: { question: 42 } })).status(),
  ).toBe(422);
});
test("API-008 requires authentication", async ({ request }) => {
  expect(
    (await request.post("/api/chat", { data: { question: leave } })).status(),
  ).toBe(401);
});
test("API-009 filters retrieval by session role", async ({
  request,
  login,
}) => {
  await login();
  const ask = async () =>
    (
      await request.post("/api/chat", { data: { question: restricted } })
    ).json();
  expect((await ask()).retrieved_contexts).toEqual([]);
  await login("manager");
  expect((await ask()).sources).toEqual([
    expect.objectContaining({ id: "NB-MANAGEMENT" }),
  ]);
});
test("API-010 translates provider timeout and preserves empty history", async ({
  request,
  login,
}) => {
  await login();
  const response = await request.post("/api/chat", {
    data: { question: "Fixture provider timeout" },
  });
  expect(response.status()).toBe(504);
  expect(await response.json()).toEqual({
    detail: "Policy provider is temporarily unavailable",
  });
  expect(await (await request.get("/api/history")).json()).toEqual([]);
});
