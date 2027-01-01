import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Utensils,
  AlertTriangle,
  ShieldAlert,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Loader2,
  Pill,
  FileText,
  UserCheck,
  Globe,
} from "lucide-react";
import type { PatientDbProfile, SavedDwakEntry, SavedOrdonnanceEntry } from "../services/patientDbService";
import type { SharedState } from "../types/agentTypes";
import {
  buildSmartDailyPlan,
  fetchExternalDrugInfo,
  generateAiScheduleAdvice,
  type DaySlot,
  type ExternalDrugInfo,
  type MealRelation,
} from "../services/dailyScheduleService";
import type { UiLanguage } from "../uiTranslations";

interface DailyDoseTrackerViewProps {
  usernameKey: string;
  profile: PatientDbProfile;
  ordonnanceHistory: SavedOrdonnanceEntry[];
  dwakHistory: SavedDwakEntry[];
  activeOrdonnanceState: SharedState | null;
  activeDwakState: SharedState | null;
  lang: UiLanguage;
  onNavigateTab: (tab: "dwak-ia" | "ordonnance" | "profil") => void;
  t: (text: string) => string;
}

type MealFilter = "all" | "before" | "meal" | "free";

const DAILY_COPY: Record<string, Record<UiLanguage, string>> = {
  subtitle: {
    FR: "Synchronisé automatiquement avec vos Ordonnances, vos scans Dwak IA, votre Profil Médical et les fiches externes (OpenFDA / ANSM / Vidal).",
    AR: "متزامن تلقائياً مع وصفاتك الطبية ومسح دواء الذكي وملفك الطبي والمصادر الخارجية (OpenFDA / ANSM / Vidal).",
    EN: "Automatically synced with your Prescriptions, Dwak AI scans, Medical Profile, and external drug sheets (OpenFDA / ANSM / Vidal).",
  },
  refreshExt: {
    FR: "Actualiser infos externes",
    AR: "تحديث المصادر الخارجية",
    EN: "Refresh external data",
  },
  aiOptimize: {
    FR: "Optimiser par IA selon profil",
    AR: "تحسين بالذكاء الاصطناعي حسب الملف",
    EN: "AI optimize for my profile",
  },
  progressTitle: {
    FR: "Progression aujourd'hui",
    AR: "التقدم اليومي",
    EN: "Today's progress",
  },
  dosesUnit: { FR: "prises", AR: "جرعات", EN: "doses" },
  sourcesSynced: {
    FR: "Sources synchronisées",
    AR: "المصادر المتزامنة",
    EN: "Synced sources",
  },
  ordonnancesCount: { FR: "Ordonnance(s)", AR: "وصفة", EN: "Prescription(s)" },
  dwakCount: { FR: "Scan(s) Dwak", AR: "مسح دواء", EN: "Dwak Scan(s)" },
  profilCount: { FR: "Profil", AR: "الملف", EN: "Profile" },
  filterMeal: {
    FR: "Filtrer par repas",
    AR: "تصفية حسب الأكل",
    EN: "Filter by meal",
  },
  filterAll: { FR: "Tout", AR: "الكل", EN: "All" },
  filterBefore: { FR: "Avant / À jeun", AR: "قبل / على الريق", EN: "Before / Empty stomach" },
  filterMealOpt: { FR: "Pendant / Après", AR: "أثناء / بعد الأكل", EN: "With / After meal" },
  filterFree: { FR: "Libre", AR: "حر", EN: "Anytime" },
  vigilanceTitle: {
    FR: "Vigilance Pharmacologique & Profil Patient",
    AR: "اليقظة الدوائية والملف الطبي للمريض",
    EN: "Pharmacological Vigilance & Patient Profile",
  },
  blockedBanner: {
    FR: "⛔ Au moins un médicament est marqué CONTRE-INDIQUÉ (allergie ou interaction majeure) : ses prises sont bloquées ci-dessous.",
    AR: "⛔ تم حظر دواء واحد على الأقل لوجود مانع استخدام خطير (حساسية أو تفاعل دوائي).",
    EN: "⛔ At least one medication is CONTRAINDICATED (allergy or major interaction): doses are blocked below.",
  },
  aiSummaryTitle: {
    FR: "Recommandation intelligente personnalisée (Claude + Profil médical)",
    AR: "توصية ذكية مخصصة (Claude + الملف الطبي)",
    EN: "Personalized AI recommendation (Claude + Medical Profile)",
  },
  aiError: {
    FR: "Impossible de joindre l'assistant IA pour la synthèse personnalisée. Le plan structuré ci-dessous reste actif et synchronisé avec vos sources.",
    AR: "تعذر الاتصال بالمساعد الذكي، لكن برنامج الجرعات المهيكل أدناه يبقى نشطاً ومتزامناً مع بياناتك.",
    EN: "Unable to reach the AI assistant for a custom summary. The structured schedule below remains active and synced.",
  },
  emptyTitle: {
    FR: "Aucun médicament actif dans votre espace",
    AR: "لا يوجد أي دواء نشط في مساحتك حالياً",
    EN: "No active medications in your space",
  },
  emptyDesc: {
    FR: "Scannez une boîte dans Dwak IA, importez une Ordonnance ou ajoutez vos traitements habituels dans votre Profil Médical : votre planning journalier avant/après repas s'affichera automatiquement ici.",
    AR: "امسح علبة دواء في دواء الذكي أو حمّل وصفة طبية أو أضف علاجاتك في الملف الطبي ليظهر برنامج الجرعات قبل وبعد الأكل تلقائياً.",
    EN: "Scan a medication box in Dwak AI, upload a Prescription, or add treatments in your Medical Profile to automatically generate your daily meal-time plan.",
  },
  btnDwak: { FR: "Ouvrir Dwak IA", AR: "فتح دواء الذكي", EN: "Open Dwak AI" },
  btnOrdo: { FR: "Importer une Ordonnance", AR: "استيراد وصفة طبية", EN: "Upload Prescription" },
  btnProfil: { FR: "Compléter Profil Médical", AR: "إكمال الملف الطبي", EN: "Complete Medical Profile" },
  doseCountLabel: { FR: "prise(s)", AR: "جرعة", EN: "dose(s)" },
  noDoseSlot: {
    FR: "Aucune prise prévue sur ce créneau.",
    AR: "لا توجد أي جرعة مبرمجة في هذه الفترة.",
    EN: "No doses scheduled for this time slot.",
  },
  blockedLabel: { FR: "⛔ BLOQUÉ :", AR: "⛔ محظور:", EN: "⛔ BLOCKED:" },
  defaultContraindicated: {
    FR: "Contre-indication majeure détectée",
    AR: "مانع استخدام خطير",
    EN: "Major contraindication detected",
  },
  taken: { FR: "Pris", AR: "تم التناول", EN: "Taken" },
  validate: { FR: "Valider", AR: "تأكيد", EN: "Confirm" },
  detailsTitle: {
    FR: "Détails des Traitements & Sources Externes (OpenFDA / ANSM / Vidal)",
    AR: "تفاصيل العلاجات والمصادر الخارجية (OpenFDA / ANSM / Vidal)",
    EN: "Treatment Details & External Sources (OpenFDA / ANSM / Vidal)",
  },
  detailsSub: {
    FR: "Répartition journalière calculée + fiches pharmacologiques officielles consultables via liens externes.",
    AR: "التوزيع اليومي المحسوب + البطاقات الدوائية الرسمية عبر روابط خارجية.",
    EN: "Calculated daily breakdown + official pharmacology sheets via external links.",
  },
  medsFollowed: { FR: "médicament(s) suivi(s)", AR: "دواء قيد المتابعة", EN: "medication(s) tracked" },
  perDay: { FR: "/ jour", AR: "/ يوم", EN: "/ day" },
  durationPrefix: { FR: "Durée :", AR: "المدة:", EN: "Duration:" },
  internalData: { FR: "Données internes (App) :", AR: "بيانات التطبيق الداخلية:", EN: "Internal app data:" },
  provenancePrefix: { FR: "Provenance :", AR: "المصدر:", EN: "Source:" },
  externalSourceTitle: { FR: "Source externe OpenFDA", AR: "مصدر خارجي OpenFDA", EN: "External Source OpenFDA" },
  extConnected: { FR: "Connecté", AR: "متصل", EN: "Connected" },
  extOffline: { FR: "Hors-ligne", AR: "غير متصل", EN: "Offline" },
  extLinks: { FR: "Liens officiels disponibles", AR: "روابط رسمية متاحة", EN: "Official links available" },
  fdaPosology: { FR: "Posologie (FDA) :", AR: "الجرعة (FDA):", EN: "Dosage (FDA):" },
  fdaWarnings: { FR: "Précautions (FDA) :", AR: "تحذيرات (FDA):", EN: "Warnings (FDA):" },
  srcOrdo: { FR: "Ordonnance", AR: "وصفة", EN: "Prescription" },
  srcDwak: { FR: "Dwak IA", AR: "دواء الذكي", EN: "Dwak AI" },
  srcProfil: { FR: "Profil", AR: "الملف", EN: "Profile" },
  disclaimer: {
    FR: "Ce planning quotidien est une aide à l'observance générée depuis vos documents et sources officielles. Respectez toujours la prescription exacte de votre médecin ou pharmacien.",
    AR: "هذا البرنامج اليومي أداة مساعدة للالتزام بالعلاج مستخرجة من وثائقك ومصادر رسمية. التزم دائماً بوصفة طبيبك أو الصيدلاني.",
    EN: "This daily schedule is an adherence aid generated from your documents and official sources. Always follow your doctor's or pharmacist's exact prescription.",
  },
};

