/**
 * Plan map — which model each OpenDesign subscription includes, per the
 * "Model Comparison Across All Plans" table on open-design.ai/pricing.
 *
 * Curated on purpose: the gateway's `GET /models` answers ids and shapes but no
 * tier, so the plan cannot be read from the API. This file is that missing
 * answer, generated from the pricing page by `scripts/sync-plans.mjs` —
 * re-run it when the page changes instead of editing rows by hand.
 *
 * `included` is the struck-through / checked cell of the table for that plan.
 * `label` keeps the cell's own words ("14d unlimited", "20% off", "2K"): it is
 * the credit window or discount the table states, never a promise we compute.
 *
 * Ids are the pricing page's own (dash form). Pi spells the same model with
 * dots and other punctuation, so matching goes through `planKey()` — lowercase,
 * alphanumerics only. `gpt-6-1-sol` and `gpt-6.1-sol` meet; `hy4` and `hy4-flash`
 * stay apart. Exact after normalisation, never fuzzy.
 */

export type PlanId = "go" | "plus" | "pro" | "max" | "ultra";

export const PLAN_IDS: readonly PlanId[] = ["go", "plus", "pro", "max", "ultra"];

/** The value that turns filtering off and shows the whole catalog. */
export const PLAN_ALL = "all";

export type PlanGroup = "llm-coding" | "llm-flagship" | "image" | "video" | "audio3d";

export interface PlanCell {
  /** The table states this plan includes the model. */
  included: boolean;
  /** The cell's own words when the table says more than "included": window, discount, resolution. */
  label?: string;
}

export interface PlanRow {
  /** Pricing-page id, dash form. */
  id: string;
  name: string;
  group: PlanGroup;
  plans: Record<PlanId, PlanCell>;
}

export const PLAN_TABLE_VERSION = "2026-12-29";

