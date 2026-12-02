import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Analysis = z.object({
  summary: z.string(),
  keyDates: z.array(z.object({ label: z.string(), date: z.string(), page: z.number().nullable().optional(), note: z.string().optional() })).default([]),
  obligations: z.array(z.object({ item: z.string(), condition: z.string().optional(), page: z.number().nullable().optional() })).default([]),
  checklist: z.array(z.object({ item: z.string(), why: z.string().optional() })).default([]),
});
export type DocumentAnalysis = z.infer<typeof Analysis>;

const SYSTEM = `You are a document analyst for a visa and recruitment agency. Read the supplied document text and return ONLY minified JSON matching this shape:
{"summary":string,"keyDates":[{"label":string,"date":string,"page":number|null,"note":string}],"obligations":[{"item":string,"condition":string,"page":number|null}],"checklist":[{"item":string,"why":string}]}
Rules: ground every entry in the supplied text and put the page number when the text marks it (look for "--- page N ---" markers); use null when unknown. Never invent dates, requirements or approvals. If something is unreadable, say so in the note. Checklist items must be concrete actions the applicant or agency can complete. Keep the summary under 120 words.`;

export const analyzeDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name: string; text: string; country?: string }) => {
    if (!data?.text?.trim()) throw new Error("No readable text in this document. Scanned PDFs need the AI chat, which can read images.");
    return { name: data.name.slice(0, 160), text: data.text.slice(0, 120_000), country: data.country?.slice(0, 60) };
  })
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { ok: false as const, error: "AI is not configured. Add LOVABLE_API_KEY in Project Settings → Secrets." };
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const { text } = await generateText({
        model: provider.chat("openai/gpt-6-astra"),
        system: SYSTEM,
        prompt: `${data.country ? `Destination country: ${data.country}.\n` : ""}File: ${data.name}\n\nDocument text:\n${data.text}`,
        maxRetries: 0,
      });
      const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
      const parsed = Analysis.safeParse(JSON.parse(json));
      if (!parsed.success) return { ok: false as const, error: "The analysis came back in an unexpected shape. Try again." };
      return { ok: true as const, analysis: parsed.data };
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "Analysis failed." };
    }
  });

export const searchRegulations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { query: string; country?: string }) => ({ query: (data?.query || "").slice(0, 200), country: data?.country?.slice(0, 60) }))
  .handler(async ({ data }) => {
    const exa = process.env["EXA_API_KEY"];
    if (!exa) return { ok: false as const, reason: "No live search key configured. Add EXA_API_KEY to verify current embassy rules.", results: [] };
    try {
      const res = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": exa },
        body: JSON.stringify({ query: `${data.country ? data.country + " " : ""}${data.query} official embassy visa requirement`, numResults: 5, contents: { text: { maxCharacters: 700 } } }),
      });
      if (!res.ok) return { ok: false as const, reason: `Search failed (${res.status}).`, results: [] };
      const body = (await res.json()) as { results?: { title?: string; url?: string; text?: string }[] };
      const results = (body.results || []).map((r) => ({ title: r.title || r.url || "Source", url: r.url || "", snippet: (r.text || "").slice(0, 400) }));
      return { ok: true as const, reason: "", results };
    } catch (error) {
      return { ok: false as const, reason: error instanceof Error ? error.message : "Search failed.", results: [] };
    }
  });
