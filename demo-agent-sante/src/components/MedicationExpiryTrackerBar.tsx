import React, { useEffect, useRef, useState } from "react";
import { Clock, Play, Pause, RotateCcw, Zap, Calendar, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import type { OrdonnanceData } from "../types/agentTypes";
import {
  computeExpiryStatus,
  formatCountdown,
  parseDurationDays,
  resolveMedicationExpiry,
  type MedicationNotification,
  type TrackedMedication,
} from "../services/medicationTrackerService";

interface MedicationExpiryTrackerBarProps {
  sessionId: string;
  medications: OrdonnanceData["medications"];
  onEmitNotification: (notif: MedicationNotification) => void;
}

type SpeedMode = 1 | 3600 | 86400;

export const MedicationExpiryTrackerBar: React.FC<MedicationExpiryTrackerBarProps> = ({
  sessionId,
  medications,
  onEmitNotification,
}) => {
  const { t } = useLanguage();
  const [tracked, setTracked] = useState<TrackedMedication[]>([]);
  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState<SpeedMode>(1);
  const [simulateApiOffline, setSimulateApiOffline] = useState(false);
  const emitRef = useRef(onEmitNotification);
  useEffect(() => {
    emitRef.current = onEmitNotification;
  }, [onEmitNotification]);

  const storageKey = `marocpulse_tracker_${sessionId}`;

  // Initialisation ou restauration depuis localStorage
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved && !simulateApiOffline) {
          const parsed = JSON.parse(saved) as TrackedMedication[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (!cancelled) setTracked(parsed);
            return;
          }
        }
      } catch {
        // ignore storage read error
      }

      const items: TrackedMedication[] = await Promise.all(
        medications.map(async (m, idx) => {
          const durationDays = parseDurationDays(m.duration, m.commercialName);
          const totalSeconds = durationDays * 86400;
          const { expiryDate, expirySource } = await resolveMedicationExpiry(
            m.commercialName,
            m.dci,
            durationDays,
            undefined,
            simulateApiOffline
          );
          const expiryStatus = computeExpiryStatus(expiryDate, totalSeconds);
          return {
            id: `${sessionId}-med-${idx}`,
            name: m.commercialName,
            dci: m.dci,
            dosage: m.dosage,
            durationDays,
            totalSeconds,
            remainingSeconds: totalSeconds,
            expiryDate,
            expirySource,
            expiryStatus,
            alertedJ1: false,
            alertedDone: false,
            alertedExpiry: false,
          };
        })
      );

      if (cancelled) return;

      // Émettre alerte EXPIRATION immédiate si médicament expiré ou proche
      items.forEach((item) => {
        if (item.expiryStatus === "Expiré" || item.expiryStatus === "Expire bientôt") {
          item.alertedExpiry = true;
          emitRef.current({
            id: `notif-exp-${item.id}-${Date.now()}`,
            sessionId,
            medName: item.name,
            type: "EXPIRATION",
            message:
              item.expiryStatus === "Expiré"
                ? `Attention : ${item.name} est expiré (${item.expiryDate}). Ne pas consommer.`
                : `${item.name} expire bientôt (${item.expiryDate}).`,
            createdAt: new Date().toLocaleTimeString("fr-FR"),
            read: false,
          });
        }
      });

      setTracked(items);
      try {
        localStorage.setItem(storageKey, JSON.stringify(items));
      } catch {
        // ignore
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [sessionId, medications, storageKey, simulateApiOffline]);

  // Chrono temps réel + déclenchement des alertes J-1 et TERMINÉ
  useEffect(() => {
    if (!isRunning || tracked.length === 0) return;

    const timer = window.setInterval(() => {
      setTracked((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          if (item.remainingSeconds <= 0) return item;
          changed = true;
          const remaining = Math.max(0, item.remainingSeconds - speed);
          const nextStatus = computeExpiryStatus(item.expiryDate, remaining);
          const updated: TrackedMedication = {
            ...item,
            remainingSeconds: remaining,
            expiryStatus: nextStatus,
          };

          if (remaining > 0 && remaining <= 86400 && !updated.alertedJ1) {
            updated.alertedJ1 = true;
            emitRef.current({
              id: `notif-j1-${item.id}-${Date.now()}`,
              sessionId,
              medName: item.name,
              type: "J-1",
              message: `Il reste 1 jour avant la fin de ${item.name} (${item.dosage}).`,
              createdAt: new Date().toLocaleTimeString("fr-FR"),
              read: false,
            });
          }

          if (remaining === 0 && !updated.alertedDone) {
            updated.alertedDone = true;
            emitRef.current({
              id: `notif-done-${item.id}-${Date.now()}`,
              sessionId,
              medName: item.name,
              type: "TERMINÉ",
              message: `Traitement ${item.name} terminé — pensez au contrôle médical.`,
              createdAt: new Date().toLocaleTimeString("fr-FR"),
              read: false,
            });
          }

          return updated;
        });

        if (changed) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning, speed, tracked.length, sessionId, storageKey]);

  const handleReset = () => {
    setTracked((prev) => {
      const reset = prev.map((item) => ({
        ...item,
        remainingSeconds: item.totalSeconds,
        expiryStatus: computeExpiryStatus(item.expiryDate, item.totalSeconds),
        alertedJ1: false,
        alertedDone: false,
      }));
      try {
        localStorage.setItem(storageKey, JSON.stringify(reset));
      } catch {
        // ignore
      }
      return reset;
    });
    setIsRunning(true);
  };

  const handleSimulateJ1 = () => {
    setTracked((prev) => {
      const next = prev.map((item) => {
        if (item.remainingSeconds <= 0) return item;
        const remaining = Math.min(item.remainingSeconds, 86400);
        const updated: TrackedMedication = {
          ...item,
          remainingSeconds: remaining,
          expiryStatus: computeExpiryStatus(item.expiryDate, remaining),
        };
        if (!updated.alertedJ1) {
          updated.alertedJ1 = true;
          emitRef.current({
            id: `notif-j1-${item.id}-${Date.now()}`,
            sessionId,
            medName: item.name,
            type: "J-1",
            message: `Il reste 1 jour avant la fin de ${item.name} (${item.dosage}).`,
            createdAt: new Date().toLocaleTimeString("fr-FR"),
            read: false,
          });
        }
        return updated;
      });
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSimulateEnd = () => {
    setTracked((prev) => {
      const next = prev.map((item) => {
        const updated: TrackedMedication = {
          ...item,
          remainingSeconds: 0,
          expiryStatus: "Fin de traitement",
        };
        if (!updated.alertedDone) {
          updated.alertedDone = true;
          emitRef.current({
            id: `notif-done-${item.id}-${Date.now()}`,
            sessionId,
            medName: item.name,
            type: "TERMINÉ",
            message: `Traitement ${item.name} terminé — pensez au contrôle médical.`,
            createdAt: new Date().toLocaleTimeString("fr-FR"),
            read: false,
          });
        }
        return updated;
      });
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (tracked.length === 0) return null;

  return (
    <section className="rounded-2xl border border-cyan-500/30 bg-slate-900/75 p-5 space-y-4">
      {/* Header + Contrôles de simulation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-cyan-300">
            <Clock size={16} />
            {t("Suivi de Traitement & Dates d'Expiration (Temps Réel)")}
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {t("Chrono automatique par médicament • Alertes synchronisées à J-1 et en fin de traitement")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white transition"
          >
            {isRunning ? <Pause size={13} /> : <Play size={13} />}
            {isRunning ? "Pause" : "Play"}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition"
          >
            <RotateCcw size={13} /> Reset
          </button>

          {(
            [
              { val: 1, label: "1x" },
              { val: 3600, label: "1h/s" },
              { val: 86400, label: "1j/s" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => setSpeed(opt.val)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                speed === opt.val
                  ? "bg-cyan-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleSimulateJ1}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-2.5 py-1.5 text-xs font-bold text-amber-300 transition"
          >
            <Zap size={13} /> Simuler J-1
          </button>

          <button
            type="button"
            onClick={handleSimulateEnd}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 px-2.5 py-1.5 text-xs font-bold text-emerald-300 transition"
          >
            <CheckCircle2 size={13} /> Simuler Fin
          </button>

          <button
            type="button"
            onClick={() => setSimulateApiOffline((v) => !v)}
            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition ${
              simulateApiOffline
                ? "bg-rose-500/20 border-rose-500/40 text-rose-300"
                : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
            }`}
            title="Simuler une coupure API pour tester le fallback déterministe"
          >
            {simulateApiOffline ? "API coupée (Fallback)" : "API OK"}
          </button>
        </div>
      </div>

      {/* Liste des médicaments suivis */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tracked.map((item) => {
          const pct = item.totalSeconds > 0
            ? Math.round(((item.totalSeconds - item.remainingSeconds) / item.totalSeconds) * 100)
            : 100;
          const daysLeft = Math.ceil(item.remainingSeconds / 86400);

          const statusBadgeClass =
            item.expiryStatus === "Expiré"
              ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
              : item.expiryStatus === "Expire bientôt"
              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
              : item.expiryStatus === "Fin de traitement"
              ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
              : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";

          return (
            <div
              key={item.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">
                    {item.name} <span className="text-xs font-normal text-slate-400">• {item.dosage}</span>
                  </p>
                  <p className="text-[11px] text-emerald-400">{item.dci}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}>
                  {item.expiryStatus}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Calendar size={13} className="text-cyan-400" />
                  Exp. : <strong>{item.expiryDate}</strong>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300">
                    {item.expirySource === "ordonnance" ? "Ordonnance" : "Estimé / API"}
                  </span>
                </span>

                <span dir="ltr" className="font-mono text-xs font-bold text-cyan-300">
                  {item.remainingSeconds > 0
                    ? `${daysLeft}j restant(s) • ${formatCountdown(item.remainingSeconds)}`
                    : "00:00:00 • Terminé"}
                </span>
              </div>

              {/* Barre de progression */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-300 ${
                    item.remainingSeconds === 0 ? "bg-indigo-500" : "bg-gradient-to-r from-cyan-500 to-emerald-400"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Disclaimer non contractuel */}
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1">
        <AlertTriangle size={12} className="text-amber-400 shrink-0" />
        Simulation et aide au suivi uniquement (dates estimées non contractuelles). Ne remplace pas l'avis d'un médecin ou d'un pharmacien.
      </p>
    </section>
  );
};