const MEAL_BADGE: Record<MealRelation, { labels: Record<UiLanguage, string>; badgeClass: string }> = {
  empty_stomach: {
    labels: {
      FR: "À jeun (30 min avant repas)",
      AR: "على الريق (30 د قبل الأكل)",
      EN: "Empty stomach (30m before meal)",
    },
    badgeClass: "bg-indigo-50 border-indigo-200 text-indigo-700",
  },
  before_meal: {
    labels: {
      FR: "Avant le repas",
      AR: "قبل الأكل",
      EN: "Before meal",
    },
    badgeClass: "bg-sky-50 border-sky-200 text-sky-700",
  },
  with_meal: {
    labels: {
      FR: "Pendant le repas",
      AR: "أثناء الأكل",
      EN: "During meal",
    },
    badgeClass: "bg-amber-50 border-amber-200 text-amber-800",
  },
  after_meal: {
    labels: {
      FR: "Après le repas",
      AR: "بعد الأكل",
      EN: "After meal",
    },
    badgeClass: "bg-emerald-50 border-emerald-200 text-emerald-700",
  },
  anytime: {
    labels: {
      FR: "Avant ou après repas (libre)",
      AR: "قبل أو بعد الأكل (حر)",
      EN: "Before or after meal (anytime)",
    },
    badgeClass: "bg-slate-100 border-slate-200 text-slate-700",
  },
};

