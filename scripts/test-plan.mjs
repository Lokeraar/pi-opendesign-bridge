#!/usr/bin/env node
/**
 * test-plan.mjs — the plan filter must show exactly what the subscription pays for.
 *
 * The contract this file locks down:
 *
 *   1. The map matches Pi ids to the pricing table exactly after normalisation,
 *      and reaches a row by its written NAME too (the page spells some ids
 *      short: `seedream-5-lite-pro` is "Seedream 5.0", `deepseek-v4-1-flash` is
 *      "DeepSeek V4.1 Flash 1214").
 *   2. With a plan set, only ids that plan includes are shown. An id with no row
 *      in the table is hidden too — the table is the only evidence of
 *      entitlement — and both hidden groups are reported by count.
 *   3. Changing plan is a view change: the same catalog yields a different
 *      list, and `all` (or no setting) shows everything untouched.
 *   4. The plan comes from the env var first, then the stored file; a missing or
 *      unreadable file leaves filtering OFF rather than guessing.
 *   5. A refresh returning models honours the filter, while the persisted store
 *      keeps every model (so switching plan needs no refetch).
 *
 * Everything here runs offline: `fetch` is replaced before the module loads.
 */

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

delete process.env.PI_OPENDESIGN_LIVE;
delete process.env.PI_OFFLINE;
delete process.env.PI_OPENDESIGN_PLAN;

const ROOT = join(new URL(".", import.meta.url).pathname, "..");
const load = (file) => import(pathToFileURL(join(ROOT, file)).href);

let passed = 0;
const failed = [];
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const { PLAN_TABLE, PLAN_IDS, planRowFor, planKey } = await load("plan-models.ts");
const { applyPlan, resolvePlan, writePlan, readStoredModels } = await load("opendesign-live.ts");

// ---------------------------------------------------------------------------
// 1. The map itself.
// ---------------------------------------------------------------------------
check("the table has every plan column on every row", PLAN_TABLE.every((r) => PLAN_IDS.every((p) => r.plans[p] !== undefined)));
check("Go includes exactly the coding plan text models", PLAN_TABLE.filter((r) => r.plans.go.included).every((r) => r.group === "llm-coding"));
check("Go includes 18 models", PLAN_TABLE.filter((r) => r.plans.go.included).length === 18);
check("a dash-spelled id meets its dotted Pi id", planRowFor("gpt-6.1-terra")?.id === "gpt-6-1-terra", String(planRowFor("gpt-6.1-terra")?.id));
check("glm-5.3-flashx meets GLM-5.3 Flash-X", planRowFor("glm-5.3-flashx")?.id === "glm-5-3-flash-x", String(planRowFor("glm-5.3-flashx")?.id));
check("a name reaches the short-spelled image row", planRowFor("seedream-5.0")?.id === "seedream-5-lite-pro", String(planRowFor("seedream-5.0")?.id));
check("the 1214 variant reaches its row", planRowFor("deepseek-v4.1-flash-1214")?.id === "deepseek-v4-1-flash");
check("the eco 1214 alias is mapped", planRowFor("deepseek-v4.1-flash-eco-1214")?.id === "deepseek-v4-1-flash-eco");
check("hy4 and hy4-flash stay apart", planRowFor("hy4") !== planRowFor("hy4-flash"));
check("an unknown id has no row", planRowFor("totally-new-model") === undefined);
check("planKey normalises punctuation only", planKey("GPT-6.1 Terra") === planKey("gpt-6-1-terra"));

// ---------------------------------------------------------------------------
// A catalog with one model per interesting case.
// ---------------------------------------------------------------------------
const model = (id) => ({ id, name: id, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 1000 });
const CATALOG = [
  model("deepseek-v4.1-flash-1214"), // coding, included in go
  model("claude-haiku-5.5"), // coding, included in go
  model("claude-opus-5"), // not in the table at all
  model("gpt-6-astra"), // flagship, pro+ only
  model("nano-banana-2"), // image, plus+
  model("kimi-k3.2-flash-eco"), // coding but NOT included in pro (table says —)
];

// ---------------------------------------------------------------------------
// 2. Filtering.
// ---------------------------------------------------------------------------
{
  const go = applyPlan(CATALOG, "go");
  check(
    "go shows the coding ids it includes",
    go.models.map((m) => m.id).join(",") === "deepseek-v4.1-flash-1214,claude-haiku-5.5,kimi-k3.2-flash-eco",
    go.models.map((m) => m.id).join(","),
  );
  check("go hides the flagship", go.hiddenByPlan.includes("gpt-6-astra"));
  check("go hides the image model", go.hiddenByPlan.includes("nano-banana-2"));
  check("go hides an unlisted id and reports it separately", go.hiddenNotInTable.includes("claude-opus-5"));
  check("every model is accounted for", go.models.length + go.hiddenByPlan.length + go.hiddenNotInTable.length === CATALOG.length);
}

{
  const plus = applyPlan(CATALOG, "plus");
  check("plus adds the image model", plus.models.some((m) => m.id === "nano-banana-2"));
  check("plus still hides the flagship", plus.hiddenByPlan.includes("gpt-6-astra"));
}

