export type AppLang = "fr" | "ar" | "en";

export const translations: Record<string, { fr: string; ar: string; en: string }> = {
  // Header & Navigation
  "SANTÉ": { fr: "SANTÉ", ar: "الصحة", en: "HEALTH" },
  "Plateforme Multi-Agents Médicale (Darija • FR • EN)": {
    fr: "Plateforme Multi-Agents Médicale (Darija • FR • EN)",
    ar: "منصة صحية متعددة الوكلاء (الدارجة • الفرنسية • الإنجليزية)",
    en: "Multilingual Multi-Agent Health Platform (Darija • FR • EN)",
  },
  "Accueil Santé": { fr: "Accueil Santé", ar: "الرئيسية الصحية", en: "Health Home" },
  "Dwak IA": { fr: "Dwak IA", ar: "دواء الذكي", en: "Dwak AI" },
  "Ordonnance": { fr: "Ordonnance", ar: "الوصفة الطبية", en: "Prescription" },
  "Ordonnance Patient": { fr: "Ordonnance Patient", ar: "وصفة المريض", en: "Patient Prescription" },
  "Profil Médical": { fr: "Profil Médical", ar: "الملف الطبي", en: "Medical Profile" },
  "NAVIGATION SANTÉ": { fr: "NAVIGATION SANTÉ", ar: "التنقل الصحي", en: "HEALTH NAVIGATION" },
  "Hub santé, dossier et état des agents": {
    fr: "Hub santé, dossier et état des agents",
    ar: "المركز الصحي والملف وحالة الوكلاء",
    en: "Health hub, records and agent status",
  },
  "Médicaments et maladies chroniques": {
    fr: "Médicaments et maladies chroniques",
    ar: "الأدوية والأمراض المزمنة",
    en: "Medications & chronic care",
  },
  "Lecture et analyse d'ordonnances": {
    fr: "Lecture et analyse d'ordonnances",
    ar: "قراءة وتحليل الوصفات الطبية",
    en: "Prescription reading & analysis",
  },
  "Dossier patient, antécédents et traitements": {
    fr: "Dossier patient, antécédents et traitements",
    ar: "ملف المريض والسوابق والعلاجات",
    en: "Patient record, history & treatments",
  },
  "Architecture Multi-Agents": {
    fr: "Architecture Multi-Agents",
    ar: "بنية متعددة الوكلاء",
    en: "Multi-Agent Architecture",
  },
  "Actif": { fr: "Actif", ar: "نشط", en: "Active" },
  "Prêt": { fr: "Prêt", ar: "جاهز", en: "Ready" },
  "Connecté": { fr: "Connecté", ar: "متصل", en: "Connected" },
  "Anti-Hallu": { fr: "Anti-Hallu", ar: "مكافحة الهلوسة", en: "Anti-Hallucination" },
  "Darija": { fr: "Darija", ar: "الدارجة", en: "Darija" },

  // Notifications Header
  "Alertes Traitement & Expiration": {
    fr: "Alertes Traitement & Expiration",
    ar: "تنبيهات العلاج وانتهاء الصلاحية",
    en: "Treatment & Expiry Alerts",
  },
  "non lues": { fr: "non lues", ar: "غير مقروءة", en: "unread" },
  "Notifications navigateur": {
    fr: "Notifications navigateur",
    ar: "إشعارات المتصفح",
    en: "Browser notifications",
  },
  "Activées": { fr: "Activées", ar: "مفعّلة", en: "Enabled" },
  "Activer": { fr: "Activer", ar: "تفعيل", en: "Enable" },
  "Aucune alerte pour le moment.": {
    fr: "Aucune alerte pour le moment.",
    ar: "لا توجد تنبيهات حالياً.",
    en: "No alerts yet.",
  },

  // Profil Médical
  "Mon dossier médical": { fr: "Mon dossier médical", ar: "ملفي الطبي", en: "My Medical Record" },
  "Ces informations aident l'Agent Pharmacologique en cas d'analyse ou d'urgence.": {
    fr: "Ces informations aident l'Agent Pharmacologique en cas d'analyse ou d'urgence.",
    ar: "تساعد هذه المعلومات الوكيل الدوائي أثناء التحليل أو في حالات الطوارئ.",
    en: "This information helps the Pharmacology Agent during analysis or emergencies.",
  },
  "Remplissage automatique par IA": {
    fr: "Remplissage automatique par IA",
    ar: "الملء التلقائي بالذكاء الاصطناعي",
    en: "AI Auto-Fill",
  },
  "Importez un rapport médical ou une ordonnance, l'Agent Vision extraira automatiquement vos antécédents.": {
    fr: "Importez un rapport médical ou une ordonnance, l'Agent Vision extraira automatiquement vos antécédents.",
    ar: "استورد تقريراً طبياً أو وصفة، وسيستخرج وكيل الرؤية سوابقك تلقائياً.",
    en: "Import a medical report or prescription; Vision Agent will extract your history automatically.",
  },
  "Confidentialité :": { fr: "Confidentialité :", ar: "الخصوصية:", en: "Privacy:" },
  "Vos données médicales restent sur votre appareil (localStorage) et ne sont utilisées que pour l'inférence.": {
    fr: "Vos données médicales restent sur votre appareil (localStorage) et ne sont utilisées que pour l'inférence.",
    ar: "تبقى بياناتك الطبية على جهازك (localStorage) ولا تُستخدم إلا للتحليل.",
    en: "Your medical data stays on your device (localStorage) and is only used for inference.",
  },
  "Importer un PDF / Rapport médical": {
    fr: "Importer un PDF / Rapport médical",
    ar: "استيراد PDF / تقرير طبي",
    en: "Import PDF / Medical Report",
  },
  "Extraction IA en cours...": {
    fr: "Extraction IA en cours...",
    ar: "جارٍ الاستخراج بالذكاء الاصطناعي...",
    en: "AI extraction in progress...",
  },
  "Prendre une photo": { fr: "Prendre une photo", ar: "التقاط صورة", en: "Take a photo" },
  "Nom complet du patient": { fr: "Nom complet du patient", ar: "الاسم الكامل للمريض", en: "Patient Full Name" },
  "Âge (ans)": { fr: "Âge (ans)", ar: "العمر (سنة)", en: "Age (years)" },
  "Sexe": { fr: "Sexe", ar: "الجنس", en: "Sex" },
  "Masculin (M)": { fr: "Masculin (M)", ar: "ذكر (M)", en: "Male (M)" },
  "Féminin (F)": { fr: "Féminin (F)", ar: "أنثى (F)", en: "Female (F)" },
  "Fonction rénale (Créatinine)": {
    fr: "Fonction rénale (Créatinine)",
    ar: "وظيفة الكلى (الكرياتينين)",
    en: "Renal Function (Creatinine)",
  },
  "Fonction rénale (Clairance / DFG estimé)": {
    fr: "Fonction rénale (Clairance / DFG estimé)",
    ar: "وظيفة الكلى (التصفية / معدل الترشيح)",
    en: "Renal Function (Clearance / eGFR)",
  },
  "Non renseigné": { fr: "Non renseigné", ar: "غير محدد", en: "Not specified" },
  "Normale (DFG ≥ 90 ml/min)": {
    fr: "Normale (DFG ≥ 90 ml/min)",
    ar: "طبيعية (DFG ≥ 90 ml/min)",
    en: "Normal (eGFR ≥ 90 ml/min)",
  },
  "Insuffisance légère (60-89)": {
    fr: "Insuffisance légère (60-89)",
    ar: "قصور خفيف (60-89)",
    en: "Mild impairment (60-89)",
  },
  "Insuffisance modérée (30-59)": {
    fr: "Insuffisance modérée (30-59)",
    ar: "قصور متوسط (30-59)",
    en: "Moderate impairment (30-59)",
  },
  "Insuffisance sévère (< 30)": {
    fr: "Insuffisance sévère (< 30)",
    ar: "قصور حاد (< 30)",
    en: "Severe impairment (< 30)",
  },
  "Normale": { fr: "Normale", ar: "طبيعية", en: "Normal" },
  "Perturbée / Insuffisance": {
    fr: "Perturbée / Insuffisance",
    ar: "مضطربة / قصور",
    en: "Impaired / Dysfunction",
  },
  "Fonction hépatique": { fr: "Fonction hépatique", ar: "وظيفة الكبد", en: "Hepatic Function" },
  "Notes cliniques du médecin": {
    fr: "Notes cliniques du médecin",
    ar: "الملاحظات السريرية للطبيب",
    en: "Doctor's Clinical Notes",
  },
  "(Notes importées / déclarées — non vérifiées)": {
    fr: "(Notes importées / déclarées — non vérifiées)",
    ar: "(ملاحظات مستوردة / مصرح بها — غير موثقة طبياً)",
    en: "(Imported / self-reported notes — unverified)",
  },
  "Traitements en cours / chroniques (essentiel pour détecter les interactions)": {
    fr: "Traitements en cours / chroniques (essentiel pour détecter les interactions)",
    ar: "العلاجات الحالية / المزمنة (ضرورية لكشف التفاعلات الدوائية)",
    en: "Current / Chronic Medications (essential for interaction checks)",
  },
  "Allergies connues (risque anaphylactique / immuno-allergique)": {
    fr: "Allergies connues (risque anaphylactique / immuno-allergique)",
    ar: "الحساسيات المعروفة (خطر الصدمة التحسسية)",
    en: "Known Allergies (anaphylactic / immune risk)",
  },
  "ALLERGIE": { fr: "ALLERGIE", ar: "حساسية", en: "ALLERGY" },
  "PATHOLOGIE": { fr: "PATHOLOGIE", ar: "مرض مزمن", en: "CONDITION" },
  "+ Ajouter": { fr: "+ Ajouter", ar: "+ إضافة", en: "+ Add" },
  "Informations complémentaires (Date de naissance, Mutuelle CNSS/AMO, Médecin traitant, Constantes)": {
    fr: "Informations complémentaires (Date de naissance, Mutuelle CNSS/AMO, Médecin traitant, Constantes)",
    ar: "معلومات إضافية (تاريخ الميلاد، التغطية الصحية، الطبيب المعالج، الثوابت)",
    en: "Additional Info (Birth date, Insurance, Primary Doctor, Vitals)",
  },
  "Source :": { fr: "Source :", ar: "المصدر:", en: "Source:" },
  "Dernière mise à jour :": { fr: "Dernière mise à jour :", ar: "آخر تحديث:", en: "Last updated:" },
  "Déclaré par patient": { fr: "Déclaré par patient", ar: "مصرح به من المريض", en: "Patient-reported" },
  "Importé depuis document": { fr: "Importé depuis document", ar: "مستورد من وثيقة", en: "Imported from document" },
  "Groupe sanguin": { fr: "Groupe sanguin", ar: "فصيلة الدم", en: "Blood Type" },
  "Contact d'urgence": { fr: "Contact d'urgence", ar: "جهة اتصال الطوارئ", en: "Emergency Contact" },
  "Poids (kg)": { fr: "Poids (kg)", ar: "الوزن (كغ)", en: "Weight (kg)" },
  "Taille (cm)": { fr: "Taille (cm)", ar: "الطول (سم)", en: "Height (cm)" },
  "Antécédents / Pathologies chroniques": {
    fr: "Antécédents / Pathologies chroniques",
    ar: "السوابق / الأمراض المزمنة",
    en: "Medical History / Chronic Conditions",
  },

  // Dwak IA
  "Scanner un médicament": { fr: "Scanner un médicament", ar: "مسح دواء", en: "Scan a Medication" },
  "Ajoutez une photo de boîte, de blister ou d'ordonnance pour lancer l'analyse Vision & OCR.": {
    fr: "Ajoutez une photo de boîte, de blister ou d'ordonnance pour lancer l'analyse Vision & OCR.",
    ar: "أضف صورة علبة دواء أو شريط أقراص أو وصفة لبدء تحليل الرؤية و OCR.",
    en: "Add a photo of a box, blister pack, or prescription to start Vision & OCR analysis.",
  },
  "Réinitialiser / Nouveau scan": {
    fr: "Réinitialiser / Nouveau scan",
    ar: "إعادة تعيين / مسح جديد",
    en: "Reset / New Scan",
  },
  "Scanner une photo": { fr: "Scanner une photo", ar: "مسح صورة", en: "Scan a Photo" },
  "Sélectionné": { fr: "Sélectionné", ar: "محدد", en: "Selected" },
  "Tout afficher": { fr: "Tout afficher", ar: "عرض الكل", en: "Show All" },
  "Vue ciblée": { fr: "Vue ciblée", ar: "عرض محدد", en: "Focused View" },

  // Ordonnance & Suivi Temps Réel
  "Suivi de Traitement & Dates d'Expiration (Temps Réel)": {
    fr: "Suivi de Traitement & Dates d'Expiration (Temps Réel)",
    ar: "تتبع العلاج وتواريخ انتهاء الصلاحية (في الوقت الفعلي)",
    en: "Treatment & Expiry Tracker (Real-Time)",
  },
  "Chrono automatique par médicament • Alertes synchronisées à J-1 et en fin de traitement": {
    fr: "Chrono automatique par médicament • Alertes synchronisées à J-1 et en fin de traitement",
    ar: "مؤقت تلقائي لكل دواء • تنبيهات متزامنة قبل يوم واحد وعند انتهاء العلاج",
    en: "Auto countdown per medication • Synced alerts at D-1 and end of treatment",
  },
  "Tester un exemple": { fr: "Tester un exemple", ar: "تجربة مثال", en: "Test Sample" },
  "Importer une ordonnance": { fr: "Importer une ordonnance", ar: "استيراد وصفة طبية", en: "Import Prescription" },
  "Analyse en cours...": { fr: "Analyse en cours...", ar: "جارٍ التحليل...", en: "Analyzing..." },

  // Modale Vocale AUDIO
  "Assistant Vocal Médical": {
    fr: "Assistant Vocal Médical",
    ar: "المساعد الصوتي الطبي",
    en: "Medical Voice Assistant",
  },
  "Commencer à parler": { fr: "Commencer à parler", ar: "ابدأ التحدث", en: "Start Speaking" },
  "Arrêter et envoyer": { fr: "Arrêter et envoyer", ar: "إيقاف وإرسال", en: "Stop & Send" },
  "Fermer": { fr: "Fermer", ar: "إغلاق", en: "Close" },
  "Mode de réponse :": { fr: "Mode de réponse :", ar: "وضع الرد:", en: "Response mode:" },
  "Audio + Texte": { fr: "Audio + Texte", ar: "صوت + نص", en: "Audio + Text" },
  "Audio seul": { fr: "Audio seul", ar: "صوت فقط", en: "Audio only" },
  "Texte seul": { fr: "Texte seul", ar: "نص فقط", en: "Text only" },
  "Réécouter": { fr: "Réécouter", ar: "إعادة الاستماع", en: "Replay" },
  "Stop": { fr: "Stop", ar: "إيقاف", en: "Stop" },

  // Authentification & Isolation Patient
  "Espace Patient Personnel & Isolé": {
    fr: "Espace Patient Personnel & Isolé",
    ar: "فضاء المريض الشخصي والمعزول",
    en: "Personal & Isolated Patient Space",
  },
  "Connexion": { fr: "Connexion", ar: "تسجيل الدخول", en: "Sign In" },
  "Créer un compte": { fr: "Créer un compte", ar: "إنشاء حساب", en: "Create Account" },
  "Nom du patient": { fr: "Nom du patient", ar: "اسم المريض", en: "Patient Name" },
  "Mot de passe": { fr: "Mot de passe", ar: "كلمة المرور", en: "Password" },
  "Chargement...": { fr: "Chargement...", ar: "جارٍ التحميل...", en: "Loading..." },
  "Se connecter à mon espace": {
    fr: "Se connecter à mon espace",
    ar: "الدخول إلى فضائي الطبي",
    en: "Sign in to my space",
  },
  "Créer mon espace patient": {
    fr: "Créer mon espace patient",
    ar: "إنشاء فضائي الطبي",
    en: "Create my patient space",
  },
  "Déconnexion": { fr: "Déconnexion", ar: "تسجيل الخروج", en: "Sign Out" },
  "Vos ordonnances, médicaments scannés (Dwak IA) et profil médical sont isolés dans votre base IndexedDB locale et vérifiés automatiquement lors de chaque nouvel ajout.": {
    fr: "Vos ordonnances, médicaments scannés (Dwak IA) et profil médical sont isolés dans votre base IndexedDB locale et vérifiés automatiquement lors de chaque nouvel ajout.",
    ar: "تُحفظ وصفاتك الطبية والأدوية الممسوحة (دواء الذكي) وملفك الطبي بشكل معزول في قاعدة البيانات المحلية وتُفحص تلقائياً عند كل إضافة جديدة.",
    en: "Your prescriptions, scanned medications (Dwak AI), and medical profile are isolated in your local IndexedDB and automatically checked on every new addition.",
  },
};

export function translateKey(
  key: string,
  lang: AppLang,
  params?: Record<string, string | number>
): string {
  const entry = translations[key];
  let result = entry ? entry[lang] || entry.fr : key;
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      result = result.replace(`{${k}}`, String(v));
    });
  }
  return result;
}
