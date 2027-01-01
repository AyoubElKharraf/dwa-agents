import { callClaude } from "./claudeService";
import type { PatientDbProfile, SavedDwakEntry, SavedOrdonnanceEntry } from "./patientDbService";
import type { MedicationItem, SharedState } from "../types/agentTypes";
import { PharmacologyAgent } from "../agents/4_PharmacologyAgent/PharmacologyAgent";
import type { UiLanguage } from "../uiTranslations";

export type MealRelation =
  | "empty_stomach"
  | "before_meal"
  | "with_meal"
  | "after_meal"
  | "anytime";

export type DaySlot = "matin" | "midi" | "soir" | "coucher";

export interface ExternalDrugInfo {
  status: "loaded" | "offline" | "not_found";
  genericName?: string;
  route?: string;
  adminSummary?: string;
  warningSummary?: string;
  openFdaUrl: string;
  ansmUrl: string;
  vidalUrl: string;
}

export interface DailyDoseEntry {
  id: string;
  medKey: string;
  commercialName: string;
  dci: string;
  dosage: string;
  form: string;
  slot: DaySlot;
  time: string;
  doseLabel: string;
  mealRelation: MealRelation;
  mealNote: string;
  contraindicated: boolean;
  cautionMessage?: string;
  sourceTypes: Array<"ordonnance" | "dwak" | "profil">;
}

export interface PlannedMedicationSummary {
  medKey: string;
  commercialName: string;
  dci: string;
  dosage: string;
  form: string;
  timesPerDay: number;
  doseLabel: string;
  mealRelation: MealRelation;
  mealNote: string;
  durationLabel?: string;
  rawPosology: string;
  sourceTypes: Array<"ordonnance" | "dwak" | "profil">;
  sourceDetails: string[];
  contraindicated: boolean;
  severity?: "Faible" | "Modérée" | "Majeure";
  alerts: Array<{ severity: string; riskDescription: string; clinicalRecommendation: string }>;
  slots: DailyDoseEntry[];
}

export interface SmartDailyPlan {
  medications: PlannedMedicationSummary[];
  slotsByMoment: Record<DaySlot, DailyDoseEntry[]>;
  totalActiveDoses: number;
  hasCriticalAlert: boolean;
  profileWarnings: string[];
}

interface LocalizedText {
  FR: string;
  AR: string;
  EN: string;
}

interface ClinicalDefaultRule {
  keywords: string[];
  timesPerDay: number;
  slots: DaySlot[];
  mealRelation: MealRelation;
  mealNote: LocalizedText;
  defaultDose: LocalizedText;
}

