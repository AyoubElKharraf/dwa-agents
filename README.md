# 🩺 Système Multi-Agents Médical Multimodal (Darija, Français, Anglais)
> **Master M2I — Semestre 3 | Module 7 : Automatisation IA & Systèmes Multi-Agents**  
> *Projet de Fin de Module : Sujet 2 — Agent Médical Multimodal & Pharmacovigilance en Darija*

---

> ⚠️ **Garde-fou Éthique & Clinique Impératif :**  
> Ce système intelligent est un outil d'assistance, de prévention et de vulgarisation médicale. Il **ne se substitue en aucun cas** à l'avis, au diagnostic ou à la prescription d'un médecin ou d'un pharmacien diplômé. L'avertissement médical non-substitutif est rigoureusement vérifié et apposé sur chaque restitution écrite et vocale.

---

## 🎯 1. Vision & Objectifs du Projet

L'objectif de ce projet est de concevoir et déployer un **système intelligent multi-agents collaboratif et multimodal** capable de :
1. **Analyser des photographies de médicaments** (boîtes multi-faces, plaquettes/blisters, ordonnances manuscrites ou imprimées).
2. **Identifier et structurer les principes actifs (DCI)**, les dosages exacts, les formes galéniques et les dates de péremption.
3. **Détecter les interactions médicamenteuses potentielles et les contre-indications** à partir de sources médicales officielles fiables (ANSM, Vidal, monographies Thériaque).
4. **Restituer une assistance médicale accessible et bienveillante** à l'écrit (**Darija marocaine**, **Français**, **Anglais**) et à l'oral via une **synthèse vocale (TTS) naturelle en Darija**.

Le système abandonne tout pipeline séquentiel rigide au profit d'une **architecture multi-agents coordonnée par un Orchestrateur**, reposant sur une **mémoire partagée (`SharedState`)**, des mécanismes stricts de **validation anti-hallucination** et une **traçabilité complète (`executionTrace`)**.

---

## 🏗️ 2. Architecture Multi-Agents & Flux d'Exécution

### Schéma Global de l'Architecture Multi-Agents

```text
                        ┌───────────────────────────────────────────────────┐
                        │        UTILISATEUR (Images / Texte / Voix)        │
                        │       Langues : Darija marocaine / FR / EN        │
                        └─────────────────────────┬─────────────────────────┘
                                                  │
                                                  ▼
┌───────────────────────────────────────────────────────────────────────────────────────────────┐
│                             🧭 AGENT ORCHESTRATEUR (Coordinateur)                              │
│  • Maintient l'état centralisé (SharedState) & le journal d'audit chronologique (Trace)       │
│  • Gère le routage conditionnel, la reprise sur erreur (fallbacks) & la synchronisation       │
└──────┬─────────────┬─────────────┬─────────────┬─────────────┬─────────────┬─────────────┬────┘
       │ (1)         │ (2)         │ (3)         │ (4)         │ (5)         │ (6)         │ (7)
       ▼             ▼             ▼             ▼             ▼             ▼             ▼
  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
  │ Vision   │  │ Identif. │  │   RAG    │  │ Pharmaco │  │ Validat. │  │ Générat. │  │  Vocal   │
  │  & OCR   │  │   DCI    │  │ Document.│  │ Risques  │  │ Anti-Halu│  │ Multi-Lng│  │TTS Darija│
  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘
       │             │             │             │             │             │             │
       └─────────────┴─────────────┴──────┬──────┴─────────────┴─────────────┴─────────────┘
                                          │
                         Lecture & Enrichissement Atomique de
                                 💾 SharedState
```

---

## 👥 3. Cartographie des 8 Entités Multi-Agents

Le système s'articule autour de **1 Orchestrateur Central** et **7 Agents Spécialisés et Autonomes** :

