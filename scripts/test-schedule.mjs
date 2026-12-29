#!/usr/bin/env node
/**
 * test-schedule.mjs — the live refresh must never sit on the startup path.
 *
 * The contract this file locks down:
 *
 *   1. A recent catalog costs zero network. If the store was refreshed inside
 *      the TTL, the refresh answers from cache and issues no request at all.
 *   2. A stale (or missing) catalog does NOT block. The call returns the cached
 *      list immediately and the fetch runs detached, landing in the store for
 *      the next session. A slow gateway therefore cannot hold startup hostage.
 *   3. Concurrent sessions do not stampede. A second session that runs while an
 *      attempt is still fresh is throttled: one gateway, one GET.
 *   4. An explicit refresh (ctx.force) DOES wait, and persists what it learned.
 *      "On demand" has to be the one path where the caller gets the new list in
 *      the same run, otherwise there is no way to ask for freshness.
 *   5. PI_OPENDESIGN_TTL_HOURS decides staleness; 0 means "always due".
 *
 * Everything here runs offline: `fetch` is replaced before the module loads,
 * and any request other than the simulated `GET /models` throws.
 */

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = join(new URL(".", import.meta.url).pathname, "..");
const load = (file) => import(pathToFileURL(join(ROOT, file)).href);

// The suite must exercise the live layer even when the running shell has the
// kill switch on (Gentle Shell sets PI_OPENDESIGN_LIVE=0 by default), otherwise
// every assertion below passes for the wrong reason: nothing runs at all.
delete process.env.PI_OPENDESIGN_LIVE;
delete process.env.PI_OFFLINE;

let passed = 0;
const failed = [];
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const HOUR = 60 * 60 * 1_000;

function makeAgentDir(label) {
  const sandbox = mkdtempSync(join(tmpdir(), `opendesign-schedule-${label}-`));
  const agentDir = join(sandbox, "agent");
  mkdirSync(join(agentDir, "extensions"), { recursive: true });
  return { sandbox, agentDir };
}

const STORE_FILE = "models-store.json";
const STAMP_FILE = "opendesign-refresh.json";

const readStore = (agentDir) => {
  const path = join(agentDir, STORE_FILE);
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
};
const readStamp = (agentDir) => {
  const path = join(agentDir, STAMP_FILE);
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
};

/**
 * The gateway answer. Deliberately SLOW: the whole point of the change is that
 * these 250 ms never reach the caller's startup path.
 */
const LIVE = {
  data: [
    {
      id: "deepseek-v4.1-flash",
      object: "model",
      enabled: true,
      architecture: { input_modalities: ["text", "image"], output_modalities: ["text"] },
      metadata: { context_limit: 1_048_000, context_budget: 328_000, output_budget: 128_000 },
    },
    {
      id: "brand-new-model",
      object: "model",
      enabled: true,
      architecture: { input_modalities: ["text"], output_modalities: ["text"] },
      metadata: { context_limit: 262_000, context_budget: 200_000, output_budget: 64_000 },
    },
  ],
};
const GATEWAY_DELAY_MS = 250;

const requests = [];
globalThis.fetch = async (url, init = {}) => {
  const method = (init.method ?? "GET").toUpperCase();
  requests.push({ method, url: String(url) });
  if (method !== "GET" || !String(url).endsWith("/models")) {
    throw new Error(`UNEXPECTED PAID REQUEST: ${method} ${url}`);
  }
  await new Promise((resolve) => setTimeout(resolve, GATEWAY_DELAY_MS));
  return {
    ok: true,
    status: 200,
    async json() {
      return structuredClone(LIVE);
    },
    async text() {
      return JSON.stringify(LIVE);
    },
  };
};

const { makeRefreshModels } = await load("opendesign-live.ts");

const ctxFor = (agentDir, { stored, force, signal } = {}) => {
  const published = [];
  return {
    published,
    ctx: {
      allowNetwork: true,
      force,
      credential: { type: "api_key", key: "sk-test" },
      stored,
      signal: signal ?? new AbortController().signal,
      async publish(p) {
        published.push(p.persist ?? null);
        return true;
      },
    },
  };
};

const CURATED_STORE = {
  models: [
    {
      id: "deepseek-v4.1-flash",
      name: "DeepSeek V4.1 Flash",
      api: "openai-completions",
      provider: "opendesign",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 1_048_000,
      maxTokens: 232_000,
      thinkingLevelMap: { off: "none", medium: "medium", high: "high" },
    },
  ],
  checkedAt: Date.now() - 2 * HOUR,
};

// ---------------------------------------------------------------------------
// 1. A recent catalog costs zero network and zero waiting.
// ---------------------------------------------------------------------------
{
  const { agentDir } = makeAgentDir("fresh");
  writeFileSync(join(agentDir, STAMP_FILE), JSON.stringify({ lastSuccessAt: Date.now() - 2 * HOUR }));
  writeFileSync(join(agentDir, STORE_FILE), JSON.stringify({ opendesign: CURATED_STORE }));

  requests.length = 0;
  const { ctx } = ctxFor(agentDir, { stored: CURATED_STORE });
  const started = Date.now();
  const out = await makeRefreshModels({ agentDir })(ctx);
  const elapsed = Date.now() - started;

  check("a recent catalog issues no request", requests.length === 0, JSON.stringify(requests));
  // The point is "did not wait for the gateway", not a micro-benchmark: the
  // catalog scan is local I/O, the fetch is what used to block.
  check("a recent catalog returns fast", elapsed < GATEWAY_DELAY_MS / 2, `${elapsed}ms`);
  check("a recent catalog still returns the cached list", Array.isArray(out) && out.length > 0, String(out?.length));
}

