import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Clock, ShieldCheck, Cpu } from "lucide-react";
import type { AgentTraceStep, ValidationStatus } from "../types/agentTypes";

interface ExecutionTracePanelProps {
  traces: AgentTraceStep[];
  validationStatus?: ValidationStatus;
  validationReasoning?: string;
  isOpen: boolean;
  onToggle: () => void;
}

export const ExecutionTracePanel: React.FC<ExecutionTracePanelProps> = ({
  traces,
  validationStatus,
  validationReasoning,
  isOpen,
  onToggle,
}) => {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
            <Cpu size={16} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <span>Journal d'Audit Multi-Agents (Traçabilité)</span>
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            </h4>
            <p className="text-[10px] text-slate-500">
              Orchestrateur & 7 Agents en collaboration continue (Mémoire partagée)
            </p>
          </div>
        </div>

        <button
          onClick={onToggle}
          className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 transition px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200"
        >
          {isOpen ? "Masquer le journal" : `Afficher (${traces.length} étapes)`}
        </button>
      </div>

      {/* Validation Status Badge */}
      {validationStatus && (
        <div
          className={`mt-3 p-3 rounded-2xl border flex items-center justify-between text-xs ${
            validationStatus === "VALIDATED"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : validationStatus === "NEEDS_CLARIFICATION"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} />
            <span className="font-bold">Agent de Validation : {validationStatus}</span>
          </div>
          <span className="text-[10px] font-medium text-slate-600">{validationReasoning}</span>
        </div>
      )}

      {/* Trace Items List */}
      {isOpen && (
        <div className="mt-4 space-y-2.5 max-h-72 overflow-y-auto pr-2">
          {traces.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">En attente d'une requête ou d'un scan...</p>
          ) : (
            traces.map((trace, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 hover:border-slate-300 transition"
              >
                {/* Status Icon */}
                <div className="mt-0.5 shrink-0">
                  {trace.status === "success" && <CheckCircle2 size={15} className="text-emerald-600" />}
                  {trace.status === "warning" && <AlertTriangle size={15} className="text-amber-600" />}
                  {trace.status === "error" && <XCircle size={15} className="text-rose-600" />}
                  {trace.status === "in_progress" && <Clock size={15} className="text-cyan-600 animate-spin" />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 tracking-tight">{trace.agent}</span>
                    <span className="text-[10px] font-mono text-slate-500">{trace.timestamp}</span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-700 mt-0.5">{trace.action}</p>
                  {trace.details && <p className="text-[10px] text-slate-500 mt-0.5 font-mono">{trace.details}</p>}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
