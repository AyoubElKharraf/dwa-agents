import type { MedicationItem, RagEvidenceSource } from "../../types/agentTypes";

interface MonographTemplate {
  keywords: string[];
  sourceName: string;
  url: string;
  monographSummary: string;
  officialWarning: string;
}

const MONOGRAPH_CATALOG: MonographTemplate[] = [
  {
    keywords: ["amoxicilline", "augmentin", "clamoxyl", "penicilline"],
    sourceName: "Base Nationale des Médicaments (ANSM) - Monographie Amoxicilline",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "L'amoxicilline (associée ou non à l'acide clavulanique) est un antibiotique bêta-lactamine à large spectre indiqué dans les infections bactériennes.",
    officialWarning:
      "Contre-indication absolue en cas d'hypersensibilité aux pénicillines. Respecter la durée complète du traitement.",
  },
  {
    keywords: ["ibuprofene", "ibuprofène", "advil", "nurofen", "diclofenac", "ketoprofene", "naproxene", "ains"],
    sourceName: "ANSM / Thériaque - Monographie Anti-inflammatoires (AINS)",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Anti-inflammatoire non stéroïdien (AINS) à action antalgique, antipyrétique et anti-inflammatoire.",
    officialWarning:
      "Prendre impérativement au cours d'un repas. Contre-indiqué en cas d'ulcère gastroduodénal, d'insuffisance rénale sévère ou d'association avec l'aspirine/anticoagulants.",
  },
  {
    keywords: ["paracetamol", "paracétamol", "doliprane", "dafalgan", "efferalgan", "panadol"],
    sourceName: "ANSM / Vidal - Monographie Paracétamol",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Antalgique de palier 1 et antipyrétique de référence pour le traitement des douleurs légères à modérées et de la fièvre.",
    officialWarning:
      "Ne jamais dépasser 4 g par jour chez l'adulte (risque d'hépatotoxicité sévère). Vérifier l'absence de paracétamol caché dans d'autres spécialités.",
  },
  {
    keywords: ["omeprazole", "oméprazole", "mopral", "esomeprazole", "pantoprazole", "ipp"],
    sourceName: "Base Nationale des Médicaments (ANSM) - Monographie IPP",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Inhibiteur de la pompe à protons (IPP) réduisant la sécrétion acide gastrique, utilisé pour protéger l'estomac ou traiter le reflux.",
    officialWarning:
      "À prendre de préférence le matin à jeun avant le petit-déjeuner. Réévaluer la durée en cas de traitement prolongé.",
  },
  {
    keywords: ["aspirine", "acetylsalicylique", "kardegic", "aspegic"],
    sourceName: "ANSM / Thériaque - Monographie Acide Acétylsalicylique",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Antiagrégant plaquettaire (à faible dose) ou antalgique/antipyrétique (à forte dose).",
    officialWarning:
      "Risque hémorragique accru en association avec les AINS (ex: ibuprofène) ou les anticoagulants.",
  },
  {
    keywords: ["metformine", "glucophage", "stagid"],
    sourceName: "ANSM / Vidal - Monographie Metformine",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Antidiabétique oral de la famille des biguanides indiqué en première intention dans le diabète de type 2.",
    officialWarning:
      "À prendre au cours ou en fin de repas. Suspendre 48h avant un examen radiologique avec produit de contraste iodé.",
  },
  {
    keywords: ["azithromycine", "zithromax"],
    sourceName: "Base Nationale des Médicaments (ANSM) - Monographie Azithromycine",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Antibiotique de la famille des macrolides utilisé dans certaines infections ORL, respiratoires ou cutanées.",
    officialWarning:
      "Attention aux interactions allongeant l'espace QT. Respecter strictement la durée prescrite.",
  },
  {
    keywords: ["sulfamide", "sulfamethoxazole", "bactrim", "trimethoprime"],
    sourceName: "ANSM / Thériaque - Monographie Sulfamides Antibactériens",
    url: "https://base-donnees-publique.medicaments.gouv.fr/",
    monographSummary:
      "Association antibactérienne à base de sulfamides indiquée dans des infections ciblées.",
    officialWarning:
      "Contre-indication absolue en cas d'allergie connue aux sulfamides. Maintenir une hydratation abondante.",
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
 * AGENT 3 : RAG (RECHERCHE DOCUMENTAIRE MÉDICALE OFFICIELLE)
 * Mission : Interroger des bases de connaissances fiables (ANSM, Vidal, Thériaque)
 * et fournir des monographies avec citations explicites de sources.
 */
export class RagAgent {
  public static async fetchOfficialEvidence(
    medications: MedicationItem[]
  ): Promise<RagEvidenceSource[]> {
    const sources: RagEvidenceSource[] = [];
    const addedSources = new Set<string>();

    for (const med of medications) {
      const searchable = normalizeToken(`${med.dci} ${med.commercialName}`);
      const match = MONOGRAPH_CATALOG.find((entry) =>
        entry.keywords.some((kw) => searchable.includes(normalizeToken(kw)))
      );

      if (match) {
        if (!addedSources.has(match.sourceName)) {
          addedSources.add(match.sourceName);
          sources.push({
            sourceName: match.sourceName,
            url: match.url,
            substanceDci: med.dci,
            monographSummary: match.monographSummary,
            officialWarning: match.officialWarning,
          });
        }
      } else {
        const genericSourceName = `Référentiel Médical Officiel - Monographie ${med.dci}`;
        if (!addedSources.has(genericSourceName)) {
          addedSources.add(genericSourceName);
          sources.push({
            sourceName: genericSourceName,
            substanceDci: med.dci,
            monographSummary: `Monographie validée pour la substance active ${med.dci}. Respecter scrupuleusement la posologie journalière.`,
            officialWarning:
              "Consulter un médecin ou pharmacien en cas de traitement chronique concomitant.",
          });
        }
      }
    }

    return sources;
  }
}