const SLOT_META: Array<{
  id: DaySlot;
  title: Record<UiLanguage, string>;
  subtitle: string;
  icon: typeof Sunrise;
  accentClass: string;
}> = [
  {
    id: "matin",
    title: { FR: "Matin / Petit-déjeuner", AR: "الصباح / الفطور", EN: "Morning / Breakfast" },
    subtitle: "07:30 – 09:00",
    icon: Sunrise,
    accentClass: "text-amber-600 bg-amber-50 border-amber-200",
  },
  {
    id: "midi",
    title: { FR: "Midi / Déjeuner", AR: "الظهر / الغداء", EN: "Noon / Lunch" },
    subtitle: "12:00 – 14:00",
    icon: Sun,
    accentClass: "text-sky-600 bg-sky-50 border-sky-200",
  },
  {
    id: "soir",
    title: { FR: "Soir / Dîner", AR: "المساء / العشاء", EN: "Evening / Dinner" },
    subtitle: "19:00 – 21:00",
    icon: Sunset,
    accentClass: "text-indigo-600 bg-indigo-50 border-indigo-200",
  },
  {
    id: "coucher",
    title: { FR: "Coucher / Nuit", AR: "قبل النوم / الليل", EN: "Bedtime / Night" },
    subtitle: "21:30 – 23:00",
    icon: Moon,
    accentClass: "text-violet-600 bg-violet-50 border-violet-200",
  },
];

