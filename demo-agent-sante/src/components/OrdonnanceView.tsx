import React, { useRef, useState } from "react";
import {
  FileText,
  Upload,
  Camera,
  Stethoscope,
  Calendar,
  User,
  Pill,
  AlertTriangle,
  ShieldCheck,
  Volume2,
  Languages,
  Loader2,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  MessageCircle,
  Eye,
  FlaskConical,
} from "lucide-react";
import { ExecutionTracePanel } from "./ExecutionTracePanel";
import type { AgentTraceStep, MedicationItem, OrdonnanceData, SharedState } from "../types/agentTypes";

interface OrdonnanceViewProps {
  onSelectOrdonnanceFiles: (files: FileList | null) => void;
  onRunSampleOrdonnance: () => void;
  onAskChatAboutOrdonnance: (ordonnance: OrdonnanceData) => void;
  isAnalyzing: boolean;
  previewUrl: string | null;
  sharedState: SharedState | null;
  traces: AgentTraceStep[];
  tracePanelOpen: boolean;
  onToggleTracePanel: () => void;
  explanationLang: "darija" | "fr" | "en";
  onChangeExplanationLang: (lang: "darija" | "fr" | "en") => void;
  isDarijaSpeaking: boolean;
  onToggleSpeak: (text: string) => void;
  voiceMessage: string;
  onAddMedsToTracker: (meds: MedicationItem[]) => void;
  medsAddedToTracker: boolean;
  t: (text: string) => string;
}