const CLINICAL_SCHEDULE_RULES: ClinicalDefaultRule[] = [
  {
    keywords: ["omeprazole", "oméprazole", "mopral", "esomeprazole", "pantoprazole", "ipp"],
    timesPerDay: 1,
    slots: ["matin"],
    mealRelation: "empty_stomach",
    mealNote: {
      FR: "À jeun, 30 min avant le petit-déjeuner",
      AR: "على الريق، 30 دقيقة قبل الفطور",
      EN: "On an empty stomach, 30 min before breakfast",
    },
    defaultDose: { FR: "1 gélule", AR: "كبسولة واحدة", EN: "1 capsule" },
  },
  {
    keywords: ["amoxicilline", "augmentin", "clamoxyl"],
    timesPerDay: 2,
    slots: ["matin", "soir"],
    mealRelation: "with_meal",
    mealNote: {
      FR: "Au début ou au milieu du repas",
      AR: "في بداية أو وسط الأكل",
      EN: "At the start of or during a meal",
    },
    defaultDose: { FR: "1 comprimé", AR: "قرص واحد (حبة)", EN: "1 tablet" },
  },
  {
    keywords: ["ibuprofene", "ibuprofène", "advil", "nurofen", "diclofenac", "ketoprofene", "naproxene", "ains"],
    timesPerDay: 3,
    slots: ["matin", "midi", "soir"],
    mealRelation: "with_meal",
    mealNote: {
      FR: "Impérativement pendant ou juste après un repas (protection gastrique)",
      AR: "ضروري أثناء الأكل أو بعده مباشرة لحماية المعدة",
      EN: "Strictly during or right after a meal (stomach protection)",
    },
    defaultDose: {
      FR: "1 comprimé (si douleur/fièvre, espacer de 6-8h)",
      AR: "قرص واحد (عند الألم أو الحرارة، كل 6-8 ساعات)",
      EN: "1 tablet (for pain/fever, every 6-8h)",
    },
  },
  {
    keywords: ["paracetamol", "paracétamol", "doliprane", "dafalgan", "efferalgan", "panadol"],
    timesPerDay: 3,
    slots: ["matin", "midi", "soir"],
    mealRelation: "anytime",
    mealNote: {
      FR: "Avant ou après le repas (espacer de 6h, max 3-4g/j)",
      AR: "قبل أو بعد الأكل (بفاصل 6 ساعات، بحد أقصى 3-4 غرام/يوم)",
      EN: "Before or after meals (6h apart, max 3-4g/day)",
    },
    defaultDose: {
      FR: "1 comprimé (si besoin)",
      AR: "قرص واحد (عند الحاجة)",
      EN: "1 tablet (as needed)",
    },
  },
  {
    keywords: ["aspirine", "acetylsalicylique", "acétylsalicylique", "kardegic", "aspegic"],
    timesPerDay: 1,
    slots: ["midi"],
    mealRelation: "after_meal",
    mealNote: {
      FR: "Pendant ou juste après le repas (dissoudre dans un grand verre d'eau)",
      AR: "أثناء الأكل أو بعده مباشرة (يُذاب في كوب كبير من الماء)",
      EN: "During or right after a meal (dissolve in a full glass of water)",
    },
    defaultDose: { FR: "1 sachet", AR: "كيس واحد (ساشي)", EN: "1 sachet" },
  },
  {
    keywords: ["metformine", "glucophage", "stagid"],
    timesPerDay: 2,
    slots: ["matin", "soir"],
    mealRelation: "with_meal",
    mealNote: {
      FR: "Pendant ou en fin de repas pour éviter les troubles digestifs",
      AR: "أثناء الأكل أو في نهايته لتفادي اضطرابات المعدة",
      EN: "During or at the end of meals to prevent stomach upset",
    },
    defaultDose: { FR: "1 comprimé", AR: "قرص واحد", EN: "1 tablet" },
  },
  {
    keywords: ["azithromycine", "zithromax"],
    timesPerDay: 1,
    slots: ["midi"],
    mealRelation: "anytime",
    mealNote: {
      FR: "À heure fixe, avant ou après le repas",
      AR: "في وقت ثابت يومياً، قبل أو بعد الأكل",
      EN: "At a fixed time daily, before or after meals",
    },
    defaultDose: { FR: "1 comprimé", AR: "قرص واحد", EN: "1 tablet" },
  },
  {
    keywords: ["sulfamide", "bactrim", "sulfamethoxazole"],
    timesPerDay: 2,
    slots: ["matin", "soir"],
    mealRelation: "after_meal",
    mealNote: {
      FR: "Pendant ou après les repas avec un grand verre d'eau",
      AR: "أثناء أو بعد الأكل مع كوب كبير من الماء",
      EN: "During or after meals with a full glass of water",
    },
    defaultDose: { FR: "1 comprimé", AR: "قرص واحد", EN: "1 tablet" },
  },
  {
    keywords: ["atorvastatine", "simvastatine", "rosuvastatine", "tahor", "crestor", "zocor"],
    timesPerDay: 1,
    slots: ["soir"],
    mealRelation: "after_meal",
    mealNote: {
      FR: "Le soir pendant ou après le dîner",
      AR: "مساءً أثناء أو بعد وجبة العشاء",
      EN: "In the evening during or after dinner",
    },
    defaultDose: { FR: "1 comprimé", AR: "قرص واحد", EN: "1 tablet" },
  },
];

const MEAL_DEFAULT_NOTES: Record<MealRelation, LocalizedText> = {
  empty_stomach: {
    FR: "À jeun, 30 min avant le repas",
    AR: "على الريق، 30 دقيقة قبل الأكل",
    EN: "On an empty stomach, 30 min before meal",
  },
  before_meal: {
    FR: "15 à 30 min avant le repas",
    AR: "15 إلى 30 دقيقة قبل الأكل",
    EN: "15 to 30 min before meal",
  },
  with_meal: {
    FR: "Pendant le repas avec un verre d'eau",
    AR: "أثناء الأكل مع كوب من الماء",
    EN: "During meal with a glass of water",
  },
  after_meal: {
    FR: "Juste après le repas",
    AR: "مباشرة بعد الأكل",
    EN: "Right after meal",
  },
  anytime: {
    FR: "Avant ou après le repas selon votre tolérance",
    AR: "قبل أو بعد الأكل حسب التحمل",
    EN: "Before or after meal as tolerated",
  },
};

