import React, { useState } from "react";
import { HeartPulse, Lock, User, LogIn, UserPlus, ShieldCheck, Languages, Sun, Moon } from "lucide-react";
import {
  loginPatient,
  registerPatient,
  type PatientRecord,
  type PatientUser,
} from "../services/patientDbService";
import { useLanguage } from "../i18n/LanguageContext";
import { useTheme } from "../theme/ThemeContext";
import type { AppLang } from "../i18n/translations";

interface LoginScreenProps {
  onAuthenticated: (user: PatientUser, record: PatientRecord) => void;
}

/**
 * Écran de connexion et d'inscription patient (Nom + mot de passe).
 * Isole les données médicales de chaque visiteur dans sa propre base IndexedDB.
 */
export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const { lang, setLang, dir, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await loginPatient(name, password)
          : await registerPatient(name, password);
      onAuthenticated(res.user, res.record);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur d'authentification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      lang={lang}
      dir={dir}
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-4 relative overflow-hidden"
    >
      {/* Background Glows */}
      <div className="absolute top-10 left-1/4 w-96 h-96 bg-emerald-200/35 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-sky-200/35 rounded-full blur-[130px] pointer-events-none" />

      {/* Top right theme & language switchers */}
      <div className="absolute top-5 right-5 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "light" ? "Mode sombre" : "Mode clair"}
          aria-label={theme === "light" ? "Mode sombre" : "Mode clair"}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 shadow-sm px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 transition"
        >
          {theme === "light" ? (
            <Moon size={14} className="text-indigo-600" />
          ) : (
            <Sun size={14} className="text-amber-400" />
          )}
          <span>{theme === "light" ? "Sombre" : "Clair"}</span>
        </button>

        <div className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 shadow-sm p-1 text-xs">
          <Languages size={14} className="text-slate-500 ml-1.5" />
          {(["fr", "ar", "en"] as AppLang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] uppercase transition ${
                lang === l ? "bg-emerald-600 text-white" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/70 space-y-6 relative z-10">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-bold shadow-lg shadow-emerald-500/20">
            <HeartPulse size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold text-slate-900">MarocPulse</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                {t("SANTÉ")}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {t("Espace Patient Personnel & Isolé")}
            </p>
          </div>
        </div>

        {/* Tabs Connexion / Créer un compte */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 border border-slate-200 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              mode === "login"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t("Connexion")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              mode === "register"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t("Créer un compte")}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {t("Nom du patient")}
            </label>
            <div className="relative">
              <User size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Fatima-Zahra El Amrani"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {t("Mot de passe")}
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition"
          >
            {mode === "login" ? <LogIn size={16} /> : <UserPlus size={16} />}
            <span>
              {loading
                ? t("Chargement...")
                : mode === "login"
                ? t("Se connecter à mon espace")
                : t("Créer mon espace patient")}
            </span>
          </button>
        </form>

        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3.5 flex items-start gap-2.5 text-[11px] text-cyan-800">
          <ShieldCheck size={16} className="text-cyan-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {t(
              "Vos ordonnances, médicaments scannés (Dwak IA) et profil médical sont isolés dans votre base IndexedDB locale et vérifiés automatiquement lors de chaque nouvel ajout."
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
