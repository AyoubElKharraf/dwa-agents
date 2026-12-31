import { callClaude } from "../../services/claudeService";
import type {
  MedicationItem,
  PharmacologyAlert,
  MultilingualLangBlock,
  MultilingualOutput,
  RagEvidenceSource,
} from "../../types/agentTypes";

interface LocalizedFormInfo {
  darijaForm: string;
  darijaAction: string;
  frForm: string;
  frAction: string;
  enForm: string;
  enAction: string;
}

interface ClinicalScheduleKnowledge {
  keywords: string[];
  fr: { indication: string; schedule: string };
  darija: { indication: string; schedule: string };
  en: { indication: string; schedule: string };
}

const CLINICAL_KNOWLEDGE: ClinicalScheduleKnowledge[] = [
  {
    keywords: ["ibuprofene", "ibuprofène", "advil", "nurofen", "diclofenac", "ketoprofene", "naproxene", "ains"],
    fr: {
      indication: "anti-inflammatoire utilisé contre la douleur, la fièvre et les migraines",
      schedule:
        "Proposition indicative (selon monographie) : 1 prise toutes les 6 à 8 heures si besoin (maximum 3 fois par jour), impérativement pendant ou juste après un repas avec un grand verre d'eau pour protéger l'estomac.",
    },
    darija: {
      indication: "دوا مضاد للالتهاب كيتستعمل لتخفيف الألم والسخانة والصداع النصفي (الشقيقة)",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كتخاد حبة واحدة كل 6 حتى لـ 8 ساعات عند الحاجة (بحد أقصى 3 مرات فاليوم)، ومن الضروري يتخاد وسط الماكلة أو مباشرة من بعد الأكل مع كاس كبير ديال الما باش تحمي المعدة.",
    },
    en: {
      indication: "anti-inflammatory medication used for pain, fever, and migraine relief",
      schedule:
        "Indicative guidance (per monograph): typically 1 dose every 6 to 8 hours as needed (max 3 times per day), strictly taken during or right after a meal with a full glass of water to protect the stomach.",
    },
  },
  {
    keywords: ["paracetamol", "paracétamol", "doliprane", "dafalgan", "efferalgan", "panadol"],
    fr: {
      indication: "antalgique et antipyrétique contre les douleurs légères à modérées et la fièvre",
      schedule:
        "Proposition indicative (selon monographie) : 1 prise toutes les 6 heures si besoin (au moins 4 heures entre deux prises, max 3 à 4 fois/jour chez l'adulte), avant ou après les repas indifféremment.",
    },
    darija: {
      indication: "دوا مسكن للألم ومخفض للسخانة",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كتخاد جرعة واحدة كل 6 ساعات عند الحاجة (على الأقل 4 ساعات بين كل جرعة وجرعة، وبحد أقصى 3 حتى لـ 4 مرات فاليوم للكبار)، تقدر تاخدو قبل أو من بعد الماكلة.",
    },
    en: {
      indication: "pain reliever and fever reducer for mild to moderate pain and fever",
      schedule:
        "Indicative guidance (per monograph): typically 1 dose every 6 hours as needed (at least 4 hours apart, max 3 to 4 times per day in adults), may be taken before or after meals.",
    },
  },
  {
    keywords: ["amoxicilline", "augmentin", "clamoxyl", "penicilline"],
    fr: {
      indication: "antibiotique indiqué pour traiter les infections bactériennes",
      schedule:
        "Proposition indicative (selon monographie) : généralement 2 à 3 fois par jour à intervalles réguliers (toutes les 8 ou 12 heures), de préférence au début ou au cours d'un repas pour une meilleure tolérance digestive.",
    },
    darija: {
      indication: "مضاد حيوي كيتستعمل لعلاج الالتهابات والتعفنات البكتيرية",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كيتخاد 2 حتى لـ 3 مرات فاليوم بأوقات منتظمة (كل 8 أو 12 ساعة)، ومن الأفضل يتخاد فبداية الماكلة أو وسط الأكل باش ما يضرّش المعدة، مع إكمال مدة العلاج كاملة.",
    },
    en: {
      indication: "antibiotic used to treat bacterial infections",
      schedule:
        "Indicative guidance (per monograph): typically 2 to 3 times per day at regular intervals (every 8 or 12 hours), preferably at the start of or during a meal for better stomach tolerance. Complete the full course.",
    },
  },
  {
    keywords: ["aspirine", "acetylsalicylique", "acétylsalicylique", "kardegic", "aspegic"],
    fr: {
      indication: "antiagrégant plaquettaire (fluidifiant du sang à faible dose) ou antalgique",
      schedule:
        "Proposition indicative (selon monographie) : en protection cardiovasculaire (ex. 75 à 300 mg), généralement 1 fois par jour à heure fixe, au milieu ou juste après un repas ; pour la douleur/fièvre, jusqu'à 3 fois par jour après les repas.",
    },
    darija: {
      indication: "دوا كيجري الدم ويحمي القلب والشرايين (بجرعة خفيفة) أو كيخفف الألم",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : للوقاية وحماية القلب (بحال 75 حتى لـ 300 ملغ)، عادة كيتخاد مرة واحدة فاليوم فوقت ثابت وسط الماكلة أو مباشرة من بعد الأكل؛ وللألم حتى لـ 3 مرات فاليوم من بعد الأكل.",
    },
    en: {
      indication: "antiplatelet blood thinner (low-dose cardiovascular protection) or pain reliever",
      schedule:
        "Indicative guidance (per monograph): for cardiovascular protection (e.g., 75–300 mg), typically 1 time per day at a fixed time during or right after a meal; for pain/fever, up to 3 times per day after meals.",
    },
  },
  {
    keywords: ["omeprazole", "oméprazole", "mopral", "esomeprazole", "pantoprazole", "ipp"],
    fr: {
      indication: "protecteur gastrique réduisant l'acidité de l'estomac et le reflux",
      schedule:
        "Proposition indicative (selon monographie) : généralement 1 fois par jour, 30 minutes avant le petit-déjeuner (à jeun) avec un verre d'eau.",
    },
    darija: {
      indication: "دوا لحماية المعدة وتقليل الحموضة والحرقة",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كيتخاد مرة واحدة فاليوم، نص ساعة قبل الفطور (على الريق) مع كاس ديال الما.",
    },
    en: {
      indication: "stomach acid reducer (PPI) used to protect the stomach and treat acid reflux",
      schedule:
        "Indicative guidance (per monograph): typically 1 time per day, 30 minutes before breakfast on an empty stomach with a glass of water.",
    },
  },
  {
    keywords: ["metformine", "glucophage", "stagid"],
    fr: {
      indication: "antidiabétique oral utilisé pour réguler la glycémie (diabète de type 2)",
      schedule:
        "Proposition indicative (selon monographie) : généralement 2 à 3 fois par jour, impérativement au cours ou à la fin des repas pour limiter les troubles digestifs.",
    },
    darija: {
      indication: "دوا لتنظيم السكر فالدم لمرضى السكري من النوع الثاني",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كيتخاد 2 حتى لـ 3 مرات فاليوم، وضروري يتخاد وسط الماكلة أو فنهاية الأكل باش تتفادى آلام المعدة.",
    },
    en: {
      indication: "oral diabetes medication used to control blood sugar levels (type 2 diabetes)",
      schedule:
        "Indicative guidance (per monograph): typically 2 to 3 times per day, strictly during or at the end of meals to minimize digestive side effects.",
    },
  },
  {
    keywords: ["azithromycine", "zithromax"],
    fr: {
      indication: "antibiotique de la famille des macrolides pour certaines infections respiratoires ou ORL",
      schedule:
        "Proposition indicative (selon monographie) : généralement 1 fois par jour à heure fixe, avant ou après les repas.",
    },
    darija: {
      indication: "مضاد حيوي كيتستعمل فالتهابات الجهاز التنفسي والحلق والأذن",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كيتخاد مرة واحدة فاليوم فوقت محدد، قبل أو من بعد الماكلة.",
    },
    en: {
      indication: "macrolide antibiotic used for respiratory or ENT infections",
      schedule:
        "Indicative guidance (per monograph): typically 1 time per day at the same time each day, before or after meals.",
    },
  },
  {
    keywords: ["sulfamide", "sulfamethoxazole", "bactrim", "trimethoprime"],
    fr: {
      indication: "antibiotique utilisé pour traiter certaines infections bactériennes ciblées",
      schedule:
        "Proposition indicative (selon monographie) : généralement 2 fois par jour (matin et soir) pendant ou après un repas, en buvant beaucoup d'eau.",
    },
    darija: {
      indication: "مضاد حيوي كيتستعمل لعلاج بعض التعفنات البكتيرية",
      schedule:
        "اقتراح استرشادي (حسب المرجع الطبي) : عادة كيتخاد جوج مرات فاليوم (الصباح والليل) وسط أو من بعد الماكلة، مع شرب كمية كبيرة ديال الما.",
    },
    en: {
      indication: "antibiotic used to treat targeted bacterial infections",
      schedule:
        "Indicative guidance (per monograph): typically 2 times per day (morning and evening) during or after a meal, with plenty of water.",
    },
  },
];

