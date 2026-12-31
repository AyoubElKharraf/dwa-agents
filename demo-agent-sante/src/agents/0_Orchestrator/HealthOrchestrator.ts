import type { MedicationItem, SharedState } from "../../types/agentTypes";
import { VisionOcrAgent } from "../1_VisionOcrAgent/VisionOcrAgent";
import { IdentificationAgent } from "../2_IdentificationAgent/IdentificationAgent";
import { RagAgent } from "../3_RagAgent/RagAgent";
import { PharmacologyAgent } from "../4_PharmacologyAgent/PharmacologyAgent";
import { ValidationAgent } from "../5_ValidationAgent/ValidationAgent";
import { GenerationAgent } from "../6_GenerationAgent/GenerationAgent";

/**
 * 🧭 AGENT ORCHESTRATEUR (COORDINATEUR CENTRAL)
 * Coordonne les 7 agents autonomes, maintient le SharedState et enregistre l'executionTrace.
 */
export class HealthOrchestrator {
  private state: SharedState;
  private onTraceUpdate?: (state: SharedState) => void;

  constructor(initialState: SharedState, onTraceUpdate?: (state: SharedState) => void) {
    this.state = initialState;
    this.onTraceUpdate = onTraceUpdate;
  }

  public getState(): SharedState {
    return this.state;
  }

  private addTrace(
    agent: SharedState["executionTrace"][0]["agent"],
    action: string,
    details?: string,
    status: SharedState["executionTrace"][0]["status"] = "success"
  ) {
    const timestamp = new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    this.state.executionTrace.push({ agent, timestamp, action, details, status });
    if (this.onTraceUpdate) {
      this.onTraceUpdate({ ...this.state });
    }
  }

  /**
   * Chaîne clinique partagée (RAG ➔ Pharmacologie ➔ Validation ➔ Génération ➔ Vocal)
   * réutilisée à la fois pour le scan de boîte et l'analyse d'ordonnance.
   */
  private async runClinicalEvaluationPipeline(meds: MedicationItem[]): Promise<void> {
    // 3. Agent RAG
    this.addTrace("Agent RAG", "Recherche documentaire médicale", "Interrogation monographies officielles ANSM/Vidal");
    const ragSources = await RagAgent.fetchOfficialEvidence(meds);
    this.state.ragSources = ragSources;
    this.addTrace("Agent RAG", "Sources officielles rattachées", `${ragSources.length} monographie(s) vérifiée(s)`);

    // 4. Agent Pharmacologique
    this.addTrace("Agent Pharmacologique", "Évaluation des risques & interactions", "Croisement avec le profil patient");
    const alerts = PharmacologyAgent.evaluateRisks(meds, ragSources, this.state.patientProfile);
    this.state.pharmacologyAlerts = alerts;
    const isCritical = alerts.some((a) => a.severity === "Majeure");
    this.addTrace(
      "Agent Pharmacologique",
      "Analyse de sécurité terminée",
      isCritical ? "⚠️ Contre-indication majeure identifiée !" : "Sécurité validée (Risque nul/faible)",
      isCritical ? "warning" : "success"
    );

    // 5. Agent de Validation
    this.addTrace("Agent de Validation", "Contrôle qualité & anti-hallucination", "Audit des sources et cohérence globale");
    const val = await ValidationAgent.validate(meds, ragSources, this.state.ocrConfidence);
    this.state.validation = val;
    this.addTrace(
      "Agent de Validation",
      `Verdict : ${val.status}`,
      val.reasoning,
      val.status === "VALIDATED" ? "success" : "error"
    );

    if (val.status === "REJECTED") {
      this.addTrace("Orchestrateur", "Arrêt d'urgence de sécurité", "Validation rejetée par le garde-fou", "error");
      return;
    }

    // 6. Agent de Génération
    this.addTrace("Agent de Génération", "Rédaction vulgarisée multilingue", "Génération Darija, Français et Anglais");
    const multiOutput = await GenerationAgent.generate(meds, alerts, ragSources);
    this.state.multilingualOutput = multiOutput;
    this.addTrace("Agent de Génération", "Génération multilingue terminée", "Traductions prêtes");

    // 7. Agent Vocal
    this.addTrace("Agent Vocal", "Préparation TTS en Darija marocaine", "Adaptation phonétique ar-MA");
    const textToSpeak = multiOutput.darija.instructions;
    this.state.audioOutput = {
      textToSpeak,
      lang: "ar-MA",
      audioGenerated: true,
    };
    this.addTrace("Agent Vocal", "Synthèse vocale prête", "Prêt pour l'écoute interactive");

    this.addTrace("Orchestrateur", "Pipeline terminé avec succès", "Restitution complète transmise à l'interface");
  }

