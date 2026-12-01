/**
 * Client API Santé connecté à Coarena & Web Speech
 * Fournit le chat médical multilingue (FR / Darija / EN) et la synthèse vocale modale.
 */

const COARENA_API_KEY = "coa_43ad3b0c9896807241edbd1235e8fe4b";
const COARENA_BASE_URL = "https://coarena.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "gemini-3-8-flash";

export async function runMedicalChat(
  message: string,
  patientProfile: { conditions?: string[]; currentMeds?: string[] },
  language: "FR" | "AR" | "EN",
  conversationHistory: { role: "assistant" | "user"; content: string }[] = []
): Promise<string> {
  const languageName =
    language === "AR"
      ? "Moroccan Darija / Arabic, in Arabic script"
      : language === "EN"
      ? "English"
      : "French";

  const prompt = `You are a warm, careful healthcare chat assistant having a natural conversation. Reply in ${languageName}. Respect any different response-language request the user writes in the latest message. Conversation so far: ${JSON.stringify(conversationHistory.slice(-12))}. The latest user message is: ${JSON.stringify(message)}. Relevant patient context, use only when the user asks about it or it is clearly needed to answer a health concern; never volunteer private history or medications: ${JSON.stringify(patientProfile)}. Remember symptoms and details already shared, and do not ask the user to repeat them. Reply naturally to greetings and general questions; do not turn every message into a triage report. For health concerns, acknowledge what they said, ask only for missing details, and give cautious general guidance. If asked about medicines, do not prescribe a specific drug or dose; consider relevant stated conditions, allergies and current medicines, explain that a pharmacist or clinician should confirm what is safe, and mention urgent red flags when appropriate. Never diagnose definitively. Mention urgent care only when symptoms described suggest an emergency. Keep the reply concise and do not use a fixed template or headings.`;

  const response = await fetch(COARENA_BASE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${COARENA_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) throw new Error(`Medical chat request failed: ${response.status}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Medical chat returned an empty response");
  }
  return content.trim();
}

/**
 * Synthèse vocale navigateur de secours (utilisée par la modale d'exemple vocal).
 */
export function speakDarijaText(text: string, onEnd?: () => void) {
  if (!("speechSynthesis" in window)) {
    console.warn("Speech Synthesis non supporté par ce navigateur.");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();

  const arabicVoice =
    voices.find((v) => v.lang.startsWith("ar-MA")) ||
    voices.find((v) => v.lang.startsWith("ar")) ||
    voices.find((v) => v.lang.includes("Arabic"));

  if (arabicVoice) {
    utterance.voice = arabicVoice;
  }

  utterance.lang = "ar-MA";
  utterance.rate = 0.95;
  utterance.pitch = 1.0;

  if (onEnd) {
    utterance.onend = onEnd;
  }

  window.speechSynthesis.speak(utterance);
}
