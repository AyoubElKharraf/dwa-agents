import React from "react";
import { X, Camera, Image, ShieldCheck, Cpu } from "lucide-react";

interface ScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFiles: (files: FileList | null) => void;
  fileCount: number;
  maxFiles?: number;
}

export const ScanModal: React.FC<ScanModalProps> = ({
  isOpen,
  onClose,
  onSelectFiles,
  fileCount,
  maxFiles = 5,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-2xl text-slate-900 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">📷</span>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">Scanner mes médicaments</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Envoyez 1 ou plusieurs photos (boîte, blister, ordonnance)
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs text-emerald-700 font-medium">
                Piloté par Agent Vision & OCR + Agent Identification
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Dropzone Area */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="mt-6 sm:mt-8 border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-3xl p-8 sm:p-12 text-center bg-slate-50 hover:bg-emerald-50/40 transition cursor-pointer group"
        >
          <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 group-hover:scale-110 transition duration-300">
            <Camera size={32} />
          </div>
          <h3 className="mt-5 text-base font-semibold text-slate-800">
            Prenez des photos ou choisissez depuis votre galerie
          </h3>
          <p className="text-xs text-slate-500 mt-1">Jusqu'à {maxFiles} photos de médicaments</p>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onSelectFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              onSelectFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {/* Action Buttons */}
        <div className="mt-6 sm:mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center gap-2.5 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition shadow-lg shadow-emerald-600/20"
          >
            <Camera size={18} />
            <span>Caméra</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2.5 px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition border border-slate-300"
          >
            <Image size={18} />
            <span>Galerie</span>
          </button>
        </div>

        {/* Counter */}
        <div className="mt-6 text-center text-xs font-medium text-slate-500">
          Photos sélectionnées : <span className="text-emerald-700 font-bold">{fileCount}</span> / {maxFiles}
        </div>

        {/* Multi-Agent Indicator Footer */}
        <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Cpu size={14} className="text-cyan-600" /> Validation croisée via bases RAG fiables
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-600" /> Données chiffrées localement
          </span>
        </div>
      </div>
    </div>
  );
};
