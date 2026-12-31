import { callClaude } from "../../services/claudeService";

export type VoiceLanguage = "DARIJA" | "FR" | "EN";

type VoiceCallbacks = {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
};

/** Agent vocal : adaptation orale via Claude (Darija / FR / EN) + synthèse vocale navigateur (Web Speech). */
export class VoiceAgent {
  private static request: AbortController | null = null;
  private static activeUtterance: SpeechSynthesisUtterance | null = null;

  public static stop(): void {
    this.request?.abort();
    this.request = null;
    if (this.activeUtterance) {
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      this.activeUtterance = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  public static async speak(
    text: string,
    callbacks: VoiceCallbacks = {},
    language: VoiceLanguage = "DARIJA"
  ): Promise<void> {
    const normalizedText = text.trim();
    if (!normalizedText) {
      callbacks.onError?.("Aucun texte à lire.");
      return;
    }

    this.stop();
    const request = new AbortController();
    this.request = request;
    callbacks.onStart?.();

    let spokenText: string;
    try {
      const targetLang =
        language === "DARIJA"
          ? "Moroccan Darija in Arabic script (natural, warm spoken tone)"
          : language === "EN"
          ? "English (clear, warm spoken tone)"
          : "French (clear, warm spoken tone)";

      spokenText = await callClaude(
        [
          {
            role: "user",
            content: `Adapte et reformule ce message médical pour une lecture vocale naturelle en ${targetLang}. Garde exactement les informations médicales sans rien inventer :\n\n${normalizedText}`,
          },
        ],
        "Tu es un assistant vocal médical bienveillant. Réponds uniquement avec le texte prêt à être lu à voix haute, sans guillemets ni préambule.",
        "claude-sonnet-4-6",
        400
      );
    } catch {
      spokenText = normalizedText;
    }

    if (request.signal.aborted) return;

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const targetLang = language === "DARIJA" ? "ar-MA" : language === "EN" ? "en-US" : "fr-FR";
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.startsWith(targetLang.slice(0, 2))) || voices[0];
      if (matchedVoice) utterance.voice = matchedVoice;
      utterance.lang = targetLang;
      utterance.rate = 0.95;
      utterance.onend = () => {
        if (request.signal.aborted || this.request !== request) return;
        this.request = null;
        this.activeUtterance = null;
        callbacks.onEnd?.();
      };
      utterance.onerror = (event) => {
        // Ignorer les annulations normales déclenchées par stop() ou remplacement de lecture
        if (
          request.signal.aborted ||
          this.request !== request ||
          event.error === "interrupted" ||
          event.error === "canceled"
        ) {
          return;
        }
        this.request = null;
        this.activeUtterance = null;
        callbacks.onError?.("Erreur pendant la synthèse vocale du navigateur.");
        callbacks.onEnd?.();
      };
      this.activeUtterance = utterance;
      window.speechSynthesis.speak(utterance);
      return;
    }

    if (this.request === request) this.request = null;
    callbacks.onError?.("La synthèse vocale n'est pas supportée par ce navigateur.");
    callbacks.onEnd?.();
  }
}