  public async executePipeline(base64Images: string[]): Promise<SharedState> {
    this.state.rawImages = base64Images;
    this.addTrace(
      "Orchestrateur",
      "Initialisation de la requête (Scan Médicament)",
      `Session ID: ${this.state.requestId} • Images reçues : ${base64Images.length}`
    );

    try {
      // 1. Agent Vision & OCR (multi-images)
      this.addTrace("Agent Vision & OCR", "Analyse d'image & extraction optique", `Analyse de ${base64Images.length} image(s)`);
      const imagesToAnalyze = base64Images.length > 0 ? base64Images : [""];
      const ocrResults = await Promise.all(
        imagesToAnalyze.map((img) => VisionOcrAgent.analyzeImage(img, "medication"))
      );
      const validOcr = ocrResults
        .map((r, i) => ({ raw: r.rawText.trim(), index: i + 1, block: r.detectedBlocks[0] }))
        .filter((x) => x.raw.length > 0);

      this.state.ocrRawText = validOcr.map((x) => `[Image ${x.index}] ${x.raw}`).join("\n");
      const avgConfidence =
        ocrResults.reduce((sum, r) => sum + r.confidenceScore, 0) / ocrResults.length;
      this.state.ocrConfidence = avgConfidence;

      if (validOcr.length === 0) {
        const failureDetail = ocrResults[0]?.detectedBlocks?.[0] || "Extraction OCR impossible";
        this.addTrace("Agent Vision & OCR", "Échec extraction OCR", failureDetail, "error");
        this.state.identifiedMedications = [];
        this.state.validation = {
          status: "NEEDS_CLARIFICATION",
          reasoning: `${failureDetail}. Vérifiez la connexion à l'API Claude (/api/claude) ou reprenez une photo plus nette de la boîte.`,
          checks: {
            imageConsistency: false,
            ragEvidenceVerified: false,
            disclaimerPresent: true,
            dosageSafety: true,
          },
        };
        return this.state;
      }

      this.addTrace(
        "Agent Vision & OCR",
        "Extraction OCR terminée",
        `Score confiance : ${(avgConfidence * 100).toFixed(0)}%`
      );

      // 2. Agent d'Identification
      this.addTrace("Agent d'Identification", "Normalisation pharmaceutique", "Détection DCI, dosage et forme");
      const meds = await IdentificationAgent.identify(this.state.ocrRawText);
      this.state.identifiedMedications = meds;
      this.addTrace(
        "Agent d'Identification",
        `${meds.length} médicament(s) normalisé(s)`,
        meds.length > 0
          ? meds.map((m) => `${m.commercialName} (${m.dosage})`).join(" • ")
          : "Aucun médicament réel détecté sur le texte OCR",
        meds.length > 0 ? "success" : "warning"
      );

      if (meds.length === 0) {
        this.state.validation = {
          status: "NEEDS_CLARIFICATION",
          reasoning: "Aucun médicament reconnu sur cette photo. Prenez une photo plus nette montrant le nom et le dosage de la boîte.",
          checks: {
            imageConsistency: avgConfidence >= 0.5,
            ragEvidenceVerified: false,
            disclaimerPresent: true,
            dosageSafety: true,
          },
        };
        return this.state;
      }

      await this.runClinicalEvaluationPipeline(meds);
    } catch (err: unknown) {
      this.addTrace("Orchestrateur", "Erreur rencontrée", err instanceof Error ? err.message : "Erreur interne", "error");
    }

    return this.state;
  }

