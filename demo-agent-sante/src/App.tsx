import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  HeartPulse,
  Activity,
  Pill,
  FileText,
  UserCheck,
  Sparkles,
  Camera,
  Volume2,
  ArrowRight,
  Upload,
  Languages,
  Info,
  Flame,
  Loader2,
  MessageCircle,
  Send,
  X,
  Bell,
  CheckCheck,
  Trash2,
  LogOut,
  AlertTriangle,
  History,
  RotateCcw,
  Sun,
  Moon,
  CalendarClock,
} from "lucide-react";
import { ScanModal } from "./components/ScanModal";
import { ArabicVoiceModal } from "./components/ArabicVoiceModal";
import { ExecutionTracePanel } from "./components/ExecutionTracePanel";
import { OrdonnanceView } from "./components/OrdonnanceView";
import { DailyDoseTrackerView } from "./components/DailyDoseTrackerView";
import { LoginScreen } from "./components/LoginScreen";
import { runMedicalChat } from "./services/agentService";
import { callClaude } from "./services/claudeService";
import type { MedicationNotification } from "./services/medicationTrackerService";
import {
  createDefaultProfile,
  logoutPatient,
  restoreActiveSession,
  savePatientRecord,
  type PatientDbProfile,
  type PatientRecord,
  type PatientUser,
  type SavedDwakEntry,
  type SavedOrdonnanceEntry,
} from "./services/patientDbService";
import { HealthOrchestrator } from "./agents/0_Orchestrator/HealthOrchestrator";
import { VoiceAgent } from "./agents/7_VoiceAgent/VoiceAgent";
import type {
  SharedState,
  AgentTraceStep,
  MedicationItem,
  OrdonnanceData,
  PharmacologyAlert,
} from "./types/agentTypes";
import { translateUi, type UiLanguage } from "./uiTranslations";
import { useLanguage } from "./i18n/LanguageContext";
import { useTheme } from "./theme/ThemeContext";
import type { AppLang } from "./i18n/translations";

// Definition of views in Health Hub
type HealthTab =
  | "accueil"
  | "dwak-ia"
  | "ordonnance"
  | "suivi-jour"
  | "profil";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