const SLOT_DEFAULT_TIME: Record<DaySlot, Record<MealRelation, string>> = {
  matin: {
    empty_stomach: "07:30",
    before_meal: "07:45",
    with_meal: "08:00",
    after_meal: "08:30",
    anytime: "08:00",
  },
  midi: {
    empty_stomach: "12:00",
    before_meal: "12:30",
    with_meal: "13:00",
    after_meal: "13:30",
    anytime: "13:00",
  },
  soir: {
    empty_stomach: "19:00",
    before_meal: "19:30",
    with_meal: "20:00",
    after_meal: "20:30",
    anytime: "20:00",
  },
  coucher: {
    empty_stomach: "22:00",
    before_meal: "22:00",
    with_meal: "22:00",
    after_meal: "22:00",
    anytime: "22:00",
  },
};

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseProfileMedString(
  entry: string,
  lang: UiLanguage
): {
  commercialName: string;
  dci: string;
  dosage: string;
} {
  const paren = entry.match(/^(.+?)\(([^)]+)\)$/);
  const base = (paren ? paren[1] : entry).trim();
  const dci = (paren ? paren[2] : base).trim();
  const dosageMatch = base.match(/(\d+(?:[.,]\d+)?\s*(?:mg|g|ml|mcg|µg|ui)(?:\/\d+\s*(?:mg|g))?)/i);
  const fallbackDosage =
    lang === "AR" ? "حسب الملف" : lang === "EN" ? "Per record" : "Selon dossier";
  const dosage = dosageMatch ? dosageMatch[1].trim() : fallbackDosage;
  const commercialName = dosageMatch ? base.replace(dosageMatch[0], "").trim() || base : base;
  return { commercialName, dci, dosage };
}

function localizeDoseUnit(rawUnit: string | undefined, form: string, lang: UiLanguage): string {
  const src = `${rawUnit || ""} ${form}`.toLowerCase();
  const countMatch = (rawUnit || "").match(/^(\d+)/);
  const n = countMatch ? countMatch[1] : "1";

  if (/sachet/.test(src)) {
    return lang === "AR" ? `${n} كيس (ساشي)` : lang === "EN" ? `${n} sachet` : `${n} sachet`;
  }
  if (/g[ée]lule|capsule/.test(src)) {
    return lang === "AR" ? `${n} كبسولة` : lang === "EN" ? `${n} capsule` : `${n} gélule`;
  }
  if (/cuill[èe]re|sirop/.test(src)) {
    return lang === "AR" ? `${n} جرعة شراب` : lang === "EN" ? `${n} spoon/dose` : `${n} cuillère`;
  }
  if (/goutte/.test(src)) {
    return lang === "AR" ? `${n} قطرة` : lang === "EN" ? `${n} drop(s)` : `${n} goutte(s)`;
  }
  if (/comprim[ée]|cp\b/.test(src)) {
    return lang === "AR" ? `${n} قرص (حبة)` : lang === "EN" ? `${n} tablet` : `${n} comprimé`;
  }
  return lang === "AR" ? `${n} جرعة` : lang === "EN" ? `${n} dose` : `${n} prise`;
}