  /**
   * Pipeline spécialisé pour la lecture et l'analyse complète d'une ordonnance patient.
   */
  public async executeOrdonnancePipeline(
    base64Images: string[],
    mimeType: string = "image/jpeg"
  ): Promise<SharedState> {
    this.state.rawImages = base64Images;
    this.addTrace(
      "Orchestrateur",
      "Initialisation de l'analyse d'ordonnance",
      `Session ID: ${this.state.requestId} • Document reçu`
    );

    try {
      // 1. Agent Vision & OCR (mode ordonnance)
      this.addTrace("Agent Vision & OCR", "Lecture optique de l'ordonnance", "Extraction prescripteur, lignes et consignes");
      const ocrRes = await VisionOcrAgent.analyzeImage(base64Images[0] || "", "ordonnance", mimeType);
      this.state.ocrRawText = ocrRes.rawText;
      this.state.ocrConfidence = ocrRes.confidenceScore;
      this.addTrace(
        "Agent Vision & OCR",
        "Transcription de l'ordonnance terminée",
        `Score lisibilité : ${(ocrRes.confidenceScore * 100).toFixed(0)}%`
      );

      // 2. Agent d'Identification (structuration ordonnance complète)
      this.addTrace(
        "Agent d'Identification",
        "Structuration de l'ordonnance",
        "Extraction médecin, médicaments, dosages et informations essentielles"
      );
      const { ordonnance, medications } = await IdentificationAgent.identifyOrdonnance(this.state.ocrRawText);
      this.state.ordonnanceData = ordonnance;
      this.state.identifiedMedications = medications;
      this.addTrace(
        "Agent d'Identification",
        "Ordonnance structurée avec succès",
        `Prescripteur: ${ordonnance.doctorName} • ${medications.length} médicament(s) extrait(s)`
      );

      await this.runClinicalEvaluationPipeline(medsOrFallback(medications));
    } catch (err: unknown) {
      this.addTrace("Orchestrateur", "Erreur analyse ordonnance", err instanceof Error ? err.message : "Erreur interne", "error");
    }

    return this.state;
  }

  /**
   * Pipeline d'ordonnance à partir d'un texte transcrit (ex: exemple de démonstration).
   */
  public async executeOrdonnanceFromText(sampleOcrText: string): Promise<SharedState> {
    this.addTrace(
      "Orchestrateur",
      "Initialisation d'analyse d'ordonnance (Exemple)",
      `Session ID: ${this.state.requestId}`
    );

    try {
      this.addTrace("Agent Vision & OCR", "Réception du texte d'ordonnance", "Mode texte structuré");
      this.state.ocrRawText = sampleOcrText;
      this.state.ocrConfidence = 0.96;
      this.addTrace("Agent Vision & OCR", "Transcription prête", "Score lisibilité : 96%");

      this.addTrace(
        "Agent d'Identification",
        "Structuration de l'ordonnance",
        "Extraction médecin, médicaments, dosages et informations essentielles"
      );
      const { ordonnance, medications } = await IdentificationAgent.identifyOrdonnance(sampleOcrText);
      this.state.ordonnanceData = ordonnance;
      this.state.identifiedMedications = medications;
      this.addTrace(
        "Agent d'Identification",
        "Ordonnance structurée avec succès",
        `Prescripteur: ${ordonnance.doctorName} • ${medications.length} médicament(s) extrait(s)`
      );

      await this.runClinicalEvaluationPipeline(medsOrFallback(medications));
    } catch (err: unknown) {
      this.addTrace("Orchestrateur", "Erreur analyse ordonnance", err instanceof Error ? err.message : "Erreur interne", "error");
    }

    return this.state;
  }
}

function medsOrFallback(meds: MedicationItem[]): MedicationItem[] {
  return meds.length > 0
    ? meds
    : [
        {
          id: `med-fallback-${Date.now()}`,
          commercialName: "Prescription non détectée",
          dci: "À confirmer avec le pharmacien",
          dosage: "-",
          form: "-",
          confidenceScore: 0.4,
        },
      ];
}