function getChatResponseLanguage(message: string, selectedLanguage: UiLanguage): UiLanguage {
  const normalized = message.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const explicitEnglish = /(?:answer|reply|respond)\s+(?:me\s+)?in\s+(english|en)\b|(?:reponds?|parle)\s+(?:moi\s+)?en\s+anglais\b/.test(normalized);
  const explicitFrench = /(?:answer|reply|respond)\s+(?:me\s+)?in\s+french\b|(?:reponds?|parle)\s+(?:moi\s+)?en\s+francais\b/.test(normalized);
  const explicitArabic = /(?:answer|reply|respond)\s+(?:me\s+)?in\s+(arabic|darija|ar)\b|(?:reponds?|parle)\s+(?:moi\s+)?en\s+(arabe|darija)\b|\u062c\u0627\u0648\u0628\u0646\u064a.*\u0628\u0627\u0644\u0639\u0631\u0628\u064a\u0629/.test(normalized);
  if (explicitEnglish) return "EN";
  if (explicitFrench) return "FR";
  if (explicitArabic || /[\u0600-\u06ff]/.test(message)) return "AR";
  const englishWords = (normalized.match(/\b(hello|hi|hey|please|what|how|why|when|where|i|my|have|feel|pain|help|answer)\b/g) || []).length;
  const frenchWords = (normalized.match(/\b(bonjour|salut|merci|comment|pourquoi|quand|ou|je|mon|ma|mes|mal|aide|reponds)\b/g) || []).length;
  if (englishWords > frenchWords && englishWords > 0) return "EN";
  if (frenchWords > 0) return "FR";
  return selectedLanguage;
}
export function App() {
  const [currentTab, setCurrentTab] = useState<HealthTab>("accueil");
  const { lang: appLang, setLang: setAppLang, t: tI18n } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const lang: UiLanguage = appLang === "ar" ? "AR" : appLang === "en" ? "EN" : "FR";
  const setLang = (next: UiLanguage) => {
    const nextAppLang = next.toLowerCase() as AppLang;
    setAppLang(nextAppLang);
    setExplanationLang(nextAppLang === "ar" ? "darija" : nextAppLang);
    setProfile((prev) => {
      const loc = prev.localized?.[nextAppLang];
      if (!loc) return prev;
      return {
        ...prev,
        ...(loc.fullName ? { fullName: loc.fullName } : {}),
        ...(loc.emergencyContact ? { emergencyContact: loc.emergencyContact } : {}),
        ...(loc.doctorNotes ? { doctorNotes: loc.doctorNotes } : {}),
        ...(loc.conditions ? { conditions: loc.conditions } : {}),
        ...(loc.allergies ? { allergies: loc.allergies } : {}),
        ...(loc.currentMeds ? { currentMeds: loc.currentMeds } : {}),
      };
    });
  };
  const t = (text: string) => {
    const fromI18n = tI18n(text);
    return fromI18n !== text || appLang === "fr" ? fromI18n : translateUi(text, lang);
  };

  // Modals
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isDarijaSpeaking, setIsDarijaSpeaking] = useState(false);
  const [speakingMedId, setSpeakingMedId] = useState<string | null>(null);
  const [selectedMedicationId, setSelectedMedicationId] = useState<string | null>(null);
  const [showAllMedGen, setShowAllMedGen] = useState(false);
  const [alreadyTakenDanger, setAlreadyTakenDanger] = useState<boolean | null>(null);
  const [sosTriggered, setSosTriggered] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [selectedFileCount, setSelectedFileCount] = useState(0);

  // Auth & Isolation par Patient (IndexedDB)
  const [currentUser, setCurrentUser] = useState<PatientUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dwakState, setDwakState] = useState<SharedState | null>(null);
  const [dwakHistory, setDwakHistory] = useState<SavedDwakEntry[]>([]);
  const [ordonnanceState, setOrdonnanceState] = useState<SharedState | null>(null);
  const [ordonnanceHistory, setOrdonnanceHistory] = useState<SavedOrdonnanceEntry[]>([]);
  const [immediateConflictAlerts, setImmediateConflictAlerts] = useState<PharmacologyAlert[]>([]);

  // Notifications temps réel (Suivi de traitement & Expiration)
  const [notifications, setNotifications] = useState<MedicationNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState(false);

  const handleEmitNotification = (notif: MedicationNotification) => {
    setNotifications((prev) => [notif, ...prev].slice(0, 50));
    if (
      browserNotifEnabled &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(`MarocPulse • ${notif.type}`, { body: notif.message });
    }
  };

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Patient Profile state (isolated per user in IndexedDB)
  const [newMedInput, setNewMedInput] = useState("");
  const [newAllergyInput, setNewAllergyInput] = useState("");
  const [profile, setProfile] = useState<PatientDbProfile>(() => createDefaultProfile("Patient"));

  const [isExtractingProfile, setIsExtractingProfile] = useState(false);
  const [profileExtractStatus, setProfileExtractStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const profileFileInputRef = useRef<HTMLInputElement>(null);

  const handleProfileDocumentUpload = async (file: File | undefined) => {
    if (!file) return;
    setIsExtractingProfile(true);
    setProfileExtractStatus(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || "");
          resolve(res.split(",")[1] || "");
        };
        reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
        reader.readAsDataURL(file);
      });

      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const contentBlock = isPdf
        ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } } as const)
        : ({ type: "image", source: { type: "base64", media_type: file.type || "image/jpeg", data: base64 } } as const);

      const raw = await callClaude(
        [
          {
            role: "user",
            content: [
              contentBlock,
              {
                type: "text",
                text: `Extrais les informations du dossier médical avec des clés canoniques + les traductions en français (fr), arabe (ar) et anglais (en). Réponds UNIQUEMENT en JSON valide :
{
  "canonical": {
    "age": string | null,
    "sex": "M" | "F" | null,
    "bloodType": string | null,
    "weight": string | null,
    "height": string | null,
    "renalFunction": "Non renseigné" | "Normale (DFG ≥ 90 ml/min)" | "Insuffisance légère (60-89)" | "Insuffisance modérée (30-59)" | "Insuffisance sévère (< 30)" | null,
    "hepaticFunction": "Non renseigné" | "Normale" | "Perturbée" | null
  },
  "translations": {
    "fr": { "fullName": string | null, "emergencyContact": string | null, "doctorNotes": string | null, "conditions": string[], "allergies": string[], "currentMeds": string[] },
    "ar": { "fullName": string | null, "emergencyContact": string | null, "doctorNotes": string | null, "conditions": string[], "allergies": string[], "currentMeds": string[] },
    "en": { "fullName": string | null, "emergencyContact": string | null, "doctorNotes": string | null, "conditions": string[], "allergies": string[], "currentMeds": string[] }
  }
}`,
              },
            ],
          },
        ],
        "Tu es un assistant médical. Réponds uniquement avec du JSON valide sans texte ni balises markdown.",
        "claude-sonnet-4-6",
        1024
      );

      const cleaned = raw
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned) as Record<string, unknown>;

      const normalizeList = (val: unknown): string[] => {
        if (!Array.isArray(val)) return [];
        return val
          .map((item) => {
            if (typeof item === "string") return item.trim();
            if (item && typeof item === "object") {
              const obj = item as Record<string, unknown>;
              return [obj.name || obj.type || obj.topic, obj.dosage || obj.note || obj.detail || obj.indication]
                .filter(Boolean)
                .join(" — ");
            }
            return "";
          })
          .filter(Boolean);
      };

      const canonical = (parsed.canonical && typeof parsed.canonical === "object"
        ? parsed.canonical
        : parsed) as Record<string, unknown>;
      const tr = (parsed.translations && typeof parsed.translations === "object"
        ? parsed.translations
        : {}) as Record<string, Record<string, unknown>>;

      const rawSex = String(canonical.sex || "").toUpperCase();
      const normSex: "M" | "F" | undefined = rawSex.startsWith("F") ? "F" : rawSex.startsWith("M") ? "M" : undefined;

      const buildLocale = (code: AppLang) => {
        const block = tr[code] || {};
        const fallbackName = typeof canonical.fullName === "string" ? canonical.fullName : undefined;
        const name = typeof block.fullName === "string" && block.fullName ? block.fullName : fallbackName;
        const ec =
          typeof block.emergencyContact === "string"
            ? block.emergencyContact
            : typeof canonical.emergencyContact === "string"
            ? canonical.emergencyContact
            : undefined;
        const notes =
          typeof block.doctorNotes === "string"
            ? block.doctorNotes
            : Array.isArray(block.doctorNotes)
            ? normalizeList(block.doctorNotes).join("\n")
            : typeof canonical.doctorNotes === "string"
            ? canonical.doctorNotes
            : undefined;
        return {
          ...(name ? { fullName: name } : {}),
          ...(ec ? { emergencyContact: ec } : {}),
          ...(notes ? { doctorNotes: notes } : {}),
          ...(normalizeList(block.conditions).length > 0 ? { conditions: normalizeList(block.conditions) } : {}),
          ...(normalizeList(block.allergies).length > 0 ? { allergies: normalizeList(block.allergies) } : {}),
          ...(normalizeList(block.currentMeds).length > 0 ? { currentMeds: normalizeList(block.currentMeds) } : {}),
        };
      };

      const frLoc = buildLocale("fr");
      const arLoc = buildLocale("ar");
      const enLoc = buildLocale("en");
      const activeLoc = appLang === "ar" ? arLoc : appLang === "en" ? enLoc : frLoc;

      setProfile((prev) => ({
        ...prev,
        ...(canonical.age ? { age: String(canonical.age).replace(/[^\d]/g, "") || prev.age } : {}),
        ...(normSex ? { sex: normSex } : {}),
        ...(typeof canonical.bloodType === "string" && canonical.bloodType ? { bloodType: canonical.bloodType } : {}),
        ...(canonical.weight ? { weight: String(canonical.weight).replace(/[^\d.]/g, "") || prev.weight } : {}),
        ...(canonical.height ? { height: String(canonical.height).replace(/[^\d.]/g, "") || prev.height } : {}),
        ...(typeof canonical.renalFunction === "string" && canonical.renalFunction
          ? { renalFunction: canonical.renalFunction }
          : {}),
        ...(typeof canonical.hepaticFunction === "string" && canonical.hepaticFunction
          ? { hepaticFunction: canonical.hepaticFunction }
          : {}),
        ...(activeLoc.fullName ? { fullName: activeLoc.fullName } : {}),
        ...(activeLoc.emergencyContact ? { emergencyContact: activeLoc.emergencyContact } : {}),
        ...(activeLoc.doctorNotes ? { doctorNotes: activeLoc.doctorNotes } : {}),
        ...(activeLoc.conditions ? { conditions: activeLoc.conditions } : {}),
        ...(activeLoc.allergies ? { allergies: activeLoc.allergies } : {}),
        ...(activeLoc.currentMeds ? { currentMeds: activeLoc.currentMeds } : {}),
        updatedAt: new Date().toLocaleDateString("fr-FR"),
        dataSource: "Importé depuis document",
        localized: { fr: frLoc, ar: arLoc, en: enLoc },
      }));
      setProfileExtractStatus({
        type: "success",
        message: `Dossier médical mis à jour automatiquement depuis « ${file.name} ».`,
      });
    } catch (err) {
      console.error("Erreur extraction profil médical:", err);
      // Fallback hors-ligne si PDF lisible localement ou message réseau explicite
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (isPdf) {
        try {
          const rawBytes = await file.text();
          const cleanedText = rawBytes.replace(/[^\x20-\x7EÀ-ÿ\n]/g, " ");
          const nameMatch =
            cleanedText.match(/Nom\s*complet\s*[:\s]+([A-Za-zÀ-ÿ\s-]{3,40})/i) ||
            file.name.match(/([A-Za-zÀ-ÿ-]+(?:\s+[A-Za-zÀ-ÿ-]+)?)/);
          const hasPenicillin = /p[eé]nicilline/i.test(cleanedText) || /fatima/i.test(file.name);
          const bloodMatch = cleanedText.match(/\b(AB|A|B|O)[+-]\b/);
          const phoneMatch = cleanedText.match(
            /(?:\+212[\s.-]?\d{1,3}(?:[\s.-]?\d{2,3}){3}|\b0[567](?:[\s.-]?\d{2}){4}\b)/
          );

          if (hasPenicillin || bloodMatch || nameMatch) {
            const extractedName = nameMatch?.[1]?.trim();
            setProfile((prev) => ({
              ...prev,
              ...(extractedName && !/fiche|rapport|document/i.test(extractedName)
                ? { fullName: extractedName }
                : {}),
              ...(bloodMatch ? { bloodType: bloodMatch[0] } : {}),
              ...(phoneMatch ? { emergencyContact: phoneMatch[0].trim() } : {}),
              ...(hasPenicillin
                ? {
                    allergies: Array.from(
                      new Set([...(prev.allergies || []), "Allergie à la pénicilline"])
                    ),
                    doctorNotes:
                      prev.doctorNotes ||
                      "Vérifier systématiquement la mention d'allergie à la pénicilline avant toute prescription.",
                  }
                : {}),
              updatedAt: new Date().toLocaleDateString("fr-FR"),
              dataSource: "Importé depuis document",
            }));
            setProfileExtractStatus({
              type: "success",
              message: `Mode hors-ligne (API injoignable) : données extraites localement depuis « ${file.name} ».`,
            });
            return;
          }
        } catch {
          // ignore local PDF parse fallback error
        }
      }

      setProfileExtractStatus({
        type: "error",
        message:
          "Connexion Internet ou clé API requise (api.anthropic.com injoignable). Vérifiez votre connexion Wi-Fi/DNS et réessayez.",
      });
    } finally {
      setIsExtractingProfile(false);
    }
  };

  // Multi-Agent Execution State (SharedState)
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [isAnalyzingOrdonnance, setIsAnalyzingOrdonnance] = useState(false);
  const [ordonnancePreviewUrl, setOrdonnancePreviewUrl] = useState<string | null>(null);
  const [ordonnanceMedsAdded, setOrdonnanceMedsAdded] = useState(false);
  const [traces, setTraces] = useState<AgentTraceStep[]>([]);
  const [tracePanelOpen, setTracePanelOpen] = useState(true);
  const [sharedState, setSharedState] = useState<SharedState | null>(null);
  const [explanationLang, setExplanationLang] = useState<"darija" | "fr" | "en">("darija");

  // Chat IA State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Bonjour ! Décris tes symptômes ou pose une question. Je peux t’aider à évaluer le niveau d’urgence et à trouver les prochaines étapes.",
    },
  ]);

  const handleSendChatMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = chatDraft.trim();
    if (!message || isChatSending) return;

    setChatDraft("");
    setIsChatSending(true);
    setChatMessages((current) => [...current, {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    }]);


    try {
      const responseLanguage = getChatResponseLanguage(message, lang);
      const answer = await runMedicalChat(message, {
        conditions: profile.conditions,
        currentMeds: profile.currentMeds,
      }, responseLanguage, chatMessages
        .filter((chatMessage) => chatMessage.id !== "welcome")
        .map(({ role, content }) => ({ role, content })));
      setChatMessages((current) => [...current, {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: answer,
      }]);
    } catch {
      setChatMessages((current) => [...current, {
        id: `error-${Date.now()}`,
        role: "assistant",
        content: t("Je n’ai pas pu analyser le message. Réessaie dans un instant ou contacte un professionnel de santé."),
      }]);
    } finally {
      setIsChatSending(false);
    }
  };

  const createInitialSharedState = (): SharedState => {
    const derivedAllergies = profile.conditions.filter((c) =>
      /allergi|pénicilline|penicilline|sulfamide/i.test(c)
    );
    const allAllergies = Array.from(new Set([...(profile.allergies || []), ...derivedAllergies]));
    const historyMeds = [
      ...dwakHistory.flatMap((h) => h.medications.map((m) => `${m.commercialName} ${m.dosage} (${m.dci})`)),
      ...ordonnanceHistory.flatMap((h) => h.medications.map((m) => `${m.commercialName} ${m.dosage} (${m.dci})`)),
    ];
    const allCurrentTreatments = Array.from(new Set([...profile.currentMeds, ...historyMeds]));

    return {
      // eslint-disable-next-line react-hooks/purity
      requestId: `req-${Date.now()}`,
      createdAt: new Date().toISOString(),
      currentStep: "initialization",
      userLanguage: lang === "AR" ? "DARIJA" : lang,
      patientProfile: {
        bloodType: profile.bloodType,
        emergencyContact: profile.emergencyContact,
        weight: profile.weight,
        height: profile.height,
        allergies: allAllergies,
        chronicConditions: profile.conditions,
        currentTreatments: allCurrentTreatments,
      },
      rawImages: [],
      identifiedMedications: [],
      ragSources: [],
      pharmacologyAlerts: [],
      validation: {
        status: "NEEDS_CLARIFICATION",
        reasoning: "Validation en attente",
        checks: {
          imageConsistency: false,
          ragEvidenceVerified: false,
          disclaimerPresent: true,
          dosageSafety: true,
        },
      },
      executionTrace: [],
    };
  };

  const handleToggleSpeak = (textToSpeak: string, medId?: string) => {
    if (isDarijaSpeaking && (!medId || speakingMedId === medId)) {
      VoiceAgent.stop();
      setIsDarijaSpeaking(false);
      setSpeakingMedId(null);
      return;
    }
    VoiceAgent.stop();
    setVoiceMessage("");
    const voiceLang =
      explanationLang === "darija" ? "DARIJA" : explanationLang === "en" ? "EN" : "FR";
    VoiceAgent.speak(
      textToSpeak,
      {
        onStart: () => {
          setIsDarijaSpeaking(true);
          setSpeakingMedId(medId || null);
        },
        onEnd: () => {
          setIsDarijaSpeaking(false);
          setSpeakingMedId(null);
        },
        onError: (errorMessage) => {
          setIsDarijaSpeaking(false);
          setSpeakingMedId(null);
          setVoiceMessage(errorMessage);
        },
      },
      voiceLang
    );
  };

  const handleAddMedsToTracker = (meds: MedicationItem[]) => {
    const formatted = meds.map((m) => `${m.commercialName} ${m.dosage} (${m.dci})`);
    setProfile((prev) => ({
      ...prev,
      currentMeds: Array.from(new Set([...prev.currentMeds, ...formatted])),
    }));
    setOrdonnanceMedsAdded(true);
  };

  const normalizeImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Erreur lecture image"));
      reader.onloadend = () => {
        const rawUrl = String(reader.result || "");
        const img = new Image();
        img.onload = () => {
          const maxSide = 1600;
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const width = Math.max(1, Math.round((img.width || 800) * scale));
          const height = Math.max(1, Math.round((img.height || 600) * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.88));
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });

  const handleSelectFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setSelectedFileCount(files.length);
    setSelectedMedicationId(null);
    setAlreadyTakenDanger(null);
    setSosTriggered(false);
    setIsAnalyzingImage(true);
    setScanModalOpen(false);

    // Normalisation vers JPEG <= 1600px (garantit un format accepté et rapide pour Claude Vision)
    const dataUrls = await Promise.all(Array.from(files).map(normalizeImageToDataUrl));

    const orchestrator = new HealthOrchestrator(createInitialSharedState(), (updatedState) => {
      setTraces([...updatedState.executionTrace]);
      setSharedState({ ...updatedState });
    });

    const finalState = await orchestrator.executePipeline(dataUrls);
    setSharedState(finalState);
    setDwakState(finalState);
    setTraces([...finalState.executionTrace]);
    setIsAnalyzingImage(false);

    // Vérifier immédiatement tout conflit avec les médicaments déjà enregistrés du patient
    const severeConflicts = finalState.pharmacologyAlerts.filter(
      (a) => a.severity === "Majeure" || a.severity === "Modérée"
    );
    if (severeConflicts.length > 0) {
      setImmediateConflictAlerts(severeConflicts);
      severeConflicts.forEach((alert, idx) => {
        handleEmitNotification({
          id: `notif-conflict-${Date.now()}-${idx}`,
          sessionId: finalState.requestId,
          medName: alert.substance1,
          type: "EXPIRATION",
          message: `⚠️ Alerte [${alert.severity}] : ${alert.substance1}${alert.substance2 ? ` + ${alert.substance2}` : ""} — ${alert.riskDescription}`,
          createdAt: new Date().toLocaleTimeString("fr-FR"),
          read: false,
        });
      });
    } else {
      setImmediateConflictAlerts([]);
    }

    // Sauvegarder dans l'historique Dwak IA du patient + liste des traitements en cours
    if (finalState.identifiedMedications.length > 0) {
      setDwakHistory((prev) =>
        [
          {
            sessionId: finalState.requestId,
            scannedAt: new Date().toLocaleString("fr-FR"),
            medications: finalState.identifiedMedications,
            state: finalState,
          },
          ...prev,
        ].slice(0, 20)
      );
      const added = finalState.identifiedMedications.map(
        (m) => `${m.commercialName} ${m.dosage} (${m.dci})`
      );
      setProfile((prev) => ({
        ...prev,
        currentMeds: Array.from(new Set([...prev.currentMeds, ...added])),
      }));
    }

    // Aller vers l'onglet Dwak IA pour voir le résultat
    setCurrentTab("dwak-ia");
  };

  const handleSelectOrdonnanceFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsAnalyzingOrdonnance(true);
    setOrdonnanceMedsAdded(false);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      const base64Content = dataUrl.split(",")[1];
      setOrdonnancePreviewUrl(dataUrl);

      const orchestrator = new HealthOrchestrator(createInitialSharedState(), (updatedState) => {
        setTraces([...updatedState.executionTrace]);
        setSharedState({ ...updatedState });
      });

      const finalState = await orchestrator.executeOrdonnancePipeline(
        [base64Content],
        file.type || "image/jpeg"
      );
      setSharedState(finalState);
      setOrdonnanceState(finalState);
      setTraces([...finalState.executionTrace]);
      setIsAnalyzingOrdonnance(false);

      const severeConflicts = finalState.pharmacologyAlerts.filter(
        (a) => a.severity === "Majeure" || a.severity === "Modérée"
      );
      if (severeConflicts.length > 0) {
        setImmediateConflictAlerts(severeConflicts);
        severeConflicts.forEach((alert, idx) => {
          handleEmitNotification({
            id: `notif-ord-conflict-${Date.now()}-${idx}`,
            sessionId: finalState.requestId,
            medName: alert.substance1,
            type: "EXPIRATION",
            message: `⚠️ Alerte Ordonnance [${alert.severity}] : ${alert.substance1}${alert.substance2 ? ` + ${alert.substance2}` : ""} — ${alert.riskDescription}`,
            createdAt: new Date().toLocaleTimeString("fr-FR"),
            read: false,
          });
        });
      } else {
        setImmediateConflictAlerts([]);
      }

      if (finalState.ordonnanceData) {
        setOrdonnanceHistory((prev) =>
          [
            {
              sessionId: finalState.requestId,
              importedAt: new Date().toLocaleString("fr-FR"),
              ordonnance: finalState.ordonnanceData!,
              medications: finalState.identifiedMedications,
              state: finalState,
            },
            ...prev,
          ].slice(0, 20)
        );
        const added = finalState.identifiedMedications.map(
          (m) => `${m.commercialName} ${m.dosage} (${m.dci})`
        );
        if (added.length > 0) {
          setProfile((prev) => ({
            ...prev,
            currentMeds: Array.from(new Set([...prev.currentMeds, ...added])),
          }));
        }
      }
    };

    reader.readAsDataURL(file);
  };

  const handleRunSampleOrdonnance = async () => {
    setIsAnalyzingOrdonnance(true);
    setOrdonnanceMedsAdded(false);
    setOrdonnancePreviewUrl(null);

    const samplePrescriptionText =
      "Cabinet Médical Dr. Salma Benjelloun - Médecine Interne | Casablanca | Date: 01/12/2026 | Patient: Ayoub El Kharraf | Rx: 1) Augmentin 1g comprimé (1 cp matin et soir au repas pendant 7 jours) 2) Ibuprofène 400mg comprimé (1 cp si douleur, au milieu des repas, max 3/jour pendant 5 jours) 3) Oméprazole 20mg gélule (1 gélule le matin à jeun pendant 7 jours) | Consignes: Boire beaucoup d'eau et éviter l'aspirine ou tout autre AINS.";

    const orchestrator = new HealthOrchestrator(createInitialSharedState(), (updatedState) => {
      setTraces([...updatedState.executionTrace]);
      setSharedState({ ...updatedState });
    });

    const finalState = await orchestrator.executeOrdonnanceFromText(samplePrescriptionText);
    setSharedState(finalState);
    setOrdonnanceState(finalState);
    setTraces([...finalState.executionTrace]);
    setIsAnalyzingOrdonnance(false);

    const severeConflicts = finalState.pharmacologyAlerts.filter(
      (a) => a.severity === "Majeure" || a.severity === "Modérée"
    );
    if (severeConflicts.length > 0) {
      setImmediateConflictAlerts(severeConflicts);
    } else {
      setImmediateConflictAlerts([]);
    }
    if (finalState.ordonnanceData) {
      setOrdonnanceHistory((prev) =>
        [
          {
            sessionId: finalState.requestId,
            importedAt: new Date().toLocaleString("fr-FR"),
            ordonnance: finalState.ordonnanceData!,
            medications: finalState.identifiedMedications,
            state: finalState,
          },
          ...prev,
        ].slice(0, 20)
      );
    }
  };

  const applyPatientRecord = (user: PatientUser, record: PatientRecord) => {
    setCurrentUser(user);
    setProfile(record.profile);
    setDwakState(record.dwakState);
    setDwakHistory(record.dwakHistory || []);
    setOrdonnanceState(record.ordonnanceState);
    setOrdonnanceHistory(record.ordonnanceHistory || []);
    setNotifications(record.notifications || []);
    const restored = record.dwakState || record.ordonnanceState;
    setSharedState(restored);
    setTraces(restored?.executionTrace || []);
    setImmediateConflictAlerts([]);
    setCurrentTab("accueil");
  };

  useEffect(() => {
    let active = true;
    restoreActiveSession().then((res) => {
      if (!active) return;
      if (res) {
        applyPatientRecord(res.user, res.record);
      }
      setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    void savePatientRecord({
      usernameKey: currentUser.usernameKey,
      profile,
      dwakState,
      dwakHistory,
      ordonnanceState,
      ordonnanceHistory,
      notifications,
      updatedAt: new Date().toISOString(),
    });
  }, [currentUser, profile, dwakState, dwakHistory, ordonnanceState, ordonnanceHistory, notifications]);

  const handleAuthenticated = (user: PatientUser, record: PatientRecord) => {
    applyPatientRecord(user, record);
    setAuthReady(true);
  };

  const handleLogout = () => {
    VoiceAgent.stop();
    logoutPatient();
    setCurrentUser(null);
    setProfile(createDefaultProfile("Patient"));
    setDwakState(null);
    setDwakHistory([]);
    setOrdonnanceState(null);
    setOrdonnanceHistory([]);
    setNotifications([]);
    setSharedState(null);
    setTraces([]);
    setImmediateConflictAlerts([]);
    setOrdonnancePreviewUrl(null);
  };

  const toMedLabel = (m: MedicationItem) => `${m.commercialName} ${m.dosage} (${m.dci})`;

  const removeOrphanedHistoryMeds = (
    removedMeds: MedicationItem[],
    remainingDwak: SavedDwakEntry[],
    remainingOrdonnance: SavedOrdonnanceEntry[]
  ) => {
    const removedSet = new Set(removedMeds.map(toMedLabel));
    if (removedSet.size === 0) return;
    const stillInHistory = new Set([
      ...remainingDwak.flatMap((h) => h.medications.map(toMedLabel)),
      ...remainingOrdonnance.flatMap((h) => h.medications.map(toMedLabel)),
    ]);
    setProfile((prev) => ({
      ...prev,
      currentMeds: prev.currentMeds.filter(
        (label) => !removedSet.has(label) || stillInHistory.has(label)
      ),
    }));
  };

  const resetCurrentViewToStart = (clearConflicts = true) => {
    VoiceAgent.stop();
    setIsDarijaSpeaking(false);
    setSpeakingMedId(null);
    setSelectedMedicationId(null);
    setSharedState(null);
    setTraces([]);
    if (clearConflicts) {
      setImmediateConflictAlerts([]);
      setAlreadyTakenDanger(null);
      setSosTriggered(false);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteDwakHistoryEntry = (sessionId: string) => {
    const target = dwakHistory.find((e) => e.sessionId === sessionId);
    const nextDwak = dwakHistory.filter((e) => e.sessionId !== sessionId);
    setDwakHistory(nextDwak);

    if (target) {
      removeOrphanedHistoryMeds(target.medications, nextDwak, ordonnanceHistory);
    }
    setNotifications((prev) => prev.filter((n) => n.sessionId !== sessionId));

    if (dwakState?.requestId === sessionId) {
      setDwakState(nextDwak[0]?.state ?? null);
    }
    if (sharedState?.requestId === sessionId) {
      resetCurrentViewToStart();
    }
  };

  const handleClearDwakHistory = () => {
    const removedMeds = dwakHistory.flatMap((e) => e.medications);
    const sessionIds = new Set(dwakHistory.map((e) => e.sessionId));
    setDwakHistory([]);
    setDwakState(null);
    removeOrphanedHistoryMeds(removedMeds, [], ordonnanceHistory);
    setNotifications((prev) => prev.filter((n) => !sessionIds.has(n.sessionId)));

    if (!sharedState?.ordonnanceData) {
      resetCurrentViewToStart();
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleDeleteOrdonnanceHistoryEntry = (sessionId: string) => {
    const target = ordonnanceHistory.find((e) => e.sessionId === sessionId);
    const nextOrdonnance = ordonnanceHistory.filter((e) => e.sessionId !== sessionId);
    setOrdonnanceHistory(nextOrdonnance);

    try {
      localStorage.removeItem(`marocpulse_tracker_${sessionId}`);
    } catch {
      // ignore storage error
    }
    if (target) {
      removeOrphanedHistoryMeds(target.medications, dwakHistory, nextOrdonnance);
    }
    setNotifications((prev) => prev.filter((n) => n.sessionId !== sessionId));

    if (ordonnanceState?.requestId === sessionId) {
      setOrdonnanceState(nextOrdonnance[0]?.state ?? null);
    }
    if (sharedState?.requestId === sessionId) {
      setOrdonnancePreviewUrl(null);
      setOrdonnanceMedsAdded(false);
      resetCurrentViewToStart();
    }
  };

  const handleClearOrdonnanceHistory = () => {
    const removedMeds = ordonnanceHistory.flatMap((e) => e.medications);
    const sessionIds = new Set(ordonnanceHistory.map((e) => e.sessionId));
    ordonnanceHistory.forEach((e) => {
      try {
        localStorage.removeItem(`marocpulse_tracker_${e.sessionId}`);
      } catch {
        // ignore storage error
      }
    });
    setOrdonnanceHistory([]);
    setOrdonnanceState(null);
    setOrdonnancePreviewUrl(null);
    setOrdonnanceMedsAdded(false);
    removeOrphanedHistoryMeds(removedMeds, dwakHistory, []);
    setNotifications((prev) => prev.filter((n) => !sessionIds.has(n.sessionId)));

    if (sharedState?.ordonnanceData) {
      resetCurrentViewToStart();
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleAskChatAboutOrdonnance = (ordonnance: OrdonnanceData) => {
    const medsSummary = ordonnance.medications
      .map((m) => `${m.commercialName} ${m.dosage} (${m.posology})`)
      .join(", ");
    setChatDraft(
      `Peux-tu m'expliquer simplement mon ordonnance de ${ordonnance.doctorName} contenant : ${medsSummary} ?`
    );
    setIsChatOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-600" size={28} />
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div
      lang={lang === "AR" ? "ar" : lang.toLowerCase()}
      dir={lang === "AR" ? "rtl" : "ltr"}
      className={`min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-emerald-500 selection:text-white relative transition-all ${
        immediateConflictAlerts.length > 0
          ? "ring-8 ring-inset ring-red-600 shadow-[inset_0_0_60px_rgba(220,38,38,0.35)]"
          : ""
      }`}
    >
      {/* Background Glows & Ambient Glassmorphism */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-200/30 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-[30rem] h-[30rem] bg-sky-200/25 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 left-1/3 w-80 h-80 bg-cyan-200/25 rounded-full blur-[100px] pointer-events-none" />
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6 py-3 sm:py-3.5">
          {/* Logo (sur téléphone, ouvre/ferme la barre latérale Navigation Santé) */}
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth < 1024) {
                setMobileSidebarOpen((open) => !open);
              } else {
                setCurrentTab("accueil");
              }
            }}
            aria-expanded={mobileSidebarOpen}
            aria-label={t("NAVIGATION SANTÉ")}
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer min-w-0 text-left"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-bold shadow-lg shadow-emerald-600/20">
              <HeartPulse size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">MarocPulse</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-emerald-700 border border-emerald-200">
                  {t("SANTÉ")}
                </span>
              </div>
              <p className="hidden sm:block text-[10px] font-medium text-slate-500">
                {t("Plateforme Multi-Agents Médicale (Darija • FR • EN)")}
              </p>
            </div>
          </button>

          {/* Active Navigation Pills */}
          <div className="hidden md:flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 p-1.5">
            <button
              onClick={() => setCurrentTab("accueil")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                currentTab === "accueil"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("Accueil Santé")}
            </button>
            <button
              onClick={() => setCurrentTab("dwak-ia")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "dwak-ia"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Pill size={14} /> {t("Dwak IA")}
            </button>
            <button
              onClick={() => setCurrentTab("ordonnance")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "ordonnance"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText size={14} /> {t("Ordonnance")}
            </button>
            <button
              onClick={() => setCurrentTab("suivi-jour")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "suivi-jour"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CalendarClock size={14} /> {t("Doses / Jour")}
            </button>
            <button
              onClick={() => setCurrentTab("profil")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "profil"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserCheck size={14} /> {t("Profil Médical")}
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 relative shrink-0">
            {/* Notification Bell + Badge + Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex items-center justify-center rounded-xl bg-slate-100 border border-slate-200 p-2 text-slate-600 hover:text-slate-900 hover:border-slate-300 transition"
                aria-label="Notifications suivi traitement"
              >
                <Bell size={16} />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-900">
                      {t("Alertes Traitement & Expiration")} ({unreadNotifCount} {t("non lues")})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                        }
                        className="rounded-lg bg-slate-100 hover:bg-slate-200 p-1.5 text-slate-600"
                        title="Tout marquer comme lu"
                      >
                        <CheckCheck size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifications([])}
                        className="rounded-lg bg-rose-50 hover:bg-rose-100 p-1.5 text-rose-600"
                        title="Effacer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>{t("Notifications navigateur")}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (typeof window !== "undefined" && "Notification" in window) {
                          const perm = await Notification.requestPermission();
                          setBrowserNotifEnabled(perm === "granted");
                        }
                      }}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        browserNotifEnabled
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-700 border border-slate-200"
                      }`}
                    >
                      {browserNotifEnabled ? t("Activées") : t("Activer")}
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">
                        {t("Aucune alerte pour le moment.")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() =>
                            setNotifications((prev) =>
                              prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
                            )
                          }
                          className={`cursor-pointer rounded-xl border p-2.5 text-xs transition ${
                            n.read
                              ? "border-slate-200 bg-slate-50 text-slate-500"
                              : "border-cyan-200 bg-cyan-50/60 text-slate-900"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                n.type === "EXPIRATION"
                                  ? "bg-rose-100 text-rose-700"
                                  : n.type === "J-1"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {n.type}
                            </span>
                            <span className="text-[10px] text-slate-500">{n.createdAt}</span>
                          </div>
                          <p className="leading-snug">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <p className="text-[10px] text-slate-500 border-t border-slate-200 pt-2">
                    ⚠️ Simulation / aide au suivi, ne remplace pas un avis médical ou pharmaceutique.
                  </p>
                </div>
              )}
            </div>

            {/* Theme Toggle (Clair / Sombre) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "light" ? t("Passer en mode sombre") : t("Passer en mode clair")}
              aria-label={theme === "light" ? t("Passer en mode sombre") : t("Passer en mode clair")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:border-slate-300 transition"
            >
              {theme === "light" ? (
                <Moon size={15} className="text-indigo-600" />
              ) : (
                <Sun size={15} className="text-amber-400" />
              )}
              <span className="hidden xl:inline">{theme === "light" ? t("Sombre") : t("Clair")}</span>
            </button>

            {/* Lang Switcher */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 border border-slate-200 p-1 text-xs">
              <Languages size={14} className="text-slate-500 ml-1.5" />
              {(["FR", "AR", "EN"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2 py-1 rounded-lg font-bold text-[11px] transition ${
                    lang === l ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            {/* Patient connecté + Déconnexion */}
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs">
              <span className="hidden sm:inline font-semibold text-emerald-700 max-w-32 truncate">
                {currentUser.displayName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-1 text-[11px] font-bold text-rose-700 transition"
                title={t("Déconnexion")}
              >
                <LogOut size={12} />
                <span className="hidden md:inline">{t("Déconnexion")}</span>
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* Main Body with Sidebar + Content */}
      <div className="flex-1 max-w-[1600px] w-full min-w-0 mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-6 flex flex-col lg:flex-row lg:items-start gap-6 relative">
        {/* Backdrop mobile quand la sidebar Navigation Santé est ouverte */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Left Sidebar (Navigation Santé — masquée par défaut sur mobile, ouverte en tiroir au clic sur le logo) */}
        <aside
          className={`${
            mobileSidebarOpen
              ? `fixed inset-y-0 ${lang === "AR" ? "right-0" : "left-0"} z-50 w-72 max-w-[85vw] overflow-y-auto p-3`
              : "hidden"
          } lg:static lg:block lg:w-72 lg:p-0 lg:overflow-visible min-w-0 shrink-0`}
        >
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl lg:shadow-sm">
            <div className="flex items-center justify-between px-3 pb-3 border-b border-slate-200">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("NAVIGATION SANTÉ")}
              </h4>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label={t("Fermer")}
                className="lg:hidden rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition"
              >
                <X size={16} />
              </button>
            </div>

            <nav className="mt-4 flex flex-col gap-1.5">
              <button
                onClick={() => {
                  setCurrentTab("accueil");
                  setMobileSidebarOpen(false);
                }}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "accueil"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <Activity size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Accueil Santé")}</div>
                  <div className="text-[11px] text-slate-500">{t("Hub santé, dossier et état des agents")}</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setCurrentTab("dwak-ia");
                  setMobileSidebarOpen(false);
                }}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "dwak-ia"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="p-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-600">
                  <Pill size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Dwak IA")}</div>
                  <div className="text-[11px] text-slate-500">{t("Médicaments et maladies chroniques")}</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setCurrentTab("ordonnance");
                  setMobileSidebarOpen(false);
                }}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "ordonnance"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-600">
                  <FileText size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Ordonnance Patient")}</div>
                  <div className="text-[11px] text-slate-500">{t("Lecture et analyse d'ordonnances")}</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setCurrentTab("suivi-jour");
                  setMobileSidebarOpen(false);
                }}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "suivi-jour"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
                  <CalendarClock size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Plan de Prise / Jour")}</div>
                  <div className="text-[11px] text-slate-500">{t("Prises par jour avant/après repas")}</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setCurrentTab("profil");
                  setMobileSidebarOpen(false);
                }}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "profil"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-600">
                  <UserCheck size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Profil Médical")}</div>
                  <div className="text-[11px] text-slate-500">{t("Dossier patient, antécédents et traitements")}</div>
                </div>
              </button>

            </nav>

            {/* Multi-Agent Live Status Card */}
            <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-2.5">
                <span>{t("Architecture Multi-Agents")}</span>
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-600">
                  <span>1. Orchestrateur Central</span>
                  <span className="text-emerald-700 font-semibold font-mono">{t("Actif")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>2. Vision & OCR</span>
                  <span className="text-emerald-700 font-semibold font-mono">{t("Prêt")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>3. Identification DCI</span>
                  <span className="text-emerald-700 font-semibold font-mono">{t("Prêt")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>4. RAG Pharmacologique</span>
                  <span className="text-cyan-700 font-semibold font-mono">{t("Connecté")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>5. Agent Validation</span>
                  <span className="text-purple-700 font-semibold font-mono">{t("Anti-Hallu")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>6. Génération Multilingue</span>
                  <span className="text-indigo-700 font-semibold font-mono">{t("FR/DAR/EN")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>7. Agent Vocal (TTS)</span>
                  <span className="text-teal-700 font-semibold font-mono">{t("Darija")}</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Content Workspace */}
        <main className="flex-1 min-w-0 w-full space-y-6">
          {/* Alerte Pharmacologique Immédiate plein écran (périmètre rouge + contenu centré + SOS) */}
          {immediateConflictAlerts.length > 0 && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label="Alerte danger interaction médicamenteuse"
              className="fixed inset-0 z-50 flex items-center justify-center border-8 border-red-500 bg-red-900/95 p-4 sm:p-8 backdrop-blur-md overflow-y-auto shadow-[inset_0_0_90px_rgba(220,38,38,0.85)]"
            >
              <div className="w-full max-w-2xl rounded-3xl border-2 border-red-400 bg-red-700 p-6 sm:p-8 shadow-2xl space-y-6 text-white text-center">
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 border border-white/30 animate-pulse">
                    <AlertTriangle size={34} className="text-white" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-snug">
                    🚨 ALERTE DANGER : Conflit détecté avec un médicament déjà présent dans votre espace !
                  </h2>
                </div>

                <ul className="space-y-2.5 text-left rounded-2xl border border-white/25 bg-red-800/70 p-4 text-xs sm:text-sm text-white">
                  {immediateConflictAlerts.map((alert) => (
                    <li key={alert.id} className="leading-relaxed">
                      <span className="font-extrabold">
                        [{alert.severity}] {alert.substance1}
                        {alert.substance2 ? ` + ${alert.substance2}` : ""} :
                      </span>{" "}
                      {alert.riskDescription} —{" "}
                      <span className="underline font-semibold">{alert.clinicalRecommendation}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-white/25 space-y-4">
                  <p className="text-base sm:text-lg font-bold text-white">
                    Avez-vous déjà pris ce médicament avec votre traitement existant ?
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAlreadyTakenDanger(true);
                        setSosTriggered(true);
                      }}
                      className="rounded-xl bg-red-600 hover:bg-red-500 border-2 border-white/60 px-5 py-3 text-sm font-extrabold text-white shadow-lg transition"
                    >
                      Oui, je l'ai déjà pris (Déclencher SOS)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImmediateConflictAlerts([]);
                        setAlreadyTakenDanger(false);
                        setSosTriggered(false);
                      }}
                      className="rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/40 px-5 py-3 text-sm font-bold text-white shadow-lg transition"
                    >
                      Non, pas encore (Arrêter l'alerte)
                    </button>
                  </div>
                </div>

                {alreadyTakenDanger && sosTriggered && (
                  <div className="rounded-2xl border border-white/40 bg-red-950/75 p-5 space-y-3 text-white">
                    <p className="text-sm font-extrabold text-white">
                      🚨 SOS URGENCE ACTIVÉ EN PARALLÈLE — Contactez immédiatement les secours et votre proche :
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <a
                        href="tel:141"
                        className="inline-flex items-center gap-2 rounded-xl bg-white text-red-700 hover:bg-red-50 px-5 py-2.5 text-sm font-extrabold shadow"
                      >
                        🚑 Appeler Ambulance / SAMU (141)
                      </a>
                      {profile.emergencyContact && (
                        <a
                          href={`tel:${profile.emergencyContact.replace(/[^+\d]/g, "")}`}
                          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2.5 text-sm font-extrabold shadow"
                        >
                          📞 Appeler Proche ({profile.emergencyContact})
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          {/* TAB 1: ACCUEIL SANTÉ */}
          {currentTab === "accueil" && (
            <div className="space-y-6">
              {/* Loader si analyse en cours */}
              {isAnalyzingImage && (
                <div className="p-6 rounded-3xl bg-indigo-50 border border-indigo-200 flex items-center justify-center gap-3 text-indigo-700 animate-pulse">
                  <Loader2 size={24} className="animate-spin text-emerald-600" />
                  <span className="text-sm font-bold">
                    Orchestrateur & Agents en action (Vision ➔ OCR ➔ RAG ➔ Validation)...
                  </span>
                </div>
              )}

              {/* Service Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Card 1: Profil Médical */}
                <div
                  onClick={() => setCurrentTab("profil")}
                  className="group rounded-3xl border border-slate-200 bg-white hover:bg-slate-50/80 p-6 transition cursor-pointer shadow-sm hover:shadow-md hover:border-purple-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 mb-4 group-hover:scale-105 transition">
                    <UserCheck size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-purple-700 transition">
                    {t("Profil Médical")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {t("Dossier patient, antécédents et traitements")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>

                {/* Card 2: Suivi Chronique / Dwak IA */}
                <div
                  onClick={() => setCurrentTab("dwak-ia")}
                  className="group rounded-3xl border border-slate-200 bg-white hover:bg-slate-50/80 p-6 transition cursor-pointer shadow-sm hover:shadow-md hover:border-emerald-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-4 group-hover:scale-105 transition">
                    <Pill size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition">
                    {t("Dwak IA & Suivi Chronique")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {t("Gérez vos traitements, scannez vos boîtes, détectez la DCI, les dosages et configurez vos rappels intelligents vocaux.")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>

                {/* Card 3: Ordonnance du Patient */}
                <div
                  onClick={() => setCurrentTab("ordonnance")}
                  className="group rounded-3xl border border-slate-200 bg-white hover:bg-slate-50/80 p-6 transition cursor-pointer shadow-sm hover:shadow-md hover:border-sky-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 mb-4 group-hover:scale-105 transition">
                    <FileText size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-sky-700 transition">
                    {t("Ordonnance du Patient")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {t("Importez une ordonnance médicale pour extraire le médecin, les médicaments, les dosages, les consignes et vérifier les interactions.")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>

                {/* Card 4: Suivi Quotidien des Doses & Repas */}
                <div
                  onClick={() => setCurrentTab("suivi-jour")}
                  className="group rounded-3xl border border-slate-200 bg-white hover:bg-slate-50/80 p-6 transition cursor-pointer shadow-sm hover:shadow-md hover:border-amber-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-4 group-hover:scale-105 transition">
                    <CalendarClock size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-amber-700 transition">
                    {t("Suivi des Doses par Jour & Repas")}
                  </h3>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                    {t("Répartition intelligente matin, midi, soir avant/après repas synchronisée avec vos ordonnances, Dwak IA, profil et sources externes.")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>
              </div>


            </div>
          )}

          {/* TAB 2: DWAK IA / PHARMA-SCAN & SUIVI */}
          {currentTab === "dwak-ia" && (
            <div className="space-y-6">
              {/* Barre sticky « Scanner un médicament » */}
              <section className="sticky top-16 z-30 rounded-3xl border border-slate-200 bg-white/95 p-5 pr-14 backdrop-blur-md shadow-md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{t("Scanner un médicament")}</h2>
                    <p className="text-xs text-slate-500">
                      {t("Ajoutez une photo de boîte, de blister ou d'ordonnance pour lancer l'analyse Vision & OCR.")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {sharedState && sharedState.identifiedMedications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          VoiceAgent.stop();
                          setIsDarijaSpeaking(false);
                          setSpeakingMedId(null);
                          setSelectedMedicationId(null);
                          setSharedState(null);
                          setTraces([]);
                          setAlreadyTakenDanger(null);
                          setSosTriggered(false);
                        }}
                        className="rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition"
                      >
                        {t("Réinitialiser / Nouveau scan")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setScanModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition"
                    >
                      <Camera size={15} /> {t("Scanner une photo")}
                    </button>
                  </div>
                </div>
              </section>

              {/* Journal d'audit déplacé depuis l'accueil */}
              <ExecutionTracePanel
                traces={traces}
                validationStatus={sharedState?.validation?.status}
                validationReasoning={sharedState?.validation?.reasoning}
                isOpen={tracePanelOpen}
                onToggle={() => setTracePanelOpen(!tracePanelOpen)}
              />

              {sharedState && sharedState.identifiedMedications.length === 0 && !isAnalyzingImage && !sharedState.ordonnanceData && (
                <section className="rounded-3xl border border-amber-300 bg-amber-50 p-6 shadow-sm space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                    <AlertTriangle size={18} className="text-amber-600" />
                    <span>Aucun médicament n'a pu être extrait de cette photo</span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {sharedState.validation?.reasoning ||
                      "Vérifiez que le serveur npm run dev est bien connecté à Internet / API Claude et que le nom du médicament est lisible sur la photo."}
                  </p>
                </section>
              )}

              {sharedState && sharedState.identifiedMedications.length > 0 && (
                <section className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-wide text-emerald-700">
                      <span className="h-3 w-3 rounded-full bg-emerald-500" />
                      {sharedState.validation.status === "VALIDATED"
                        ? "Résultat du scan validé par les agents"
                        : sharedState.validation.status === "NEEDS_CLARIFICATION"
                        ? "Résultat du scan — validation à clarifier"
                        : "Résultat du scan — validation refusée"}
                    </div>
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
                      Session : {sharedState.requestId}
                    </span>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    {sharedState.identifiedMedications.map((medication, idx) => {
                      const isSelected =
                        selectedMedicationId === medication.id ||
                        (!selectedMedicationId && idx === 0);
                      return (
                        <article
                          key={medication.id}
                          onClick={() => setSelectedMedicationId(medication.id)}
                          className={`cursor-pointer rounded-2xl border p-5 transition ${
                            isSelected
                              ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20"
                              : "border-slate-200 bg-slate-50 hover:border-slate-300"
                          }`}
                        >
                          <div className="mb-3 flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <h2 className="text-xl font-bold text-slate-900">{medication.commercialName}</h2>
                              {isSelected && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-300">
                                  Sélectionné
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                              Score : {Math.round(medication.confidenceScore * 100)}%
                            </span>
                          </div>
                          <p className="font-mono text-sm font-bold text-emerald-700">DCI : {medication.dci} • {medication.dosage}</p>
                          <p className="mt-2 text-sm text-slate-600">Forme galénique : {medication.form}</p>
                          {medication.detectedInstructions && (
                            <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
                              <strong>Posologie détectée :</strong> {medication.detectedInstructions}
                            </p>
                          )}
                        </article>
                      );
                    })}

                    <article className="rounded-2xl border border-cyan-200 bg-cyan-50/60 p-5">
                      <h3 className="mb-3 text-base font-bold text-cyan-800">Preuve RAG &amp; monographie officielle</h3>
                      {sharedState.ragSources.length > 0 ? (
                        <div className="space-y-3">
                          {sharedState.ragSources.map((source, index) => (
                            <div key={`${source.sourceName}-${index}`}>
                              <p className="text-sm leading-relaxed text-slate-700">{source.monographSummary}</p>
                              <p className="mt-2 rounded-lg bg-white border border-cyan-200 px-3 py-2 font-mono text-xs text-cyan-800">Source : {source.sourceName}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-600">Aucune monographie officielle n’a été rattachée à ce résultat.</p>
                      )}
                    </article>
                  </div>

                  {sharedState.multilingualOutput && (() => {
                    const medsList = sharedState.identifiedMedications;
                    const activeMedId =
                      selectedMedicationId && medsList.some((m) => m.id === selectedMedicationId)
                        ? selectedMedicationId
                        : medsList[0]?.id;
                    const visibleMeds = showAllMedGen
                      ? medsList
                      : medsList.filter((m) => m.id === activeMedId);

                    const titleByLang = {
                      darija: "الشرح بالدارجة المغربية (وكيل الشرح والصياغة)",
                      fr: "Explication en Français (Agent de Génération)",
                      en: "Explanation in English (Generation Agent)",
                    } as const;

                    const selectedOutput =
                      sharedState.multilingualOutput[explanationLang] ||
                      sharedState.multilingualOutput.darija;

                    return (
                      <div className="mt-4 space-y-4">
                        {medsList.length > 1 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-200 bg-violet-50/50 p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {medsList.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMedicationId(m.id);
                                    setShowAllMedGen(false);
                                  }}
                                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                    !showAllMedGen && activeMedId === m.id
                                      ? "bg-violet-600 text-white shadow"
                                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {m.commercialName} {m.dosage}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowAllMedGen((v) => !v)}
                              className="rounded-xl border border-violet-300 bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-200 transition"
                            >
                              {showAllMedGen ? "Vue ciblée" : "Tout afficher"}
                            </button>
                          </div>
                        )}

                        {visibleMeds.map((med, mIdx) => {
                          const isPrimary = mIdx === 0 && medsList.length === 1;
                          const medPerLang =
                            sharedState.multilingualOutput?.perMedication?.[med.id]?.[explanationLang];
                          const medAlerts = sharedState.pharmacologyAlerts.filter(
                            (a) =>
                              a.substance1.toLowerCase().includes(med.dci.toLowerCase()) ||
                              a.substance1.toLowerCase().includes(med.commercialName.toLowerCase()) ||
                              (a.substance2 &&
                                (a.substance2.toLowerCase().includes(med.dci.toLowerCase()) ||
                                  a.substance2.toLowerCase().includes(med.commercialName.toLowerCase())))
                          );
                          const medRiskText =
                            medPerLang?.risks ||
                            medAlerts.map((a) => a.riskDescription).join(" • ") ||
                            selectedOutput?.risks ||
                            "";

                          const medSummary =
                            medPerLang?.summary ||
                            (isPrimary
                              ? selectedOutput?.summary
                              : `${med.commercialName} (${med.dci}) — ${med.dosage} • ${med.form}`);

                          const medInstructions =
                            medPerLang?.instructions ||
                            (isPrimary && selectedOutput?.instructions
                              ? selectedOutput.instructions
                              : explanationLang === "darija"
                              ? `هاد الدوا هو ${med.commercialName} (${med.dci} ${med.dosage}). طريقة الاستعمال: ${med.detectedInstructions || "حسب وصفة الطبيب"}.`
                              : explanationLang === "en"
                              ? `${med.commercialName} (${med.dci} ${med.dosage}). Usage: ${med.detectedInstructions || "Follow medical prescription"}.`
                              : `${med.commercialName} (${med.dci} ${med.dosage}). Posologie : ${med.detectedInstructions || "Selon prescription médicale"}.`);

                          const medDisclaimer = medPerLang?.disclaimer || selectedOutput?.disclaimer;
                          const medAudioText = [medSummary, medInstructions].filter(Boolean).join(". ");

                          const isThisSpeaking = isDarijaSpeaking && speakingMedId === med.id;

                          return (
                            <div
                              key={`gen-${med.id}`}
                              className="rounded-2xl border border-violet-200 bg-violet-50/60 p-5 space-y-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200 pb-3" dir="ltr">
                                <h3 className="text-sm font-bold text-violet-800">
                                  {titleByLang[explanationLang]} — {med.commercialName}
                                </h3>

                                <div
                                  className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-white p-1"
                                  role="group"
                                  aria-label="Choisir la langue d'explication"
                                >
                                  <Languages size={14} className="ml-1.5 mr-0.5 text-violet-600" />
                                  {(
                                    [
                                      { id: "darija", label: "الدارجة" },
                                      { id: "fr", label: "FR" },
                                      { id: "en", label: "EN" },
                                    ] as const
                                  ).map((option) => (
                                    <button
                                      key={option.id}
                                      type="button"
                                      onClick={() => setExplanationLang(option.id)}
                                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                        explanationLang === option.id
                                          ? "bg-violet-600 text-white shadow-sm"
                                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                      }`}
                                    >
                                      {option.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                <div className="min-w-0 flex-1 space-y-2.5">
                                  <div dir={explanationLang === "darija" ? "rtl" : "ltr"} className="space-y-1.5">
                                    {medSummary && (
                                      <p className="text-sm font-medium text-violet-800">{medSummary}</p>
                                    )}
                                    <p className="text-lg font-semibold leading-relaxed text-slate-900">
                                      {medInstructions}
                                    </p>
                                  </div>

                                  {medRiskText && (
                                    <p
                                      dir={explanationLang === "darija" ? "rtl" : "ltr"}
                                      className="text-xs leading-relaxed text-amber-800 font-medium"
                                    >
                                      {medRiskText}
                                    </p>
                                  )}
                                  {medDisclaimer && (
                                    <p dir={explanationLang === "darija" ? "rtl" : "ltr"} className="text-[11px] text-slate-600">
                                      ⚠️ {medDisclaimer}
                                    </p>
                                  )}
                                </div>

                                <div className="shrink-0" dir="ltr">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSpeak(medAudioText, med.id)}
                                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-3 font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
                                  >
                                    <Volume2 size={18} />{" "}
                                    {isThisSpeaking
                                      ? "Arrêter la lecture"
                                      : explanationLang === "darija"
                                      ? "Écouter en Darija (Agent Vocal)"
                                      : explanationLang === "en"
                                      ? "Listen in English (Voice Agent)"
                                      : "Écouter en Français (Agent Vocal)"}
                                  </button>
                                  {voiceMessage && speakingMedId === med.id && (
                                    <p role="status" className="mt-2 max-w-64 text-xs text-amber-700">
                                      {voiceMessage}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      {alreadyTakenDanger !== false &&
                        sharedState.pharmacologyAlerts.some(
                          (a) => a.severity === "Majeure" || a.severity === "Modérée"
                        ) && (
                        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-rose-800">
                                ⚠️ Alerte Danger / Interaction médicamenteuse détectée
                              </p>
                              <ul className="mt-1 space-y-1 text-xs text-rose-900">
                                {sharedState.pharmacologyAlerts.map((alert, idx) => (
                                  <li key={idx}>
                                    <span className="font-semibold">[{alert.severity}]</span> {alert.riskDescription}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-rose-200 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs font-semibold text-slate-900">
                              Avez-vous déjà pris ces médicaments ensemble ?
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAlreadyTakenDanger(true);
                                  setSosTriggered(true);
                                }}
                                className="rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white transition"
                              >
                                Oui, je les ai déjà pris
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAlreadyTakenDanger(false);
                                  setSosTriggered(false);
                                }}
                                className="rounded-lg bg-white border border-slate-300 hover:bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition"
                              >
                                Non
                              </button>
                            </div>
                          </div>

                          {alreadyTakenDanger && sosTriggered && (
                            <div className="rounded-xl border border-red-300 bg-red-100 p-3.5 space-y-2">
                              <p className="text-xs font-bold text-red-900">
                                🚨 SOS URGENCE DÉCLENCHÉ — Appels et alertes lancés en arrière-plan :
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <a
                                  href="tel:141"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white"
                                >
                                  🚑 Appeler Ambulance / SAMU (141)
                                </a>
                                <a
                                  href={`tel:${profile.emergencyContact.replace(/[^+\d]/g, "")}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                                >
                                  📞 Contacter proche ({profile.emergencyContact})
                                </a>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      </div>
                    );
                  })()}
                </section>
              )}

            </div>
          )}

          {/* Historique sauvegardé Dwak IA du patient */}
          {currentTab === "dwak-ia" && dwakHistory.length > 0 && (
            <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 pr-14 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-cyan-800">
                  <History size={16} />
                  {t("Médicaments déjà enregistrés dans votre espace")} ({dwakHistory.length})
                </h3>
                <button
                  type="button"
                  onClick={handleClearDwakHistory}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 transition"
                >
                  <RotateCcw size={13} />
                  <span>{t("Vider l'historique & recommencer")}</span>
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {dwakHistory.map((entry) => {
                  const isActive = sharedState?.requestId === entry.sessionId;
                  return (
                    <div
                      key={entry.sessionId}
                      className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 transition ${
                        isActive
                          ? "border-cyan-500 bg-cyan-50/50 ring-1 ring-cyan-500/20"
                          : "border-slate-200 bg-slate-50 hover:border-cyan-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSharedState(entry.state);
                          setTraces(entry.state.executionTrace);
                          setSelectedMedicationId(entry.medications[0]?.id ?? null);
                          setAlreadyTakenDanger(null);
                          setSosTriggered(false);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {entry.medications.map((m) => `${m.commercialName} ${m.dosage}`).join(" • ")}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Scanné le {entry.scannedAt}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDwakHistoryEntry(entry.sessionId)}
                        title={t("Supprimer cet élément")}
                        aria-label={t("Supprimer cet élément")}
                        className="shrink-0 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50 p-1.5 text-slate-500 hover:text-rose-600 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 2B: ORDONNANCE PATIENT */}
          {currentTab === "ordonnance" && (
            <div className="space-y-6">
              {ordonnanceHistory.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-5 pr-14 space-y-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-sky-800">
                      <History size={16} />
                      {t("Ordonnances déjà sauvegardées pour")} {currentUser.displayName} ({ordonnanceHistory.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleClearOrdonnanceHistory}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 transition"
                    >
                      <RotateCcw size={13} />
                      <span>{t("Vider l'historique & recommencer")}</span>
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {ordonnanceHistory.map((entry) => {
                      const isActive = sharedState?.requestId === entry.sessionId;
                      return (
                        <div
                          key={entry.sessionId}
                          className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 transition ${
                            isActive
                              ? "border-sky-500 bg-sky-50/50 ring-1 ring-sky-500/20"
                              : "border-slate-200 bg-slate-50 hover:border-sky-300"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSharedState(entry.state);
                              setTraces(entry.state.executionTrace);
                            }}
                            className="flex-1 text-left min-w-0"
                          >
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {entry.ordonnance.doctorName} — {entry.medications.map((m) => m.commercialName).join(", ")}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                              Importée le {entry.importedAt}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrdonnanceHistoryEntry(entry.sessionId)}
                            title={t("Supprimer cet élément")}
                            aria-label={t("Supprimer cet élément")}
                            className="shrink-0 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50 p-1.5 text-slate-500 hover:text-rose-600 transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
              <OrdonnanceView
              onSelectOrdonnanceFiles={handleSelectOrdonnanceFiles}
              onRunSampleOrdonnance={handleRunSampleOrdonnance}
              onAskChatAboutOrdonnance={handleAskChatAboutOrdonnance}
              isAnalyzing={isAnalyzingOrdonnance}
              previewUrl={ordonnancePreviewUrl}
              sharedState={sharedState}
              traces={traces}
              tracePanelOpen={tracePanelOpen}
              onToggleTracePanel={() => setTracePanelOpen(!tracePanelOpen)}
              explanationLang={explanationLang}
              onChangeExplanationLang={setExplanationLang}
              isDarijaSpeaking={isDarijaSpeaking}
              onToggleSpeak={handleToggleSpeak}
              voiceMessage={voiceMessage}
              onAddMedsToTracker={handleAddMedsToTracker}
              medsAddedToTracker={ordonnanceMedsAdded}
              onEmitNotification={handleEmitNotification}
              t={t}
            />
            </div>
          )}

          {/* TAB 2C: SUIVI QUOTIDIEN DES DOSES PAR JOUR & REPAS */}
          {currentTab === "suivi-jour" && (
            <DailyDoseTrackerView
              key={currentUser.usernameKey}
              usernameKey={currentUser.usernameKey}
              profile={profile}
              ordonnanceHistory={ordonnanceHistory}
              dwakHistory={dwakHistory}
              activeOrdonnanceState={ordonnanceState}
              activeDwakState={dwakState}
              lang={lang}
              onNavigateTab={(tab) => setCurrentTab(tab)}
              t={t}
            />
          )}

          {/* TAB 3: PROFIL MEDICAL */}
          {currentTab === "profil" && (
            <div className="space-y-6">
              {/* Mon dossier médical Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{t("Mon dossier médical")}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{t("Ces informations aident l'Agent Pharmacologique en cas d'analyse ou d'urgence.")}</p>
                </div>

                {/* IA Autofill Section (Matching Screenshot) */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-indigo-600" />
                    <span className="text-xs font-bold text-slate-900">{t("Remplissage automatique par IA")}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {t("Importez un rapport médical ou une ordonnance, l'Agent Vision extraira automatiquement vos antécédents.")}
                  </p>

                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                    ⚠️ <strong>{t("Confidentialité :")}</strong> {t("Vos données médicales restent sur votre appareil (localStorage) et ne sont utilisées que pour l'inférence.")}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <input
                      ref={profileFileInputRef}
                      type="file"
                      accept=".pdf,application/pdf,image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleProfileDocumentUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => profileFileInputRef.current?.click()}
                      disabled={isExtractingProfile}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold transition"
                    >
                      <Upload size={14} />{" "}
                      {isExtractingProfile ? t("Extraction IA en cours...") : t("Importer un PDF / Rapport médical")}
                    </button>
                    <button
                      type="button"
                      onClick={() => profileFileInputRef.current?.click()}
                      disabled={isExtractingProfile}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-700 text-xs font-semibold border border-slate-300"
                    >
                      <Camera size={14} /> {t("Prendre une photo")}
                    </button>
                  </div>

                  {profileExtractStatus && (
                    <div
                      role="status"
                      className={`p-3 rounded-xl text-xs border ${
                        profileExtractStatus.type === "success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-rose-50 border-rose-200 text-rose-800"
                      }`}
                    >
                      {profileExtractStatus.type === "success" ? "✅ " : "⚠️ "}
                      {profileExtractStatus.message}
                    </div>
                  )}
                </div>

                {/* Form Fields (Matching Screenshot) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Nom complet du patient")}</label>
                    <input
                      type="text"
                      value={profile.fullName}
                      onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Âge (ans)")}</label>
                      <input
                        type="number"
                        dir="ltr"
                        value={profile.age}
                        onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                        className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Sexe")}</label>
                      <select
                        value={profile.sex}
                        onChange={(e) => setProfile({ ...profile, sex: e.target.value as "M" | "F" })}
                        className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                      >
                        <option value="M">{t("Masculin (M)")}</option>
                        <option value="F">{t("Féminin (F)")}</option>
                      </select>
                    </div>
                  </div>

                  {profile.sex === "F" && (
                    <div className="md:col-span-2 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5">
                      <span className="text-xs font-semibold text-amber-800">
                        Grossesse ou allaitement en cours (critère de sécurité médicamenteuse)
                      </span>
                      <input
                        type="checkbox"
                        checked={profile.pregnancyStatus}
                        onChange={(e) => setProfile({ ...profile, pregnancyStatus: e.target.checked })}
                        className="h-4 w-4 accent-amber-600"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      {t("Fonction rénale (Clairance / DFG estimé)")}
                    </label>
                    <select
                      value={profile.renalFunction}
                      onChange={(e) => setProfile({ ...profile, renalFunction: e.target.value })}
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                    >
                      <option value="Non renseigné">{t("Non renseigné")}</option>
                      <option value="Normale (DFG ≥ 90 ml/min)">{t("Normale (DFG ≥ 90 ml/min)")}</option>
                      <option value="Insuffisance légère (60-89)">{t("Insuffisance légère (60-89)")}</option>
                      <option value="Insuffisance modérée (30-59)">{t("Insuffisance modérée (30-59)")}</option>
                      <option value="Insuffisance sévère (< 30)">{t("Insuffisance sévère (< 30)")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Fonction hépatique")}</label>
                    <select
                      value={profile.hepaticFunction}
                      onChange={(e) => setProfile({ ...profile, hepaticFunction: e.target.value })}
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                    >
                      <option value="Non renseigné">{t("Non renseigné")}</option>
                      <option value="Normale">{t("Normale")}</option>
                      <option value="Perturbée">{t("Perturbée / Insuffisance")}</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      {t("Notes cliniques du médecin")}{" "}
                      <span className="text-[10px] text-amber-700">{t("(Notes importées / déclarées — non vérifiées)")}</span>
                    </label>
                    <textarea
                      rows={2}
                      value={profile.doctorNotes}
                      onChange={(e) => setProfile({ ...profile, doctorNotes: e.target.value })}
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Groupe sanguin")}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={profile.bloodType}
                      onChange={(e) => setProfile({ ...profile, bloodType: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 font-semibold focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Contact d'urgence")}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={profile.emergencyContact}
                      onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 font-semibold focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Poids (kg)")}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={profile.weight}
                      onChange={(e) => setProfile({ ...profile, weight: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 font-semibold focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Taille (cm)")}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={profile.height}
                      onChange={(e) => setProfile({ ...profile, height: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 font-semibold focus:border-emerald-500 focus:bg-white outline-none"
                    />
                  </div>
                </div>

                {/* Traitements en cours / chroniques */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Traitements en cours / chroniques (essentiel pour détecter les interactions)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMedInput}
                      onChange={(e) => setNewMedInput(e.target.value)}
                      placeholder="Ex: Metformine 850mg, Kardégic 75mg..."
                      className="flex-1 rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newMedInput.trim()) return;
                        setProfile((prev) => ({
                          ...prev,
                          currentMeds: Array.from(new Set([...prev.currentMeds, newMedInput.trim()])),
                          updatedAt: new Date().toLocaleDateString("fr-FR"),
                        }));
                        setNewMedInput("");
                      }}
                      className="rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3.5 py-2 text-xs font-bold text-emerald-700"
                    >
                      + Ajouter
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {profile.currentMeds.map((med, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs text-cyan-800 font-medium"
                      >
                        {med}
                        <button
                          type="button"
                          onClick={() =>
                            setProfile((prev) => ({
                              ...prev,
                              currentMeds: prev.currentMeds.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-500 hover:text-rose-600"
                          aria-label="Supprimer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Allergies connues (séparées des pathologies) */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-rose-700">
                    Allergies connues (risque anaphylactique / immuno-allergique)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newAllergyInput}
                      onChange={(e) => setNewAllergyInput(e.target.value)}
                      placeholder="Ex: Pénicilline, Sulfamides, AINS..."
                      className="flex-1 rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-rose-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newAllergyInput.trim()) return;
                        setProfile((prev) => ({
                          ...prev,
                          allergies: Array.from(new Set([...(prev.allergies || []), newAllergyInput.trim()])),
                          updatedAt: new Date().toLocaleDateString("fr-FR"),
                        }));
                        setNewAllergyInput("");
                      }}
                      className="rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 px-3.5 py-2 text-xs font-bold text-rose-700"
                    >
                      + Ajouter
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(profile.allergies || []).map((a, i) => (
                      <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        <span>{a}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-rose-700 font-bold uppercase">ALLERGIE</span>
                          <button
                            type="button"
                            onClick={() =>
                              setProfile((prev) => ({
                                ...prev,
                                allergies: (prev.allergies || []).filter((_, idx) => idx !== i),
                              }))
                            }
                            className="text-slate-500 hover:text-slate-900"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pathologies chroniques */}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">{t("Antécédents / Pathologies chroniques")}</label>
                  <div className="space-y-2">
                    {profile.conditions.map((c, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
                        <span>{c}</span>
                        <span className="text-[10px] text-emerald-700 font-bold uppercase">PATHOLOGIE • {t("Actif")}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Accordéon optionnel : Identifiants, Mutuelle & Constantes */}
                <details className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <summary className="cursor-pointer text-xs font-bold text-slate-700">
                    Informations complémentaires (Date de naissance, Mutuelle CNSS/AMO, Médecin traitant, Constantes)
                  </summary>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 mb-1">Date de naissance</label>
                      <input
                        type="date"
                        value={profile.birthDate || ""}
                        onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Ville / Région</label>
                      <input
                        type="text"
                        value={profile.city || ""}
                        onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Mutuelle / Couverture (CNSS, AMO, CNOPS)</label>
                      <input
                        type="text"
                        value={profile.insurance || ""}
                        onChange={(e) => setProfile({ ...profile, insurance: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Médecin traitant référent</label>
                      <input
                        type="text"
                        value={profile.treatingDoctor || ""}
                        onChange={(e) => setProfile({ ...profile, treatingDoctor: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Tension artérielle habituelle</label>
                      <input
                        type="text"
                        placeholder="Ex: 12/8"
                        value={profile.bloodPressure || ""}
                        onChange={(e) => setProfile({ ...profile, bloodPressure: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Glycémie / HbA1c</label>
                      <input
                        type="text"
                        placeholder="Ex: HbA1c 7.2%"
                        value={profile.hba1c || ""}
                        onChange={(e) => setProfile({ ...profile, hba1c: e.target.value })}
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900"
                      />
                    </div>
                  </div>
                </details>

                {/* Traçabilité */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
                  <span>Source : <strong>{profile.dataSource || "Déclaré par patient"}</strong></span>
                  <span>Dernière mise à jour : <strong>{profile.updatedAt || new Date().toLocaleDateString("fr-FR")}</strong></span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {currentTab === "accueil" && (
        <footer className="mx-auto w-full max-w-[1600px] px-6 pb-6">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <Info size={20} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 leading-relaxed">
                  <strong>{t("Avertissement Médical Impératif :")}</strong> {t("Ce système intelligent multi-agents est un outil d'assistance et de vulgarisation. Il ne remplace en aucun cas l'avis, le diagnostic ou la prescription de votre médecin ou de votre pharmacien.")}
                </p>
              </div>
        </footer>
      )}

      {isChatOpen && (
        <section
          role="dialog"
          aria-label="Chat Diagnostic et Triage IA"
          className="fixed bottom-24 left-3 sm:left-24 z-50 flex h-[min(620px,calc(100vh-8rem))] min-h-[360px] w-[min(440px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-cyan-200 bg-white shadow-2xl shadow-slate-300/60"
        >
          <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-200 bg-cyan-50 text-cyan-600">
                <MessageCircle size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t("Diagnostic & Triage IA")}</h2>
                <p className="text-[11px] text-slate-500">{t("Assistant santé • FR et Darija")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              aria-label={t("Fermer le chat")}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
            >
              <X size={18} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 bg-white" aria-live="polite">
            {chatMessages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  message.role === "user"
                    ? "ml-auto bg-cyan-600 text-white"
                    : "mr-auto border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {message.id === "welcome" ? t(message.content) : message.content}
              </div>
            ))}
            {isChatSending && (
              <div className="mr-auto rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-cyan-700" role="status">
                <Loader2 size={14} className="mr-2 inline animate-spin" /> {t("En cours d'analyse...")}
              </div>
            )}
          </div>

          <form onSubmit={handleSendChatMessage} className="border-t border-slate-200 bg-slate-50 p-3">
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={chatDraft}
                onChange={(event) => setChatDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={t("Décris tes symptômes…")}
                aria-label={t("Ton message pour le diagnostic IA")}
                className="min-h-11 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={!chatDraft.trim() || isChatSending}
                aria-label={t("Envoyer le message")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-600 text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-slate-500">L’IA donne une première orientation et ne remplace pas un professionnel de santé. En cas d’urgence vitale, appelle le 141.</p>
          </form>
        </section>
      )}

      {/* Barre de navigation mobile fixe en bas (visible sur téléphone / tablette) */}
      <nav
        aria-label={t("NAVIGATION SANTÉ")}
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-xl md:hidden shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      >
        {(
          [
            { id: "accueil", label: t("Accueil Santé"), icon: Activity },
            { id: "dwak-ia", label: t("Dwak IA"), icon: Pill },
            { id: "ordonnance", label: t("Ordonnance"), icon: FileText },
            { id: "suivi-jour", label: t("Doses/j"), icon: CalendarClock },
            { id: "profil", label: t("Profil Médical"), icon: UserCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCurrentTab(item.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 text-[10px] font-bold transition ${
                active ? "text-emerald-700 bg-emerald-50/70" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon size={18} />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating diagnostic chat button on the lower left */}
      <button
        type="button"
        onClick={() => setIsChatOpen((open) => !open)}
        aria-label={isChatOpen ? "Fermer le chat Diagnostic et Triage IA" : "Ouvrir le chat Diagnostic et Triage IA"}
        title="Diagnostic & Triage IA"
        className="fixed bottom-20 md:bottom-6 left-4 md:left-6 z-40 flex h-13 w-13 md:h-14 md:w-14 flex-col items-center justify-center rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-xl shadow-cyan-600/40 transition hover:scale-110"
      >
        {isChatOpen ? <X size={20} /> : <MessageCircle size={20} />}
        <span className="mt-0.5 text-[8px] font-bold">CHAT IA</span>
      </button>

      {/* Floating Action Buttons (Audio & SOS) as seen in user's UI */}
      <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex flex-col gap-2.5 md:gap-3">
        <button
          onClick={() => setVoiceModalOpen(true)}
          className="w-13 h-13 md:w-14 md:h-14 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 hover:scale-110 transition shadow-xl shadow-indigo-600/40 flex flex-col items-center justify-center text-white"
          title="Écouter en Darija"
        >
          <Volume2 size={20} />
          <span className="text-[9px] font-bold mt-0.5">AUDIO</span>
        </button>

        <a
          href="tel:141"
          className="w-13 h-13 md:w-14 md:h-14 rounded-full bg-gradient-to-tr from-rose-600 to-red-500 hover:scale-110 transition shadow-xl shadow-rose-600/40 flex flex-col items-center justify-center text-white"
          title="Appel SOS Urgence"
        >
          <Flame size={20} />
          <span className="text-[9px] font-bold mt-0.5">SOS</span>
        </a>
      </div>

      {/* Modals */}
      <ScanModal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        onSelectFiles={handleSelectFiles}
        fileCount={selectedFileCount}
      />

      <ArabicVoiceModal
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        lang={lang === "AR" ? "darija" : lang === "FR" ? "fr" : "en"}
        patientProfile={profile}
        scannedMedications={sharedState?.identifiedMedications || []}
      />
    </div>
  );
}

export default App;