function localizeAlert(
  alert: { severity: string; riskDescription: string; clinicalRecommendation: string },
  lang: UiLanguage
): { severity: string; riskDescription: string; clinicalRecommendation: string } {
  if (lang === "FR") return alert;

  const combined = `${alert.riskDescription} ${alert.clinicalRecommendation}`.toLowerCase();
  const sevMap: Record<string, Record<Exclude<UiLanguage, "FR">, string>> = {
    Majeure: { AR: "خطيرة", EN: "Major" },
    Modérée: { AR: "متوسطة", EN: "Moderate" },
    Faible: { AR: "خفيفة", EN: "Low" },
  };
  const severity = sevMap[alert.severity]?.[lang] || alert.severity;

  if (/allergi|anaphylact|p[ée]nicilline|sulfamide/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "ممنوع تماماً: خطر صدمة تحسسية خطيرة بسبب الحساسية المسجلة في ملفك.",
          clinicalRecommendation: "يُمنع أخذ هذا الدواء نهائياً. استشر طبيبك فوراً لاستبدال العلاج.",
        }
      : {
          severity,
          riskDescription: "Absolute contraindication: risk of severe anaphylaxis due to declared allergy.",
          clinicalRecommendation: "Do NOT take this medication. Contact your doctor immediately for an alternative.",
        };
  }
  if (/h[ée]morragi|anticoagulant|aspirine|cardioprotecteur/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "خطر مرتفع لنزيف الجهاز الهضمي وتقليل مفعول الأسبرين الواقي للقلب.",
          clinicalRecommendation: "لا تجمع مضادات الالتهاب مع الأسبرين أو مميعات الدم دون رأي طبي.",
        }
      : {
          severity,
          riskDescription: "High risk of GI bleeding and reduced cardioprotective effect of aspirin.",
          clinicalRecommendation: "Do not combine NSAIDs with aspirin or blood thinners without medical advice.",
        };
  }
  if (/irritation gastrique/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "خطر تهيّج المعدة أو التفاعل مع الأسبرين ومميعات الدم.",
          clinicalRecommendation: "يؤخذ ضرورياً أثناء الأكل مع كوب كبير من الماء ولأقصر مدة ممكنة.",
        }
      : {
          severity,
          riskDescription: "Risk of gastric irritation and interaction with aspirin or anticoagulants.",
          clinicalRecommendation: "Take strictly with food and water for the shortest duration needed.",
        };
  }
  if (/h[ée]patotoxicit|surdosage|parac[ée]tamol/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "خطر تسمم الكبد في حال تجاوز الجرعة القصوى أو وجود اضطراب كبدي.",
          clinicalRecommendation: "لا تتجاوز الجرعة اليومية القصوى واستشر الطبيب إذا لزم الأمر.",
        }
      : {
          severity,
          riskDescription: "Risk of liver toxicity if maximum daily dose is exceeded.",
          clinicalRecommendation: "Respect maximum daily limits and consult your doctor.",
        };
  }
  if (/r[ée]nal|hyperkali[ée]mie/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "خطر على وظائف الكلي أو ارتفاع البوتاسيوم مع أدوية الضغط.",
          clinicalRecommendation: "تجنب التطبيب الذاتي واستشر الطبيب أو الصيدلي.",
        }
      : {
          severity,
          riskDescription: "Risk of acute kidney injury or hyperkalemia when combined with blood pressure drugs.",
          clinicalRecommendation: "Avoid self-medication and ask your doctor or pharmacist.",
        };
  }
  if (/grossesse|t[ée]ratog[èe]ne/.test(combined)) {
    return lang === "AR"
      ? {
          severity,
          riskDescription: "تحذير للحمل والرضاعة: يجب التحقق من سلامة الدواء قبل تناوله.",
          clinicalRecommendation: "استشيري الطبيب قبل أي جرعة.",
        }
      : {
          severity,
          riskDescription: "Pregnancy/breastfeeding precaution: verify medication safety before use.",
          clinicalRecommendation: "Consult your physician before taking any dose.",
        };
  }

  return lang === "AR"
    ? {
        severity,
        riskDescription: "تنبيه دوائي مرتبط بالملف الطبي أو الأدوية الحالية.",
        clinicalRecommendation: "يرجى التأكد مع الطبيب أو الصيدلي قبل التناول.",
      }
    : {
        severity,
        riskDescription: "Pharmacological precaution linked to your medical profile or active treatments.",
        clinicalRecommendation: "Confirm with your doctor or pharmacist before taking.",
      };
}

function inferScheduleFromPosology(
  posology: string,
  medText: string,
  form: string,
  lang: UiLanguage
): {
  timesPerDay: number;
  slots: DaySlot[];
  mealRelation: MealRelation;
  mealNote: string;
  doseLabel: string;
} {
  const hay = normalizeKey(medText);
  const rule = CLINICAL_SCHEDULE_RULES.find((r) =>
    r.keywords.some((kw) => hay.includes(normalizeKey(kw)))
  );
  const p = posology.toLowerCase();

  let mealRelation: MealRelation = rule?.mealRelation || "anytime";
  let mealNote = rule?.mealNote[lang] || MEAL_DEFAULT_NOTES[mealRelation][lang];

  if (/à jeun|jeun/.test(p)) {
    mealRelation = "empty_stomach";
    mealNote = MEAL_DEFAULT_NOTES.empty_stomach[lang];
  } else if (/avant le repas|avant repas|avant petit/.test(p)) {
    mealRelation = "before_meal";
    mealNote = MEAL_DEFAULT_NOTES.before_meal[lang];
  } else if (/au milieu|au repas|pendant le repas|avec repas|en mangeant/.test(p)) {
    mealRelation = "with_meal";
    mealNote = MEAL_DEFAULT_NOTES.with_meal[lang];
  } else if (/apr[èe]s le repas|apr[èe]s repas|en fin de repas/.test(p)) {
    mealRelation = "after_meal";
    mealNote = MEAL_DEFAULT_NOTES.after_meal[lang];
  }

  const detectedSlots = new Set<DaySlot>();
  if (/matin/.test(p)) detectedSlots.add("matin");
  if (/midi/.test(p)) detectedSlots.add("midi");
  if (/soir/.test(p)) detectedSlots.add("soir");
  if (/coucher|nuit/.test(p)) detectedSlots.add("coucher");

  let slots: DaySlot[];
  if (detectedSlots.size > 0) {
    slots = (["matin", "midi", "soir", "coucher"] as DaySlot[]).filter((s) => detectedSlots.has(s));
  } else {
    const freqMatch = p.match(/(?:max(?:imum)?\s*)?(\d)\s*(?:x|fois|\/j|prises?)/i);
    const freq = freqMatch
      ? Math.min(4, Math.max(1, parseInt(freqMatch[1], 10)))
      : rule?.timesPerDay || 1;
    if (freq === 1) slots = rule?.slots || ["matin"];
    else if (freq === 2) slots = ["matin", "soir"];
    else if (freq === 3) slots = ["matin", "midi", "soir"];
    else slots = ["matin", "midi", "soir", "coucher"];
  }

  const unitMatch = p.match(
    /\b(\d+\s*(?:comprim[ée]s?|cp|g[ée]lules?|sachets?|cuill[èe]res?|gouttes?|doses?))\b/i
  );
  const doseLabel = unitMatch
    ? localizeDoseUnit(unitMatch[1], form, lang)
    : rule?.defaultDose[lang] || localizeDoseUnit(undefined, form, lang);

  return {
    timesPerDay: slots.length,
    slots,
    mealRelation,
    mealNote,
    doseLabel,
  };
}