function findClinicalKnowledge(med: MedicationItem | undefined): ClinicalScheduleKnowledge | undefined {
  if (!med) return undefined;
  const hay = `${med.commercialName} ${med.dci}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  return CLINICAL_KNOWLEDGE.find((item) => item.keywords.some((kw) => hay.includes(kw)));
}

/** Adapte le mode de prise et le nom de la forme galénique en Darija pure, Français et Anglais. */
function describeFormAction(form: string | undefined): LocalizedFormInfo {
  const f = (form || "").toLowerCase();
  if (/sachet|poudre|granul/.test(f)) {
    return {
      darijaForm: "أكياس (ساشي)",
      darijaAction: "ذوّب الساشي مزيان فكاس كبير ديال الما وشربو مباشرة.",
      frForm: "sachet pour solution buvable",
      frAction: "Dissoudre le contenu du sachet dans un grand verre d'eau et boire immédiatement.",
      enForm: "oral powder sachet",
      enAction: "Dissolve the sachet contents in a full glass of water and drink immediately.",
    };
  }
  if (/sirop|solution buvable|suspension/.test(f)) {
    return {
      darijaForm: "شراب (سيرو)",
      darijaAction: "عبر الجرعة ديال السيرو بالمعلقة أو الكاس المرفق.",
      frForm: "sirop / solution buvable",
      frAction: "Mesurer la dose exacte à l'aide du dispositif doseur fourni.",
      enForm: "oral syrup / suspension",
      enAction: "Measure the exact dose using the provided dosing spoon or cup.",
    };
  }
  if (/g[ée]lule|capsule/.test(f)) {
    return {
      darijaForm: "كبسولات (جيلول)",
      darijaAction: "بلّع الكبسولة كاملة مع كاس كبير ديال الما بلا ما تفتحها أو تهرسها.",
      frForm: "gélule",
      frAction: "Avaler la gélule entière avec un grand verre d'eau sans l'ouvrir.",
      enForm: "capsule",
      enAction: "Swallow the capsule whole with a full glass of water without opening it.",
    };
  }
  if (/cr[èe]me|pommade|gel|cutan/.test(f)) {
    return {
      darijaForm: "كريم / مرهم جلدي",
      darijaAction: "دهن طبقة رقيقة غير على البلاصة المصابة وخسل يديك مزيان من بعد.",
      frForm: "crème / pommade",
      frAction: "Appliquer en couche mince sur la zone concernée (usage externe uniquement).",
      enForm: "topical cream / ointment",
      enAction: "Apply a thin layer to the affected area (external use only) and wash hands.",
    };
  }
  if (/collyre|goutte/.test(f)) {
    return {
      darijaForm: "قطرات",
      darijaAction: "ستعمل عدد القطرات المحدد وبلا ما تقيس الرأس ديال القريعة.",
      frForm: "gouttes / collyre",
      frAction: "Instiller le nombre de gouttes prescrit en respectant les règles d'hygiène.",
      enForm: "drops",
      enAction: "Instill the prescribed number of drops while keeping the dropper tip clean.",
    };
  }
  if (/effervescent/.test(f)) {
    return {
      darijaForm: "أقراص فوّارة",
      darijaAction: "خلّي القرص يذوب كامل فكاس ديال الما قبل ما تشربو.",
      frForm: "comprimé effervescent",
      frAction: "Laisser le comprimé effervescent se dissoudre complètement dans un verre d'eau avant de boire.",
      enForm: "effervescent tablet",
      enAction: "Let the effervescent tablet dissolve completely in a glass of water before drinking.",
    };
  }
  if (/comprim[ée]/.test(f)) {
    return {
      darijaForm: "أقراص (حبوب)",
      darijaAction: "بلّع الحبة كاملة مع كاس كبير ديال الما.",
      frForm: form || "comprimé",
      frAction: "Avaler le comprimé avec un grand verre d'eau sans croquer.",
      enForm: "tablet",
      enAction: "Swallow the tablet whole with a full glass of water.",
    };
  }
  return {
    darijaForm: "دواء",
    darijaAction: "استعمل الدوا حسب الجرعة والطريقة الموضحة فالوصفة.",
    frForm: form || "médicament",
    frAction: "Suivre attentivement les modalités de prise de la notice ou de l'ordonnance.",
    enForm: "medication",
    enAction: "Follow the administration instructions on the package insert or prescription.",
  };
}

/** Traduit les alertes pharmacologiques connues en Darija pure, Français et Anglais. */
function translateAlerts(
  medAlerts: PharmacologyAlert[],
  ragMatch: RagEvidenceSource | undefined
): { fr: string; darija: string; en: string } {
  if (medAlerts.length === 0) {
    if (!ragMatch?.officialWarning) {
      return {
        fr: "Aucune interaction majeure détectée avec votre profil. En cas de doute, demandez conseil à votre pharmacien.",
        darija: "ما بان حتى تفاعل خطير مع الملف الطبي ديالك، ولكن ديما تأكد مع الطبيب أو الصيدلاني.",
        en: "No major interaction detected for your medical profile. Consult your pharmacist if unsure.",
      };
    }
    const w = ragMatch.officialWarning.toLowerCase();
    if (/repas|ulc[èe]re|aspirine|anticoagulant/.test(w)) {
      return {
        fr: ragMatch.officialWarning,
        darija: "تنبيه مهم : تجنّب تاخدو على معدة خاوية أو مع الأسبرين ومضادات التخثر بلا استشارة الطبيب.",
        en: "Important warning: avoid taking on an empty stomach or combining with aspirin/blood thinners without medical advice.",
      };
    }
    return {
      fr: ragMatch.officialWarning,
      darija: "تنبيه مهم : التزم بالجرعة المحددة واستشر الطبيب أو الصيدلاني إذا كان عندك مرض مزمن أو حساسية.",
      en: "Important warning: stick to the recommended dose and check with a doctor or pharmacist if you have chronic conditions.",
    };
  }

  const combined = medAlerts.map((a) => `${a.riskDescription} ${a.clinicalRecommendation}`).join(" | ").toLowerCase();
  const fr = medAlerts.map((a) => a.riskDescription).join(" • ");

  const darijaParts: string[] = [];
  const enParts: string[] = [];

  if (/allergi|anaphylact|p[ée]nicilline|sulfamide/.test(combined)) {
    darijaParts.push("تحذير خطير : عندك حساسية مسجلة تجاه هاد المادة، ما تاخدوش واتصل بالطبيب فوراً.");
    enParts.push("Critical warning: you have a declared allergy to this substance; do not take it and contact a doctor.");
  }
  if (/h[ée]morragi|anticoagulant|aspirine|cardioprotecteur/.test(combined)) {
    darijaParts.push("تحذير مهم : خطر نزيف فالمعدة أو تفاعل مع الأسبرين ومضادات التخثر، ما تجمعهمش بلا استشارة الطبيب.");
    enParts.push("Major warning: increased risk of stomach bleeding and interaction with aspirin or blood thinners.");
  }
  if (/irritation gastrique/.test(combined)) {
    darijaParts.push("تنبيه للمعدة : يقدر يسبب تهيّج أو حريق فالمعدة، من الضروري يتخاد مع الماكلة.");
    enParts.push("Stomach warning: may irritate the stomach lining; take with food and avoid combining with aspirin.");
  }
  if (/h[ée]patotoxicit|surdosage|parac[ée]tamol/.test(combined)) {
    darijaParts.push("تنبيه للكبد : ما تفوتش الجرعة اليومية القصوى باش تحافظ على سلامة الكبد.");
    enParts.push("Liver warning: do not exceed the maximum daily dose to avoid liver toxicity.");
  }
  if (/r[ée]nal|hyperkali[ée]mie/.test(combined)) {
    darijaParts.push("تنبيه للكلي : خاص استشارة الطبيب قبل الاستعمال بسبب وظائف الكلي أو أدوية الضغط.");
    enParts.push("Kidney warning: medical supervision required due to renal function or blood pressure therapy risk.");
  }
  if (/s[ée]dation|respiratoire/.test(combined)) {
    darijaParts.push("تحذير خطير : يقدر يسبب نعاس قوي وصعوبة فالتنفس إذا تخلط مع مهدئات أخرى.");
    enParts.push("Critical warning: risk of severe drowsiness and respiratory depression with sedatives.");
  }
  if (/grossesse|t[ée]ratog[èe]ne/.test(combined)) {
    darijaParts.push("تحذير للحمل والرضاعة : خاص رأي الطبيب قبل أخذ هاد الدوا.");
    enParts.push("Pregnancy/breastfeeding warning: consult your doctor before taking this medication.");
  }

  return {
    fr,
    darija:
      darijaParts.join(" ") ||
      "تحذير طبي : كاين تفاعل أو احتياط مرتبط بالملف الطبي ديالك، استشر الطبيب أو الصيدلاني قبل الاستعمال.",
    en:
      enParts.join(" ") ||
      "Medical warning: a potential interaction or precaution was detected for your profile. Consult a doctor or pharmacist.",
  };
}

function buildMedicationFallback(
  med: MedicationItem | undefined,
  medAlerts: PharmacologyAlert[],
  ragMatch: RagEvidenceSource | undefined
): {
  fr: MultilingualLangBlock;
  darija: MultilingualLangBlock;
  en: MultilingualLangBlock;
} {
  const name = med?.commercialName || "Traitement";
  const dci = med?.dci ? ` (${med.dci})` : "";
  const dosage = med?.dosage ? ` ${med.dosage}` : "";
  const formInfo = describeFormAction(med?.form);
  const knowledge = findClinicalKnowledge(med);
  const risks = translateAlerts(medAlerts, ragMatch);

  const frSchedule = knowledge?.fr.schedule
    ? knowledge.fr.schedule
    : "Proposition indicative : confirmez le nombre de prises par jour et le moment par rapport aux repas (avant ou après) avec votre médecin ou pharmacien.";
  const darijaSchedule = knowledge?.darija.schedule
    ? knowledge.darija.schedule
    : "اقتراح استرشادي : عافاك تأكد مع الطبيب أو الصيدلاني من عدد المرات فاليوم وواش يتخاد قبل أو من بعد الماكلة.";
  const enSchedule = knowledge?.en.schedule
    ? knowledge.en.schedule
    : "Indicative guidance: please confirm the exact number of daily doses and meal timing (before or after food) with your doctor or pharmacist.";

  return {
    fr: {
      summary: `${name}${dci}${dosage} (${formInfo.frForm})${
        knowledge?.fr.indication ? ` — ${knowledge.fr.indication}.` : "."
      }`,
      instructions: `${formInfo.frAction} ${frSchedule}`,
      risks: risks.fr,
      disclaimer: "Ce système ne remplace pas l'avis de votre médecin ou pharmacien.",
    },
    darija: {
      summary: `هاد الدوا هو ${name}${dosage} (${formInfo.darijaForm})${
        knowledge?.darija.indication ? `، ${knowledge.darija.indication}.` : "."
      }`,
      instructions: `${formInfo.darijaAction} ${darijaSchedule}`,
      risks: risks.darija,
      disclaimer: "هاد المساعدة ما كتعوضش استشارة الطبيب أو الصيدلاني ديالك.",
    },
    en: {
      summary: `${name}${dci}${dosage} (${formInfo.enForm})${
        knowledge?.en.indication ? ` — ${knowledge.en.indication}.` : "."
      }`,
      instructions: `${formInfo.enAction} ${enSchedule}`,
      risks: risks.en,
      disclaimer: "This system does not replace professional medical advice from a doctor or pharmacist.",
    },
  };
}

/**
 * AGENT 6 : GÉNÉRATION MULTILINGUE (DARIJA / FRANÇAIS / ANGLAIS)
 * Mission : Produire des explications 100% pures dans chaque langue, claires et adaptées à chaque médicament,
 * incluant une proposition indicative de fréquence par jour et de prise avant/pendant/après repas.
 */
export class GenerationAgent {
  public static async generate(
    medications: MedicationItem[],
    alerts: PharmacologyAlert[],
    ragSources: RagEvidenceSource[] = []
  ): Promise<MultilingualOutput> {
    const fallbackPerMed: Record<
      string,
      { fr: MultilingualLangBlock; darija: MultilingualLangBlock; en: MultilingualLangBlock }
    > = {};

    for (const med of medications) {
      const medAlerts = alerts.filter(
        (a) =>
          a.substance1.toLowerCase().includes(med.dci.toLowerCase()) ||
          a.substance1.toLowerCase().includes(med.commercialName.toLowerCase()) ||
          (a.substance2 &&
            (a.substance2.toLowerCase().includes(med.dci.toLowerCase()) ||
              a.substance2.toLowerCase().includes(med.commercialName.toLowerCase())))
      );
      const ragMatch = ragSources.find(
        (r) =>
          r.substanceDci.toLowerCase().includes(med.dci.toLowerCase()) ||
          med.dci.toLowerCase().includes(r.substanceDci.toLowerCase())
      );
      fallbackPerMed[med.id] = buildMedicationFallback(med, medAlerts, ragMatch);
    }

    const primaryFallback =
      fallbackPerMed[medications[0]?.id] || buildMedicationFallback(medications[0], alerts, ragSources[0]);

    if (medications.length === 0) {
      return { ...primaryFallback, perMedication: fallbackPerMed };
    }

    const prompt = `Tu es l'Agent de Génération Médicale Multilingue de MarocPulse Santé.
Médicaments analysés : ${JSON.stringify(medications)}
Sources RAG / monographies : ${JSON.stringify(ragSources)}
Alertes pharmacologiques : ${JSON.stringify(alerts)}

RÈGLES IMPÉRATIVES :
1. PURETÉ DES LANGUES :
   - Dans "darija" : 100% Darija marocaine authentique et naturelle écrite en alphabet arabe. INTERDICTION STRICTE d'insérer des phrases ou mots français (pas de "comprimé pelliculé", pas de "Voie orale", pas d'alertes en français : traduis TOUT — forme galénique, indication, posologie et risques — en Darija claire ! Seul le nom commercial peut rester lisible).
   - Dans "fr" : 100% français médical clair, soigné et rassurant.
   - Dans "en" : 100% natural, clear English (translate any French warnings/risks into English!).
