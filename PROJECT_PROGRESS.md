# Suivi de progression - MarocPulse Santé

Ce document recense l'état actuel du projet **MarocPulse Santé** (architecture multi-agents multimodale Darija / Français / Anglais) et les améliorations réalisées.

Dernière mise à jour : **1er janvier 2027**

## Réalisé

### 1. Architecture Multi-Agents & Proxy IA (Anthropic Claude)
- Migration complète vers l'API **Anthropic Claude (`claude-sonnet-4-6`)** via le proxy serveur Vite `/api/claude` (`demo-agent-sante/vite.config.ts`) utilisant `fetch` avec timeout `45 s` et retry automatique (`.env.local` protégé par `.gitignore`).
- **Normalisation automatique d'image avant OCR** (`normalizeImageToDataUrl` dans `App.tsx`) : conversion/redimensionnement en JPEG (`<= 1600 px`) garantissant la compatibilité et la rapidité côté Claude Vision.
- **Garde-fou anti-hallucination renforcé** (`VisionOcrAgent`, `HealthOrchestrator`, `IdentificationAgent`) : si l'OCR échoue ou qu'aucun médicament réel n'est lisible, aucune fiche fictive n'est substituée ; l'erreur réelle est journalisée dans `ExecutionTracePanel`.

### 2. Authentification Patient, Isolation IndexedDB & Sécurité Critique
- **Connexion / Inscription simple (`LoginScreen.tsx` + `patientDbService.ts`)** : authentification par nom et mot de passe haché en SHA-256 (`Web Crypto`), isolant intégralement chaque patient dans `marocpulse_patient_db` (`IndexedDB`).
- **Alerte Danger immédiate à périmètre rouge** : détection automatique des conflits avec le dossier ou les traitements déjà enregistrés du patient, encadrement rouge sur toute la page, message blanc haute visibilité avec question de prise et déclenchement parallèle du **protocole SOS** (`141` SAMU + appel au contact d'urgence).

### 3. Modules Fonctionnels & UX
- **Dwak IA (`App.tsx`, `GenerationAgent.ts`)** :
  - Bandeau sticky *Scanner un médicament*, sélection synchronisée multi-médicaments et cartes dédiées par médicament.
  - Explications **100 % pures** en **الدارجة / FR / EN** (sans fuite de texte français dans la Darija ou l'anglais) incluant une **proposition indicative de fréquence par jour et de prise avant/pendant/après les repas**.
  - Gestion manuelle de l'historique : suppression unitaire par carte et bouton **« Vider l'historique & recommencer »** nettoyant IndexedDB, `profile.currentMeds` et les alertes liées.
- **Ordonnance Patient (`OrdonnanceView.tsx`, `MedicationExpiryTrackerBar.tsx`)** :
  - Extraction complète multi-lignes (médecin, établissement, date, patient, médicaments, consignes, texte OCR brut).
  - Suivi temps réel par médicament (`HH:MM:SS`, modes `1x / 1h/s / 1j/s`, `Simuler J-1`, `Simuler Fin`, fallback déterministe), cloche de notifications globale dans la barre supérieure et gestion manuelle de l'historique avec nettoyage `localStorage`.
- **Profil Médical (`App.tsx`)** :
  - Formulaire clinique complet (groupe sanguin, contact d'urgence, poids, taille, fonction rénale/DFG, fonction hépatique, grossesse/allaitement conditionnel, traitements en cours, allergies séparées des pathologies, accordéon constantes/mutuelle, traçabilité) + import PDF/Image avec cache multilingue `fr / ar / en`.
- **Assistant Vocal (`ArabicVoiceModal.tsx` + `VoiceAgent.ts`)** :
  - Capture micro (`SpeechRecognition` avec repli `ar-SA` / `fr-FR`) + champ texte de secours, réponse IA contextuelle en mode **Audio + Texte** (options superflues retirées) avec scripts synchronisés `الدارجة | FR | EN`.
  - Correctif Web Speech API : suppression des fausses erreurs lors d'un arrêt ou remplacement de lecture (`interrupted` / `canceled`).
- **i18n Global & Thème Clair / Sombre** :
  - `LanguageContext` (`FR / AR / EN`) avec bascule `dir="rtl"` / `dir="ltr"` sur `<html>` et isolation `dir="ltr"` des dosages/numéros.
  - `ThemeContext` + bouton **Clair / Sombre** dans le header et sur `LoginScreen` (thème blanc médical par défaut et restauration complète du thème sombre `#060c18` persistée dans `localStorage`).

### 4. Service « Suivi des Doses par Jour & Repas » (`DailyDoseTrackerView.tsx`, `dailyScheduleService.ts`)
- **Planification quotidienne réactive :** recalcul automatique dès qu'une **Ordonnance**, un scan **Dwak IA** ou le **Profil Médical** (traitements, allergies, fonction rénale/hépatique, grossesse) est ajouté, modifié ou supprimé.
- **Division par journée & repas :** répartition en 4 créneaux (**Matin / Petit-déjeuner**, **Midi / Déjeuner**, **Soir / Dîner**, **Coucher / Nuit**) avec badges explicites (*À jeun 30 min avant*, *Avant*, *Pendant*, *Après*, *Libre*), filtres par repas et validation par coche persistée par patient (`marocpulse_daily_doses_*`).
- **Sécurité & Sources externes :** blocage automatique des médicaments contre-indiqués (`⛔ BLOQUÉ`), interrogation en direct de l'API **OpenFDA**, liens cliquables officiels (**ANSM**, **Vidal**, **OpenFDA JSON**), synthèse personnalisée via **Claude**, et réactivité **100 % FR / AR / EN**.

### 5. Expérience Mobile & Alerte Plein Écran
- **Alerte danger plein écran centrée (`App.tsx`) :** en cas de conflit détecté, affichage centré recouvrant l'écran avec périmètre rouge, déclenchement SOS (`141` + proche) et retour propre à la page normale sur *« Non, pas encore (Arrêter l'alerte) »* (et masquage immédiat sur *« Non »* dans Dwak IA).
- **Optimisation Téléphone (`vite.config.ts`, `ScanModal.tsx`, `App.tsx`) :** `server.host: true` + `allowedHosts: true`, script `dev:mobile`, caméra arrière directe (`capture="environment"`), barre mobile en bas (`5` onglets), et panneau latéral *Navigation Santé* masqué par défaut sur mobile (ouvrable en tiroir au clic sur le logo **MarocPulse**).

### 6. Documentation, Rapport LaTeX & Licence
- **Rapport académique (`rapport/main.tex`, `rapport/main.pdf`)** : inclut l'architecture multi-agents, toutes les fonctionnalités finales et l'étude de cas réel complète (*Fatima-Zahra El Amrani*, étapes 1 à 4).
- **Licence Open Source (`LICENSE`)** : ajout de la licence **MIT** (`Copyright (c) 2026 El Kharraf Ayoub`) et mise à jour de `package.json` et `README.md`.

## Vérifications effectuées

- `npx tsc --noEmit` (dans `demo-agent-sante`) : **réussi (0 erreur)**.
- `npm run lint` (ESLint + React Hooks + React Refresh) : **réussi (0 erreur, 0 warning)**.
- `npm run build` (`tsc -b && vite build`) : **réussi (`✓ built in 1.25s`)**.
- `pdflatex -interaction=nonstopmode main.tex` (double passe dans `rapport/`) : **réussi (`main.pdf`)**.
- `git status` : `.env.local` et artefacts LaTeX auxiliaires correctement ignorés par `.gitignore`.

## Progression actuelle

Le prototype MVP **MarocPulse Santé** est **complet, stable et prêt pour la démonstration / soutenance** et le dépôt GitHub.

## Perspectives (Hors périmètre MVP / Mise en production future)

1. Remplacer la persistance locale (`IndexedDB` / `localStorage`) par une base cloud chiffrée avec authentification RBAC (ex. PostgreSQL / Supabase).
2. Déployer le proxy `/api/claude` sur Edge Function (`backend_proxy/claude-edge-function.ts`) avec limitation de débit et authentification.
3. Enrichir `RagAgent` avec l'intégralité du référentiel AMM Maroc / CNOPS.
