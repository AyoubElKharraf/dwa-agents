type VoiceCallbacks = {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
};

/** Agent vocal : synthèse cloud en darija marocaine via Azure Speech. */
export class VoiceAgent {
  private static request: AbortController | null = null;
  private static audio: HTMLAudioElement | null = null;
  private static objectUrl: string | null = null;

  public static stop(): void {
    this.request?.abort();
    this.request = null;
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

  public static async speak(text: string, callbacks: VoiceCallbacks = {}): Promise<void> {
    const normalizedText = text.trim();
    if (!normalizedText) {
      callbacks.onError?.("Aucun texte en darija à lire.");
      return;
    }

    this.stop();
    const request = new AbortController();
    this.request = request;
    callbacks.onStart?.();

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: normalizedText }),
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
      this.stop();
      callbacks.onError?.(error instanceof Error ? error.message : "Erreur pendant la synthèse vocale.");
      callbacks.onEnd?.();
    } finally {
      if (this.request === request) this.request = null;
    }
  }
}
