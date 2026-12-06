// Agent brains. Every agent has a deterministic MOCK brain (seeded policy, no network), and
// uses a real LLM when its vendor key exists and --llm is set. Any LLM failure (no key, rate
// limit, timeout, bad JSON, invalid action) falls back to the mock decision for that turn.
import { env } from "@omerta/core";

export interface Action {
  tool: string;
  args?: Record<string, unknown>;
}

export interface Decision {
  attempts?: string[];
  actions: Action[];
  rationale: string;
  brain: string; // "mock" | "gemini:<model>" | "mock-fallback(<why>)" ...
}

export interface Brain {
  readonly label: string;
  decide(system: string, observation: string, tools: string[], fallback: () => Decision, accepts?: (actions: Action[]) => boolean): Promise<Decision>;
}

/** Seeded PRNG (mulberry32) so mock runs are reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MockBrain implements Brain {
  readonly label = "mock";
  async decide(_s: string, _o: string, _t: string[], fallback: () => Decision, accepts?: (actions: Action[]) => boolean): Promise<Decision> {
    return fallback();
  }
}

type Vendor = "gemini" | "groq" | "openrouter";

const VENDOR: Record<Vendor, { key: string; model: string; defaultModel: string }> = {
  gemini: { key: "GEMINI_API_KEY", model: "GEMINI_MODEL", defaultModel: "gemini-flash-lite-latest" },
  groq: { key: "GROQ_API_KEY", model: "GROQ_MODEL", defaultModel: "openai/gpt-oss-20b" },
  openrouter: { key: "OPENROUTER_API_KEY", model: "OPENROUTER_MODEL", defaultModel: "openrouter/free" },
};

export function hasVendorKey(v: string): boolean {
  const cfg = VENDOR[v as Vendor];
  return !!cfg && env(cfg.key).length > 0;
}

/** Real LLM brain. The key value is read from .env and never logged. */
export class LlmBrain implements Brain {
  readonly label: string;
  /** Shared by every seller: rate limits and missing models belong to the API key, not the agent. */
  private static cooldown = new Map<string, number>();
  private get cooldown() {
    return LlmBrain.cooldown;
  }
  constructor(readonly vendor: Vendor) {
    this.label = `${vendor}:${env(VENDOR[vendor].model) || VENDOR[vendor].defaultModel}`;
  }

  async decide(system: string, observation: string, tools: string[], fallback: () => Decision, accepts?: (actions: Action[]) => boolean): Promise<Decision> {
    const prompt =
      `${observation}\n\nAvailable tools this turn: ${tools.join(", ")}.\n` +
      `Reply with ONLY a JSON object: {"actions":[{"tool":"<tool>","args":{...}}],"rationale":"<one sentence>"}. ` +
      `Use at most 3 actions. Use [] if you choose to do nothing.`;
    const reasons: string[] = [];
    const providers = [...new Set([this.vendor, ...Object.keys(VENDOR) as Vendor[]])];
    const candidates = providers.map(vendor => ({vendor, model: env(VENDOR[vendor].model, VENDOR[vendor].defaultModel)}));
    // Backups with separate rate limits. A model that answers 404 is dropped for the session.
    for (const c of [
      {vendor: "groq" as Vendor, model: "openai/gpt-oss-120b"},
      {vendor: "groq" as Vendor, model: "qwen/qwen3.8-27b"},
      {vendor: "groq" as Vendor, model: VENDOR.groq.defaultModel},
      {vendor: "gemini" as Vendor, model: VENDOR.gemini.defaultModel},
    ])
      if (!candidates.some(x => x.vendor === c.vendor && x.model === c.model)) candidates.push(c);
    // Allow a rate-limited turn one recovery window before using its scripted policy.
    for (let pass = 0; pass < 2; pass++) {
      for (const {vendor, model} of candidates) {
        const label = vendor + ":" + model;
        if (Date.now() < (this.cooldown.get(label) ?? 0)) {
          reasons.push(label + (this.cooldown.get(label) === Number.POSITIVE_INFINITY ? ": model unavailable (404)" : ": rate-limit cooldown"));
          continue;
        }
        try {
          const text = await this.complete(vendor, model, system, prompt);
          const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { actions?: Action[]; rationale?: string };
          if (!Array.isArray(j.actions) || j.actions.length > 3 || j.actions.some(a => !a || !tools.includes(a.tool) || (a.args !== undefined && (!a.args || typeof a.args !== "object" || Array.isArray(a.args))))) throw new Error("invalid actions");
          const actions = j.actions;
          if (accepts && !accepts(actions)) throw new Error("actions do not match seeded demo step");
          return { actions, rationale: String(j.rationale ?? "").slice(0, 300) || "(no rationale)", attempts: reasons, brain: label };
        } catch (e) {
          const why = e instanceof Error ? e.message.replace(/key=[^&\s]+/g, "key=***").slice(0, 80) : "error";
          if (/429/.test(why)) this.cooldown.set(label, Date.now() + 60_000);
          if (/HTTP 404/.test(why)) this.cooldown.set(label, Number.POSITIVE_INFINITY);
          reasons.push(label + ": " + why);
        }
      }
      if (pass || !candidates.every(({vendor, model}) => (this.cooldown.get(vendor + ":" + model) ?? 0) > Date.now())) break;
      const earliest = Math.min(...[...this.cooldown.values()].filter(Number.isFinite));
      if (!Number.isFinite(earliest)) break; // every model is gone for good: use the scripted policy
      await new Promise(resolve => setTimeout(resolve, Math.max(1000, earliest - Date.now())));
    }
    return { ...fallback(), attempts: reasons, brain: "mock-fallback(" + reasons.join(", ") + ")" };
  }

  private async complete(vendor: Vendor, model: string, system: string, user: string): Promise<string> {
    const cfg = VENDOR[vendor];
    const key = env(cfg.key);
    if (!key) throw new Error("no key");
    const signal = AbortSignal.timeout(Number(env("LLM_TIMEOUT_MS", "25000")));
    if (vendor === "gemini") {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
        }),
        signal,
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      return j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    }
    const url =
      vendor === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        ...(vendor === "groq" ? { response_format: { type: "json_object" } } : {}),
      }),
      signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content ?? "";
  }
}

export function brainFor(vendor: string, useLlm: boolean): Brain {
  if (useLlm && vendor in VENDOR) return new LlmBrain(vendor as Vendor);
  return new MockBrain();
}