export const PLAN_TABLE: readonly PlanRow[] = [
  { id: "gpt-6-astra", name: "GPT-6 Astra", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "claude-fable-5-2", name: "Claude Fable 5.2", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "claude-fable-5-1", name: "Claude Fable 5.1", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "claude-opus-5-6", name: "Claude Opus 5.6", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "gpt-6-sol", name: "GPT-6 Sol", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "gpt-6-1-terra", name: "GPT-6.1 Terra", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "kimi-k3-1-pro", name: "Kimi K3.1 Pro", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "muse-ember", name: "Muse Ember", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "muse-spark-1-3", name: "Muse Spark 1.3", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "gemini-4-argon", name: "Gemini 4 Argon", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "kimi-k3", name: "Kimi K3", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "grok-4-7", name: "Grok 4.7", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "gemini-3-8-flash", name: "Gemini 3.8 Flash", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "muse-wonder", name: "Muse Wonder", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "glm-5-3-flash-x", name: "GLM-5.3 Flash-X", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "gpt-6-2-astra", name: "GPT-6.2 Astra", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "gpt-6-2-sol", name: "GPT-6.2 Sol", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "glm-5-4", name: "GLM-5.4", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "14d unlimited7d unlimited" }, max: { included: true, label: "30d unlimited7d unlimited" }, ultra: { included: true, label: "365d unlimited30d unlimited" } } },
  { id: "gpt-6-3-astra", name: "GPT-6.3 Astra", group: "llm-flagship", plans: { go: { included: false }, plus: { included: false }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "muse-ember-1-1", name: "Muse Ember 1.1", group: "llm-flagship", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "14d unlimited7d unlimited" }, max: { included: true, label: "30d unlimited7d unlimited" }, ultra: { included: true, label: "365d unlimited30d unlimited" } } },
  { id: "deepseek-v4-1-flash", name: "DeepSeek V4.1 Flash 1214", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true, label: "14d unlimited7d unlimited" }, max: { included: true, label: "30d unlimited7d unlimited" }, ultra: { included: true, label: "365d unlimited30d unlimited" } } },
  { id: "kimi-k3-2-flash", name: "Kimi K3.2 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "kimi-k3-2-flash-eco", name: "Kimi K3.2 Flash Eco", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: false }, max: { included: false }, ultra: { included: false } } },
  { id: "minimax-m4", name: "MiniMax M4", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true, label: "14d unlimited7d unlimited" }, max: { included: true, label: "30d unlimited7d unlimited" }, ultra: { included: true, label: "365d unlimited30d unlimited" } } },
  { id: "minimax-m3-1-flash", name: "MiniMax M3.1 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "mimo-v2-6-flash", name: "MiMo V2.6 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "mimo-v2-6-pro", name: "MiMo V2.6 Pro", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "hy4-preview", name: "Hy4 Preview", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "deepseek-v4-flash-vision-exp", name: "DeepSeek V4 Flash Vision Exp", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "glm-5-3-flash", name: "GLM-5.3 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "kimi-k2-7-code", name: "Kimi K2.7 Code", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "deepseek-v4-1-flash-eco", name: "DeepSeek V4.1 Flash Eco", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true, label: "14d unlimited7d unlimited" }, max: { included: true, label: "30d unlimited7d unlimited" }, ultra: { included: true, label: "365d unlimited30d unlimited" } } },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "gpt-6-luna", name: "GPT-6 Luna", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true, label: "10% off" }, max: { included: true, label: "20% off" }, ultra: { included: true, label: "35% off" } } },
  { id: "hy4-flash", name: "Hunyuan 4 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "hy4-1-flash", name: "Hunyuan Hy4.1 Flash", group: "llm-coding", plans: { go: { included: true }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "seedream-5-lite-pro", name: "Seedream 5.0", group: "image", plans: { go: { included: false }, plus: { included: true, label: "2K" }, pro: { included: true, label: "2K14d unlimited7d unlimited" }, max: { included: true, label: "2K30d unlimited7d unlimited" }, ultra: { included: true, label: "4K365d unlimited30d unlimited" } } },
  { id: "nano-banana-2", name: "Nano Banana 2", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "2K" }, max: { included: true, label: "4K" }, ultra: { included: true, label: "4K" } } },
  { id: "gpt-image-2", name: "GPT Image 2.0", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "2K10% off" }, max: { included: true, label: "2K20% off" }, ultra: { included: true, label: "2K35% off" } } },
  { id: "seedream-5-5", name: "Seedream 5.5", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "1K14d unlimited7d unlimited" }, max: { included: true, label: "2K30d unlimited7d unlimited" }, ultra: { included: true, label: "4K365d unlimited30d unlimited" } } },
  { id: "gpt-image-2-6-flare", name: "GPT Image 2.6 Flare", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "1K" }, max: { included: true, label: "2K" }, ultra: { included: true, label: "4K" } } },
  { id: "gpt-image-2-6-sunburst", name: "GPT Image 2.6 Sunburst", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "2K10% off" }, max: { included: true, label: "4K20% off" }, ultra: { included: true, label: "4K35% off" } } },
  { id: "nano-banana-3", name: "Nano Banana 3", group: "image", plans: { go: { included: false }, plus: { included: true, label: "1K" }, pro: { included: true, label: "1K14d unlimited7d unlimited" }, max: { included: true, label: "2K30d unlimited7d unlimited" }, ultra: { included: true, label: "4K365d unlimited30d unlimited" } } },
  { id: "seedance-2-6", name: "Seedance 2.6", group: "video", plans: { go: { included: false }, plus: { included: false }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "seedance-2-6-flash", name: "Seedance 2.6 Flash", group: "video", plans: { go: { included: false }, plus: { included: false }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "seedance-2-5", name: "Seedance 2.5", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "seedance-2-5-flash", name: "Seedance 2.5 Flash", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "wan-2-7", name: "Wan 2.7", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "happywan", name: "happywan", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "480p·5s14d unlimited7d unlimited" }, max: { included: true, label: "720p·10s30d unlimited7d unlimited" }, ultra: { included: true, label: "1080p·45s365d unlimited30d unlimited" } } },
  { id: "magi-2", name: "Magi-2", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true, label: "1080p·5s14d unlimited7d unlimited" }, max: { included: true, label: "1080p·10s30d unlimited7d unlimited" }, ultra: { included: true, label: "1080p·30s365d unlimited30d unlimited" } } },
  { id: "minimax-h3", name: "MiniMax H3", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "kling-4-5-preview", name: "Kling 4.5 Preview", group: "video", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "byteplus-seed-speech", name: "BytePlus Seed Speech", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "elevenlabs-v3", name: "ElevenLabs V3", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "elevenlabs-music-v2", name: "ElevenLabs Music V2", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "elevenlabs-sfx-v3", name: "ElevenLabs SFX V3", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "tripo-h3-1", name: "Tripo H3.1", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "worldlabs-atlas", name: "World Labs Atlas", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
  { id: "hy-3d-3-6", name: "Hunyuan 3D 3.6", group: "audio3d", plans: { go: { included: false }, plus: { included: true }, pro: { included: true }, max: { included: true }, ultra: { included: true } } },
];

/** Lowercase, alphanumerics only — the meeting point of both id spellings. */
export function planKey(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// The pricing page spells some ids short (`seedream-5-lite-pro` for "Seedream
// 5.0", `deepseek-v4-1-flash` for "DeepSeek V4.1 Flash 1214"), so a row is
// reachable by its written NAME as well as by its id — the same exact-key trick
// the donor module uses. Both keys are normalised the same way: one spelling
// cannot reach another model.
const PLAN_ROWS_BY_KEY = new Map<string, PlanRow>();
for (const row of PLAN_TABLE) {
  PLAN_ROWS_BY_KEY.set(planKey(row.id), row);
  const nameKey = planKey(row.name);
  if (!PLAN_ROWS_BY_KEY.has(nameKey)) PLAN_ROWS_BY_KEY.set(nameKey, row);
}

/**
 * Aliases the gateway serves under a longer id than the pricing page uses. A
 * hand-written line per alias, never a fuzzy rule: `-1214` is the dated variant
 * of the same model the page lists without the date.
 */
const PLAN_ALIASES: Readonly<Record<string, string>> = {
  "deepseek-v4.1-flash-eco-1214": "deepseek-v4-1-flash-eco",
};

/** The pricing-table row for a Pi model id, or undefined when the table has none. */
export function planRowFor(modelId: string): PlanRow | undefined {
  const aliased = PLAN_ALIASES[modelId];
  if (aliased) {
    const row = PLAN_ROWS_BY_KEY.get(planKey(aliased));
    if (row) return row;
  }
  return PLAN_ROWS_BY_KEY.get(planKey(modelId));
}