interface RawCandidate {
  medKey: string;
  commercialName: string;
  dci: string;
  dosage: string;
  form: string;
  posology: string;
  duration?: string;
  sourceType: "ordonnance" | "dwak" | "profil";
  sourceDetail: string;
}

/**
 * Construit de manière réactive le plan quotidien de prises (divisé par moment et repas)
 * et localisé dynamiquement selon la langue active (`FR`, `AR`, `EN`).
 */
export function buildSmartDailyPlan(params: {
  profile: PatientDbProfile;
  ordonnanceHistory: SavedOrdonnanceEntry[];
  dwakHistory: SavedDwakEntry[];
  activeOrdonnanceState?: SharedState | null;
  activeDwakState?: SharedState | null;
  lang?: UiLanguage;
}): SmartDailyPlan {
  const {
    profile,
    ordonnanceHistory,
    dwakHistory,
    activeOrdonnanceState,
    activeDwakState,
    lang = "FR",
  } = params;
  const byKey = new Map<
    string,
    RawCandidate & { sourceTypes: Set<"ordonnance" | "dwak" | "profil">; sourceDetails: string[] }
  >();

  const registerCandidate = (cand: RawCandidate) => {
    const existing = byKey.get(cand.medKey);
    if (!existing) {
      byKey.set(cand.medKey, {
        ...cand,
        sourceTypes: new Set([cand.sourceType]),
        sourceDetails: [cand.sourceDetail],
      });
      return;
    }
    existing.sourceTypes.add(cand.sourceType);
    if (!existing.sourceDetails.includes(cand.sourceDetail)) {
      existing.sourceDetails.push(cand.sourceDetail);
    }
    const priority: Record<"ordonnance" | "dwak" | "profil", number> = {
      ordonnance: 3,
      dwak: 2,
      profil: 1,
    };
    if (priority[cand.sourceType] > priority[existing.sourceType]) {
      existing.sourceType = cand.sourceType;
      existing.commercialName = cand.commercialName;
      existing.dci = cand.dci || existing.dci;
      if (cand.dosage && !/dossier|record|ملف/i.test(cand.dosage)) {
        existing.dosage = cand.dosage;
      }
      existing.form = cand.form || existing.form;
      existing.posology = cand.posology || existing.posology;
      existing.duration = cand.duration || existing.duration;
    }
  };

  // 1. Ordonnances sauvegardées (+ ordonnance active si pas encore dedans)
  const ordEntries: SavedOrdonnanceEntry[] = [...ordonnanceHistory];
  if (
    activeOrdonnanceState?.ordonnanceData &&
    !ordEntries.some((o) => o.sessionId === activeOrdonnanceState.requestId)
  ) {
    ordEntries.unshift({
      sessionId: activeOrdonnanceState.requestId,
      importedAt: lang === "AR" ? "الجلسة الحالية" : lang === "EN" ? "Active session" : "Session active",
      ordonnance: activeOrdonnanceState.ordonnanceData,
      medications: activeOrdonnanceState.identifiedMedications,
      state: activeOrdonnanceState,
    });
  }

  for (const ord of ordEntries) {
    const srcWord = lang === "AR" ? "وصفة" : lang === "EN" ? "Prescription" : "Ordonnance";
    for (const m of ord.ordonnance.medications) {
      const key = normalizeKey(`${m.commercialName} ${m.dosage}`).split(" ").slice(0, 2).join(" ");
      if (!key) continue;
      registerCandidate({
        medKey: key,
        commercialName: m.commercialName,
        dci: m.dci,
        dosage: m.dosage,
        form: m.form,
        posology: m.posology,
        duration: m.duration,
        sourceType: "ordonnance",
        sourceDetail: `${srcWord} ${ord.ordonnance.doctorName} (${ord.importedAt})`,
      });
    }
  }

  // 2. Médicaments scannés dans Dwak IA
  const dwakEntries: SavedDwakEntry[] = [...dwakHistory];
  if (
    activeDwakState &&
    !activeDwakState.ordonnanceData &&
    activeDwakState.identifiedMedications.length > 0 &&
    !dwakEntries.some((d) => d.sessionId === activeDwakState.requestId)
  ) {
    dwakEntries.unshift({
      sessionId: activeDwakState.requestId,
      scannedAt: lang === "AR" ? "المسح الحالي" : lang === "EN" ? "Active scan" : "Scan actif",
      medications: activeDwakState.identifiedMedications,
      state: activeDwakState,
    });
  }

  for (const dwak of dwakEntries) {
    const srcWord = lang === "AR" ? "دواء الذكي" : lang === "EN" ? "Dwak AI" : "Dwak IA";
    for (const m of dwak.medications) {
      const key = normalizeKey(`${m.commercialName} ${m.dosage}`).split(" ").slice(0, 2).join(" ");
      if (!key) continue;
      registerCandidate({
        medKey: key,
        commercialName: m.commercialName,
        dci: m.dci,
        dosage: m.dosage,
        form: m.form,
        posology: m.detectedInstructions || "",
        sourceType: "dwak",
        sourceDetail: `${srcWord} (${dwak.scannedAt})`,
      });
    }
  }

  // 3. Traitements déclarés dans Profil Médical
  for (const raw of profile.currentMeds) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const parsed = parseProfileMedString(trimmed, lang);
    const key = normalizeKey(`${parsed.commercialName} ${parsed.dosage}`).split(" ").slice(0, 2).join(" ");
    if (!key) continue;
    registerCandidate({
      medKey: key,
      commercialName: parsed.commercialName,
      dci: parsed.dci,
      dosage: parsed.dosage,
      form:
        lang === "AR"
          ? "علاج من الملف الطبي"
          : lang === "EN"
          ? "Profile medication"
          : "Traitement du profil",
      posology: "",
      sourceType: "profil",
      sourceDetail:
        lang === "AR"
          ? "الملف الطبي (العلاجات الجارية)"
          : lang === "EN"
          ? "Medical Profile (Current meds)"
          : "Profil Médical (Traitements en cours)",
    });
  }

  const candidateList = Array.from(byKey.values());
  const medItems: MedicationItem[] = candidateList.map((c, idx) => ({
    id: `plan-med-${idx}`,
    commercialName: c.commercialName,
    dci: c.dci,
    dosage: c.dosage,
    form: c.form,
    detectedInstructions: c.posology,
    confidenceScore: 0.95,
  }));

  const derivedAllergies = profile.conditions.filter((c) => /allergi|pénicilline|penicilline|sulfamide/i.test(c));
  const allAllergies = Array.from(new Set([...(profile.allergies || []), ...derivedAllergies]));

  const alerts = PharmacologyAgent.evaluateRisks(medItems, [], {
    bloodType: profile.bloodType,
    emergencyContact: profile.emergencyContact,
    weight: profile.weight,
    height: profile.height,
    allergies: allAllergies,
    chronicConditions: profile.conditions,
    currentTreatments: profile.currentMeds,
  });

  // Alertes spécifiques profil médical traduites
  const profileWarnings: string[] = [];
  if (/modérée|sévère/i.test(profile.renalFunction)) {
    profileWarnings.push(
      lang === "AR"
        ? `وظائف الكلي (${profile.renalFunction}) : انتبه لمضادات الالتهاب وضرورة تعديل الجرعات طبياً.`
        : lang === "EN"
        ? `Renal function (${profile.renalFunction}): caution with NSAIDs and dose adjustments required.`
        : `Fonction rénale (${profile.renalFunction}) : attention aux AINS et ajustements posologiques requis.`
    );
  }
  if (/perturbée/i.test(profile.hepaticFunction)) {
    profileWarnings.push(
      lang === "AR"
        ? "اضطراب وظائف الكبد : يجب تقليل الباراسيتامول واستشارة الطبيب."
        : lang === "EN"
        ? "Impaired liver function: limit paracetamol/acetaminophen and consult your doctor."
        : "Fonction hépatique perturbée : limiter le paracétamol et demander avis médical."
    );
  }
  if (profile.pregnancyStatus) {
    profileWarnings.push(
      lang === "AR"
        ? "حالة حمل أو رضاعة مسجلة : يجب تأكيد الطبيب قبل تناول أي جرعة."
        : lang === "EN"
        ? "Pregnancy / breastfeeding declared: strict medical confirmation required before any dose."
        : "Grossesse / Allaitement déclaré(e) : validation médicale stricte avant chaque prise."
    );
  }

  const slotsByMoment: Record<DaySlot, DailyDoseEntry[]> = {
    matin: [],
    midi: [],
    soir: [],
    coucher: [],
  };

  const medications: PlannedMedicationSummary[] = candidateList.map((cand) => {
    const schedule = inferScheduleFromPosology(
      cand.posology,
      `${cand.commercialName} ${cand.dci}`,
      cand.form,
      lang
    );

    const candTokens = normalizeKey(`${cand.commercialName} ${cand.dci}`);
    const medAlerts = alerts.filter((a) => {
      const s1 = normalizeKey(a.substance1);
      const s2 = normalizeKey(a.substance2 || "");
      return (
        candTokens.includes(s1) ||
        s1.includes(normalizeKey(cand.commercialName)) ||
        (s2 && (candTokens.includes(s2) || s2.includes(normalizeKey(cand.commercialName))))
      );
    });

    const highestSeverity: "Faible" | "Modérée" | "Majeure" | undefined = medAlerts.some(
      (a) => a.severity === "Majeure"
    )
      ? "Majeure"
      : medAlerts.some((a) => a.severity === "Modérée")
      ? "Modérée"
      : medAlerts.length > 0
      ? "Faible"
      : undefined;

    const contraindicated = highestSeverity === "Majeure";
    const sourceTypes = Array.from(cand.sourceTypes);
    const localizedAlerts = medAlerts.map((a) =>
      localizeAlert(
        {
          severity: a.severity,
          riskDescription: a.riskDescription,
          clinicalRecommendation: a.clinicalRecommendation,
        },
        lang
      )
    );

    const medSlots: DailyDoseEntry[] = schedule.slots.map((slot) => {
      const entry: DailyDoseEntry = {
        id: `${cand.medKey}__${slot}`,
        medKey: cand.medKey,
        commercialName: cand.commercialName,
        dci: cand.dci,
        dosage: cand.dosage,
        form: cand.form,
        slot,
        time: SLOT_DEFAULT_TIME[slot][schedule.mealRelation],
        doseLabel: schedule.doseLabel,
        mealRelation: schedule.mealRelation,
        mealNote: schedule.mealNote,
        contraindicated,
        cautionMessage: localizedAlerts[0]?.riskDescription,
        sourceTypes,
      };
      slotsByMoment[slot].push(entry);
      return entry;
    });

    const freqSuffix = lang === "AR" ? "مرات/يوم" : lang === "EN" ? "x/day" : "x/j";
    const localizedRawPosology =
      lang === "FR" && cand.posology
        ? cand.posology
        : `${schedule.doseLabel} (${schedule.timesPerDay} ${freqSuffix} — ${schedule.mealNote})`;

    return {
      medKey: cand.medKey,
      commercialName: cand.commercialName,
      dci: cand.dci,
      dosage: cand.dosage,
      form: cand.form,
      timesPerDay: schedule.timesPerDay,
      doseLabel: schedule.doseLabel,
      mealRelation: schedule.mealRelation,
      mealNote: schedule.mealNote,
      durationLabel: cand.duration,
      rawPosology: localizedRawPosology,
      sourceTypes,
      sourceDetails: cand.sourceDetails,
      contraindicated,
      severity: highestSeverity,
      alerts: localizedAlerts,
      slots: medSlots,
    };
  });

  (["matin", "midi", "soir", "coucher"] as DaySlot[]).forEach((moment) => {
    slotsByMoment[moment].sort((a, b) => a.time.localeCompare(b.time));
  });

  const totalActiveDoses = Object.values(slotsByMoment)
    .flat()
    .filter((d) => !d.contraindicated).length;

  return {
    medications,
    slotsByMoment,
    totalActiveDoses,
    hasCriticalAlert: medications.some((m) => m.contraindicated),
    profileWarnings,
  };
}