// ---------------------------------------------------------------------------
// 2. A stale catalog must not block the caller.
// ---------------------------------------------------------------------------
{
  const { agentDir } = makeAgentDir("stale");
  writeFileSync(join(agentDir, STORE_FILE), JSON.stringify({ opendesign: CURATED_STORE }));
  writeFileSync(join(agentDir, STAMP_FILE), JSON.stringify({ lastSuccessAt: Date.now() - 48 * HOUR }));

  requests.length = 0;
  const { ctx } = ctxFor(agentDir, { stored: CURATED_STORE });
  const started = Date.now();
  const out = await makeRefreshModels({ agentDir })(ctx);
  const elapsed = Date.now() - started;

  check(
    "a stale catalog does not wait for the gateway",
    elapsed < GATEWAY_DELAY_MS / 2,
    `${elapsed}ms for a ${GATEWAY_DELAY_MS}ms gateway`,
  );
  check("a stale catalog still returns a usable list", Array.isArray(out) && out.length > 0, String(out?.length));
  check("a stale catalog fires exactly one background GET", requests.length === 1, JSON.stringify(requests));
  check(
    "the store is untouched while the fetch is still in flight",
    (readStore(agentDir)?.opendesign?.models ?? []).every((m) => m.id !== "brand-new-model"),
    "the background fetch leaked into the caller's answer",
  );

  // The detached fetch must land, or the whole idea is pointless.
  await new Promise((resolve) => setTimeout(resolve, GATEWAY_DELAY_MS * 3));
  const store = readStore(agentDir);
  const ids = (store?.opendesign?.models ?? []).map((m) => m.id);
  check("the background fetch persisted the new id", ids.includes("brand-new-model"), ids.join(", ") || "nothing stored");
  check("the background fetch recorded a success stamp", typeof readStamp(agentDir)?.lastSuccessAt === "number");
}

// ---------------------------------------------------------------------------
// 3. Two sessions at once must not stampede the gateway.
// ---------------------------------------------------------------------------
{
  const { agentDir } = makeAgentDir("throttle");
  writeFileSync(join(agentDir, STORE_FILE), JSON.stringify({ opendesign: CURATED_STORE }));

  requests.length = 0;
  const first = ctxFor(agentDir, { stored: CURATED_STORE });
  await makeRefreshModels({ agentDir })(first.ctx);
  const afterFirst = requests.length;

  const second = ctxFor(agentDir, { stored: CURATED_STORE });
  const started = Date.now();
  await makeRefreshModels({ agentDir })(second.ctx);
  const elapsed = Date.now() - started;

  check("the first session fetched", afterFirst === 1, String(afterFirst));
  check("the second session did not fetch again", requests.length === 1, JSON.stringify(requests));
  check("the throttled session returned fast", elapsed < GATEWAY_DELAY_MS / 2, `${elapsed}ms`);
}

// ---------------------------------------------------------------------------
// 4. An explicit refresh waits, and persists what it learned.
// ---------------------------------------------------------------------------
{
  const { agentDir } = makeAgentDir("forced");
  writeFileSync(join(agentDir, STORE_FILE), JSON.stringify({ opendesign: CURATED_STORE }));
  writeFileSync(join(agentDir, STAMP_FILE), JSON.stringify({ lastSuccessAt: Date.now() - 2 * HOUR }));

  requests.length = 0;
  const { ctx, published } = ctxFor(agentDir, { stored: CURATED_STORE, force: true });
  const out = await makeRefreshModels({ agentDir })(ctx);
  const ids = (out ?? []).map((m) => m.id);

  check("an explicit refresh hits the gateway even when fresh", requests.length === 1, JSON.stringify(requests));
  check("an explicit refresh returns the new id in the same run", ids.includes("brand-new-model"), ids.join(", "));
  check("an explicit refresh publishes the catalog", published.some((p) => (p?.models ?? []).length > 0));
  check("an explicit refresh records the success stamp", typeof readStamp(agentDir)?.lastSuccessAt === "number");
}

// ---------------------------------------------------------------------------
// 5. PI_OPENDESIGN_TTL_HOURS decides staleness.
// ---------------------------------------------------------------------------
{
  const { agentDir } = makeAgentDir("ttl0");
  writeFileSync(join(agentDir, STORE_FILE), JSON.stringify({ opendesign: CURATED_STORE }));
  writeFileSync(join(agentDir, STAMP_FILE), JSON.stringify({ lastSuccessAt: Date.now() }));

  process.env.PI_OPENDESIGN_TTL_HOURS = "0";
  requests.length = 0;
  const { ctx } = ctxFor(agentDir, { stored: CURATED_STORE });
  await makeRefreshModels({ agentDir })(ctx);
  delete process.env.PI_OPENDESIGN_TTL_HOURS;

  check("a zero TTL is always due", requests.length === 1, JSON.stringify(requests));
}

// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length > 0) {
  for (const f of failed) console.error(`  FAIL ${f}`);
  process.exit(1);
}
