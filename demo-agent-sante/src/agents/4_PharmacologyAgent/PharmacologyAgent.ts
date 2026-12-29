import type {
  MedicationItem,
  RagEvidenceSource,
  PharmacologyAlert,
  PatientMedicalProfile,
} from "../../types/agentTypes";

interface CrossInteractionRule {
  id: string;
  groupA: string[];
  groupB: string[];
  severity: "Majeure" | "Modérée";
  riskDescription: string;
  clinicalRecommendation: string;
  sourceCitation: string;
}

const CROSS_INTERACTION_RULES: CrossInteractionRule[] = [
  {
    id: "ains-aspirine",
    groupA: ["ibuprofene", "advil", "nurofen", "naproxene", "diclofenac", "ketoprofene", "ains"],
    groupB: ["aspirine", "acetylsalicylique", "kardegic", "aspegic", "anticoagulant", "warfarine", "rivaroxaban", "apixaban", "clopidogrel", "plavix"],
    severity: "Majeure",
    riskDescription:
      "Risque hémorragique digestif élevé et diminution de l'effet cardioprotecteur de l'aspirine.",
    clinicalRecommendation:
      "Ne pas associer AINS et aspirine/anticoagulant sans avis médical urgent. Privilégier le paracétamol si besoin.",
    sourceCitation: "ANSM - Thesaurus des Interactions Médicamenteuses (AINS + Antiagrégants)",
  },
  {
    id: "statines-antifongiques",
    groupA: ["atorvastatine", "simvastatine", "rosuvastatine", "pravastatine", "tahor", "crestor", "zocor"],
    groupB: ["fluconazole", "itraconazole", "ketoconazole", "triflucan"],
    severity: "Majeure",
    riskDescription:
      "Risque de toxicité musculaire sévère (rhabdomyolyse) et d'atteinte rénale.",
    clinicalRecommendation:
      "Association contre-indiquée sans surveillance médicale stricte. Consulter votre médecin.",
    sourceCitation: "ANSM - Interactions Statines / Antifongiques azolés",
  },
  {
    id: "iec-ains",
    groupA: ["lisinopril", "ramipril", "perindopril", "captopril", "enalapril", "coversyl", "triatec"],
    groupB: ["potassium", "ibuprofene", "naproxene", "diclofenac", "ketoprofene", "ains"],
    severity: "Majeure",
    riskDescription:
      "Risque d'insuffisance rénale aiguë et d'hyperkaliémie chez le patient traité pour hypertension.",
    clinicalRecommendation:
      "Éviter l'automédication par AINS sous traitement IEC. Demandez conseil au médecin ou pharmacien.",
    sourceCitation: "ANSM - Interactions IEC / AINS",
  },
  {
    id: "benzo-opioides",
    groupA: ["diazepam", "alprazolam", "lorazepam", "clonazepam", "xanax", "lexomil", "temesta"],
    groupB: ["codeine", "tramadol", "morphine", "oxycodone", "fentanyl", "dolzam"],
    severity: "Majeure",
    riskDescription:
      "Risque majeur de sédation profonde et de dépression respiratoire.",
    clinicalRecommendation:
      "Ne jamais associer sans surveillance médicale stricte. En cas de détresse respiratoire, appelez le 141.",
    sourceCitation: "ANSM - Interactions Benzodiazépines / Opioïdes",
  },
  {
    id: "antibiotiques-contraceptifs",
    groupA: ["amoxicilline", "ampicilline", "rifampicine", "tetracycline", "doxycycline"],
    groupB: ["pilule", "contraceptif", "oestrogene", "progestatif", "minidril", "trinordiol"],
    severity: "Modérée",
    riskDescription:
      "Possible diminution de l'efficacité de la contraception hormonale orale.",
    clinicalRecommendation:
      "Utiliser une protection contraceptive mécanique complémentaire pendant le traitement et les 7 jours suivants.",
    sourceCitation: "Vidal / ANSM - Précautions d'emploi Antibiotiques",
  },
];

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
}

/**
 * AGENT 4 : PHARMACOLOGIQUE (ÉVALUATION DES RISQUES & INTERACTIONS)
 * Mission : Évaluer la sécurité clinique en croisant les DCI identifiées entre elles,
 * avec les traitements en cours, les allergies et les pathologies chroniques du patient.
 */