2. POSOLOGIE & REPAS PROPOSÉE :
   - Pour chaque médicament, adapte le texte à sa vraie forme galénique (comprimé, sachet à dissoudre, sirop, gélule, crème...) et son indication réelle.
   - Ajoute toujours clairement (d'après les données pharmacologiques connues pour cette molécule, en précisant que c'est une proposition indicative à confirmer avec le médecin/pharmacien) :
     * Le nombre de prises conseillé par jour (ex. 1 à 3 fois/jour),
     * Le moment par rapport aux repas (avant le repas / à jeun / pendant ou juste après le repas / indifférent).
3. FORMAT : Remplis "perMedication" pour chaque "id" exact de médicament (${medications.map((m) => m.id).join(", ")}).

Réponds UNIQUEMENT en JSON valide sans texte ni balises markdown :
{
  "perMedication": {
    "<med.id>": {
      "fr": { "summary": "...", "instructions": "...", "risks": "...", "disclaimer": "Ce système ne remplace pas l'avis de votre médecin ou pharmacien." },
      "darija": { "summary": "...", "instructions": "...", "risks": "...", "disclaimer": "هاد المساعدة ما كتعوضش استشارة الطبيب أو الصيدلاني ديالك." },
      "en": { "summary": "...", "instructions": "...", "risks": "...", "disclaimer": "This system does not replace professional medical advice from a doctor or pharmacist." }
    }
  }
}`;

    try {
      const text = await callClaude(
        [{ role: "user", content: prompt }],
        "Tu es un assistant médical multilingue. Réponds uniquement avec du JSON valide, sans texte ni balises markdown autour.",
        "claude-sonnet-4-6",
        3000
      );
      const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned) as Partial<MultilingualOutput>;

      const mergedPerMed = { ...fallbackPerMed };
      if (parsed.perMedication && typeof parsed.perMedication === "object") {
        for (const med of medications) {
          const entry = parsed.perMedication[med.id];
          const fb = fallbackPerMed[med.id];
          if (entry && fb) {
            mergedPerMed[med.id] = {
              fr: entry.fr?.instructions ? { ...fb.fr, ...entry.fr } : fb.fr,
              darija: entry.darija?.instructions ? { ...fb.darija, ...entry.darija } : fb.darija,
              en: entry.en?.instructions ? { ...fb.en, ...entry.en } : fb.en,
            };
          }
        }
      }

      const firstId = medications[0].id;
      const primary = mergedPerMed[firstId] || primaryFallback;

      return {
        fr: parsed.fr?.instructions ? parsed.fr : primary.fr,
        darija: parsed.darija?.instructions ? parsed.darija : primary.darija,
        en: parsed.en?.instructions ? parsed.en : primary.en,
        perMedication: mergedPerMed,
      };
    } catch {
      return {
        ...primaryFallback,
        perMedication: fallbackPerMed,
      };
    }
  }
}
