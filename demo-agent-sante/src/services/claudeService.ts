/**
 * Client pour l'API Anthropic Claude via le proxy serveur Vite (/api/claude).
 * Utilisé par l'agent de validation clinique pour un contrôle croisé indépendant
 * (modèle différent de Coarena/Gemini).
 */

export type ClaudeContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

export interface ClaudeMessage {
  role: "user" | "assistant";
  content: string | ClaudeContentBlock[];
}

export async function callClaude(
  messages: ClaudeMessage[],
  system?: string,
  model = "claude-sonnet-4-6",
  maxTokens = 512
): Promise<string> {
  const response = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages,
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = data.content?.find((c) => c.type === "text")?.text?.trim();
  if (!text) {
    throw new Error("Claude API returned an empty response");
  }
  return text;
}