/**
 * Service de suivi quotidien intelligent des doses par jour et par repas.
 * Se recalcule automatiquement dès qu'une Ordonnance, un scan Dwak IA, le Profil Médical
 * ou la langue active (`FR`, `AR`, `EN`) change.
 */
export const DailyDoseTrackerView: React.FC<DailyDoseTrackerViewProps> = ({
  usernameKey,
  profile,
  ordonnanceHistory,
  dwakHistory,
  activeOrdonnanceState,
  activeDwakState,
  lang,
  onNavigateTab,
  t,
}) => {
  const c = (key: keyof typeof DAILY_COPY): string => DAILY_COPY[key]?.[lang] ?? DAILY_COPY[key]?.FR ?? "";
  const todayKey = new Date().toISOString().slice(0, 10);
  const takenStorageKey = `marocpulse_daily_doses_${usernameKey}_${todayKey}`;

  const [takenMap, setTakenMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(takenStorageKey);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const [mealFilter, setMealFilter] = useState<MealFilter>("all");
  const [externalData, setExternalData] = useState<Record<string, ExternalDrugInfo>>({});
  const [loadingExternal, setLoadingExternal] = useState(false);
  const [aiAdviceState, setAiAdviceState] = useState<{ lang: UiLanguage; text: string } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  // Recalcul automatique dès qu'Ordonnance, Dwak IA, Profil ou Langue change
  const plan = useMemo(
    () =>
      buildSmartDailyPlan({
        profile,
        ordonnanceHistory,
        dwakHistory,
        activeOrdonnanceState,
        activeDwakState,
        lang,
      }),
    [profile, ordonnanceHistory, dwakHistory, activeOrdonnanceState, activeDwakState, lang]
  );

  // Récupérer automatiquement les données externes OpenFDA / URLs officielles dès que la liste change
  useEffect(() => {
    let cancelled = false;
    if (plan.medications.length === 0) return;

    const loadExternal = async () => {
      setLoadingExternal(true);
      const results = await Promise.all(
        plan.medications.map(async (m) => ({
          key: m.medKey,
          info: await fetchExternalDrugInfo(m.commercialName, m.dci),
        }))
      );
      if (cancelled) return;
      setExternalData((prev) => {
        const next = { ...prev };
        results.forEach(({ key, info }) => {
          next[key] = info;
        });
        return next;
      });
      setLoadingExternal(false);
    };

    void loadExternal();
    return () => {
      cancelled = true;
    };
  }, [plan.medications]);

  const toggleDoseTaken = (doseId: string) => {
    setTakenMap((prev) => {
      const next = { ...prev, [doseId]: !prev[doseId] };
      try {
        localStorage.setItem(takenStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const handleRefreshExternal = async () => {
    setLoadingExternal(true);
    const results = await Promise.all(
      plan.medications.map(async (m) => ({
        key: m.medKey,
        info: await fetchExternalDrugInfo(m.commercialName, m.dci, true),
      }))
    );
    const next: Record<string, ExternalDrugInfo> = {};
    results.forEach(({ key, info }) => {
      next[key] = info;
    });
    setExternalData(next);
    setLoadingExternal(false);
  };

  const handleGenerateAiPlan = async () => {
    setLoadingAi(true);
    try {
      const advice = await generateAiScheduleAdvice(plan, profile, lang);
      setAiAdviceState({ lang, text: advice });
    } catch {
      setAiAdviceState({ lang, text: c("aiError") });
    } finally {
      setLoadingAi(false);
    }
  };

  const allAllowedDoses = Object.values(plan.slotsByMoment)
    .flat()
    .filter((d) => !d.contraindicated);
  const completedCount = allAllowedDoses.filter((d) => takenMap[d.id]).length;
  const progressPct =
    allAllowedDoses.length > 0 ? Math.round((completedCount / allAllowedDoses.length) * 100) : 0;

  const matchesFilter = (rel: MealRelation) => {
    if (mealFilter === "all") return true;
    if (mealFilter === "before") return rel === "empty_stomach" || rel === "before_meal";
    if (mealFilter === "meal") return rel === "with_meal" || rel === "after_meal";
    return rel === "anytime";
  };

  const renderSourceBadge = (src: "ordonnance" | "dwak" | "profil") => {
    if (src === "ordonnance") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-700">
          <FileText size={10} /> {c("srcOrdo")}
        </span>
      );
    }
    if (src === "dwak") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
          <Pill size={10} /> {c("srcDwak")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold text-purple-700">
        <UserCheck size={10} /> {c("srcProfil")}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* En-tête du Service Suivi Quotidien */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
              {t("PILIER SANTÉ • PLAN DE PRISE QUOTIDIEN")}
            </span>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock size={22} className="text-amber-600 shrink-0" />
              <span>{t("Suivi des Doses par Jour & Repas")}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500">{c("subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshExternal}
              disabled={loadingExternal || plan.medications.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition"
            >
              <RefreshCw size={14} className={loadingExternal ? "animate-spin text-cyan-600" : "text-cyan-600"} />
              <span>{c("refreshExt")}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateAiPlan}
              disabled={loadingAi || plan.medications.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-white shadow-md transition"
            >
              {loadingAi ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              <span>{c("aiOptimize")}</span>
            </button>
          </div>
        </div>

        {/* Barre de progression du jour + Compteurs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              {c("progressTitle")} (<span dir="ltr">{todayKey}</span>)
            </p>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-extrabold text-slate-900">
                <span dir="ltr">
                  {completedCount} / {allAllowedDoses.length}
                </span>{" "}
                {c("dosesUnit")}
              </span>
              <span dir="ltr" className="text-xs font-bold text-emerald-700">
                {progressPct}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between">
            <p className="text-[11px] font-semibold uppercase text-slate-500">{c("sourcesSynced")}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1 font-bold text-sky-700">
                <span dir="ltr">{ordonnanceHistory.length}</span> {c("ordonnancesCount")}
              </span>
              <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">
                <span dir="ltr">{dwakHistory.length}</span> {c("dwakCount")}
              </span>
              <span className="rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-1 font-bold text-purple-700">
                <span dir="ltr">{profile.currentMeds.length}</span> {c("profilCount")}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between">
            <p className="text-[11px] font-semibold uppercase text-slate-500">{c("filterMeal")}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {(
                [
                  { id: "all", label: c("filterAll") },
                  { id: "before", label: c("filterBefore") },
                  { id: "meal", label: c("filterMealOpt") },
                  { id: "free", label: c("filterFree") },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMealFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    mealFilter === f.id
                      ? "bg-amber-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Alertes cliniques liées au profil médical */}
        {(plan.hasCriticalAlert || plan.profileWarnings.length > 0) && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-2">
            <p className="flex items-center gap-2 text-xs font-extrabold text-rose-800">
              <ShieldAlert size={16} className="text-rose-600 shrink-0" />
              {c("vigilanceTitle")} ({profile.fullName})
            </p>
            {plan.hasCriticalAlert && (
              <p className="text-xs font-bold text-rose-900">{c("blockedBanner")}</p>
            )}
            {plan.profileWarnings.map((w, i) => (
              <p key={i} className="text-xs text-rose-800">
                • {w}
              </p>
            ))}
          </div>
        )}

        {/* Synthèse IA personnalisée (Claude) */}
        {aiAdviceState && aiAdviceState.lang === lang && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-800">
              <Sparkles size={15} />
              <span>{c("aiSummaryTitle")}</span>
            </div>
            <p dir={lang === "AR" ? "rtl" : "ltr"} className="whitespace-pre-line text-xs leading-relaxed text-slate-800">
              {aiAdviceState.text}
            </p>
          </div>
        )}
      </section>

      {/* Cas vide : aucun traitement */}
      {plan.medications.length === 0 ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600">
            <CalendarClock size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-900">{c("emptyTitle")}</h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">{c("emptyDesc")}</p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigateTab("dwak-ia")}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition"
            >
              {c("btnDwak")}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("ordonnance")}
              className="rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-bold text-white transition"
            >
              {c("btnOrdo")}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("profil")}
              className="rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition"
            >
              {c("btnProfil")}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Division de la journée en 4 moments (Matin / Midi / Soir / Coucher) */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SLOT_META.map((slotMeta) => {
              const Icon = slotMeta.icon;
              const items = plan.slotsByMoment[slotMeta.id].filter((item) => matchesFilter(item.mealRelation));

              return (
                <div
                  key={slotMeta.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl border ${slotMeta.accentClass}`}>
                        <Icon size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{slotMeta.title[lang]}</h3>
                        <p dir="ltr" className="text-[11px] text-slate-500">
                          {slotMeta.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      <span dir="ltr">{items.length}</span> {c("doseCountLabel")}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">{c("noDoseSlot")}</p>
                  ) : (
                    <div className="space-y-2.5">
                      {items.map((dose) => {
                        const isDone = Boolean(takenMap[dose.id]);
                        const mealStyle = MEAL_BADGE[dose.mealRelation];

                        return (
                          <div
                            key={dose.id}
                            className={`rounded-2xl border p-3.5 transition ${
                              dose.contraindicated
                                ? "border-rose-300 bg-rose-50"
                                : isDone
                                ? "border-emerald-300 bg-emerald-50/50"
                                : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    dir="ltr"
                                    className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700"
                                  >
                                    {dose.time}
                                  </span>
                                  <span className="text-sm font-bold text-slate-900 truncate">
                                    {dose.commercialName}
                                  </span>
                                  <span dir="ltr" className="text-xs font-semibold text-emerald-700">
                                    {dose.dosage}
                                  </span>
                                </div>

                                <p className="mt-1 text-xs font-medium text-slate-700">
                                  {dose.doseLabel} • <span className="text-slate-500">{dose.dci}</span>
                                </p>

                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${mealStyle.badgeClass}`}
                                  >
                                    <Utensils size={10} /> {mealStyle.labels[lang]}
                                  </span>
                                  {dose.sourceTypes.map((st) => (
                                    <React.Fragment key={st}>{renderSourceBadge(st)}</React.Fragment>
                                  ))}
                                </div>

                                {dose.contraindicated && (
                                  <p className="mt-2 text-[11px] font-bold text-rose-800">
                                    {c("blockedLabel")} {dose.cautionMessage || c("defaultContraindicated")}
                                  </p>
                                )}
                              </div>

                              {!dose.contraindicated && (
                                <button
                                  type="button"
                                  onClick={() => toggleDoseTaken(dose.id)}
                                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                                    isDone
                                      ? "bg-emerald-600 text-white shadow-sm"
                                      : "bg-white border border-slate-300 text-slate-700 hover:border-emerald-400 hover:text-emerald-700"
                                  }`}
                                >
                                  {isDone ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                                  <span>{isDone ? c("taken") : c("validate")}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Fiches détaillées : Sources internes + Données externes (OpenFDA / ANSM / Vidal URLs) */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Globe size={18} className="text-cyan-600" />
                  <span>{c("detailsTitle")}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{c("detailsSub")}</p>
              </div>
              <span className="rounded-full bg-cyan-50 border border-cyan-200 px-3 py-1 text-xs font-bold text-cyan-800">
                <span dir="ltr">{plan.medications.length}</span> {c("medsFollowed")}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {plan.medications.map((med) => {
                const ext = externalData[med.medKey];
                const mealStyle = MEAL_BADGE[med.mealRelation];

                return (
                  <article
                    key={med.medKey}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      med.contraindicated
                        ? "border-rose-300 bg-rose-50/70"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          {med.commercialName}{" "}
                          <span dir="ltr" className="text-xs font-semibold text-emerald-700">
                            {med.dosage}
                          </span>
                        </h4>
                        <p className="font-mono text-xs text-slate-600">DCI : {med.dci}</p>
                      </div>
                      <span className="rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-800">
                        <span dir="ltr">{med.timesPerDay}x</span> {c("perDay")}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {med.sourceTypes.map((st) => (
                        <React.Fragment key={st}>{renderSourceBadge(st)}</React.Fragment>
                      ))}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${mealStyle.badgeClass}`}
                      >
                        <Utensils size={10} /> {med.mealNote}
                      </span>
                      {med.durationLabel && (
                        <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {c("durationPrefix")} {med.durationLabel}
                        </span>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 space-y-1">
                      <p>
                        <strong>{c("internalData")}</strong> {med.rawPosology}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {c("provenancePrefix")} {med.sourceDetails.join(" • ")}
                      </p>
                    </div>

                    {med.alerts.length > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                        {med.alerts.map((al, idx) => (
                          <p key={idx}>
                            <strong>[{al.severity}]</strong> {al.riskDescription} — {al.clinicalRecommendation}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Informations externes OpenFDA + Liens URLs officiels */}
                    <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-cyan-800 flex items-center gap-1.5">
                          <Globe size={13} /> {c("externalSourceTitle")}
                        </span>
                        <span className="text-[10px] font-semibold text-cyan-700">
                          {ext?.status === "loaded"
                            ? `${c("extConnected")} (${ext.route || "Oral"})`
                            : ext?.status === "offline"
                            ? c("extOffline")
                            : c("extLinks")}
                        </span>
                      </div>

                      {ext?.adminSummary && (
                        <p dir="ltr" className="text-[11px] text-slate-700 leading-relaxed">
                          <strong>{c("fdaPosology")}</strong> {ext.adminSummary}
                        </p>
                      )}
                      {ext?.warningSummary && (
                        <p dir="ltr" className="text-[11px] text-amber-900 leading-relaxed">
                          <strong>{c("fdaWarnings")}</strong> {ext.warningSummary}
                        </p>
                      )}

                      <div dir="ltr" className="flex flex-wrap gap-2 pt-1">
                        <a
                          href={ext?.ansmUrl || "https://base-donnees-publique.medicaments.gouv.fr/"}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-cyan-200 hover:border-cyan-400 px-2.5 py-1 text-[11px] font-bold text-cyan-800 transition"
                        >
                          ANSM <ExternalLink size={11} />
                        </a>
                        <a
                          href={ext?.vidalUrl || "https://www.vidal.fr/"}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-cyan-200 hover:border-cyan-400 px-2.5 py-1 text-[11px] font-bold text-cyan-800 transition"
                        >
                          Vidal <ExternalLink size={11} />
                        </a>
                        <a
                          href={ext?.openFdaUrl || "https://api.fda.gov/drug/label.json"}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-cyan-200 hover:border-cyan-400 px-2.5 py-1 text-[11px] font-bold text-cyan-800 transition"
                        >
                          OpenFDA JSON <ExternalLink size={11} />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      <p className="flex items-center gap-2 text-[11px] text-slate-500 px-1">
        <AlertTriangle size={13} className="text-amber-600 shrink-0" />
        {c("disclaimer")}
      </p>
    </div>
  );
};