const externalCache = new Map<string, ExternalDrugInfo>();

/**
 * Interroge OpenFDA pour récupérer des informations externes officielles (voie, administration,
 * mises en garde) et génère des liens vérifiables vers ANSM, Vidal et OpenFDA.
 */
export async function fetchExternalDrugInfo(
  commercialName: string,
  dci: string,
  forceRefresh = false
): Promise<ExternalDrugInfo> {
  const cacheKey = normalizeKey(`${commercialName} ${dci}`);
  if (!forceRefresh && externalCache.has(cacheKey)) {
    return externalCache.get(cacheKey)!;
  }

  const queryTerm = (dci || commercialName).split("/")[0].replace(/lysinate/i, "").trim();
  const encodedQuery = encodeURIComponent(queryTerm);
  const openFdaUrl = `https://api.fda.gov/drug/label.json?search=openfda.generic_name:${encodedQuery}+openfda.brand_name:${encodeURIComponent(
    commercialName.split(" ")[0]
  )}&limit=1`;
  const ansmUrl = `https://base-donnees-publique.medicaments.gouv.fr/index.php?txt=${encodedQuery}#result`;
  const vidalUrl = `https://www.vidal.fr/recherche.html?query=${encodedQuery}`;

  try {
    const res = await fetch(`https://api.fda.gov/drug/label.json?search=${encodedQuery}&limit=1`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const info: ExternalDrugInfo = { status: "not_found", openFdaUrl, ansmUrl, vidalUrl };
      externalCache.set(cacheKey, info);
      return info;
    }

    const data = (await res.json()) as {
      results?: Array<{
        openfda?: { generic_name?: string[]; route?: string[] };
        dosage_and_administration?: string[];
        warnings?: string[];
        boxed_warning?: string[];
      }>;
    };
    const first = data.results?.[0];
    if (!first) {
      const info: ExternalDrugInfo = { status: "not_found", openFdaUrl, ansmUrl, vidalUrl };
      externalCache.set(cacheKey, info);
      return info;
    }

    const adminRaw = first.dosage_and_administration?.[0] || "";
    const warnRaw = first.boxed_warning?.[0] || first.warnings?.[0] || "";
    const info: ExternalDrugInfo = {
      status: "loaded",
      genericName: first.openfda?.generic_name?.[0],
      route: first.openfda?.route?.[0],
      adminSummary: adminRaw ? `${adminRaw.slice(0, 220).trim()}...` : undefined,
      warningSummary: warnRaw ? `${warnRaw.slice(0, 220).trim()}...` : undefined,
      openFdaUrl,
      ansmUrl,
      vidalUrl,
    };
    externalCache.set(cacheKey, info);
    return info;
  } catch {
    return { status: "offline", openFdaUrl, ansmUrl, vidalUrl };
  }
}

