#!/usr/bin/env node
/**
 * test-probe-uncurated.mjs — a model the gateway just announced can be measured.
 *
 * The gap this file locks down:
 *
 *   The only caller of `probeNewModel` is `runReprobeAudit`, and that loop walks
 *   `options.curated`. A model absent from `STATIC_MODELS` is therefore never
 *   probed by anything: its `thinkingLevelMap` stays `provenance: "vanilla"`,
 *   which is `{ medium: "medium" }` with every other level null. The refresh sets
 *   that default, so a new id silently loses every level but one, including
 *   `off` — and no amount of refreshing changes it.
 *
 *   The audit already computes `uncurated`. It reports the ids and probes none of
 *   them. Discovery without measurement is how a catalog starts lying by omission.
 *
 * What must hold afterwards:
 *
 *   1. Naming an uncurated id measures it and reports the map the endpoint
 *      actually accepted.
 *   2. Naming nothing costs nothing: no paid request is issued at all.
 *   3. A curated id is not probed twice by naming it.
 *   4. The measurement is report-only. It never mutates the catalog.
 *
 * Everything here runs offline. `fetch` is replaced before the module is loaded,
 * and every paid request is answered by the stub below, never by a network.
 */

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = join(new URL(".", import.meta.url).pathname, "..");
const load = (file) => import(pathToFileURL(join(ROOT, file)).href);

let passed = 0;
const failed = [];
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

// ---------------------------------------------------------------------------
// The endpoint, simulated. Every probe is accepted, and `none` reports zero
// reasoning tokens, so the measured map keeps every level it is offered.
// ---------------------------------------------------------------------------
const paid = [];

globalThis.fetch = async (url, init = {}) => {
  const method = (init.method ?? "GET").toUpperCase();
  const body = init.body ? JSON.parse(String(init.body)) : {};
  paid.push({ method, url: String(url), model: body.model, effort: body.reasoning_effort });
  if (method !== "POST" || !String(url).endsWith("/chat/completions")) {
    return { ok: false, status: 404, async json() { return {}; }, async text() { return "{}"; } };
  }
  return {
    ok: true,
    status: 200,
    async json() {
      return { usage: { completion_tokens_details: { reasoning_tokens: 0 } } };
    },
    async text() {
      return "{}";
    },
  };
};

const { runReprobeAudit } = await load("opendesign-live.ts");

const NEW_ID = "deepseek-v4.1-flash-1214";
const listing = (id) => ({
  id,
  inputModalities: ["text", "image"],
  outputModalities: ["text"],
  contextLimit: 1_048_000,
  contextBudget: 232_000,
  outputBudget: 232_000,
});
const audit = (agentDir, options) =>
  runReprobeAudit({
    agentDir,
    baseUrl: "https://example.test/v1",
    key: "sk-test",
    signal: new AbortController().signal,
    curated: [],
    live: [listing(NEW_ID)],
    ...options,
  });

// ---------------------------------------------------------------------------
// 1. A named uncurated model is measured, and its real map is reported.
// ---------------------------------------------------------------------------
console.log("\na model the gateway just announced can be measured");
{
  const agentDir = mkdtempSync(join(tmpdir(), "opendesign-probe-"));
  paid.length = 0;
  const report = await audit(agentDir, { probeIds: [NEW_ID] });
  const measured = (report?.uncuratedMeasured ?? []).find((m) => m.id === NEW_ID);
  check("the named id is measured", measured !== undefined, JSON.stringify(report?.uncuratedMeasured ?? null));
  check("and it carries the levels the endpoint accepted", measured?.thinkingLevelMap?.high === "high", JSON.stringify(measured?.thinkingLevelMap ?? null));
  check("including the one the default drops it to", measured?.thinkingLevelMap?.low === "low");
  check("and off is resolved, not assumed", measured?.thinkingLevelMap?.off === "none", String(measured?.thinkingLevelMap?.off));
  check("it is still reported as uncurated, because the catalog did not change", (report?.uncurated ?? []).includes(NEW_ID));
  check("and the probing did cost requests", paid.length > 0);

  const onDisk = JSON.parse(readFileSync(join(agentDir, "opendesign-reprobe.json"), "utf8"));
  check("the measurement reaches the report file", (onDisk.uncuratedMeasured ?? []).some((m) => m.id === NEW_ID));
  rmSync(agentDir, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 2. Naming nothing must cost nothing. This is the whole safety property: the
//    refresh path is explicitly free, and probing stays a named, paid action.
// ---------------------------------------------------------------------------
console.log("\nnaming nothing costs nothing");
{
  const agentDir = mkdtempSync(join(tmpdir(), "opendesign-probe-"));
  paid.length = 0;
  const report = await audit(agentDir, {});
  check("no paid request is issued", paid.length === 0, `${paid.length} request(s)`);
  check("and nothing is reported as measured", (report?.uncuratedMeasured ?? []).length === 0);
  check("the uncurated ids are still listed, as before", (report?.uncurated ?? []).includes(NEW_ID));
  rmSync(agentDir, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 3. A curated id is audited by the existing loop. Naming it must not buy the
//    same measurement twice.
// ---------------------------------------------------------------------------
console.log("\na curated id is not probed twice");
{
  const agentDir = mkdtempSync(join(tmpdir(), "opendesign-probe-"));
  paid.length = 0;
  const report = await audit(agentDir, {
    curated: [{ id: NEW_ID, thinkingLevelMap: { medium: "medium" } }],
    probeIds: [NEW_ID],
  });
  const probesForId = paid.filter((r) => r.model === NEW_ID && r.effort === "low").length;
  check("the id is asked for exactly once per level", probesForId === 1, `${probesForId}`);
  check("and it is not also reported as uncurated-measured", (report?.uncuratedMeasured ?? []).length === 0);
  rmSync(agentDir, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 4. An id name that is not in the listing is not invented.
// ---------------------------------------------------------------------------
console.log("\nan unknown id is not invented");
{
  const agentDir = mkdtempSync(join(tmpdir(), "opendesign-probe-"));
  paid.length = 0;
  const report = await audit(agentDir, { probeIds: ["not-a-model"] });
  check("nothing is probed for it", paid.length === 0, `${paid.length} request(s)`);
  check("and nothing is reported", (report?.uncuratedMeasured ?? []).length === 0);
  rmSync(agentDir, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// 5. Our fork pins what we measured. A model the gateway serves and the curated
//    table did not describe is published as `{ medium }`, whatever it accepts;
//    the measurement below is what makes this entry data rather than a guess.
// ---------------------------------------------------------------------------
console.log("\nthe fork pins the model it measured");
{
  const { STATIC_MODELS, thinkingLevelMap } = await load("opendesign-live.ts");
  const pinned = STATIC_MODELS.find((m) => m.id === NEW_ID);
  check("the measured id is in the curated table", pinned !== undefined);
  check("with the window the gateway declared", pinned?.contextWindow === 1_048_000, String(pinned?.contextWindow));
  check("and the ceiling the probe measured", pinned?.maxTokens === 232_000, String(pinned?.maxTokens));
  check("and it takes images, as declared", JSON.stringify(pinned?.input) === JSON.stringify(["text", "image"]));
  const map = thinkingLevelMap(NEW_ID);
  for (const level of ["minimal", "low", "medium", "high", "xhigh", "max"]) {
    check(`level ${level} is offered, because it was accepted`, map[level] === level, String(map[level]));
  }
  check("and thinking can be turned off", map.off === "none", String(map.off));
}

console.log(`\n${passed} passed, ${failed.length} failed`);
for (const f of failed) console.log(`  not ok   ${f}`);
if (failed.length) process.exit(1);