| # | Entité / Agent | Mission Spécifique | Entrées Clés (`SharedState`) | Sorties Produites (`SharedState`) |
| :-: | :--- | :--- | :--- | :--- |
| **🧭** | **Agent Orchestrateur** | Chef d'orchestre du cycle de vie, routage d'état, gestion des erreurs et traçabilité globale. | Requête initiale, signaux d'état des agents. | État consolidé, boucle d'exécution, `executionTrace`. |
| **👁️** | **1. Agent Vision & OCR** | Prétraitement d'images (multi-faces, éclairage, base64) et extraction du texte brut. | Clichés bruts (JPEG/PNG/Base64). | Texte brut extrait, zones d'intérêt, score de confiance OCR. |
| **🏷️** | **2. Agent d'Identification** | Normalisation pharmaceutique stricte (DCI, dosage, forme galénique, posologie, péremption). | Texte brut OCR, métadonnées visuelles. | Liste d'objets `MedicationItem` typés et normalisés. |
| **📚** | **3. Agent RAG** | Recherche sémantique dans les bases médicales officielles avec citations de sources vérifiables. | DCI normalisées, antécédents patient. | Monographies officielles rattachées (`RagEvidenceSource`). |
| **💊** | **4. Agent Pharmacologique** | Analyse clinique des risques : détection des interactions croisées, doublons et contre-indications. | Médicaments identifiés, preuves RAG, profil patient. | Alertes de pharmacovigilance typées par gravité (`Faible`, `Modérée`, `Majeure`). |
| **⚖️** | **5. Agent de Validation** | Juge de paix clinique et anti-hallucination : vérifie l'ancrage RAG, la cohérence et l'avertissement légal. | Données extraites, sources RAG, alertes. | Verdict formel : `VALIDATED`, `NEEDS_CLARIFICATION`, ou `REJECTED`. |
| **✍️** | **6. Agent de Génération** | Vulgarisation médicale claire, bienveillante et empathique en **Darija**, **Français** et **Anglais**. | Données validées, alertes, langue choisie. | Objet `MultilingualOutput` structuré avec disclaimer obligatoire. |
| **🗣️** | **7. Agent Vocal (TTS)** | Synthèse vocale fluide en **Darija marocaine** adaptée à l'accessibilité des personnes malvoyantes. | Texte vulgarisé en Darija (`ar-MA`). | Flux audio synthétisé, gestion de lecture interactive. |

---

## 💾 4. Mémoire Partagée (`SharedState`) & Traçabilité

Les agents ne s'appellent pas de manière anarchique. Ils communiquent exclusivement à travers un **état partagé centralisé, typé et immuable** défini en TypeScript :

```typescript
export interface SharedState {
  requestId: string;
  createdAt: string;
  currentStep: string;
  userLanguage: "FR" | "DARIJA" | "EN";
  patientProfile: PatientMedicalProfile;

  // Données de perception et structuration
  rawImages: string[];
  ocrRawText?: string;
  ocrConfidence?: number;
  identifiedMedications: MedicationItem[];

  // Ancrage médical et analyse clinique
  ragSources: RagEvidenceSource[];
  pharmacologyAlerts: PharmacologyAlert[];

  // Évaluation de cohérence et anti-hallucination
  validation: {
    status: "VALIDATED" | "NEEDS_CLARIFICATION" | "REJECTED";
    reasoning: string;
    checks: {
      imageConsistency: boolean;
      ragEvidenceVerified: boolean;
      disclaimerPresent: boolean;
      dosageSafety: boolean;
    };
  };

  // Restitution multimodale
  multilingualOutput?: MultilingualOutput;
  audioOutput?: { textToSpeak: string; lang: string; audioGenerated: boolean };

  // Journal d'audit pour soutenance et audit clinique
  executionTrace: AgentTraceStep[];
}
```

### 📜 Traçabilité en Temps Réel (`executionTrace`)
Chaque action d'un agent génère un enregistrement horodaté consultable en direct via le composant `ExecutionTracePanel` :
```text
[18:15:32] [Orchestrateur]        ➔ Initialisation de la requête (Images reçues : 1)
[18:15:33] [Agent Vision & OCR]   ➔ OCR brut extrait (Confiance : 95%)
[18:15:34] [Agent Identification] ➔ Normalisation DCI : Ibuprofène 400mg (Comprimé pelliculé)
[18:15:35] [Agent RAG]            ➔ Consultation Monographie ANSM / Vidal rattachée
[18:15:36] [Agent Pharmacologie]  ➔ Recommandation clinique : prise impérative au milieu du repas
[18:15:37] [Agent de Validation]  ➔ VERDICT : VALIDATED (Cohérence DCI/Image 100%)
[18:15:38] [Agent de Génération]  ➔ Explication rédigée en Darija marocaine authentique
[18:15:39] [Agent Vocal]          ➔ Flux TTS configuré en dialecte marocain (ar-MA)
```

