import { callClaude } from "../../services/claudeService";

export type VoiceLanguage = "DARIJA" | "FR" | "EN";

type VoiceCallbacks = {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
};

/** Agent vocal : adaptation orale via Claude (Darija / FR / EN) + synthèse Azure Speech / Web Speech. */
export class VoiceAgent {
  private static request: AbortController | null = null;
  private static audio: HTMLAudioElement | null = null;
  private static objectUrl: string | null = null;

  public static stop(): void {
    this.request?.abort();
    this.request = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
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
      // Repli sur le texte original si Claude est indisponible
      spokenText = normalizedText;
    }

    if (request.signal.aborted) return;

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: spokenText, language }),
        signal: request.signal,
      });

      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error || "Le service vocal n'a pas pu générer l'audio.");
      }

      const audioBlob = await response.blob();
      if (request.signal.aborted) return;

      this.objectUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(this.objectUrl);
      this.audio = audio;

      const finish = () => {
        if (this.audio === audio) this.audio = null;
        if (this.objectUrl) {
          URL.revokeObjectURL(this.objectUrl);
          this.objectUrl = null;
        }
        callbacks.onEnd?.();
      };
      audio.onended = finish;
      audio.onerror = () => {
        finish();
        callbacks.onError?.("Le navigateur n'a pas pu lire le fichier audio reçu.");
      };
      await audio.play();
    } catch (error) {
      if (request.signal.aborted) return;
      // Repli automatique sur la synthèse vocale du navigateur (Web Speech API)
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
        utterance.onend = () => callbacks.onEnd?.();
        utterance.onerror = () => {
          callbacks.onError?.(error instanceof Error ? error.message : "Erreur pendant la synthèse vocale.");
          callbacks.onEnd?.();
        };
        window.speechSynthesis.speak(utterance);
        return;
      }
      this.stop();
      callbacks.onError?.(error instanceof Error ? error.message : "Erreur pendant la synthèse vocale.");
      callbacks.onEnd?.();
    } finally {
      if (this.request === request) this.request = null;
    }
  }
}