/**
 * Demande à Claude une synthèse clinique personnalisée du plan de prise journalier
 * dans la langue active (`FR`, `AR`, `EN`).
 */
export async function generateAiScheduleAdvice(
  plan: SmartDailyPlan,
  profile: PatientDbProfile,
  lang: UiLanguage
): Promise<string> {
  if (plan.medications.length === 0) {
    return lang === "AR"
      ? "لا توجد أدوية نشطة للتخطيط حالياً."
      : lang === "EN"
      ? "No active medications to schedule at the moment."
      : "Aucun médicament actif à planifier pour le moment.";
  }

  const targetLang =
    lang === "AR"
      ? "arabe / darija marocaine claire (100% en lettres arabes sans phrases françaises)"
      : lang === "EN"
      ? "clear English (100% English)"
      : "français clair";

  const prompt = `Voici le plan de prise quotidien généré pour un patient :
Profil patient : âge=${profile.age || "?"}, fonction rénale=${profile.renalFunction}, fonction hépatique=${profile.hepaticFunction}, allergies=${JSON.stringify(profile.allergies)}, pathologies=${JSON.stringify(profile.conditions)}, grossesse=${profile.pregnancyStatus}.
Médicaments du plan : ${JSON.stringify(
    plan.medications.map((m) => ({
      nom: m.commercialName,
      dci: m.dci,
      dosage: m.dosage,
      prisesParJour: m.timesPerDay,
      momentRepas: m.mealNote,
      contreIndique: m.contraindicated,
      alertes: m.alerts.map((a) => a.riskDescription),
    }))
  )}

Rédige UNIQUEMENT en ${targetLang} un résumé court et pratique en 3 à 5 points :
1. Organisation idéale de la journée (avant vs pendant/après les repas, espacements).
2. Médicaments à éviter ou bloquer immédiatement en cas de contre-indication.
3. Conseil lié au profil (rein, foie, estomac, hydratation).`;

  return callClaude(
    [{ role: "user", content: prompt }],
    "Tu es un pharmacien clinicien bienveillant. Réponds strictement dans la langue demandée avec des conseils clairs et prudents sans modifier une prescription médicale.",
    "claude-sonnet-4-6",
    700
  );
}