---

## 🛡️ 5. Fiabilité, Sécurité & Anti-Hallucination

1. **Principe de Précaution :** Si la confiance OCR est trop faible (< 50 %) ou si l'image est illisible/injoignable, le système refuse formellement d'inventer un médicament (retourne une liste vide sans fiche fictive) et émet un statut `NEEDS_CLARIFICATION` accompagné de la trace exacte dans le journal d'audit.
2. **Normalisation Image Automatique :** Les clichés importés dans Dwak IA sont convertis et redimensionnés en JPEG (`<= 1600 px`) côté navigateur avant inférence Vision, évitant les rejets de format ou de taille (> 5 Mo).
3. **Anti-Hallucination & Explications Pures :** L'Agent de Validation vérifie l'ancrage documentaire RAG avant la génération. L'Agent de Génération produit des explications **100 % pures** dans la langue demandée (Darija marocaine, Français ou Anglais) avec proposition indicative de fréquence par jour et de prise par rapport aux repas.
4. **Détection Critique d'Allergies & Alerte Périmètre Rouge + SOS :** Le système croise les DCI avec le dossier du patient et ses traitements déjà enregistrés. En cas de contre-indication majeure/modérée, un **périmètre rouge** encadre toute la page avec message d'alerte, question de confirmation et déclenchement parallèle du protocole **SOS** (`141` SAMU + contact d'urgence).
5. **Isolation & Thème Adaptatif :** Chaque compte patient dispose de son espace isolé dans **IndexedDB** (`marocpulse_patient_db`, mot de passe haché SHA-256), avec suppression manuelle d'historique et bascule instantanée entre **Mode Clair** et **Mode Sombre**.

---

## 📂 6. Structure Modulaire du Répertoire du Projet

```text
agent_multimodal_sante/
├── README.md                                  # Documentation officielle de référence
├── LICENSE                                    # Licence MIT (Copyright 2026 El Kharraf Ayoub)
├── PROJECT_PROGRESS.md                        # Journal d'avancement et vérifications qualité
├── .gitignore                                 # Protection des secrets (.env.local), node_modules et artefacts
├── demo-agent-sante/                          # APPLICATION MULTI-AGENTS INTÉGRÉE (Vite + React + TS)
│   ├── src/
│   │   ├── App.tsx                            # Hub Santé (Accueil, Dwak IA, Ordonnance, Doses/Jour, Profil, Chat, SOS)
│   │   ├── index.css                          # Thème Clair / Sombre (Tailwind v4 + overrides data-theme="dark")
│   │   ├── types/
│   │   │   └── agentTypes.ts                  # Schéma SharedState, Trace et interfaces strictes
│   │   ├── agents/                            # ARCHITECTURE MODULAIRE DÉDIÉE (1 DOSSIER PAR AGENT)
│   │   │   ├── 0_Orchestrator/HealthOrchestrator.ts
│   │   │   ├── 1_VisionOcrAgent/VisionOcrAgent.ts
│   │   │   ├── 2_IdentificationAgent/IdentificationAgent.ts
│   │   │   ├── 3_RagAgent/RagAgent.ts
│   │   │   ├── 4_PharmacologyAgent/PharmacologyAgent.ts
│   │   │   ├── 5_ValidationAgent/ValidationAgent.ts
│   │   │   ├── 6_GenerationAgent/GenerationAgent.ts
│   │   │   └── 7_VoiceAgent/VoiceAgent.ts
│   │   ├── services/
│   │   │   ├── claudeService.ts               # Client unifié vers le proxy sécurisé /api/claude
│   │   │   ├── agentService.ts                # Chat médical & triage IA conversationnel
│   │   │   ├── dailyScheduleService.ts        # Planification quotidienne par repas + OpenFDA / ANSM / Vidal + Claude
│   │   │   ├── patientDbService.ts            # Auth locale (SHA-256) & isolation par patient (IndexedDB)
│   │   │   └── medicationTrackerService.ts    # Calcul d'expiration & notifications temps réel
│   │   ├── components/
│   │   │   ├── LoginScreen.tsx                # Connexion / Création de compte patient isolé
│   │   │   ├── DailyDoseTrackerView.tsx       # Suivi quotidien des doses (Matin/Midi/Soir/Coucher & repas)
│   │   │   ├── OrdonnanceView.tsx             # Analyse d'ordonnances multi-lignes
│   │   │   ├── MedicationExpiryTrackerBar.tsx # Chrono temps réel & simulateur (1x / 1h/s / 1j/s / J-1 / Fin)
│   │   │   ├── ScanModal.tsx                  # Acquisition multi-photos (caméra arrière mobile & galerie)
│   │   │   ├── ArabicVoiceModal.tsx           # Assistant vocal interactif (Audio + Texte, Darija / FR / EN)
│   │   │   └── ExecutionTracePanel.tsx        # Journal d'audit multi-agents en direct
│   │   ├── i18n/                              # Contexte global & traductions FR / AR / EN (RTL/LTR)
│   │   └── theme/                             # ThemeContext (Mode Clair / Mode Sombre)
│   ├── vite.config.ts                         # Serveur Vite + middleware proxy sécurisé /api/claude
│   ├── .env.example                           # Modèle de configuration (sans secret)
│   └── package.json
├── rapport/                                   # Rapport académique LaTeX (main.tex, main.pdf, captures réelles)
├── backend_proxy/                             # Exemple d'Edge Function Supabase pour déploiement cloud
├── ui_workflows/                              # Spécifications et types de workflows chroniques
├── vision_ocr/                                # Prototypes et prompts de référence Vision & OCR
├── rag_pharmacology/                          # Base de connaissances d'interactions médicamenteuses
├── nlp_darija_prompts/                        # Ingénierie des prompts spécialisés Darija marocaine
└── voice_tts/                                 # Utilitaires et documentation synthèse vocale
```

---

## 🚀 7. Installation & Démonstration

### Prérequis
* Node.js (version 18+)
* Clé API **Anthropic Claude** (`claude-sonnet-4-6`) : copier `demo-agent-sante/.env.example` vers `demo-agent-sante/.env.local` et renseigner `ANTHROPIC_API_KEY` (jamais préfixée par `VITE_`, lue uniquement côté proxy serveur `/api/claude`).

### Lancement & Vérification Qualité
```bash
# Se positionner dans le dossier de l'application
cd "agent_multimodal_sante/demo-agent-sante"

# Installer les dépendances
npm ci

# Vérifications TypeScript, ESLint et Build
npx tsc --noEmit
npm run lint
npm run build

# Lancer le serveur de développement Vite (accessible PC + mobile sur le réseau local)
npm run dev
```
👉 Ouvrez **`http://localhost:5173`** sur PC (ou **`http://<IP-locale>:5173`** sur téléphone ; pour utiliser le micro sur mobile, transférez le port `5173` en HTTPS via VS Code Ports).

---

## 🔒 8. Confidentialité, Données Fictives & Conformité (RGPD / Loi 09-08)
* **Données de démonstration fictives :** Les profils patients, ordonnances d'exemple et numéros d'urgence présents par défaut sont purement fictifs.
* **Architecture Prototype vs Production :** Le stockage local (`IndexedDB` isolé par patient + `localStorage`) et le proxy Vite `/api/claude` sont destinés au prototype de démonstration. Une mise en production hospitalière requiert un stockage chiffré au repos, un contrôle d'accès (RBAC), un journal d'audit serveur et un proxy Edge Function authentifié (`backend_proxy/claude-edge-function.ts`) conformes au **RGPD** et à la **Loi marocaine 09-08**.

---

## 👥 9. Auteur & Cadre Académique
* **Auteur :** El Kharraf Ayoub
* **Programme :** Master en Ingénierie Informatique (M2I) — Semestre 3
* **Module :** Module 7 — Automatisation IA & Systèmes Multi-Agents
* **Projet :** Sujet 2 — Système Multi-Agents Médical Multimodal (Darija, FR, EN)

---

## 📄 10. Licence
Ce projet est distribué sous licence **[MIT License](./LICENSE)** — Copyright © 2026 **El Kharraf Ayoub**.

> *Note : La licence MIT couvre le code source et la documentation du projet. L'utilisation de l'API tierce Anthropic Claude reste soumise aux conditions d'Anthropic, et les références médicales d'exemple (ANSM, Vidal, marques citées) sont mentionnées à titre purement démonstratif et académique (logiciel fourni « tel quel », ne constitue pas un dispositif médical certifié).*