{
  const pro = applyPlan(CATALOG, "pro");
  check("pro adds the flagship", pro.models.some((m) => m.id === "gpt-6-astra"));
  check("pro drops kimi-k3.2-flash-eco, which the table marks — for pro", pro.hiddenByPlan.includes("kimi-k3.2-flash-eco"), pro.models.map((m) => m.id).join(","));
}

{
  const all = applyPlan(CATALOG, "all");
  check("all shows everything untouched", all.models.length === CATALOG.length && all.hiddenByPlan.length === 0 && all.hiddenNotInTable.length === 0);
  const none = applyPlan(CATALOG, undefined);
  check("no plan shows everything untouched", none.models.length === CATALOG.length);
}

// ---------------------------------------------------------------------------
// 3. Plan resolution: env, then file, then off.
// ---------------------------------------------------------------------------
{
  const sandbox = mkdtempSync(join(tmpdir(), "opendesign-plan-"));
  const agentDir = join(sandbox, "agent");
  mkdirSync(agentDir, { recursive: true });

  check("no file and no env means filtering off", resolvePlan(agentDir).plan === undefined);
  check("absent setting reports source none", resolvePlan(agentDir).source === "none");

  writePlan(agentDir, "go");
  const fromFile = resolvePlan(agentDir);
  check("the file is read back", fromFile.plan === "go" && fromFile.source === "file", JSON.stringify(fromFile));
  check("the file keeps the plan in JSON", readFileSync(join(agentDir, "opendesign-plan.json"), "utf8").includes('"go"'));

  process.env.PI_OPENDESIGN_PLAN = "plus";
  const fromEnv = resolvePlan(agentDir);
  delete process.env.PI_OPENDESIGN_PLAN;
  check("the env var wins over the file", fromEnv.plan === "plus" && fromEnv.source === "env", JSON.stringify(fromEnv));

  writeFileSync(join(agentDir, "opendesign-plan.json"), "{not json");
  check("a broken file leaves filtering off", resolvePlan(agentDir).plan === undefined);

  process.env.PI_OPENDESIGN_PLAN = "nonsense";
  check("an unknown env value is ignored", resolvePlan(agentDir).plan === undefined);
  delete process.env.PI_OPENDESIGN_PLAN;

  rmSync(sandbox, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 4. A refresh honours the filter; the store keeps everything.
// ---------------------------------------------------------------------------
{
  const sandbox = mkdtempSync(join(tmpdir(), "opendesign-plan-refresh-"));
  const agentDir = join(sandbox, "agent");
  mkdirSync(join(agentDir, "extensions"), { recursive: true });

  const LIVE = {
    data: [
      { id: "deepseek-v4.1-flash-1214", object: "model", enabled: true, architecture: { input_modalities: ["text"], output_modalities: ["text"] }, metadata: { context_limit: 1_048_000, output_budget: 232_000 } },
      { id: "gpt-6-astra", object: "model", enabled: true, architecture: { input_modalities: ["text"], output_modalities: ["text"] }, metadata: { context_limit: 1_048_000, output_budget: 128_000 } },
    ],
  };
  globalThis.fetch = async () => ({ ok: true, status: 200, async json() { return structuredClone(LIVE); }, async text() { return JSON.stringify(LIVE); } });

  const { makeRefreshModels } = await load("opendesign-live.ts");
  writePlan(agentDir, "go");

  const published = [];
  const out = await makeRefreshModels({ agentDir })({
    allowNetwork: true,
    force: true,
    credential: { type: "api_key", key: "sk-test" },
    stored: undefined,
    signal: new AbortController().signal,
    async publish(p) {
      published.push(p.persist ?? null);
      return true;
    },
  });

  check("a go refresh returns only the go models", (out ?? []).map((m) => m.id).join(",") === "deepseek-v4.1-flash-1214", JSON.stringify((out ?? []).map((m) => m.id)));
  const persistedIds = (published.find((p) => p?.models?.length)?.models ?? []).map((m) => m.id);
  check("the store keeps the full catalog", persistedIds.includes("gpt-6-astra") && persistedIds.includes("deepseek-v4.1-flash-1214"), persistedIds.join(","));
  check("the plan file is not a catalog store", existsSync(join(agentDir, "opendesign-plan.json")));

  // Cache-only path filters the same way.
  const outCache = await makeRefreshModels({ agentDir })({
    allowNetwork: false,
    credential: { type: "api_key", key: "sk-test" },
    stored: { models: published.find((p) => p?.models?.length)?.models ?? [], checkedAt: Date.now() },
    signal: new AbortController().signal,
    async publish() { return true; },
  });
  check("cache-only also honours the plan", (outCache ?? []).every((m) => m.id !== "gpt-6-astra"), JSON.stringify((outCache ?? []).map((m) => m.id)));

  rmSync(sandbox, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
console.log(`\n${passed} passed, ${failed.length} failed`);
if (failed.length > 0) {
  for (const f of failed) console.error(`  FAIL ${f}`);
  process.exit(1);
}