export class PharmacologyAgent {
  public static evaluateRisks(
    medications: MedicationItem[],
    ragSources: RagEvidenceSource[],
    patientProfile: PatientMedicalProfile
  ): PharmacologyAlert[] {
    const alerts: PharmacologyAlert[] = [];
    const allergies = patientProfile.allergies.map(normalizeToken);
    const conditions = patientProfile.chronicConditions.map(normalizeToken);
    const currentTreatments = patientProfile.currentTreatments.map(normalizeToken);

    const allCombinedTokens = [
      ...medications.map((m) => normalizeToken(`${m.commercialName} ${m.dci}`)),
      ...currentTreatments,
    ];

    // 1. Contrôle individuel (allergies, pathologies chroniques, précautions AINS)
    for (const med of medications) {
      const medToken = normalizeToken(`${med.commercialName} ${med.dci}`);

      // Allergie pénicillines
      const isPenicillin = medToken.includes("amoxicilline") || medToken.includes("penicilline") || medToken.includes("augmentin");
      const hasPenicillinAllergy =
        allergies.some((a) => a.includes("penicilline") || a.includes("amoxicilline")) ||
        conditions.some((c) => c.includes("penicilline") || c.includes("amoxicilline"));

      if (isPenicillin && hasPenicillinAllergy) {
        alerts.push({
          id: `alert-${med.id}-penicillin`,
          substance1: med.dci,
          severity: "Majeure",
          riskDescription:
            "Contre-indication absolue : risque de choc anaphylactique suite à une allergie déclarée aux pénicillines.",
          clinicalRecommendation:
            "INTERDICTION FORMELLE DE PRENDRE CE MÉDICAMENT. Consultez immédiatement votre médecin pour substituer le traitement.",
          sourceCitation: "ANSM - Contre-indications absolues aux bêta-lactamines",
        });
        continue;
      }

      // Allergie sulfamides
      const isSulfamide = medToken.includes("sulfamide") || medToken.includes("bactrim") || medToken.includes("sulfamethoxazole");
      const hasSulfamideAllergy =
        allergies.some((a) => a.includes("sulfamide")) ||
        conditions.some((c) => c.includes("sulfamide"));

      if (isSulfamide && hasSulfamideAllergy) {
        alerts.push({
          id: `alert-${med.id}-sulfamide`,
          substance1: med.dci,
          severity: "Majeure",
          riskDescription:
            "Contre-indication absolue : allergie aux sulfamides déclarée dans votre dossier médical.",
          clinicalRecommendation:
            "Ne pas prendre ce traitement et prévenir immédiatement votre médecin ou pharmacien.",
          sourceCitation: "ANSM - Contre-indications aux sulfamides",
        });
        continue;
      }

      // AINS + Hypertension ou risque gastrique
      const isNsaid = ["ibuprofene", "diclofenac", "ketoprofene", "naproxene", "advil", "nurofen"].some((k) =>
        medToken.includes(k)
      );
      if (isNsaid) {
        const hasHypertension = conditions.some((c) => c.includes("hypertension") || c.includes("tension"));
        alerts.push({
          id: `alert-${med.id}-nsaid`,
          substance1: med.dci,
          severity: "Modérée",
          riskDescription: hasHypertension
            ? "Les AINS peuvent augmenter la pression artérielle, irriter l'estomac et réduire l'efficacité des antihypertenseurs."
            : "Risque d'irritation gastrique et d'interaction avec d'autres anticoagulants ou aspirine.",
          clinicalRecommendation:
            "À prendre impérativement au cours d'un repas avec un grand verre d'eau, sur une durée minimale. Demandez confirmation à votre médecin en cas d'hypertension.",
          sourceCitation: "ANSM / Thériaque - Bon usage des AINS",
        });
        continue;
      }
    }

    // 2. Détection des interactions croisées (Ordonnance + Traitements en cours)
    for (const rule of CROSS_INTERACTION_RULES) {
      const matchA = allCombinedTokens.find((t) => rule.groupA.some((kw) => t.includes(kw)));
      const matchB = allCombinedTokens.find((t) => rule.groupB.some((kw) => t.includes(kw)));

      if (matchA && matchB) {
        // S'assurer qu'au moins un des deux appartient aux médicaments nouvellement scannés
        const involvesNewMed = medications.some((m) => {
          const mt = normalizeToken(`${m.commercialName} ${m.dci}`);
          return rule.groupA.some((kw) => mt.includes(kw)) || rule.groupB.some((kw) => mt.includes(kw));
        });

        if (involvesNewMed) {
          alerts.push({
            id: `alert-cross-${rule.id}`,
            substance1: rule.groupA[0].toUpperCase(),
            substance2: rule.groupB[0].toUpperCase(),
            severity: rule.severity,
            riskDescription: rule.riskDescription,
            clinicalRecommendation: rule.clinicalRecommendation,
            sourceCitation: rule.sourceCitation,
          });
        }
      }
    }

    // 3. Vérification de doublon moléculaire (Paracétamol & AINS) avec l'historique patient
    const newHasParacetamol = medications.some((m) => {
      const t = normalizeToken(`${m.commercialName} ${m.dci}`);
      return t.includes("paracetamol") || t.includes("doliprane") || t.includes("dafalgan");
    });
    const newParacetamolCount = medications.filter((m) => {
      const t = normalizeToken(`${m.commercialName} ${m.dci}`);
      return t.includes("paracetamol") || t.includes("doliprane") || t.includes("dafalgan");
    }).length;
    const existingHasParacetamol = currentTreatments.some(
      (t) => t.includes("paracetamol") || t.includes("doliprane") || t.includes("dafalgan")
    );

    if (newParacetamolCount > 1 || (newHasParacetamol && existingHasParacetamol)) {
      alerts.push({
        id: `alert-${Date.now()}-dup-paracetamol`,
        substance1: "Paracétamol (Doublon)",
        severity: "Modérée",
        riskDescription: existingHasParacetamol
          ? "Vous prenez déjà du paracétamol dans votre traitement enregistré (Ordonnance / Dwak IA). Ce nouvel ajout crée un risque de surdosage hépatique (> 4g/24h)."
          : "Plusieurs spécialités contenant du paracétamol ont été détectées. Risque de surdosage hépatique (> 4g/24h).",
        clinicalRecommendation:
          "Vérifiez auprès de votre médecin ou pharmacien afin de ne pas cumuler les doses de paracétamol.",
        sourceCitation: "ANSM - Bon usage du Paracétamol",
      });
    }

    const nsaidKeywords = ["ibuprofene", "advil", "nurofen", "naproxene", "diclofenac", "ketoprofene", "voltarène", "voltarene"];
    const newHasNsaid = medications.some((m) => {
      const t = normalizeToken(`${m.commercialName} ${m.dci}`);
      return nsaidKeywords.some((kw) => t.includes(kw));
    });
    const existingHasNsaid = currentTreatments.some((t) => nsaidKeywords.some((kw) => t.includes(kw)));
    if (newHasNsaid && existingHasNsaid) {
      alerts.push({
        id: `alert-${Date.now()}-dup-nsaid`,
        substance1: "AINS (Association / Doublon)",
        severity: "Majeure",
        riskDescription:
          "Un anti-inflammatoire non stéroïdien (AINS) existe déjà dans votre dossier actif. L'association de deux AINS augmente fortement le risque d'ulcère digestif et d'atteinte rénale.",
        clinicalRecommendation:
          "Ne pas cumuler deux AINS. Consultez immédiatement votre médecin ou pharmacien.",
        sourceCitation: "ANSM - Contre-indication d'association entre AINS",
      });
    }

    // 4. Si aucune alerte spécifique, retourner un avis de sécurité rassurant
    if (alerts.length === 0 && medications.length > 0) {
      alerts.push({
        id: `alert-${Date.now()}-safe`,
        substance1: medications.map((m) => m.dci).join(" + "),
        severity: "Faible",
        riskDescription: "Aucune interaction majeure ou contre-indication directe détectée avec votre profil actuel.",
        clinicalRecommendation: "Respectez strictement les posologies, les moments de prise et la durée du traitement.",
        sourceCitation: ragSources[0]?.sourceName || "Référentiel Médical National",
      });
    }

    return alerts;
  }
}
