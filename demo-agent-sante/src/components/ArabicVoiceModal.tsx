import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  X,
  Volume2,
  Square,
  Send,
  Loader2,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { callClaude } from "../services/claudeService";
import { useLanguage } from "../i18n/LanguageContext";
import { VoiceAgent, type VoiceLanguage } from "../agents/7_VoiceAgent/VoiceAgent";
import type { MedicationItem } from "../types/agentTypes";

type VoiceState = "idle" | "listening" | "processing" | "speaking" | "error";
type ScriptLang = "darija" | "fr" | "en";
type ResponseMode = "audio_text" | "audio_only" | "text_only";

interface MultilingualScripts {
  darija: string;
  fr: string;
  en: string;
}

interface VoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: ScriptLang;
  patientProfile?: {
    fullName?: string;
    age?: string;
    conditions?: string[];
    currentMeds?: string[];
  };
  scannedMedications?: MedicationItem[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export const ArabicVoiceModal: React.FC<VoiceModalProps> = ({
  isOpen,
  onClose,
  lang = "darija",
  patientProfile,
  scannedMedications = [],
}) => {
  const { t } = useLanguage();
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [scriptOverride, setScriptOverride] = useState<ScriptLang | null>(null);
  const scriptLang = scriptOverride ?? lang;
  const setScriptLang = (next: ScriptLang) => setScriptOverride(next);
  const [responseMode, setResponseMode] = useState<ResponseMode>("audio_text");
  const [transcript, setTranscript] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [scripts, setScripts] = useState<MultilingualScripts | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");
  const fallbackAttemptedRef = useRef(false);

  const cleanupRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cleanupRecognition();
      VoiceAgent.stop();
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      cleanupRecognition();
      VoiceAgent.stop();
    };
  }, []);

  if (!isOpen) return null;

  const toVoiceLang = (l: ScriptLang): VoiceLanguage =>
    l === "darija" ? "DARIJA" : l === "en" ? "EN" : "FR";

  const playScript = (targetScripts: MultilingualScripts, targetLang: ScriptLang) => {
    const textToRead = targetScripts[targetLang] || targetScripts.darija || targetScripts.fr;
    if (!textToRead.trim()) return;
    VoiceAgent.speak(
      textToRead,
      {
        onStart: () => setVoiceState("speaking"),
        onEnd: () => setVoiceState("idle"),
        onError: (msg) => {
          setErrorMessage(msg);
          setVoiceState("error");
        },
      },
      toVoiceLang(targetLang)
    );
  };

  const processUserQuestion = async (questionText: string) => {
    const cleanedQuestion = questionText.trim();
    if (!cleanedQuestion) {
      setErrorMessage("Aucun son ou texte détecté. Parlez plus près du micro ou saisissez votre question ci-dessous.");
      setVoiceState("error");
      return;
    }

    setVoiceState("processing");
    setErrorMessage("");

    try {
      const prompt = `Question du patient : ${JSON.stringify(cleanedQuestion)}
Contexte patient : ${JSON.stringify(patientProfile || {})}
Médicaments scannés dans la session : ${JSON.stringify(
        scannedMedications.map((m) => ({
          name: m.commercialName,
          dci: m.dci,
          dosage: m.dosage,
          instructions: m.detectedInstructions,
        }))
      )}

Réponds comme un médecin/pharmacien bienveillant, concis et prudent (ne pose pas de diagnostic définitif, oriente vers un médecin en cas de signes d'urgence).
Retourne UNIQUEMENT un JSON valide avec 3 scripts synchronisés prêts à être lus à voix haute :
{
  "darija": "Réponse claire en darija marocaine (en lettres arabes)",
  "fr": "Même réponse claire en français",
  "en": "Same clear answer in English"
}`;

      const raw = await callClaude(
        [{ role: "user", content: prompt }],
        "Tu es un assistant vocal médical bienveillant. Réponds uniquement avec du JSON valide sans texte autour.",
        "claude-sonnet-4-6",
        900
      );

      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : raw) as Partial<MultilingualScripts>;
      const nextScripts: MultilingualScripts = {
        darija: parsed.darija || "مرحبا، عافاك استاشر الطبيب أو الصيدلاني ديالك باش يعطيك الجواب الدقيق.",
        fr: parsed.fr || "Bonjour, veuillez consulter votre médecin ou pharmacien pour un avis personnalisé.",
        en: parsed.en || "Hello, please consult your doctor or pharmacist for personalized medical advice.",
      };

      setScripts(nextScripts);

      if (responseMode !== "text_only") {
        playScript(nextScripts, scriptLang);
      } else {
        setVoiceState("idle");
      }
    } catch {
      setErrorMessage("Impossible de joindre l'assistant IA pour générer la réponse vocale.");
      setVoiceState("error");
    }
  };

  const startRecognition = (langCode: string) => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMessage(
        "La reconnaissance vocale n'est pas supportée par ce navigateur. Utilisez le champ texte ci-dessous."
      );
      setVoiceState("error");
      return;
    }

    cleanupRecognition();
    VoiceAgent.stop();
    setErrorMessage("");
    setTranscript("");
    transcriptRef.current = "";

    const rec = new SpeechRec();
    rec.lang = langCode;
    rec.interimResults = true;
    rec.continuous = true;

    rec.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0]?.transcript || "";
      }
      transcriptRef.current = combined.trim();
      setTranscript(transcriptRef.current);
    };

    rec.onerror = (event) => {
      if (event.error === "language-not-supported" && !fallbackAttemptedRef.current) {
        fallbackAttemptedRef.current = true;
        const fallbackLang = langCode.startsWith("ar") ? "ar-SA" : "fr-FR";
        startRecognition(fallbackLang);
        return;
      }

      cleanupRecognition();
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setErrorMessage("Permission microphone refusée. Autorisez le micro ou tapez votre question ci-dessous.");
      } else if (event.error === "no-speech") {
        setErrorMessage("Aucun son détecté. Réessayez ou utilisez le champ texte.");
      } else {
        setErrorMessage(`Erreur micro (${event.error}). Utilisez le champ texte de secours ci-dessous.`);
      }
      setVoiceState("error");
    };

    rec.onend = () => {
      if (recognitionRef.current === rec) {
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setVoiceState("listening");
    } catch {
      setErrorMessage("Impossible de démarrer le microphone.");
      setVoiceState("error");
    }
  };

  const handleStartSpeaking = () => {
    fallbackAttemptedRef.current = false;
    const recLang = scriptLang === "darija" ? "ar-MA" : scriptLang === "en" ? "en-US" : "fr-FR";
    startRecognition(recLang);
  };

  const handleStopAndSend = () => {
    cleanupRecognition();
    void processUserQuestion(transcriptRef.current);
  };

  const handleClose = () => {
    cleanupRecognition();
    VoiceAgent.stop();
    setVoiceState("idle");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-lg rounded-3xl bg-[#0b1322] border border-slate-800 p-6 shadow-2xl text-slate-100 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`h-10 w-10 rounded-2xl flex items-center justify-center text-white shadow-lg ${
                voiceState === "listening"
                  ? "bg-rose-600 animate-pulse"
                  : voiceState === "speaking"
                  ? "bg-emerald-600 animate-pulse"
                  : "bg-gradient-to-tr from-indigo-600 to-purple-500"
              }`}
            >
              {voiceState === "listening" ? <Mic size={20} /> : <Volume2 size={20} />}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{t("Assistant Vocal Médical")}</h3>
              <p className="text-[11px] text-slate-400">
                {voiceState === "listening"
                  ? "J'écoute... Parlez clairement"
                  : voiceState === "processing"
                  ? "Analyse médicale en cours..."
                  : voiceState === "speaking"
                  ? "Lecture vocale en cours..."
                  : "Darija • Français • English"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 p-2 text-slate-300 transition"
            aria-label="Fermer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Format de réponse */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-400 font-medium">Mode de réponse :</span>
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1 gap-1">
            {(
              [
                { id: "audio_text", label: "Audio + Texte" },
                { id: "audio_only", label: "Audio seul" },
                { id: "text_only", label: "Texte seul" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setResponseMode(m.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  responseMode === m.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Contrôles Microphone */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3 text-center">
          {voiceState === "listening" && (
            <div className="flex items-center justify-center gap-1.5 py-1">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              <span className="text-xs font-bold text-rose-300">J'écoute...</span>
            </div>
          )}

          {transcript && (
            <p className="rounded-xl bg-slate-900 border border-slate-800 p-3 text-xs text-slate-200 text-left">
              <strong className="text-indigo-300">Transcription :</strong> {transcript}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {voiceState !== "listening" ? (
              <button
                type="button"
                onClick={handleStartSpeaking}
                disabled={voiceState === "processing"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 disabled:opacity-50 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition"
              >
                {voiceState === "processing" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Mic size={15} />
                )}
                <span>Commencer à parler</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopAndSend}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition"
              >
                <MicOff size={15} />
                <span>Arrêter et envoyer</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
            >
              Fermer
            </button>
          </div>
        </div>

        {/* Erreur micro + Champ texte de secours */}
        {errorMessage && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
            ⚠️ {errorMessage}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualInput.trim()) return;
            setTranscript(manualInput.trim());
            void processUserQuestion(manualInput.trim());
            setManualInput("");
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Ou posez votre question médicale par écrit..."
            className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
          />
          <button
            type="submit"
            disabled={voiceState === "processing" || !manualInput.trim()}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 p-2.5 text-white transition"
            aria-label="Envoyer"
          >
            <Send size={14} />
          </button>
        </form>

        {/* Réponse structurée + Script multilingue synchronisé */}
        {scripts && (
          <div className="rounded-2xl border border-violet-500/30 bg-violet-950/25 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-500/20 pb-2.5">
              {/* Onglets langue synchronisés */}
              <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1 gap-1">
                {(
                  [
                    { id: "darija", label: "الدارجة" },
                    { id: "fr", label: "FR" },
                    { id: "en", label: "EN" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScriptLang(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      scriptLang === tab.id
                        ? "bg-violet-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Contrôles audio */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => playScript(scripts, scriptLang)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white transition"
                >
                  <RotateCcw size={12} /> Réécouter
                </button>
                {voiceState === "speaking" && (
                  <button
                    type="button"
                    onClick={() => {
                      VoiceAgent.stop();
                      setVoiceState("idle");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition"
                  >
                    <Square size={12} /> Stop
                  </button>
                )}
              </div>
            </div>

            {responseMode !== "audio_only" ? (
              <p
                dir={scriptLang === "darija" ? "rtl" : "ltr"}
                className="text-sm leading-relaxed text-white"
              >
                {scripts[scriptLang]}
              </p>
            ) : (
              <details className="text-xs text-slate-300">
                <summary className="cursor-pointer font-semibold text-violet-300">
                  Afficher le script ({scriptLang.toUpperCase()})
                </summary>
                <p
                  dir={scriptLang === "darija" ? "rtl" : "ltr"}
                  className="mt-2 text-sm leading-relaxed text-white"
                >
                  {scripts[scriptLang]}
                </p>
              </details>
            )}

            <p className="flex items-center gap-1.5 text-[10px] text-slate-400 pt-1 border-t border-violet-500/20">
              <AlertTriangle size={11} className="text-amber-400 shrink-0" />
              Assistance vocale informative uniquement — ne remplace pas l'avis d'un médecin ou pharmacien.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
