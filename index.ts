/**
 * @lokeraar/pi-opendesign-bridge — OpenDesign provider for Pi: registration
 * + Live /models Fetch wiring.
 *
 * Installed via `pi install npm:@lokeraar/pi-opendesign-bridge`. If you also
 * keep local copies in `~/.pi/agent/extensions/opendesign*.ts`, remove them:
 * two registrations of the same provider fight over the model list.
 *
 * Two-layer catalog (design after @gtrabanco/pi-nan-provider, NO premium/tier
 * gating — the endpoint's answer for this key IS the catalog):
 *
 *   Layer 1 — curated: `~/.pi/agent/models.json` (Mode 1) or `STATIC_MODELS`
 *     (Mode 2 fallback). Authoritative for the VALUES of known models:
 *     thinking levels, `off` semantics and max output come from vendor docs +
 *     live probes — see `opendesign-live.ts` for the measured maps.
 *   Layer 2 — live: `refreshModels()` (auto-probes brand-new ids). Pi core
 *     drives it: cache-only restore on every runtime creation, network refresh
 *     on interactive startup / rpc background (unless PI_OFFLINE). Kill switch:
 *     PI_OPENDESIGN_LIVE=0.
 *
 * Registration modes:
 *   1. models.json declares `opendesign` with a non-empty model list → we
 *      register WITHOUT `models` (applyExtension would REPLACE the configured
 *      list with ours — the historical bug where startup needed a manual
 *      /model pick) but WITH refreshModels, so the live layer runs while
 *      models.json keeps owning the list.
 *   2. Fallback (models.json missing/empty) → register `STATIC_MODELS`
 *      eagerly so findInitialModel() can resolve settings.defaultModel
 *      during startup, plus refreshModels.
 *
 * Keep STATIC_MODELS in sync with models.json (both live in opendesign-live.ts
 * now, so there is a single source for the static layer). New gateway models
 * arrive through the live layer with probed values — no manual sync needed.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getAgentDir, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * Kept in step with package.json by `scripts/sync-models.mjs --stamp`, because
 * a user running loose files in `~/.pi/agent/extensions` has no other way to
 * tell which build they are on — and a bug report without that is a bug report
 * we cannot act on.
 */
export const BRIDGE_VERSION = readPackageVersion() ?? "0.0.0-unknown";

/**
 * The version comes from package.json, which is the only place it is written.
 *
 * It used to be a constant next to this line, and it drifted the moment a
 * release bumped one and not the other. Two sources of truth always drift; there
 * is now one. Undefined for a loose copy in `~/.pi/agent/extensions`, which has
 * no manifest beside it.
 */
function readPackageVersion(): string | undefined {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const manifest = JSON.parse(readFileSync(join(here, "package.json"), "utf8")) as { version?: string };
    return typeof manifest.version === "string" ? manifest.version : undefined;
  } catch {
    return undefined;
  }
}
import {
  applyPlan,
  makeRefreshModels,
  readProviderConfig,
  readStoredModels,
  refreshCatalogNow,
  resolvePlan,
  STATIC_MODELS,
  writePlan,
  OPENDESIGN_BASE_URL,
} from "./opendesign-live.ts";
import type { PlanSelection } from "./opendesign-live.ts";
import { PLAN_ALL, PLAN_IDS } from "./plan-models.ts";

/** Every value /opendesign-plan accepts: the five plans plus the unfiltered view. */
const PLAN_CHOICES: readonly string[] = [...PLAN_IDS, PLAN_ALL];

