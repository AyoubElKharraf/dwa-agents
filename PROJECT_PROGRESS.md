# Suivi de progression - MarocPulse

Ce document recense l'etat actuel du site. Ajouter une nouvelle entree datee a chaque seance de travail.

Derniere mise a jour : 18 decembre 2026

## Realise

- Migration complete vers l'API Anthropic Claude (`claude-sonnet-4-6`) via le proxy serveur Vite `/api/claude` (`.env.local` protege par `.gitignore`).
- **Dwak IA** : scan multi-images avec detection automatique du `mimeType`, bandeau sticky en haut avec bouton `Reinitialiser / Nouveau scan`, selection synchronisee par medicament, cartes `Agent de Generation` et `Agent Vocal` dediees par medicament, alerte danger avec question « Deja pris ? » et declenchement SOS Urgence (`141` + contact proche).
- **Ordonnance Patient** : blocs 1 et 2 conserves, bloc 3 remplace par `MedicationExpiryTrackerBar` (suivi temps reel, chrono `HH:MM:SS`, vitesses `1x / 1h/s / 1j/s`, `Simuler J-1`, `Simuler Fin`, fallback API) + cloche de notifications globale dans le header.
- **Profil Medical** : formulaire clinique complet (nom, age, sexe, grossesse/allaitement conditionnel, DFG/fonction renale, fonction hepatique, traitements en cours, allergies separees des pathologies, accordeon informations complementaires, tracabilite) + import PDF/Image avec cache multilingue (`fr`, `ar`, `en`).
- **Modale Vocale (`AUDIO`)** : capture vocale reelle (`SpeechRecognition` avec fallback `ar-SA`/`fr-FR`), champ texte de secours, reponse IA contextuelle avec scripts synchronises `الدارجة | FR | EN`, et arret vocal instantane (`VoiceAgent.stop()`).
- **i18n Global (`FR / AR / EN`)** : `LanguageContext` + `src/i18n/translations.ts` avec persistance `localStorage`, bascule `dir="rtl"`/`dir="ltr"` sur `<html>` et isolation `dir="ltr"` des valeurs techniques.

- Navigation principale avec Accueil Sante, Dwak IA et Profil Medical.
- Retrait de la carte Urgences SOS de l'accueil et de l'ancien bandeau principal de l'accueil.
- Avertissement medical place apres le contenu de l'accueil.
- Carte Diagnostic de l'accueil remplacee par Profil Medical. Le chat Diagnostic reste accessible via son bouton flottant.
- Dossier medical affiche dans l'onglet Profil; son bandeau d'introduction a ete retire.
- Journal d'audit multi-agents affiche dans Dwak IA.
- Bouton Scanner une photo ajoute dans Dwak IA; il ouvre le modal Vision & OCR existant.
- Resultat apres scan restaure dans Dwak IA : medicament identifie, score, DCI, forme, posologie detectee, preuves RAG, statut de validation et explication en darija avec lecture vocale.
- Panneau Parametres rappels et panneau Mes medicaments en cours retires de Dwak IA a la demande. Le resultat du scan et son bouton restent presents.
- Selecteur de langue FR / AR / EN ajoute. Une partie des textes d'interface est traduite; la couverture n'est pas encore complete.
- Chatbot rendu plus conversationnel : langue detectee ou explicitement demandee, historique recent transmis pour garder le contexte, consignes de prudence medicale et pas de prescription de dose.
- Synthese vocale Azure pour la darija configuree/documentee dans VOICE_TTS_SETUP.md et .env.example.
- Alignement en haut des colonnes sidebar et contenu principal sur grand ecran.

## Verifications effectuees

- git diff --check execute sur les fichiers modifies a plusieurs reprises sans erreur d'espacement.
- Aucun build ni test automatise n'a ete lance dans ces seances.
- L'affichage en navigateur et le fonctionnement reel des appels API/TTS restent a confirmer apres les dernieres modifications.

## Progression actuelle

Les modifications d'interface et les branchements principaux sont en place. Le projet est en phase de verification fonctionnelle et de finition; il ne faut pas considerer les parcours comme valides avant les essais navigateur/API ci-dessous.

## Travaux restants

1. Ouvrir le site et verifier les onglets Accueil, Dwak IA et Profil, leurs alignements et l'absence de debordement.
2. Faire un scan de photo reel et verifier les etats : chargement, resultat identifie, preuve RAG, validation en attente/refusee, echec OCR et absence de resultat.
3. Tester le chatbot avec une salutation, une plainte de sante, un suivi qui depend de l'historique et une demande explicite de reponse en FR, AR/Darija ou EN.
4. Verifier les conseils lies aux medicaments, les allergies et traitements du profil, et les cas qui exigent une orientation urgente.
5. Tester la synthese vocale sur la machine cible avec les identifiants Azure et confirmer que le texte darija est prononce correctement.
6. Completer les traductions FR / AR / EN dans les composants secondaires, les erreurs, les modales et le contenu dynamique; verifier le sens RTL en arabe.
7. Lancer le build et les tests du projet, corriger les erreurs trouvees, puis refaire un parcours complet.
8. Avant un deploiement public, verifier le stockage des secrets et l'exposition des cles/API cote client.

## Modele pour les prochaines seances

### [AAAA-MM-JJ] - [sujet]

- Fait :
- Fichiers / zones modifiees :
- Verifications :
- A continuer :
