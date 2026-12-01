import { useState, type FormEvent } from "react";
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
} from "lucide-react";
import { ScanModal } from "./components/ScanModal";
import { ArabicVoiceModal } from "./components/ArabicVoiceModal";
import { ExecutionTracePanel } from "./components/ExecutionTracePanel";
import { OrdonnanceView } from "./components/OrdonnanceView";
import { runMedicalChat } from "./services/agentService";
import { HealthOrchestrator } from "./agents/0_Orchestrator/HealthOrchestrator";
import { VoiceAgent } from "./agents/7_VoiceAgent/VoiceAgent";
import type { SharedState, AgentTraceStep, MedicationItem, OrdonnanceData } from "./types/agentTypes";
import { translateUi, type UiLanguage } from "./uiTranslations";

// Definition of views in Health Hub
type HealthTab =
  | "accueil"
  | "dwak-ia"
  | "ordonnance"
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
  const [lang, setLang] = useState<UiLanguage>("FR");
  const t = (text: string) => translateUi(text, lang);

  // Modals
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [isDarijaSpeaking, setIsDarijaSpeaking] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [selectedFileCount, setSelectedFileCount] = useState(0);

  // Reminders config

  // Patient Profile state
  const [profile, setProfile] = useState({
    bloodType: "O+",
    emergencyContact: "Yasmine Benali • +212 661 553 901",
    weight: "72",
    height: "178",
    conditions: ["Hypertension artérielle légère", "Allergie aux sulfamides"],
    currentMeds: ["Augmentin 1g (matin/soir)", "Doliprane 1000mg (si besoin)"],
  });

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
    return {
      requestId: `req-${Date.now()}`,
      createdAt: new Date().toISOString(),
      currentStep: "initialization",
      userLanguage: lang === "AR" ? "DARIJA" : lang,
      patientProfile: {
        bloodType: profile.bloodType,
        emergencyContact: profile.emergencyContact,
        weight: profile.weight,
        height: profile.height,
        allergies: derivedAllergies,
        chronicConditions: profile.conditions,
        currentTreatments: profile.currentMeds,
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

  const handleToggleSpeak = (textToSpeak: string) => {
    if (isDarijaSpeaking) {
      VoiceAgent.stop();
      setIsDarijaSpeaking(false);
      return;
    }
    setVoiceMessage("");
    VoiceAgent.speak(textToSpeak, {
      onStart: () => setIsDarijaSpeaking(true),
      onEnd: () => setIsDarijaSpeaking(false),
      onError: (errorMessage) => {
        setIsDarijaSpeaking(false);
        setVoiceMessage(errorMessage);
      },
    });
  };

  const handleAddMedsToTracker = (meds: MedicationItem[]) => {
    const formatted = meds.map((m) => `${m.commercialName} ${m.dosage} (${m.dci})`);
    setProfile((prev) => ({
      ...prev,
      currentMeds: Array.from(new Set([...prev.currentMeds, ...formatted])),
    }));
    setOrdonnanceMedsAdded(true);
  };

  const handleSelectFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setSelectedFileCount(files.length);
    setIsAnalyzingImage(true);
    setScanModalOpen(false);

    // Conversion du premier fichier en Base64
    const file = files[0];
    const reader = new FileReader();

    reader.onloadend = async () => {
      const base64Content = (reader.result as string).split(",")[1];
      const orchestrator = new HealthOrchestrator(createInitialSharedState(), (updatedState) => {
        setTraces([...updatedState.executionTrace]);
        setSharedState({ ...updatedState });
      });

      const finalState = await orchestrator.executePipeline([base64Content]);
      setSharedState(finalState);
      setTraces([...finalState.executionTrace]);
      setIsAnalyzingImage(false);

      // Si médicament identifié, l'ajouter à la liste de suivi
      if (finalState.identifiedMedications.length > 0) {
        const first = finalState.identifiedMedications[0];
        setProfile((prev) => ({
          ...prev,
          currentMeds: [...prev.currentMeds, `${first.commercialName} ${first.dosage} (${first.dci})`],
        }));
      }

      // Aller vers l'onglet Dwak IA pour voir le résultat
      setCurrentTab("dwak-ia");
    };

    reader.readAsDataURL(file);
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
      setTraces([...finalState.executionTrace]);
      setIsAnalyzingOrdonnance(false);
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
    setTraces([...finalState.executionTrace]);
    setIsAnalyzingOrdonnance(false);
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

  return (
    <div lang={lang === "AR" ? "ar" : lang.toLowerCase()} dir={lang === "AR" ? "rtl" : "ltr"} className="min-h-screen bg-[#060c18] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-900 relative">
      {/* Background Glows & Ambient Glassmorphism */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-[30rem] h-[30rem] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 left-1/3 w-80 h-80 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07111f]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-3.5">
          {/* Logo */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCurrentTab("accueil")}>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-emerald-500/20">
              <HeartPulse size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-white">MarocPulse</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                  {t("SANTÉ")}
                </span>
              </div>
              <p className="text-[10px] font-medium text-slate-400">
                {t("Plateforme Multi-Agents Médicale (Darija • FR • EN)")}
              </p>
            </div>
          </div>

          {/* Active Navigation Pills */}
          <div className="hidden md:flex items-center gap-1 rounded-full bg-slate-900/80 border border-white/[0.08] p-1.5">
            <button
              onClick={() => setCurrentTab("accueil")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                currentTab === "accueil"
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t("Accueil Santé")}
            </button>
            <button
              onClick={() => setCurrentTab("dwak-ia")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "dwak-ia"
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Pill size={14} /> {t("Dwak IA")}
            </button>
            <button
              onClick={() => setCurrentTab("ordonnance")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "ordonnance"
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText size={14} /> {t("Ordonnance")}
            </button>
            <button
              onClick={() => setCurrentTab("profil")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 ${
                currentTab === "profil"
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <UserCheck size={14} /> {t("Profil Médical")}
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-3">
            {/* Lang Switcher */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-900 border border-slate-800 p-1 text-xs">
              <Languages size={14} className="text-slate-400 ml-1.5" />
              {(["FR", "AR", "EN"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2 py-1 rounded-lg font-bold text-[11px] transition ${
                    lang === l ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

          </div>
        </div>
      </header>

      {/* Main Body with Sidebar + Content */}
      <div className="flex-1 max-w-[1600px] w-full min-w-0 mx-auto px-6 py-6 flex flex-col lg:flex-row lg:items-start gap-6 relative">
        {/* Left Sidebar (Navigation Santé) */}
        <aside className="w-full min-w-0 lg:w-72 shrink-0">
          <div className="rounded-3xl border border-white/[0.08] bg-slate-900/60 backdrop-blur-xl p-5 shadow-xl">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 pb-3 border-b border-slate-800">
              {t("NAVIGATION SANTÉ")}
            </h4>

            <nav className="mt-4 flex flex-col gap-1.5">
              <button
                onClick={() => setCurrentTab("accueil")}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "accueil"
                    ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                    : "hover:bg-slate-800/60 text-slate-300"
                }`}
              >
                <div className="p-2 rounded-xl bg-slate-800 border border-slate-700/60 text-emerald-400">
                  <Activity size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Accueil Santé")}</div>
                  <div className="text-[11px] text-slate-400">{t("Hub santé, dossier et état des agents")}</div>
                </div>
              </button>

              <button
                onClick={() => setCurrentTab("dwak-ia")}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "dwak-ia"
                    ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                    : "hover:bg-slate-800/60 text-slate-300"
                }`}
              >
                <div className="p-2 rounded-xl bg-slate-800 border border-slate-700/60 text-teal-400">
                  <Pill size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Dwak IA")}</div>
                  <div className="text-[11px] text-slate-400">{t("Médicaments et maladies chroniques")}</div>
                </div>
              </button>

              <button
                onClick={() => setCurrentTab("ordonnance")}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "ordonnance"
                    ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                    : "hover:bg-slate-800/60 text-slate-300"
                }`}
              >
                <div className="p-2 rounded-xl bg-slate-800 border border-slate-700/60 text-sky-400">
                  <FileText size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Ordonnance Patient")}</div>
                  <div className="text-[11px] text-slate-400">{t("Lecture et analyse d'ordonnances")}</div>
                </div>
              </button>

              <button
                onClick={() => setCurrentTab("profil")}
                className={`flex items-start gap-3 p-3 rounded-2xl text-left transition ${
                  currentTab === "profil"
                    ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                    : "hover:bg-slate-800/60 text-slate-300"
                }`}
              >
                <div className="p-2 rounded-xl bg-slate-800 border border-slate-700/60 text-purple-400">
                  <UserCheck size={18} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{t("Profil Médical")}</div>
                  <div className="text-[11px] text-slate-400">{t("Dossier patient, antécédents et traitements")}</div>
                </div>
              </button>

            </nav>

            {/* Multi-Agent Live Status Card */}
            <div className="mt-6 p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2.5">
                <span>{t("Architecture Multi-Agents")}</span>
                <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-400">
                  <span>1. Orchestrateur Central</span>
                  <span className="text-emerald-400 font-mono">{t("Actif")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>2. Vision & OCR</span>
                  <span className="text-emerald-400 font-mono">{t("Prêt")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>3. Identification DCI</span>
                  <span className="text-emerald-400 font-mono">{t("Prêt")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>4. RAG Pharmacologique</span>
                  <span className="text-cyan-400 font-mono">{t("Connecté")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>5. Agent Validation</span>
                  <span className="text-purple-400 font-mono">{t("Anti-Hallu")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>6. Génération Multilingue</span>
                  <span className="text-indigo-400 font-mono">{t("FR/DAR/EN")}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>7. Agent Vocal (TTS)</span>
                  <span className="text-teal-400 font-mono">{t("Darija")}</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Content Workspace */}
        <main className="flex-1 min-w-0 w-full">
          {/* TAB 1: ACCUEIL SANTÉ */}
          {currentTab === "accueil" && (
            <div className="space-y-6">
              {/* Loader si analyse en cours */}
              {isAnalyzingImage && (
                <div className="p-6 rounded-3xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-center gap-3 text-indigo-300 animate-pulse">
                  <Loader2 size={24} className="animate-spin text-emerald-400" />
                  <span className="text-sm font-bold">
                    Orchestrateur & Agents en action (Vision ➔ OCR ➔ RAG ➔ Validation)...
                  </span>
                </div>
              )}

              {/* Service Cards Grid (Matching the User's Screenshot Design) */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {/* Card 1: Profil Médical */}
                <div
                  onClick={() => setCurrentTab("profil")}
                  className="group rounded-3xl border border-white/[0.08] bg-slate-900/50 hover:bg-slate-900/80 p-6 backdrop-blur-xl transition cursor-pointer shadow-lg hover:border-purple-500/40"
                >
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-105 transition">
                    <UserCheck size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-purple-300 transition">
                    {t("Profil Médical")}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {t("Dossier patient, antécédents et traitements")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>

                {/* Card 2: Suivi Chronique / Dwak IA */}
                <div
                  onClick={() => setCurrentTab("dwak-ia")}
                  className="group rounded-3xl border border-white/[0.08] bg-slate-900/50 hover:bg-slate-900/80 p-6 backdrop-blur-xl transition cursor-pointer shadow-lg hover:border-emerald-500/40"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-105 transition">
                    <Pill size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-emerald-300 transition">
                    {t("Dwak IA & Suivi Chronique")}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {t("Gérez vos traitements, scannez vos boîtes, détectez la DCI, les dosages et configurez vos rappels intelligents vocaux.")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <span>{t("Ouvrir le service")}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                  </div>
                </div>

                {/* Card 3: Ordonnance du Patient */}
                <div
                  onClick={() => setCurrentTab("ordonnance")}
                  className="group rounded-3xl border border-white/[0.08] bg-slate-900/50 hover:bg-slate-900/80 p-6 backdrop-blur-xl transition cursor-pointer shadow-lg hover:border-sky-500/40"
                >
                  <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-4 group-hover:scale-105 transition">
                    <FileText size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-sky-300 transition">
                    {t("Ordonnance du Patient")}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {t("Importez une ordonnance médicale pour extraire le médecin, les médicaments, les dosages, les consignes et vérifier les interactions.")}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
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
              {/* Journal d'audit déplacé depuis l'accueil */}
              <ExecutionTracePanel
                traces={traces}
                validationStatus={sharedState?.validation?.status}
                validationReasoning={sharedState?.validation?.reasoning}
                isOpen={tracePanelOpen}
                onToggle={() => setTracePanelOpen(!tracePanelOpen)}
              />

              {sharedState && sharedState.identifiedMedications.length > 0 && (
                <section className="rounded-3xl border border-emerald-500/40 bg-slate-900/70 p-6 shadow-xl shadow-emerald-950/20">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-wide text-emerald-400">
                      <span className="h-3 w-3 rounded-full bg-emerald-400" />
                      {sharedState.validation.status === "VALIDATED"
                        ? "Résultat du scan validé par les agents"
                        : sharedState.validation.status === "NEEDS_CLARIFICATION"
                        ? "Résultat du scan — validation à clarifier"
                        : "Résultat du scan — validation refusée"}
                    </div>
                    <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-400">
                      Session : {sharedState.requestId}
                    </span>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    {sharedState.identifiedMedications.map((medication) => (
                      <article key={medication.id} className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5">
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <h2 className="text-xl font-bold text-white">{medication.commercialName}</h2>
                          <span className="shrink-0 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                            Score : {Math.round(medication.confidenceScore * 100)}%
                          </span>
                        </div>
                        <p className="font-mono text-sm font-bold text-emerald-400">DCI : {medication.dci} • {medication.dosage}</p>
                        <p className="mt-2 text-sm text-slate-400">Forme galénique : {medication.form}</p>
                        {medication.detectedInstructions && (
                          <p className="mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 text-sm leading-relaxed text-slate-300">
                            <strong>Posologie détectée :</strong> {medication.detectedInstructions}
                          </p>
                        )}
                      </article>
                    ))}

                    <article className="rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-5">
                      <h3 className="mb-3 text-base font-bold text-cyan-300">Preuve RAG &amp; monographie officielle</h3>
                      {sharedState.ragSources.length > 0 ? (
                        <div className="space-y-3">
                          {sharedState.ragSources.map((source, index) => (
                            <div key={`${source.sourceName}-${index}`}>
                              <p className="text-sm leading-relaxed text-slate-300">{source.monographSummary}</p>
                              <p className="mt-2 rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-cyan-300">Source : {source.sourceName}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400">Aucune monographie officielle n’a été rattachée à ce résultat.</p>
                      )}
                    </article>
                  </div>

                  {sharedState.multilingualOutput && (() => {
                    const selectedOutput =
                      sharedState.multilingualOutput[explanationLang] ||
                      sharedState.multilingualOutput.darija;
                    const darijaAudioText =
                      sharedState.multilingualOutput.darija?.instructions ||
                      selectedOutput?.instructions ||
                      "";
                    const titleByLang = {
                      darija: "الشرح بالدارجة المغربية (Agent de Génération)",
                      fr: "Explication en Français (Agent de Génération)",
                      en: "Explanation in English (Generation Agent)",
                    } as const;

                    return (
                      <div className="mt-4 rounded-2xl border border-violet-500/30 bg-violet-950/30 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/20 pb-3" dir="ltr">
                          <h3 className="text-sm font-bold text-violet-300">
                            {titleByLang[explanationLang]}
                          </h3>

                          {/* Sélecteur de langue de restitution */}
                          <div
                            className="inline-flex items-center gap-1 rounded-xl border border-violet-500/30 bg-slate-950/80 p-1"
                            role="group"
                            aria-label="Choisir la langue d'explication"
                          >
                            <Languages size={14} className="ml-1.5 mr-0.5 text-violet-300" />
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
                                    ? "bg-violet-500 text-white shadow-sm shadow-violet-500/30"
                                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                                }`}
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div
                            className="min-w-0 flex-1 space-y-2"
                            dir={explanationLang === "darija" ? "rtl" : "ltr"}
                          >
                            {selectedOutput?.summary && (
                              <p className="text-sm font-medium text-violet-200/90">
                                {selectedOutput.summary}
                              </p>
                            )}
                            <p className="text-lg font-semibold leading-relaxed text-white">
                              {selectedOutput?.instructions}
                            </p>
                            {selectedOutput?.risks && (
                              <p className="text-xs leading-relaxed text-amber-200/90">
                                {selectedOutput.risks}
                              </p>
                            )}
                            {selectedOutput?.disclaimer && (
                              <p className="text-[11px] text-slate-400">
                                ⚠️ {selectedOutput.disclaimer}
                              </p>
                            )}
                          </div>

                          {darijaAudioText && (
                            <div className="shrink-0" dir="ltr">
                              <button
                                type="button"
                                onClick={() => handleToggleSpeak(darijaAudioText)}
                                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-3 font-bold text-white shadow-lg shadow-indigo-900/30 transition hover:brightness-110"
                              >
                                <Volume2 size={18} />{" "}
                                {isDarijaSpeaking
                                  ? "Arrêter la lecture"
                                  : "Écouter en Darija (Agent Vocal)"}
                              </button>
                              {voiceMessage && (
                                <p role="status" className="mt-2 max-w-64 text-xs text-amber-300">
                                  {voiceMessage}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </section>
              )}

              <section className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-6 backdrop-blur-xl">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">Scanner un médicament</h2>
                    <p className="mt-1 text-sm text-slate-400">Ajoutez une photo de boîte, de blister ou d’ordonnance pour lancer l’analyse Vision &amp; OCR.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScanModalOpen(true)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                  >
                    <Camera size={18} /> Scanner une photo
                  </button>
                </div>
              </section>



            </div>
          )}

          {/* TAB 2B: ORDONNANCE PATIENT */}
          {currentTab === "ordonnance" && (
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
              t={t}
            />
          )}

          {/* TAB 3: PROFIL MEDICAL */}
          {currentTab === "profil" && (
            <div className="space-y-6">
              {/* Mon dossier médical Card */}
              <div className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-6 backdrop-blur-xl space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white">{t("Mon dossier médical")}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t("Ces informations aident l'Agent Pharmacologique en cas d'analyse ou d'urgence.")}</p>
                </div>

                {/* IA Autofill Section (Matching Screenshot) */}
                <div className="p-5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-indigo-400" />
                    <span className="text-xs font-bold text-white">{t("Remplissage automatique par IA")}</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {t("Importez un rapport médical ou une ordonnance, l'Agent Vision extraira automatiquement vos antécédents.")}
                  </p>

                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                    ⚠️ <strong>{t("Confidentialité :")}</strong> {t("Vos données médicales restent sur votre appareil (localStorage) et ne sont utilisées que pour l'inférence.")}
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setScanModalOpen(true)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
                    >
                      <Camera size={14} /> {t("Prendre une photo")}
                    </button>
                    <button
                      onClick={() => setScanModalOpen(true)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
                    >
                      <Upload size={14} /> {t("Choisir une image")}
                    </button>
                  </div>
                </div>

                {/* Form Fields (Matching Screenshot) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{t("Groupe sanguin")}</label>
                    <input
                      type="text"
                      value={profile.bloodType}
                      onChange={(e) => setProfile({ ...profile, bloodType: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{t("Contact d'urgence")}</label>
                    <input
                      type="text"
                      value={profile.emergencyContact}
                      onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{t("Poids (kg)")}</label>
                    <input
                      type="text"
                      value={profile.weight}
                      onChange={(e) => setProfile({ ...profile, weight: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{t("Taille (cm)")}</label>
                    <input
                      type="text"
                      value={profile.height}
                      onChange={(e) => setProfile({ ...profile, height: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-semibold focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Pathologies & Allergies */}
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">{t("Antécédents / Pathologies chroniques")}</label>
                  <div className="space-y-2">
                    {profile.conditions.map((c, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200">
                        <span>{c}</span>
                        <span className="text-[10px] text-emerald-400 font-bold uppercase">{t("Actif")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {currentTab === "accueil" && (
        <footer className="mx-auto w-full max-w-[1600px] px-6 pb-6">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3">
                <Info size={20} className="text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200/90 leading-relaxed">
                  <strong>{t("Avertissement Médical Impératif :")}</strong> {t("Ce système intelligent multi-agents est un outil d'assistance et de vulgarisation. Il ne remplace en aucun cas l'avis, le diagnostic ou la prescription de votre médecin ou de votre pharmacien.")}
                </p>
              </div>
        </footer>
      )}

      {isChatOpen && (
        <section
          role="dialog"
          aria-label="Chat Diagnostic et Triage IA"
          className="fixed bottom-24 left-3 sm:left-24 z-50 flex h-[min(620px,calc(100vh-8rem))] min-h-[360px] w-[min(440px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950 shadow-2xl shadow-cyan-950/50"
        >
          <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-300">
                <MessageCircle size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">{t("Diagnostic & Triage IA")}</h2>
                <p className="text-[11px] text-slate-400">{t("Assistant santé • FR et Darija")}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              aria-label={t("Fermer le chat")}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X size={18} />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {chatMessages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  message.role === "user"
                    ? "ml-auto bg-cyan-600 text-white"
                    : "mr-auto border border-slate-800 bg-slate-900 text-slate-200"
                }`}
              >
                {message.id === "welcome" ? t(message.content) : message.content}
              </div>
            ))}
            {isChatSending && (
              <div className="mr-auto rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-cyan-300" role="status">
                <Loader2 size={14} className="mr-2 inline animate-spin" /> {t("En cours d'analyse...")}
              </div>
            )}
          </div>

          <form onSubmit={handleSendChatMessage} className="border-t border-slate-800 bg-slate-900/70 p-3">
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
                className="min-h-11 flex-1 resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={!chatDraft.trim() || isChatSending}
                aria-label={t("Envoyer le message")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500 text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-slate-500">L’IA donne une première orientation et ne remplace pas un professionnel de santé. En cas d’urgence vitale, appelle le 141.</p>
          </form>
        </section>
      )}

      {/* Floating diagnostic chat button on the lower left */}
      <button
        type="button"
        onClick={() => setIsChatOpen((open) => !open)}
        aria-label={isChatOpen ? "Fermer le chat Diagnostic et Triage IA" : "Ouvrir le chat Diagnostic et Triage IA"}
        title="Diagnostic & Triage IA"
        className="fixed bottom-6 left-6 z-40 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-xl shadow-cyan-600/40 transition hover:scale-110"
      >
        {isChatOpen ? <X size={20} /> : <MessageCircle size={20} />}
        <span className="mt-0.5 text-[8px] font-bold">CHAT IA</span>
      </button>

      {/* Floating Action Buttons (Audio & SOS) as seen in user's UI */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-3">
        <button
          onClick={() => setVoiceModalOpen(true)}
          className="w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 hover:scale-110 transition shadow-xl shadow-indigo-600/40 flex flex-col items-center justify-center text-white"
          title="Écouter en Darija"
        >
          <Volume2 size={20} />
          <span className="text-[9px] font-bold mt-0.5">AUDIO</span>
        </button>

        <a
          href="tel:141"
          className="w-14 h-14 rounded-full bg-gradient-to-tr from-rose-600 to-red-500 hover:scale-110 transition shadow-xl shadow-rose-600/40 flex flex-col items-center justify-center text-white"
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
      />
    </div>
  );
}

export default App;
