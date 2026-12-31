/**
 * Client unifié pour l'API Anthropic Claude via le proxy serveur Vite (/api/claude).
 * Supporte le texte, les images (base64) et les documents PDF afin qu'aucune clé secrète
 * ne soit exposée côté navigateur.
 */

export type ClaudeContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

export interface ClaudeMessage {
  role: "user" | "assistant";
  content: string | ClaudeContentBlock[];
}

/**
 * Envoie une requête de complétion à Claude via `/api/claude` et retourne le texte généré.
 * @param messages Historique / contenu multimodal (texte, image, PDF).
 * @param system Prompt système optionnel pour contraindre le format ou le rôle clinique.
 * @param model Identifiant du modèle Anthropic actif.
 * @param maxTokens Plafond de tokens en sortie.
 */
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
