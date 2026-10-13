import { createServerFn } from "@tanstack/react-start";

// Reports only whether server-side secrets exist — never their values.
export const getProviderStatus = createServerFn({ method: "GET" }).handler(async () => {
  const has = (k: string) => Boolean(process.env[k]?.trim());
  return {
    lovable: has("LOVABLE_API_KEY"),
    gemini: has("GEMINI_API_KEY"),
    geminiModel: process.env["GEMINI_MODEL"]?.trim() || "gemini-2.5-flash",
    browserUse: has("BROWSER_USE_API_KEY"),
    base44: has("BASE44_API_KEY"),
    custom: has("CUSTOM_AI_API_KEY") && has("CUSTOM_AI_BASE_URL") && has("CUSTOM_AI_MODEL"),
    customParts: { key: has("CUSTOM_AI_API_KEY"), baseUrl: has("CUSTOM_AI_BASE_URL"), model: has("CUSTOM_AI_MODEL") },
    customModel: process.env["CUSTOM_AI_MODEL"]?.trim() || null,
  };
});
