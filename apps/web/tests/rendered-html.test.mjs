import assert from "node:assert/strict";
import test from "node:test";

async function request(path, headers = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the public savings-circle landing page", async () => {
  const response = await request("/", { accept: "text/html" });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /Save toward what matters\. Find a circle that fits\./i);
  assert.match(html, /No real identity check or money movement/i);
  assert.match(html, /Find a circle/i);
});

test("health endpoint identifies the sandbox as not ready for real money", async () => {
  const response = await request("/api/health", { accept: "application/json" });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "ok");
  assert.equal(body.readyForRealMoney, false);
});
