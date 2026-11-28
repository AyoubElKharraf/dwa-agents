# Voix marocaine avec Azure Speech

Le bouton **Écouter (Agent Vocal)** envoie le texte affiché à Azure Speech et lit le MP3 retourné par la voix marocaine `ar-MA-MounaNeural`. La clé reste côté serveur dans le middleware Vite ; elle n’est pas envoyée au navigateur.

## Configuration locale

1. Crée une ressource **Speech** dans Azure et récupère sa clé et sa région.
2. Dans ce dossier, copie `.env.example` vers `.env.local`.
3. Remplace `AZURE_SPEECH_KEY` et `AZURE_SPEECH_REGION` par les valeurs de ta ressource. Tu peux choisir `ar-MA-JamalNeural` pour une voix masculine.
4. Redémarre Vite (`npm run dev`) et réessaie le bouton audio.

La synthèse démarre uniquement après le clic sur le bouton. Le texte médical est transmis à Microsoft pour générer la voix.

## Déploiement

Le proxy inclus dans `vite.config.ts` fonctionne avec le serveur de développement Vite et `vite preview`. Il ne devient pas une fonction API dans un hébergement statique de `dist`. Pour un déploiement public, installe le même endpoint `/api/tts` côté serveur de l’hébergeur et stocke la clé dans ses variables secrètes ; ne publie jamais la clé dans le code client.

L’API Coarena utilisée ailleurs dans cette démo fournit des réponses de chat ; l’API documentée fournie ne contient pas de route de synthèse vocale.