export default async function (pi: ExtensionAPI) {
  const agentDir = getAgentDir();
  const cfg = readProviderConfig(agentDir);
  const hasModels = Array.isArray(cfg?.models) && cfg.models.length > 0;

  // Printed on every load so the number is visible in the session, not buried in
  // a file the user would have to know to open.
  console.error(`[opendesign-bridge] ${BRIDGE_VERSION} · agent dir ${agentDir}`);

  pi.registerProvider("opendesign", {
    name: `OpenDesign ${BRIDGE_VERSION}`,
    api: "openai-completions",
    authHeader: true,
    refreshModels: makeRefreshModels({ agentDir, fallbackBaseUrl: OPENDESIGN_BASE_URL }),
    // Mode 2 only: Mode 1 must not pass `models` (it would replace the
    // models.json list) and passes no `baseUrl` either, so models.json wins.
    ...(hasModels ? {} : { baseUrl: cfg?.baseUrl ?? OPENDESIGN_BASE_URL, models: STATIC_MODELS }),
  });

  // The schedule refreshes in the background once a day; this is the "now"
  // button. It waits, because somebody who types it is asking for the answer in
  // this run, and it reports what actually moved instead of claiming success.
  pi.registerCommand("opendesign-refresh", {
    description: "Refresh the OpenDesign model catalog now (free: GET /models, no inference)",
    handler: async (_args, ctx) => {
      const key = readApiKey(agentDir);
      if (!key) {
        ctx.ui.notify("OpenDesign is not logged in. Run /login opendesign first.", "error");
        return;
      }
      ctx.ui.notify("Refreshing the OpenDesign catalog...", "info");
      try {
        const result = await refreshCatalogNow({ agentDir, key });
        if (!result) {
          ctx.ui.notify("The gateway did not answer; the current catalog is unchanged.", "error");
          return;
        }
        let summary = result.total + " models";
        if (result.added.length > 0) summary += "; new: " + result.added.join(", ");
        if (result.removed.length > 0) summary += "; dropped: " + result.removed.join(", ");
        ctx.ui.notify("OpenDesign catalog refreshed: " + summary + ". Open /model to pick.", "info");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        ctx.ui.notify("Refresh failed: " + message, "error");
      }
    },
  });

  // What the subscription pays for is not in the API, so the plan is declared:
  // this command shows the current one and how much of the catalog it hides,
  // and accepts a new plan to persist for the next sessions.
  pi.registerCommand("opendesign-plan", {
    description: "Show or set the OpenDesign plan filter (go | plus | pro | max | ultra | all)",
    handler: async (args, ctx) => {
      const wanted = (args ?? "").trim().toLowerCase();
      if (wanted === "") {
        reportPlan(ctx);
        return;
      }
      if (!PLAN_CHOICES.includes(wanted)) {
        ctx.ui.notify("Unknown plan: " + wanted + ". Use go, plus, pro, max, ultra or all.", "error");
        return;
      }
      try {
        writePlan(agentDir, wanted as PlanSelection);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        ctx.ui.notify("Could not save the plan: " + message, "error");
        return;
      }
      reportPlan(ctx);
      ctx.ui.notify("Plan saved: " + wanted + ". Reopen /model (or restart) to see the list.", "info");
    },
  });
}

/** What the command handler needs from Pi's command context. */
interface NotifyContext {
  ui: {
    notify(message: string, level: "info" | "warning" | "error"): void;
  };
}

/** Print the plan in force and what it includes or hides. */
function reportPlan(ctx: NotifyContext): void {
  const agentDir = getAgentDir();
  const setting = resolvePlan(agentDir);
  if (!setting.plan) {
    ctx.ui.notify("No plan filter is set: the whole catalog is shown. Set one with /opendesign-plan go", "info");
    return;
  }
  const models = readStoredModels(agentDir);
  const result = applyPlan(models, setting.plan);
  const lines: string[] = [];
  lines.push("Plan: " + setting.plan + " (" + setting.source + ")");
  lines.push("visible: " + result.models.length + " of " + models.length);
  if (result.hiddenByPlan.length > 0) {
    lines.push("hidden by plan: " + result.hiddenByPlan.length);
  }
  if (result.hiddenNotInTable.length > 0) {
    lines.push("not in the pricing table: " + result.hiddenNotInTable.length + " (" + result.hiddenNotInTable.slice(0, 8).join(", ") + (result.hiddenNotInTable.length > 8 ? ", ..." : "") + ")");
  }
  ctx.ui.notify(lines.join(" | "), "info");
}

/**
 * The stored gateway key, read the way the bridge's own docs describe it:
 * `auth.json` in the agent dir maps a provider to `{ type, key }`. Undefined when the
 * user never logged in, which is reported instead of guessed at.
 */
function readApiKey(agentDir: string): string | undefined {
  try {
    const parsed = JSON.parse(readFileSync(join(agentDir, "auth.json"), "utf8")) as Record<
      string,
      { key?: string } | string
    >;
    const entry = parsed?.opendesign;
    if (typeof entry === "string") return entry.trim() || undefined;
    const key = entry?.key?.trim();
    return key ? key : undefined;
  } catch {
    return undefined;
  }
}