export const OrdonnanceView: React.FC<OrdonnanceViewProps> = ({
  onSelectOrdonnanceFiles,
  onRunSampleOrdonnance,
  onAskChatAboutOrdonnance,
  isAnalyzing,
  previewUrl,
  sharedState,
  traces,
  tracePanelOpen,
  onToggleTracePanel,
  explanationLang,
  onChangeExplanationLang,
  isDarijaSpeaking,
  onToggleSpeak,
  voiceMessage,
  onAddMedsToTracker,
  medsAddedToTracker,
  t,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const ordonnance = sharedState?.ordonnanceData;

  const selectedOutput =
    sharedState?.multilingualOutput?.[explanationLang] ||
    sharedState?.multilingualOutput?.darija;

  const darijaAudioText =
    sharedState?.multilingualOutput?.darija?.instructions ||
    selectedOutput?.instructions ||
    "";

  const titleByLang = {
    darija: "شرح الوصفة بالدارجة المغربية (Agent de Génération)",
    fr: "Résumé de l'ordonnance en Français (Agent de Génération)",
    en: "Prescription summary in English (Generation Agent)",
  } as const;

  return (
    <div className="space-y-6">
      {/* En-tête du Service Ordonnance */}
      <section className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-6 backdrop-blur-xl shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
              {t("PILIER SANTÉ • ORDONNANCE PATIENT")}
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t("Lecture & Analyse d'Ordonnance Médicale")}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                "Importez une photo d'ordonnance : nos agents extraient le médecin, les médicaments, les dosages, les consignes et vérifient les interactions."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRunSampleOrdonnance}
              disabled={isAnalyzing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <FlaskConical size={15} className="text-amber-400" />
              <span>{t("Tester un exemple")}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isAnalyzing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {isAnalyzing ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
              <span>{isAnalyzing ? t("Analyse en cours...") : t("Importer une ordonnance")}</span>
            </button>
          </div>
        </div>

        {/* Zone d'upload directe */}
        <div
          onClick={() => !isAnalyzing && fileInputRef.current?.click()}
          className="mt-5 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-700/80 bg-slate-950/50 p-8 text-center transition hover:border-sky-500/60 hover:bg-slate-950/80"
        >
          {previewUrl ? (
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:text-left">
              <img
                src={previewUrl}
                alt="Aperçu de l'ordonnance"
                className="h-28 w-28 rounded-xl border border-slate-700 object-cover shadow-md"
              />
              <div>
                <p className="text-sm font-semibold text-white">{t("Ordonnance chargée")}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {t("Cliquez ici pour importer une autre photo d'ordonnance.")}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-500/20 bg-sky-500/10 text-sky-400">
                <FileText size={28} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-200">
                  {t("Déposez ou sélectionnez l'image de votre ordonnance")}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {t("Ordonnance imprimée ou manuscrite (JPEG, PNG) • Traitée par Vision & OCR + Identification + RAG + Pharmacologie")}
                </p>
              </div>
              <div className="mt-1 flex flex-wrap justify-center gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
                  <Upload size={12} className="text-sky-400" /> {t("Extraction Médecin & Date")}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
                  <Pill size={12} className="text-emerald-400" /> {t("Médicaments & Posologie")}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-3 py-1">
                  <ShieldCheck size={12} className="text-violet-400" /> {t("Vérification Interactions")}
                </span>
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onSelectOrdonnanceFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      {/* Loader d'analyse en cours */}
      {isAnalyzing && (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-sky-500/30 bg-sky-950/30 p-6 text-sky-300 animate-pulse">
          <Loader2 size={22} className="animate-spin text-sky-400" />
          <span className="text-sm font-bold">
            {t("Orchestrateur & Agents en cours de lecture de l'ordonnance (Vision OCR ➔ Identification ➔ RAG ➔ Pharmacologie)...")}
          </span>
        </div>
      )}

      {/* Journal de traçabilité multi-agents */}
      <ExecutionTracePanel
        traces={traces}
        validationStatus={sharedState?.validation?.status}
        validationReasoning={sharedState?.validation?.reasoning}
        isOpen={tracePanelOpen}
        onToggle={onToggleTracePanel}
      />

      {/* Résultats extraits de l'ordonnance */}
      {ordonnance && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* 1. Informations Essentielles & Prescripteur */}
          <section className="rounded-3xl border border-sky-500/30 bg-slate-900/75 p-6 backdrop-blur-xl shadow-xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-sky-400">
                <Stethoscope size={18} />
                <span>{t("Informations extraites de l'ordonnance")}</span>
              </div>
              {sharedState?.requestId && (
                <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1 font-mono text-[11px] text-slate-400">
                  Session : {sharedState.requestId}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                  <Stethoscope size={13} className="text-sky-400" /> {t("Médecin prescripteur")}
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">{ordonnance.doctorName}</div>
                {ordonnance.doctorSpecialty && (
                  <div className="mt-0.5 text-xs text-sky-300">{ordonnance.doctorSpecialty}</div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                  <Sparkles size={13} className="text-cyan-400" /> {t("Établissement / Cabinet")}
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">
                  {ordonnance.establishment || t("Non spécifié")}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                  <Calendar size={13} className="text-emerald-400" /> {t("Date d'ordonnance")}
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">
                  {ordonnance.prescriptionDate || t("Non spécifiée")}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                  <User size={13} className="text-purple-400" /> {t("Patient")}
                </div>
                <div className="mt-1.5 text-sm font-bold text-white">
                  {ordonnance.patientName || t("Non spécifié")}
                </div>
              </div>
            </div>

            {/* Informations essentielles extraites */}
            {ordonnance.essentialInfo.length > 0 && (
              <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                  {t("Informations essentielles & consignes détectées")}
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {ordonnance.essentialInfo.map((info, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-400" />
                      <span>{info}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Actions rapides & inspection OCR brut */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
              {sharedState?.ocrRawText && (
                <button
                  type="button"
                  onClick={() => setShowRawOcr((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-sky-500/40 hover:text-white"
                >
                  <Eye size={14} className="text-sky-400" />
                  <span>
                    {showRawOcr ? t("Masquer le texte OCR brut") : t("Voir le texte OCR brut")}
                    {sharedState.ocrConfidence
                      ? ` (${Math.round(sharedState.ocrConfidence * 100)}%)`
                      : ""}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onAskChatAboutOrdonnance(ordonnance)}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/25"
              >
                <MessageCircle size={15} />
                <span>{t("Poser une question sur cette ordonnance")}</span>
              </button>
            </div>

            {showRawOcr && sharedState?.ocrRawText && (
              <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
                {sharedState.ocrRawText}
              </pre>
            )}
          </section>

          {/* 2. Liste des Médicaments de l'Ordonnance */}
          <section className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-6 backdrop-blur-xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-white">
                  <Pill size={18} className="text-emerald-400" />
                  <span>
                    {t("Médicaments prescrits")} ({ordonnance.medications.length})
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {t("Normalisés par l'Agent d'Identification (DCI, dosage, forme et posologie)")}
                </p>
              </div>

              {sharedState?.identifiedMedications && sharedState.identifiedMedications.length > 0 && (
                <button
                  type="button"
                  onClick={() => onAddMedsToTracker(sharedState.identifiedMedications)}
                  disabled={medsAddedToTracker}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-60"
                >
                  <PlusCircle size={15} />
                  <span>
                    {medsAddedToTracker
                      ? t("Ajoutés au suivi Dwak IA")
                      : t("Ajouter au suivi Dwak IA")}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ordonnance.medications.map((med, idx) => (
                <article
                  key={`${med.commercialName}-${idx}`}
                  className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 transition hover:border-emerald-500/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-base font-bold text-white">{med.commercialName}</h4>
                    <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      {med.dosage}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-emerald-400">
                    DCI : {med.dci}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {t("Forme :")} {med.form} • {t("Durée :")} {med.duration}
                  </p>
                  <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs text-slate-200">
                    <strong>{t("Posologie :")}</strong> {med.posology}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 3. Alertes Pharmacologiques & Sources RAG */}
          {sharedState?.pharmacologyAlerts && sharedState.pharmacologyAlerts.length > 0 && (
            <section className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-6 backdrop-blur-xl space-y-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-white">
                <AlertTriangle size={18} className="text-amber-400" />
                <span>{t("Vérification Pharmacologique & Interactions (Agent RAG + Pharmacologie)")}</span>
              </h3>

              <div className="space-y-3">
                {sharedState.pharmacologyAlerts.map((alert) => {
                  const styleBySeverity =
                    alert.severity === "Majeure"
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                      : alert.severity === "Modérée"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";

                  return (
                    <div key={alert.id} className={`rounded-2xl border p-4 ${styleBySeverity}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase">{alert.substance1}</span>
                        <span className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-bold">
                          {t("Gravité :")} {alert.severity}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed">{alert.riskDescription}</p>
                      <p className="mt-1 text-xs font-semibold">{alert.clinicalRecommendation}</p>
                      <p className="mt-2 font-mono text-[10px] opacity-80">
                        Source : {alert.sourceCitation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4. Restitution Multilingue & Audio (Agent de Génération + Agent Vocal) */}
          {sharedState?.multilingualOutput && selectedOutput && (
            <section className="rounded-2xl border border-violet-500/30 bg-violet-950/30 p-5 space-y-4">
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/20 pb-3"
                dir="ltr"
              >
                <h3 className="text-sm font-bold text-violet-300">{titleByLang[explanationLang]}</h3>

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
                      onClick={() => onChangeExplanationLang(option.id)}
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
                  {selectedOutput.summary && (
                    <p className="text-sm font-medium text-violet-200/90">{selectedOutput.summary}</p>
                  )}
                  <p className="text-lg font-semibold leading-relaxed text-white">
                    {selectedOutput.instructions}
                  </p>
                  {selectedOutput.risks && (
                    <p className="text-xs leading-relaxed text-amber-200/90">{selectedOutput.risks}</p>
                  )}
                  {selectedOutput.disclaimer && (
                    <p className="text-[11px] text-slate-400">⚠️ {selectedOutput.disclaimer}</p>
                  )}
                </div>

                {darijaAudioText && (
                  <div className="shrink-0" dir="ltr">
                    <button
                      type="button"
                      onClick={() => onToggleSpeak(darijaAudioText)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-3 font-bold text-white shadow-lg shadow-indigo-900/30 transition hover:brightness-110"
                    >
                      <Volume2 size={18} />{" "}
                      {isDarijaSpeaking
                        ? t("Arrêter la lecture")
                        : t("Écouter en Darija (Agent Vocal)")}
                    </button>
                    {voiceMessage && (
                      <p role="status" className="mt-2 max-w-64 text-xs text-amber-300">
                        {voiceMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
