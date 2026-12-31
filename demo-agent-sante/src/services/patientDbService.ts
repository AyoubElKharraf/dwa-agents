/**
 * Service de persistance locale par patient basé sur IndexedDB (`marocpulse_patient_db`).
 * Garantit l'isolation complète des données (profil médical, scans Dwak IA, ordonnances,
 * notifications) entre comptes patients sans nécessiter de serveur backend pour le MVP.
 */
import type { MedicationItem, OrdonnanceData, SharedState } from "../types/agentTypes";
import type { MedicationNotification } from "./medicationTrackerService";
import type { AppLang } from "../i18n/translations";

export interface PatientUser {
  usernameKey: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

export interface PatientDbProfile {
  fullName: string;
  age: string;
  sex: "M" | "F";
  bloodType: string;
  emergencyContact: string;
  weight: string;
  height: string;
  renalFunction: string;
  hepaticFunction: string;
  pregnancyStatus: boolean;
  doctorNotes: string;
  conditions: string[];
  allergies: string[];
  currentMeds: string[];
  birthDate?: string;
  city?: string;
  insurance?: string;
  treatingDoctor?: string;
  bloodPressure?: string;
  hba1c?: string;
  updatedAt?: string;
  dataSource?: "Déclaré par patient" | "Importé depuis document";
  localized?: Partial<
    Record<
      AppLang,
      {
        fullName?: string;
        emergencyContact?: string;
        doctorNotes?: string;
        conditions?: string[];
        allergies?: string[];
        currentMeds?: string[];
      }
    >
  >;
}

export interface SavedDwakEntry {
  sessionId: string;
  scannedAt: string;
  medications: MedicationItem[];
  state: SharedState;
}

export interface SavedOrdonnanceEntry {
  sessionId: string;
  importedAt: string;
  ordonnance: OrdonnanceData;
  medications: MedicationItem[];
  state: SharedState;
}

export interface PatientRecord {
  usernameKey: string;
  profile: PatientDbProfile;
  dwakState: SharedState | null;
  dwakHistory: SavedDwakEntry[];
  ordonnanceState: SharedState | null;
  ordonnanceHistory: SavedOrdonnanceEntry[];
  notifications: MedicationNotification[];
  updatedAt: string;
}

const DB_NAME = "marocpulse_patient_db";
const DB_VERSION = 1;
const STORE_USERS = "users";
const STORE_RECORDS = "patient_records";
const SESSION_KEY = "marocpulse_active_user_key";

/** Normalise le nom du patient en clé stable insensible à la casse et aux accents. */
export function normalizeUsername(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, "_");
}

/** Calcule l'empreinte SHA-256 du mot de passe via Web Crypto (repli Base64 si indisponible). */
export async function hashPassword(password: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(password);
    const buffer = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return btoa(unescape(encodeURIComponent(password)));
}

export function createDefaultProfile(displayName: string): PatientDbProfile {
  return {
    fullName: displayName.trim(),
    age: "",
    sex: "M",
    bloodType: "",
    emergencyContact: "",
    weight: "",
    height: "",
    renalFunction: "Non renseigné",
    hepaticFunction: "Non renseigné",
    pregnancyStatus: false,
    doctorNotes: "",
    conditions: [],
    allergies: [],
    currentMeds: [],
    birthDate: "",
    city: "",
    insurance: "",
    treatingDoctor: "",
    bloodPressure: "",
    hba1c: "",
    updatedAt: new Date().toLocaleDateString("fr-FR"),
    dataSource: "Déclaré par patient",
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_USERS)) {
        db.createObjectStore(STORE_USERS, { keyPath: "usernameKey" });
      }
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        db.createObjectStore(STORE_RECORDS, { keyPath: "usernameKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Erreur ouverture IndexedDB"));
  });
}

function getFromStore<T>(storeName: string, key: string): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      })
  );
}

function putInStore<T>(storeName: string, value: T): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.put(value);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      })
  );
}

/** Crée un nouveau compte patient et initialise son espace IndexedDB isolé. */
export async function registerPatient(
  name: string,
  password: string
): Promise<{ user: PatientUser; record: PatientRecord }> {
  const displayName = name.trim();
  const usernameKey = normalizeUsername(displayName);
  if (!usernameKey || password.length < 4) {
    throw new Error("Nom invalide ou mot de passe trop court (min. 4 caractères).");
  }

  const existing = await getFromStore<PatientUser>(STORE_USERS, usernameKey);
  if (existing) {
    throw new Error("Ce compte patient existe déjà. Connectez-vous avec votre mot de passe.");
  }

  const user: PatientUser = {
    usernameKey,
    displayName,
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  const record: PatientRecord = {
    usernameKey,
    profile: createDefaultProfile(displayName),
    dwakState: null,
    dwakHistory: [],
    ordonnanceState: null,
    ordonnanceHistory: [],
    notifications: [],
    updatedAt: new Date().toISOString(),
  };

  await putInStore(STORE_USERS, user);
  await putInStore(STORE_RECORDS, record);
  localStorage.setItem(SESSION_KEY, usernameKey);
  return { user, record };
}

/** Vérifie les identifiants patient et charge ses données isolées depuis IndexedDB. */
export async function loginPatient(
  name: string,
  password: string
): Promise<{ user: PatientUser; record: PatientRecord }> {
  const usernameKey = normalizeUsername(name);
  if (!usernameKey || !password) {
    throw new Error("Veuillez saisir votre nom et votre mot de passe.");
  }

  const user = await getFromStore<PatientUser>(STORE_USERS, usernameKey);
  if (!user) {
    throw new Error("Aucun compte trouvé avec ce nom. Créez un compte si c'est votre première visite.");
  }

  const hash = await hashPassword(password);
  if (user.passwordHash !== hash) {
    throw new Error("Mot de passe incorrect.");
  }

  const record =
    (await getFromStore<PatientRecord>(STORE_RECORDS, usernameKey)) || {
      usernameKey,
      profile: createDefaultProfile(user.displayName),
      dwakState: null,
      dwakHistory: [],
      ordonnanceState: null,
      ordonnanceHistory: [],
      notifications: [],
      updatedAt: new Date().toISOString(),
    };

  localStorage.setItem(SESSION_KEY, usernameKey);
  return { user, record };
}

/** Restaure la session active après rechargement de la page si présente dans localStorage. */
export async function restoreActiveSession(): Promise<{
  user: PatientUser;
  record: PatientRecord;
} | null> {
  const usernameKey = localStorage.getItem(SESSION_KEY);
  if (!usernameKey) return null;

  try {
    const user = await getFromStore<PatientUser>(STORE_USERS, usernameKey);
    if (!user) return null;
    const record =
      (await getFromStore<PatientRecord>(STORE_RECORDS, usernameKey)) || {
        usernameKey,
        profile: createDefaultProfile(user.displayName),
        dwakState: null,
        dwakHistory: [],
        ordonnanceState: null,
        ordonnanceHistory: [],
        notifications: [],
        updatedAt: new Date().toISOString(),
      };
    return { user, record };
  } catch {
    return null;
  }
}

export async function savePatientRecord(record: PatientRecord): Promise<void> {
  await putInStore(STORE_RECORDS, {
    ...record,
    updatedAt: new Date().toISOString(),
  });
}

export function logoutPatient(): void {
  localStorage.removeItem(SESSION_KEY);
}
