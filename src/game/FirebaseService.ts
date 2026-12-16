import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  disableNetwork,
  doc,
  enableNetwork,
  Firestore,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Database,
  getDatabase,
  onDisconnect as rtdbOnDisconnect,
  onValue as rtdbOnValue,
  ref as rtdbRef,
  remove as rtdbRemove,
  serverTimestamp as rtdbServerTimestamp,
  set as rtdbSet,
  get as rtdbGet,
  update as rtdbUpdate,
} from 'firebase/database';
import { CLAN_CONSTANTS, PETS, SKINS, TRAILS } from './data';
import { createDefaultSave, mergeSaveData, SaveSystem } from './SaveSystem';
import {
  ADMIN_GOD_PROMO_CODE,
  ADMIN_GOD_PROMO_COINS,
  applyAdminGodPromoToSave,
  sanitizeClanName,
  sanitizeClanTag,
} from './rules';
import {
  ClanIconId,
  ClanInfo,
  ClanInviteItem,
  ClanLeaderboardRow,
  ClanMemberInfo,
  CloudUserProfile,
  DirectMessage,
  FriendProfileInfo,
  FriendRequestItem,
  GlobalLeaderboardRow,
  LivePresenceCounts,
  LobbyInviteItem,
  PetId,
  PresenceStatus,
  PromoRedeemResult,
  PublicPlayerProfile,
  RtdbPresenceEntry,
  RtdbPresenceMode,
  RtdbPresenceSubMode,
  SaveData,
  TrailId,
} from './types';

const firebaseConfig = {
  apiKey: "AIzaSyDlumRUJMZpQ7kFGfjodw21k56oEabgdgU",
  authDomain: "fatrush.firebaseapp.com",
  projectId: "fatrush",
  storageBucket: "fatrush.firebasestorage.app",
  messagingSenderId: "819128769882",
  appId: "1:819128769882:web:20760b58cebbc7805f2763",
  measurementId: "G-R8NKW3FTMW",
  databaseURL: "https://fatrush-default-rtdb.europe-west1.firebasedatabase.app"
};

const CLOUD_SESSION_KEY = 'fat_rush_cloud_session_v1';
const CACHED_PROFILE_KEY = 'fat_rush_cached_cloud_profile_v1';
const QUOTA_COOLDOWN_KEY = 'fat_rush_firestore_quota_until_v1';
const LOCAL_USERS_KEY = 'fat_rush_local_users_v1';
const LOCAL_CLANS_KEY = 'fat_rush_local_clans_v1';
export const DEVICE_LOCK_STORAGE_KEY = 'fatrush_device_lock';

const FIRESTORE_QUOTA_COOLDOWN_MS = 5 * 60 * 1000;
const AUTH_FIRESTORE_TIMEOUT_MS = 10000;
const FIRESTORE_READ_TIMEOUT_MS = 8000;
const LEADERBOARD_CACHE_TTL_MS = 60_000;
const CLAN_SEARCH_CACHE_TTL_MS = 60_000;
const FRIENDS_CACHE_TTL_MS = 45_000;
const CLAN_MEMBERS_CACHE_TTL_MS = 45_000;

function withFirestoreTimeout<T>(
  promise: Promise<T>,
  timeoutMs = AUTH_FIRESTORE_TIMEOUT_MS,
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new Error('FIRESTORE_TIMEOUT')), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== undefined) clearTimeout(timerId);
  });
}

async function withFirestoreRetry<T>(
  operation: () => Promise<T>,
  timeoutMs = FIRESTORE_READ_TIMEOUT_MS,
  maxAttempts = 2,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withFirestoreTimeout(operation(), timeoutMs);
    } catch (err) {
      lastErr = err;
      if (isFirestoreQuotaError(err) || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw lastErr;
}

let firebaseApp: FirebaseApp | null = null;
let firestoreDb: Firestore | null = null;
let realtimeDb: Database | null = null;
let quotaCooldownUntil = 0;
let quotaCooldownHydrated = false;
let networkDisabledByQuota = false;
const activeSnapshotUnsubs = new Set<() => void>();

let globalLeaderboardCache: { rows: GlobalLeaderboardRow[]; expiresAt: number } | null = null;
let globalLeaderboardInFlight: Promise<GlobalLeaderboardRow[]> | null = null;
let trophyLeaderboardCache: { rows: GlobalLeaderboardRow[]; expiresAt: number } | null = null;
let trophyLeaderboardInFlight: Promise<GlobalLeaderboardRow[]> | null = null;
const publicProfileCache = new Map<
  string,
  { profile: PublicPlayerProfile; respectSenders: string[]; friendIds: string[]; expiresAt: number }
>();
let onlineCountCache: { count: number; expiresAt: number } | null = null;
let topClansCache: { rows: ClanLeaderboardRow[]; expiresAt: number } | null = null;
let topClansInFlight: Promise<ClanLeaderboardRow[]> | null = null;
let clansListCache: { rows: ClanLeaderboardRow[]; expiresAt: number } | null = null;
let clansListInFlight: Promise<ClanLeaderboardRow[]> | null = null;
const friendsListCache = new Map<string, { rows: FriendProfileInfo[]; expiresAt: number }>();
const friendsListInFlight = new Map<string, Promise<FriendProfileInfo[]>>();
const clanMembersCache = new Map<
  string,
  { data: { members: ClanMemberInfo[]; totalBestWeight: number }; expiresAt: number }
>();
const clanMembersInFlight = new Map<
  string,
  Promise<{ members: ClanMemberInfo[]; totalBestWeight: number }>
>();
let lastSyncedProfileSnapshot: { key: string; at: number } | null = null;
let lastHeartbeatSnapshot: { key: string; at: number } | null = null;

export function isFirestoreQuotaError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code.toLowerCase() === 'resource-exhausted') {
      return true;
    }
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string') {
      const lower = message.toLowerCase();
      if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
        return true;
      }
    }
  }
  if (typeof err === 'string') {
    const lower = err.toLowerCase();
    return lower.includes('resource-exhausted') || lower.includes('quota exceeded');
  }
  return false;
}

function hydrateQuotaCooldown(): void {
  if (quotaCooldownHydrated) return;
  quotaCooldownHydrated = true;
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(QUOTA_COOLDOWN_KEY);
    const parsed = raw ? Number(raw) : 0;
    if (Number.isFinite(parsed) && parsed > Date.now()) {
      quotaCooldownUntil = parsed;
    }
  } catch {
    // ignore storage errors
  }
}

export function isFirestoreQuotaCooldownActive(): boolean {
  hydrateQuotaCooldown();
  return Date.now() < quotaCooldownUntil;
}

export function resetFirestoreQuotaCooldownForTests(): void {
  quotaCooldownUntil = 0;
  quotaCooldownHydrated = true;
  networkDisabledByQuota = false;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(QUOTA_COOLDOWN_KEY);
    } catch {
      // ignore
    }
  }
}

export function registerQuotaManagedUnsub(unsub: Unsubscribe): Unsubscribe {
  let active = true;
  const wrapped = () => {
    if (!active) return;
    active = false;
    activeSnapshotUnsubs.delete(wrapped);
    try {
      unsub();
    } catch {
      // ignore
    }
  };
  activeSnapshotUnsubs.add(wrapped);
  return wrapped;
}

export function markFirestoreQuotaExhausted(err?: unknown): boolean {
  if (err !== undefined && !isFirestoreQuotaError(err)) {
    return false;
  }
  quotaCooldownHydrated = true;
  quotaCooldownUntil = Date.now() + FIRESTORE_QUOTA_COOLDOWN_MS;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(QUOTA_COOLDOWN_KEY, String(quotaCooldownUntil));
    } catch {
      // ignore
    }
  }
  const toDetach = Array.from(activeSnapshotUnsubs);
  activeSnapshotUnsubs.clear();
  for (const unsub of toDetach) {
    try {
      unsub();
    } catch {
      // ignore
    }
  }
  if (firestoreDb && !networkDisabledByQuota) {
    networkDisabledByQuota = true;
    void disableNetwork(firestoreDb).catch(() => {});
  }
  return true;
}

export async function ensureFirestoreReady(): Promise<boolean> {
  if (isFirestoreQuotaCooldownActive()) return false;
  if (networkDisabledByQuota && firestoreDb) {
    networkDisabledByQuota = false;
    try {
      await enableNetwork(firestoreDb);
    } catch {
      // ignore network resume errors
    }
  }
  return true;
}

export function invalidateLeaderboardAndClanCaches(): void {
  topClansCache = null;
  clansListCache = null;
}

export function invalidateFriendsCache(nicknameLower?: string): void {
  if (nicknameLower) {
    friendsListCache.delete(nicknameLower);
  } else {
    friendsListCache.clear();
  }
}

export function isFirebaseConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

function readLocalUsers(): Record<string, CloudUserProfile> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CloudUserProfile>) : {};
  } catch {
    return {};
  }
}

function writeLocalUsers(users: Record<string, CloudUserProfile>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

function readLocalClans(): Record<string, ClanInfo> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_CLANS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ClanInfo>) : {};
  } catch {
    return {};
  }
}

function writeLocalClans(clans: Record<string, ClanInfo>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CLANS_KEY, JSON.stringify(clans));
  } catch {
    // ignore storage errors
  }
}

function cacheLocalClan(clan: ClanInfo): void {
  const clans = readLocalClans();
  clans[clan.id] = clan;
  writeLocalClans(clans);
}

export function getDb(): Firestore {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured');
  }
  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!firestoreDb) {
    try {
      firestoreDb = initializeFirestore(firebaseApp, {
        experimentalAutoDetectLongPolling: true,
      });
    } catch {
      firestoreDb = getFirestore(firebaseApp);
    }
  }
  return firestoreDb;
}

export function getRtdb(): Database {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase is not configured');
  }
  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!realtimeDb) {
    realtimeDb = getDatabase(firebaseApp, firebaseConfig.databaseURL);
  }
  return realtimeDb;
}

export {
  rtdbRef,
  rtdbSet,
  rtdbGet,
  rtdbUpdate,
  rtdbRemove,
  rtdbOnValue,
  rtdbOnDisconnect,
  rtdbServerTimestamp,
};

interface StoredCloudSession {
  nicknameLower: string;
  sessionToken: string;
}

function readStoredSession(): StoredCloudSession | null {
  try {
    const raw = window.localStorage.getItem(CLOUD_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCloudSession>;
    if (
      typeof parsed.nicknameLower === 'string' &&
      parsed.nicknameLower.length >= 2 &&
      typeof parsed.sessionToken === 'string' &&
      parsed.sessionToken.length >= 16
    ) {
      return {
        nicknameLower: parsed.nicknameLower,
        sessionToken: parsed.sessionToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredCloudSession): void {
  try {
    window.localStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

function readCachedCloudProfile(nicknameLower: string): CloudUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHED_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudUserProfile;
    if (parsed && parsed.nicknameLower === nicknameLower) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedCloudProfile(profile: CloudUserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function logoutCloudSession(): void {
  lastSyncedProfileSnapshot = null;
  lastHeartbeatSnapshot = null;
  try {
    window.localStorage.removeItem(CLOUD_SESSION_KEY);
    window.localStorage.removeItem(CACHED_PROFILE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearAllAccountStorage(): void {
  lastSyncedProfileSnapshot = null;
  lastHeartbeatSnapshot = null;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem('fat_rush_save_v1');
    window.localStorage.removeItem(CLOUD_SESSION_KEY);
    window.localStorage.removeItem(CACHED_PROFILE_KEY);
    window.localStorage.removeItem(DEVICE_LOCK_STORAGE_KEY);
    window.localStorage.removeItem(QUOTA_COOLDOWN_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // ignore sessionStorage errors
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(hashBuffer);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a 64-bit style hex if crypto.subtle unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

function getProfileSessionToken(profile: CloudUserProfile & { password?: unknown }): string {
  if (typeof profile.passwordHash === 'string' && profile.passwordHash.length > 0) {
    return profile.passwordHash;
  }
  if (typeof profile.password === 'string' && profile.password.length > 0) {
    return profile.password;
  }
  return profile.nicknameLower;
}

async function verifyProfilePassword(
  userData: CloudUserProfile & { password?: unknown },
  inputPassword: string,
): Promise<boolean> {
  const hasHash = typeof userData.passwordHash === 'string' && userData.passwordHash.length > 0;
  const hasSalt = typeof userData.passwordSalt === 'string' && userData.passwordSalt.length > 0;

  if (hasHash && hasSalt) {
    const candidateHash = await hashPassword(inputPassword, userData.passwordSalt);
    if (candidateHash === userData.passwordHash) return true;
    const trimmed = inputPassword.trim();
    if (trimmed !== inputPassword) {
      const trimmedHash = await hashPassword(trimmed, userData.passwordSalt);
      if (trimmedHash === userData.passwordHash) return true;
    }
    return false;
  }
  if (typeof userData.password === 'string') {
    return userData.password === inputPassword || userData.password === inputPassword.trim();
  }
  if (hasHash) {
    const candidateWithColon = await hashPassword(inputPassword, '');
    if (candidateWithColon === userData.passwordHash) return true;
    const candidatePlain = await sha256Hex(inputPassword);
    return candidatePlain === userData.passwordHash;
  }
  return false;
}

function generateSaltHex(): string {
  const arr = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface LocalDeviceLock {
  nickname: string;
  createdAt: number;
}

export function readLocalDeviceLock(): LocalDeviceLock | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEVICE_LOCK_STORAGE_KEY);
    if (!raw || raw.trim().length === 0) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<LocalDeviceLock>;
      if (typeof parsed.nickname === 'string' && parsed.nickname.trim().length >= 2) {
        return {
          nickname: parsed.nickname.trim(),
          createdAt: Number(parsed.createdAt ?? 0),
        };
      }
    } catch {
      // Support plain nickname string format as well
      const trimmed = raw.trim();
      if (trimmed.length >= 2) {
        return { nickname: trimmed, createdAt: 0 };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeLocalDeviceLock(nickname: string): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: LocalDeviceLock = {
      nickname: nickname.trim(),
      createdAt: Date.now(),
    };
    window.localStorage.setItem(DEVICE_LOCK_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalDeviceLock(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEVICE_LOCK_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export type AuthErrorCode =
  | 'INVALID_NICKNAME'
  | 'PASSWORD_TOO_SHORT'
  | 'NICKNAME_TAKEN'
  | 'DEVICE_LOCKED'
  | 'ACCOUNT_NOT_FOUND'
  | 'INVALID_CREDENTIALS'
  | 'NETWORK_ERROR';

export interface AuthResult {
  ok: boolean;
  error?: AuthErrorCode;
  errorMessage?: string;
  lockedNickname?: string;
  profile?: CloudUserProfile;
  saveData?: SaveData;
}

export function validateNickname(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 16) return null;
  if (!/^[\p{L}\p{N}_\- ]{2,16}$/u.test(trimmed)) return null;
  return trimmed;
}

async function findUserDocInFirestore(
  db: Firestore,
  rawNickname: string,
): Promise<{
  ref: ReturnType<typeof doc>;
  data: CloudUserProfile;
  docId: string;
} | null> {
  const trimmed = rawNickname.trim().replace(/\s+/g, ' ');
  const nicknameLower = trimmed.toLowerCase();
  if (nicknameLower.length < 2) return null;

  const lowerRef = doc(db, 'users', nicknameLower);
  const lowerSnap = await withFirestoreTimeout(getDoc(lowerRef), AUTH_FIRESTORE_TIMEOUT_MS);
  if (lowerSnap.exists()) {
    return {
      ref: lowerRef,
      data: lowerSnap.data() as CloudUserProfile,
      docId: lowerSnap.id,
    };
  }

  if (trimmed !== nicknameLower) {
    const exactRef = doc(db, 'users', trimmed);
    const exactSnap = await withFirestoreTimeout(getDoc(exactRef), AUTH_FIRESTORE_TIMEOUT_MS);
    if (exactSnap.exists()) {
      return {
        ref: exactRef,
        data: exactSnap.data() as CloudUserProfile,
        docId: exactSnap.id,
      };
    }
  }

  const byLowerQ = query(
    collection(db, 'users'),
    where('nicknameLower', '==', nicknameLower),
    limit(1),
  );
  const byLowerSnap = await withFirestoreTimeout(getDocs(byLowerQ), AUTH_FIRESTORE_TIMEOUT_MS);
  if (!byLowerSnap.empty) {
    const docSnap = byLowerSnap.docs[0];
    return {
      ref: docSnap.ref,
      data: docSnap.data() as CloudUserProfile,
      docId: docSnap.id,
    };
  }

  const byNickQ = query(collection(db, 'users'), where('nickname', '==', trimmed), limit(1));
  const byNickSnap = await withFirestoreTimeout(getDocs(byNickQ), AUTH_FIRESTORE_TIMEOUT_MS);
  if (!byNickSnap.empty) {
    const docSnap = byNickSnap.docs[0];
    return {
      ref: docSnap.ref,
      data: docSnap.data() as CloudUserProfile,
      docId: docSnap.id,
    };
  }

  // Case-insensitive scan across users collection if docId/nickname casing differs
  const allSnap = await withFirestoreTimeout(getDocs(collection(db, 'users')), AUTH_FIRESTORE_TIMEOUT_MS);
  for (const docSnap of allSnap.docs) {
    const data = docSnap.data() as CloudUserProfile;
    const candidateLower = String(data.nicknameLower || data.nickname || docSnap.id)
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
    if (candidateLower === nicknameLower || docSnap.id.trim().toLowerCase() === nicknameLower) {
      return {
        ref: docSnap.ref,
        data,
        docId: docSnap.id,
      };
    }
  }

  return null;
}

export async function registerCloudAccount(
  rawNickname: string,
  password: string,
  baseSave: SaveData,
): Promise<AuthResult> {
  const nickname = validateNickname(rawNickname);
  if (!nickname) {
    return { ok: false, error: 'INVALID_NICKNAME' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'PASSWORD_TOO_SHORT' };
  }

  const nicknameLower = nickname.toLowerCase();
  const baseNickLower = (baseSave.nickname ?? '').trim().toLowerCase();
  const safeBaseSave =
    baseNickLower.length > 0 && baseNickLower !== nicknameLower
      ? createDefaultSave(baseSave.language)
      : baseSave;

  if (!isFirebaseConfigured()) {
    const localLock = readLocalDeviceLock();
    if (localLock) {
      return { ok: false, error: 'DEVICE_LOCKED', lockedNickname: localLock.nickname };
    }
    const users = readLocalUsers();
    if (users[nicknameLower]) {
      return { ok: false, error: 'NICKNAME_TAKEN' };
    }
    const salt = generateSaltHex();
    const passwordHash = await hashPassword(password, salt);
    const now = Date.now();
    const cleanSave: SaveData = mergeSaveData({ ...safeBaseSave, nickname });
    const profile: CloudUserProfile = {
      nickname,
      nicknameLower,
      passwordHash,
      passwordSalt: salt,
      deviceId: 'local',
      createdIp: '',
      createdAt: now,
      lastSeen: now,
      presenceStatus: 'online',
      lobbyCode: null,
      bestWeight: cleanSave.stats.maxWeightEver,
      bestSurvivalTime: cleanSave.stats.bestSurvivalTime,
      onlineWins: cleanSave.stats.onlineWins,
      trophies: cleanSave.trophies ?? 0,
      maxTrophies: cleanSave.maxTrophies ?? 0,
      selectedCharacter: cleanSave.selectedCharacter,
      selectedSkinId: cleanSave.selectedSkins[cleanSave.selectedCharacter],
      clanId: cleanSave.clanId ?? null,
      clanTag: cleanSave.clanTag ?? null,
      statusMotto: (cleanSave.statusMotto ?? '').trim().slice(0, 60),
      friends: [],
      saveData: cleanSave,
    };
    users[nicknameLower] = profile;
    writeLocalUsers(users);
    writeLocalDeviceLock(nickname);
    writeStoredSession({ nicknameLower, sessionToken: passwordHash });
    return { ok: true, profile, saveData: cleanSave };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
  const db = getDb();

  try {
    // 1. Check nickname availability across Firestore BEFORE creating anything
    const existing = await findUserDocInFirestore(db, nickname);
    if (existing) {
      return { ok: false, error: 'NICKNAME_TAKEN' };
    }

    // 2. Anti-twink check via browser-local device lock
    const localLock = readLocalDeviceLock();
    if (localLock) {
      const lockOwner = await findUserDocInFirestore(db, localLock.nickname).catch(() => null);
      if (lockOwner) {
        return {
          ok: false,
          error: 'DEVICE_LOCKED',
          lockedNickname: lockOwner.data.nickname || localLock.nickname,
        };
      }
      // Stale local lock (e.g. from offline/local-only session before Firebase config fix)
      clearLocalDeviceLock();
    }

    // 3. Create salted password hash & clean profile
    const salt = generateSaltHex();
    const passwordHash = await hashPassword(password, salt);
    const now = Date.now();
    const cleanSave: SaveData = mergeSaveData({
      ...safeBaseSave,
      nickname,
    });

    const profile: CloudUserProfile = {
      nickname,
      nicknameLower,
      passwordHash,
      passwordSalt: salt,
      deviceId: 'local',
      createdIp: '',
      createdAt: now,
      lastSeen: now,
      presenceStatus: 'online',
      lobbyCode: null,
      bestWeight: cleanSave.stats.maxWeightEver,
      bestSurvivalTime: cleanSave.stats.bestSurvivalTime,
      onlineWins: cleanSave.stats.onlineWins,
      trophies: cleanSave.trophies ?? 0,
      maxTrophies: cleanSave.maxTrophies ?? 0,
      selectedCharacter: cleanSave.selectedCharacter,
      selectedSkinId: cleanSave.selectedSkins[cleanSave.selectedCharacter],
      clanId: cleanSave.clanId ?? null,
      clanTag: cleanSave.clanTag ?? null,
      statusMotto: (cleanSave.statusMotto ?? '').trim().slice(0, 60),
      friends: [],
      saveData: cleanSave,
    };

    const userRef = doc(db, 'users', nicknameLower);
    await withFirestoreTimeout(setDoc(userRef, profile), AUTH_FIRESTORE_TIMEOUT_MS);

    // 4. Write browser-local anti-twink key & auto-login session token
    lastSyncedProfileSnapshot = null;
    lastHeartbeatSnapshot = null;
    globalLeaderboardCache = null;
    trophyLeaderboardCache = null;
    friendsListCache.clear();
    writeLocalDeviceLock(nickname);
    writeStoredSession({ nicknameLower, sessionToken: passwordHash });
    writeCachedCloudProfile(profile);

    return { ok: true, profile, saveData: cleanSave };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export type ChangePasswordErrorCode =
  | 'INVALID_CURRENT_PASSWORD'
  | 'PASSWORD_TOO_SHORT'
  | 'NOT_OWNER'
  | 'NETWORK_ERROR';

export interface ChangePasswordResult {
  ok: boolean;
  error?: ChangePasswordErrorCode;
}

export async function changeCloudPassword(
  rawNickname: string,
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  const nickname = validateNickname(rawNickname);
  if (!nickname) {
    return { ok: false, error: 'NOT_OWNER' };
  }
  if (newPassword.length < 4) {
    return { ok: false, error: 'PASSWORD_TOO_SHORT' };
  }

  const nicknameLower = nickname.toLowerCase();
  const localLock = readLocalDeviceLock();
  if (localLock && localLock.nickname.trim().toLowerCase() !== nicknameLower) {
    return { ok: false, error: 'NOT_OWNER' };
  }

  const session = readStoredSession();
  if (session && session.nicknameLower !== nicknameLower) {
    return { ok: false, error: 'NOT_OWNER' };
  }

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const profile = users[nicknameLower];
    if (!profile) return { ok: false, error: 'NOT_OWNER' };
    if (!(await verifyProfilePassword(profile, currentPassword))) {
      return { ok: false, error: 'INVALID_CURRENT_PASSWORD' };
    }
    const nextSalt = generateSaltHex();
    const nextHash = await hashPassword(newPassword, nextSalt);
    const { password: _legacyPlain, ...cleanProfile } = profile as CloudUserProfile & {
      password?: unknown;
    };
    const updatedProfile: CloudUserProfile = {
      ...cleanProfile,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
      lastSeen: Date.now(),
    };
    users[nicknameLower] = updatedProfile;
    writeLocalUsers(users);
    writeStoredSession({ nicknameLower, sessionToken: nextHash });
    writeCachedCloudProfile(updatedProfile);
    return { ok: true };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
  const db = getDb();
  try {
    const found = await withFirestoreRetry(
      () => findUserDocInFirestore(db, nickname),
      FIRESTORE_READ_TIMEOUT_MS,
      2,
    );
    if (!found) {
      return { ok: false, error: 'NOT_OWNER' };
    }
    const profile = found.data;
    if (!(await verifyProfilePassword(profile, currentPassword))) {
      return { ok: false, error: 'INVALID_CURRENT_PASSWORD' };
    }

    const nextSalt = generateSaltHex();
    const nextHash = await hashPassword(newPassword, nextSalt);
    await withFirestoreTimeout(
      updateDoc(found.ref, {
        passwordSalt: nextSalt,
        passwordHash: nextHash,
        password: deleteField(),
        lastSeen: Date.now(),
      }),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );
    const { password: _legacyPlain, ...cleanProfile } = profile as CloudUserProfile & {
      password?: unknown;
    };
    const updatedProfile: CloudUserProfile = {
      ...cleanProfile,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
      lastSeen: Date.now(),
    };
    writeStoredSession({ nicknameLower, sessionToken: nextHash });
    writeCachedCloudProfile(updatedProfile);
    return { ok: true };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export const changeUserPassword = changeCloudPassword;

export interface DeleteAccountResult {
  ok: boolean;
  error?: 'NOT_FOUND' | 'NETWORK_ERROR';
  errorMessage?: string;
}

export async function deleteUserAccount(rawNickname: string): Promise<DeleteAccountResult> {
  const trimmed = rawNickname.trim().replace(/\s+/g, ' ');
  const userLower = trimmed.toLowerCase();
  if (userLower.length < 2) {
    clearAllAccountStorage();
    return { ok: true };
  }

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const profile = users[userLower];
    if (profile?.clanId) {
      await leaveOrDisbandClan(profile.nickname || trimmed, profile.clanId, false);
    }
    delete users[userLower];
    writeLocalUsers(users);
    clearAllAccountStorage();
    return { ok: true };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }

  const db = getDb();
  try {
    const found = await withFirestoreRetry(
      () => findUserDocInFirestore(db, trimmed),
      FIRESTORE_READ_TIMEOUT_MS,
      2,
    );

    const canonicalLower = (found?.data.nicknameLower || userLower).trim().toLowerCase();
    const clanId = found?.data.clanId ?? null;

    if (clanId) {
      const clanRef = doc(db, 'clans', clanId);
      const clanSnap = await withFirestoreTimeout(getDoc(clanRef), AUTH_FIRESTORE_TIMEOUT_MS).catch(
        () => null,
      );
      if (clanSnap?.exists()) {
        const clan = toClanInfo(clanSnap.id, clanSnap.data() as Record<string, unknown>);
        const remaining = clan.memberNicknames.filter((m) => m !== canonicalLower && m !== userLower);
        if (remaining.length === 0) {
          await deleteDoc(clanRef).catch(() => {});
        } else {
          const updates: Record<string, unknown> = {
            memberNicknames: remaining,
          };
          if (clan.leaderNicknameLower === canonicalLower || clan.leaderNicknameLower === userLower) {
            const nextLeaderLower = remaining[0];
            let nextLeaderDisplay = nextLeaderLower;
            const nextLeaderSnap = await getDoc(doc(db, 'users', nextLeaderLower)).catch(() => null);
            if (nextLeaderSnap?.exists()) {
              const d = nextLeaderSnap.data() as Partial<CloudUserProfile>;
              if (d.nickname) nextLeaderDisplay = d.nickname;
            }
            updates.leaderNickname = nextLeaderDisplay;
            updates.leaderNicknameLower = nextLeaderLower;
          }
          await updateDoc(clanRef, updates).catch(() => {});
          await recomputeClanTotalWeight(clanId).catch(() => {});
        }
        clanMembersCache.delete(clanId);
      }
    }

    if (found) {
      await withFirestoreTimeout(deleteDoc(found.ref), AUTH_FIRESTORE_TIMEOUT_MS);
    }
    if (!found || found.docId !== canonicalLower) {
      await withFirestoreTimeout(deleteDoc(doc(db, 'users', canonicalLower)), AUTH_FIRESTORE_TIMEOUT_MS).catch(
        () => {},
      );
    }

    invalidateLeaderboardAndClanCaches();
    clearAllAccountStorage();
    return { ok: true };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    const errMsg = err instanceof Error ? err.message : 'Delete failed';
    return { ok: false, error: 'NETWORK_ERROR', errorMessage: errMsg };
  }
}

export async function verifyCloudAccountPassword(
  rawNickname: string,
  password: string,
): Promise<{ ok: boolean; error?: 'INVALID_PASSWORD' | 'NETWORK_ERROR' }> {
  if (!password || password.length < 1) {
    return { ok: false, error: 'INVALID_PASSWORD' };
  }
  const nickname = validateNickname(rawNickname);
  const nicknameLower = (nickname ?? rawNickname.trim()).toLowerCase();
  if (nicknameLower.length < 2) {
    return { ok: false, error: 'INVALID_PASSWORD' };
  }

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const profile = users[nicknameLower];
    if (!profile) return { ok: false, error: 'INVALID_PASSWORD' };
    return (await verifyProfilePassword(profile, password))
      ? { ok: true }
      : { ok: false, error: 'INVALID_PASSWORD' };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }

  const db = getDb();
  try {
    const found = await withFirestoreRetry(
      () => findUserDocInFirestore(db, nickname ?? rawNickname),
      FIRESTORE_READ_TIMEOUT_MS,
      2,
    );
    if (!found) {
      return { ok: false, error: 'INVALID_PASSWORD' };
    }
    return (await verifyProfilePassword(found.data, password))
      ? { ok: true }
      : { ok: false, error: 'INVALID_PASSWORD' };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function resetCloudAccountProgress(
  rawNickname: string,
  resetSave: SaveData,
): Promise<void> {
  const nicknameLower = rawNickname.trim().toLowerCase();
  if (nicknameLower.length < 2) return;
  lastSyncedProfileSnapshot = null;

  const nextSelectedSkinId = resetSave.selectedSkins[resetSave.selectedCharacter];
  const now = Date.now();

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const existing = users[nicknameLower];
    if (existing) {
      users[nicknameLower] = {
        ...existing,
        saveData: resetSave,
        bestWeight: resetSave.stats.maxWeightEver,
        bestSurvivalTime: 0,
        onlineWins: 0,
        trophies: 0,
        maxTrophies: 0,
        selectedCharacter: resetSave.selectedCharacter,
        selectedSkinId: nextSelectedSkinId,
        clanId: null,
        clanTag: null,
        lastSeen: now,
      };
      writeLocalUsers(users);
    }
    return;
  }

  const cached = readCachedCloudProfile(nicknameLower);
  if (cached) {
    writeCachedCloudProfile({
      ...cached,
      saveData: resetSave,
      bestWeight: resetSave.stats.maxWeightEver,
      bestSurvivalTime: 0,
      onlineWins: 0,
      trophies: 0,
      maxTrophies: 0,
      selectedCharacter: resetSave.selectedCharacter,
      selectedSkinId: nextSelectedSkinId,
      clanId: null,
      clanTag: null,
      lastSeen: now,
    });
  }

  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    await withFirestoreTimeout(
      updateDoc(doc(db, 'users', nicknameLower), {
        saveData: resetSave,
        bestWeight: resetSave.stats.maxWeightEver,
        bestSurvivalTime: 0,
        onlineWins: 0,
        trophies: 0,
        maxTrophies: 0,
        selectedCharacter: resetSave.selectedCharacter,
        selectedSkinId: nextSelectedSkinId,
        clanId: null,
        clanTag: null,
        lastSeen: now,
      }),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function loginCloudAccount(
  rawNickname: string,
  password: string,
): Promise<AuthResult> {
  const trimmedNickname = rawNickname.trim().replace(/\s+/g, ' ');
  if (trimmedNickname.length < 2) {
    return { ok: false, error: 'INVALID_NICKNAME' };
  }
  if (password.length < 1) {
    return { ok: false, error: 'INVALID_CREDENTIALS' };
  }

  const nicknameLower = trimmedNickname.toLowerCase();

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const profile = users[nicknameLower];
    if (!profile) return { ok: false, error: 'ACCOUNT_NOT_FOUND' };
    if (!(await verifyProfilePassword(profile, password))) {
      return { ok: false, error: 'INVALID_CREDENTIALS' };
    }
    const legacyProfile = profile as CloudUserProfile & Record<string, unknown>;
    const mergedSave = mergeSaveData({
      loginStreak: typeof legacyProfile.loginStreak === 'number' ? legacyProfile.loginStreak : 0,
      lastLoginClaimDate:
        typeof legacyProfile.lastLoginClaimDate === 'string'
          ? legacyProfile.lastLoginClaimDate
          : '',
      weeklyPetRotationIndex:
        typeof legacyProfile.weeklyPetRotationIndex === 'number'
          ? legacyProfile.weeklyPetRotationIndex
          : 0,
      claimedWeeklyPets: Array.isArray(legacyProfile.claimedWeeklyPets)
        ? legacyProfile.claimedWeeklyPets
        : [],
      ...(profile.saveData ?? {}),
      nickname: profile.nickname,
    });
    const nextSelectedSkinId = mergedSave.selectedSkins[mergedSave.selectedCharacter];
    const nextProfile: CloudUserProfile = {
      ...profile,
      lastSeen: Date.now(),
      presenceStatus: 'online',
      lobbyCode: null,
      selectedCharacter: mergedSave.selectedCharacter,
      selectedSkinId: nextSelectedSkinId,
      trophies: mergedSave.trophies ?? 0,
      maxTrophies: mergedSave.maxTrophies ?? 0,
      saveData: mergedSave,
    };
    users[nicknameLower] = nextProfile;
    writeLocalUsers(users);
    writeStoredSession({ nicknameLower, sessionToken: getProfileSessionToken(profile) });
    return { ok: true, profile: nextProfile, saveData: mergedSave };
  }

  if (!(await ensureFirestoreReady())) {
    return {
      ok: false,
      error: 'NETWORK_ERROR',
      errorMessage: 'Firestore is temporarily unavailable (quota cooldown)',
    };
  }

  const db = getDb();

  try {
    // 1) Direct read by lowercase document ID first
    const rawTrimmedLower = rawNickname.trim().toLowerCase();
    const directRef = doc(db, 'users', rawTrimmedLower);
    let directSnap = await withFirestoreRetry(
      () => getDoc(directRef),
      FIRESTORE_READ_TIMEOUT_MS,
      2,
    );
    let resolvedDirectRef = directRef;

    if (!directSnap.exists() && nicknameLower !== rawTrimmedLower) {
      resolvedDirectRef = doc(db, 'users', nicknameLower);
      directSnap = await withFirestoreRetry(
        () => getDoc(resolvedDirectRef),
        FIRESTORE_READ_TIMEOUT_MS,
        2,
      );
    }

    let found: {
      ref: ReturnType<typeof doc>;
      data: CloudUserProfile;
      docId: string;
    } | null = null;

    if (directSnap.exists()) {
      found = {
        ref: resolvedDirectRef,
        data: directSnap.data() as CloudUserProfile,
        docId: directSnap.id,
      };
    } else {
      // 2) Fallback: scan users collection and match nickname case-insensitively
      const allUsersSnap = await withFirestoreRetry(
        () => getDocs(collection(db, 'users')),
        FIRESTORE_READ_TIMEOUT_MS,
        2,
      );
      for (const docSnap of allUsersSnap.docs) {
        const data = docSnap.data() as CloudUserProfile;
        const nickCandidate = String(data.nickname || data.nicknameLower || docSnap.id)
          .trim()
          .replace(/\s+/g, ' ')
          .toLowerCase();
        const lowerCandidate = String(data.nicknameLower || '')
          .trim()
          .replace(/\s+/g, ' ')
          .toLowerCase();
        const docIdLower = docSnap.id.trim().toLowerCase();
        if (
          nickCandidate === nicknameLower ||
          lowerCandidate === nicknameLower ||
          docIdLower === rawTrimmedLower ||
          docIdLower === nicknameLower
        ) {
          found = {
            ref: docSnap.ref,
            data,
            docId: docSnap.id,
          };
          break;
        }
      }
    }

    if (!found) {
      return { ok: false, error: 'ACCOUNT_NOT_FOUND' };
    }

    const profile = found.data as CloudUserProfile & { password?: unknown };
    const canonicalNick = profile.nickname || trimmedNickname;
    const canonicalLower = (profile.nicknameLower || canonicalNick).toLowerCase();

    // Verify password strictly against the Firestore document (hash+salt, or legacy plaintext password).
    // Never verify against stale localStorage cache when Firestore document is loaded.
    const passwordOk = await verifyProfilePassword(profile, password);
    if (!passwordOk) {
      return { ok: false, error: 'INVALID_CREDENTIALS' };
    }

    const hadSkinResetV2 = Boolean(profile.saveData?.skinResetV2);
    const legacyProfile = profile as CloudUserProfile & Record<string, unknown>;
    const mergedSave = mergeSaveData({
      loginStreak: typeof legacyProfile.loginStreak === 'number' ? legacyProfile.loginStreak : 0,
      lastLoginClaimDate:
        typeof legacyProfile.lastLoginClaimDate === 'string'
          ? legacyProfile.lastLoginClaimDate
          : '',
      weeklyPetRotationIndex:
        typeof legacyProfile.weeklyPetRotationIndex === 'number'
          ? legacyProfile.weeklyPetRotationIndex
          : 0,
      claimedWeeklyPets: Array.isArray(legacyProfile.claimedWeeklyPets)
        ? legacyProfile.claimedWeeklyPets
        : [],
      ...(profile.saveData ?? {}),
      nickname: canonicalNick,
    });
    const nextSelectedSkinId = mergedSave.selectedSkins[mergedSave.selectedCharacter];

    const nextProfile: CloudUserProfile = {
      ...profile,
      nickname: canonicalNick,
      nicknameLower: canonicalLower,
      selectedCharacter: mergedSave.selectedCharacter,
      selectedSkinId: nextSelectedSkinId,
      trophies: mergedSave.trophies ?? 0,
      maxTrophies: mergedSave.maxTrophies ?? 0,
      bestWeight: Math.max(Number(profile.bestWeight ?? 60), mergedSave.stats.maxWeightEver),
      bestSurvivalTime: Math.max(Number(profile.bestSurvivalTime ?? 0), mergedSave.stats.bestSurvivalTime),
      onlineWins: Math.max(Number(profile.onlineWins ?? 0), mergedSave.stats.onlineWins),
      saveData: mergedSave,
    };

    const canonicalRef = doc(db, 'users', canonicalLower);
    if (found.docId !== canonicalLower) {
      // Ensure canonical lowercased doc exists so friends, leaderboards & sync work reliably
      await withFirestoreTimeout(
        setDoc(canonicalRef, { ...nextProfile, lastSeen: Date.now(), presenceStatus: 'online', lobbyCode: null }, { merge: true }),
        AUTH_FIRESTORE_TIMEOUT_MS,
      ).catch((err) => {
        markFirestoreQuotaExhausted(err);
      });
    } else {
      void updateDoc(found.ref, {
        lastSeen: Date.now(),
        presenceStatus: 'online',
        lobbyCode: null,
        ...(hadSkinResetV2
          ? {
              trophies: mergedSave.trophies ?? 0,
              maxTrophies: mergedSave.maxTrophies ?? 0,
            }
          : {
              saveData: mergedSave,
              selectedCharacter: mergedSave.selectedCharacter,
              selectedSkinId: nextSelectedSkinId,
              trophies: mergedSave.trophies ?? 0,
              maxTrophies: mergedSave.maxTrophies ?? 0,
            }),
      }).catch((err) => {
        markFirestoreQuotaExhausted(err);
      });
    }

    lastSyncedProfileSnapshot = null;
    lastHeartbeatSnapshot = null;
    globalLeaderboardCache = null;
    trophyLeaderboardCache = null;
    friendsListCache.clear();
    writeLocalDeviceLock(canonicalNick);
    writeStoredSession({ nicknameLower: canonicalLower, sessionToken: getProfileSessionToken(profile) });
    writeCachedCloudProfile(nextProfile);
    return {
      ok: true,
      profile: nextProfile,
      saveData: mergedSave,
    };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    const errMsg =
      err instanceof Error
        ? err.message
        : typeof err === 'string'
          ? err
          : 'Unknown Firestore error';
    return { ok: false, error: 'NETWORK_ERROR', errorMessage: errMsg };
  }
}

export const loginUser = loginCloudAccount;

export async function tryAutoLoginCloudAccount(): Promise<{
  ok: boolean;
  lockedNickname: string | null;
  profile?: CloudUserProfile;
  saveData?: SaveData;
}> {
  const session = readStoredSession();

  if (!isFirebaseConfigured()) {
    if (session) {
      const users = readLocalUsers();
      const profile = users[session.nicknameLower];
      if (profile && profile.passwordHash === session.sessionToken) {
        const legacyProfile = profile as CloudUserProfile & Record<string, unknown>;
        const mergedSave = mergeSaveData({
          loginStreak: typeof legacyProfile.loginStreak === 'number' ? legacyProfile.loginStreak : 0,
          lastLoginClaimDate:
            typeof legacyProfile.lastLoginClaimDate === 'string'
              ? legacyProfile.lastLoginClaimDate
              : '',
          weeklyPetRotationIndex:
            typeof legacyProfile.weeklyPetRotationIndex === 'number'
              ? legacyProfile.weeklyPetRotationIndex
              : 0,
          claimedWeeklyPets: Array.isArray(legacyProfile.claimedWeeklyPets)
            ? legacyProfile.claimedWeeklyPets
            : [],
          ...(profile.saveData ?? {}),
          nickname: profile.nickname,
        });
        const nextSelectedSkinId = mergedSave.selectedSkins[mergedSave.selectedCharacter];
        const nextProfile: CloudUserProfile = {
          ...profile,
          lastSeen: Date.now(),
          presenceStatus: 'online',
          lobbyCode: null,
          selectedCharacter: mergedSave.selectedCharacter,
          selectedSkinId: nextSelectedSkinId,
          trophies: mergedSave.trophies ?? 0,
          maxTrophies: mergedSave.maxTrophies ?? 0,
          saveData: mergedSave,
        };
        users[session.nicknameLower] = nextProfile;
        writeLocalUsers(users);
        return { ok: true, lockedNickname: null, profile: nextProfile, saveData: mergedSave };
      }
      logoutCloudSession();
    }
    const localLock = readLocalDeviceLock();
    return { ok: false, lockedNickname: localLock?.nickname ?? null };
  }

  if (session) {
    const cachedProfile = readCachedCloudProfile(session.nicknameLower);
    if (!(await ensureFirestoreReady())) {
      if (cachedProfile && cachedProfile.passwordHash === session.sessionToken) {
        const localSave = SaveSystem.load();
        const mergedSave = mergeSaveData({
          ...(cachedProfile.saveData ?? {}),
          ...(localSave.nickname.trim().toLowerCase() === session.nicknameLower ? localSave : {}),
          nickname: cachedProfile.nickname,
        });
        return {
          ok: true,
          lockedNickname: null,
          profile: { ...cachedProfile, saveData: mergedSave },
          saveData: mergedSave,
        };
      }
      const localLock = readLocalDeviceLock();
      return { ok: false, lockedNickname: localLock?.nickname ?? null };
    }

    const db = getDb();
    try {
      const found = await findUserDocInFirestore(db, session.nicknameLower);
      if (found) {
        const profile = found.data;
        if (profile.passwordHash === session.sessionToken) {
          const hadSkinResetV2 = Boolean(profile.saveData?.skinResetV2);
          const legacyProfile = profile as CloudUserProfile & Record<string, unknown>;
          const canonicalNick = profile.nickname || session.nicknameLower;
          const canonicalLower = (profile.nicknameLower || canonicalNick).toLowerCase();
          const mergedSave = mergeSaveData({
            loginStreak: typeof legacyProfile.loginStreak === 'number' ? legacyProfile.loginStreak : 0,
            lastLoginClaimDate:
              typeof legacyProfile.lastLoginClaimDate === 'string'
                ? legacyProfile.lastLoginClaimDate
                : '',
            weeklyPetRotationIndex:
              typeof legacyProfile.weeklyPetRotationIndex === 'number'
                ? legacyProfile.weeklyPetRotationIndex
                : 0,
            claimedWeeklyPets: Array.isArray(legacyProfile.claimedWeeklyPets)
              ? legacyProfile.claimedWeeklyPets
              : [],
            ...(profile.saveData ?? {}),
            nickname: canonicalNick,
          });
          const nextSelectedSkinId = mergedSave.selectedSkins[mergedSave.selectedCharacter];
          if (!hadSkinResetV2 || typeof profile.trophies !== 'number') {
            void updateDoc(found.ref, {
              saveData: mergedSave,
              selectedCharacter: mergedSave.selectedCharacter,
              selectedSkinId: nextSelectedSkinId,
              trophies: mergedSave.trophies ?? 0,
              maxTrophies: mergedSave.maxTrophies ?? 0,
            }).catch((err) => {
              markFirestoreQuotaExhausted(err);
            });
          }
          const nextProfile: CloudUserProfile = {
            ...profile,
            nickname: canonicalNick,
            nicknameLower: canonicalLower,
            selectedSkinId: nextSelectedSkinId,
            trophies: mergedSave.trophies ?? 0,
            maxTrophies: mergedSave.maxTrophies ?? 0,
            saveData: mergedSave,
          };
          writeCachedCloudProfile(nextProfile);
          return {
            ok: true,
            lockedNickname: null,
            profile: nextProfile,
            saveData: mergedSave,
          };
        }
      }
      logoutCloudSession();
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      if (cachedProfile && cachedProfile.passwordHash === session.sessionToken) {
        const localSave = SaveSystem.load();
        const mergedSave = mergeSaveData({
          ...(cachedProfile.saveData ?? {}),
          ...(localSave.nickname.trim().toLowerCase() === session.nicknameLower ? localSave : {}),
          nickname: cachedProfile.nickname,
        });
        return {
          ok: true,
          lockedNickname: null,
          profile: { ...cachedProfile, saveData: mergedSave },
          saveData: mergedSave,
        };
      }
    }
  }

  const localLock = readLocalDeviceLock();
  if (localLock && (await ensureFirestoreReady())) {
    try {
      const db = getDb();
      const lockOwner = await findUserDocInFirestore(db, localLock.nickname);
      if (!lockOwner) {
        clearLocalDeviceLock();
        return { ok: false, lockedNickname: null };
      }
    } catch {
      // keep localLock on network error
    }
  }
  return {
    ok: false,
    lockedNickname: localLock?.nickname ?? null,
  };
}

export async function syncProfileToCloud(
  nickname: string,
  saveData: SaveData,
  presenceStatus: PresenceStatus = 'online',
  lobbyCode: string | null = null,
): Promise<void> {
  const nicknameLower = nickname.trim().toLowerCase();
  if (nicknameLower.length < 2) return;
  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const existing = users[nicknameLower];
    if (existing) {
      users[nicknameLower] = {
        ...existing,
        saveData,
        bestWeight: saveData.stats.maxWeightEver,
        bestSurvivalTime: saveData.stats.bestSurvivalTime,
        onlineWins: saveData.stats.onlineWins,
        trophies: saveData.trophies ?? 0,
        maxTrophies: saveData.maxTrophies ?? 0,
        selectedCharacter: saveData.selectedCharacter,
        selectedSkinId: saveData.selectedSkins[saveData.selectedCharacter],
        clanId: saveData.clanId ?? null,
        clanTag: saveData.clanTag ?? null,
        statusMotto: (saveData.statusMotto ?? existing.statusMotto ?? '').trim().slice(0, 60),
        lastSeen: Date.now(),
        presenceStatus,
        lobbyCode,
      };
      writeLocalUsers(users);
    }
    return;
  }

  const normalizedMotto = (saveData.statusMotto ?? '').trim().slice(0, 60);
  const cached = readCachedCloudProfile(nicknameLower);
  if (cached) {
    writeCachedCloudProfile({
      ...cached,
      saveData,
      bestWeight: saveData.stats.maxWeightEver,
      bestSurvivalTime: saveData.stats.bestSurvivalTime,
      onlineWins: saveData.stats.onlineWins,
      trophies: saveData.trophies ?? 0,
      maxTrophies: saveData.maxTrophies ?? 0,
      selectedCharacter: saveData.selectedCharacter,
      selectedSkinId: saveData.selectedSkins[saveData.selectedCharacter],
      clanId: saveData.clanId ?? null,
      clanTag: saveData.clanTag ?? null,
      statusMotto: normalizedMotto,
      lastSeen: Date.now(),
      presenceStatus,
      lobbyCode,
    });
  }

  if (!(await ensureFirestoreReady())) return;

  const fingerprint = JSON.stringify({
    nicknameLower,
    presenceStatus,
    lobbyCode,
    saveData,
  });
  const now = Date.now();
  if (
    lastSyncedProfileSnapshot &&
    lastSyncedProfileSnapshot.key === fingerprint &&
    now - lastSyncedProfileSnapshot.at < 60_000
  ) {
    return;
  }

  const db = getDb();
  try {
    await updateDoc(doc(db, 'users', nicknameLower), {
      saveData,
      bestWeight: saveData.stats.maxWeightEver,
      bestSurvivalTime: saveData.stats.bestSurvivalTime,
      onlineWins: saveData.stats.onlineWins,
      trophies: saveData.trophies ?? 0,
      maxTrophies: saveData.maxTrophies ?? 0,
      selectedCharacter: saveData.selectedCharacter,
      selectedSkinId: saveData.selectedSkins[saveData.selectedCharacter],
      clanId: saveData.clanId ?? null,
      clanTag: saveData.clanTag ?? null,
      statusMotto: normalizedMotto,
      lastSeen: now,
      presenceStatus,
      lobbyCode,
    });
    lastSyncedProfileSnapshot = { key: fingerprint, at: now };
    lastHeartbeatSnapshot = {
      key: `${nicknameLower}|${presenceStatus}|${lobbyCode ?? ''}`,
      at: now,
    };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function heartbeatPresence(
  nickname: string,
  presenceStatus: PresenceStatus,
  lobbyCode: string | null = null,
): Promise<void> {
  const nicknameLower = nickname.trim().toLowerCase();
  if (nicknameLower.length < 2) return;
  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    if (users[nicknameLower]) {
      users[nicknameLower] = { ...users[nicknameLower], lastSeen: Date.now(), presenceStatus, lobbyCode };
      writeLocalUsers(users);
    }
    return;
  }
  if (typeof document !== 'undefined' && document.hidden && presenceStatus !== 'offline') {
    return;
  }
  if (!(await ensureFirestoreReady())) return;

  const key = `${nicknameLower}|${presenceStatus}|${lobbyCode ?? ''}`;
  const now = Date.now();
  if (
    presenceStatus !== 'offline' &&
    lastHeartbeatSnapshot &&
    lastHeartbeatSnapshot.key === key &&
    now - lastHeartbeatSnapshot.at < 90_000
  ) {
    return;
  }

  const db = getDb();
  try {
    await updateDoc(doc(db, 'users', nicknameLower), {
      lastSeen: now,
      presenceStatus,
      lobbyCode,
    });
    lastHeartbeatSnapshot = { key, at: now };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function fetchGlobalLeaderboard(
  limitCount = 100,
  options?: { forceRefresh?: boolean },
): Promise<GlobalLeaderboardRow[]> {
  const effectiveLimit = Math.max(limitCount, 100);
  if (!isFirebaseConfigured()) {
    return Object.values(readLocalUsers())
      .sort((a, b) => Number(b.bestWeight ?? 60) - Number(a.bestWeight ?? 60))
      .slice(0, limitCount)
      .map((d) => ({
        nickname: d.nickname,
        nicknameLower: d.nicknameLower,
        clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
        characterId: d.selectedCharacter || 'yura',
        skinId: d.selectedSkinId || 'yura_fat',
        bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
        bestSurvivalTime: Number(d.bestSurvivalTime ?? d.saveData?.stats?.bestSurvivalTime ?? 0),
        onlineWins: Number(d.onlineWins ?? d.saveData?.stats?.onlineWins ?? 0),
        trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
        maxTrophies: Math.max(0, Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? d.trophies ?? 0))),
      }));
  }
  const forceRefresh = Boolean(options?.forceRefresh);
  if (forceRefresh) {
    globalLeaderboardCache = null;
    globalLeaderboardInFlight = null;
  }
  const now = Date.now();
  if (
    !forceRefresh &&
    globalLeaderboardCache &&
    globalLeaderboardCache.rows.length > 1 &&
    now < globalLeaderboardCache.expiresAt
  ) {
    return globalLeaderboardCache.rows.slice(0, limitCount);
  }
  if (!(await ensureFirestoreReady())) {
    return globalLeaderboardCache ? globalLeaderboardCache.rows.slice(0, limitCount) : [];
  }
  if (!forceRefresh && globalLeaderboardInFlight) {
    return (await globalLeaderboardInFlight).slice(0, limitCount);
  }

  const db = getDb();
  let flight: Promise<GlobalLeaderboardRow[]> | null = null;
  flight = (async () => {
    try {
      const q = query(collection(db, 'users'), orderBy('bestWeight', 'desc'), limit(effectiveLimit));
      let snap = await withFirestoreRetry(() => getDocs(q), FIRESTORE_READ_TIMEOUT_MS, 2).catch(() => null);
      let fallbackSnap = null;
      if (!snap || snap.empty || snap.size < 15) {
        fallbackSnap = await withFirestoreRetry(
          () => getDocs(query(collection(db, 'users'), limit(effectiveLimit))),
          FIRESTORE_READ_TIMEOUT_MS,
          2,
        ).catch(() => null);
      }

      const rows: GlobalLeaderboardRow[] = [];
      const seen = new Set<string>();
      const pushSnap = (s: typeof snap) => {
        if (!s) return;
        s.forEach((docSnap) => {
          const d = docSnap.data() as Partial<CloudUserProfile>;
          const nickLower = (d.nicknameLower || d.nickname || docSnap.id).trim().toLowerCase();
          if (!nickLower || seen.has(nickLower)) return;
          seen.add(nickLower);
          const trophies = Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0)));
          const maxTrophies = Math.max(
            trophies,
            Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0)),
          );
          rows.push({
            nickname: d.nickname || docSnap.id,
            nicknameLower: nickLower,
            clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
            characterId: d.selectedCharacter || 'yura',
            skinId: d.selectedSkinId || 'yura_fat',
            bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
            bestSurvivalTime: Number(d.bestSurvivalTime ?? d.saveData?.stats?.bestSurvivalTime ?? 0),
            onlineWins: Number(d.onlineWins ?? d.saveData?.stats?.onlineWins ?? 0),
            trophies,
            maxTrophies,
          });
        });
      };

      pushSnap(snap);
      pushSnap(fallbackSnap);

      rows.sort((a, b) => b.bestWeight - a.bestWeight || (b.trophies ?? 0) - (a.trophies ?? 0));
      if (rows.length > 0) {
        globalLeaderboardCache = { rows, expiresAt: Date.now() + LEADERBOARD_CACHE_TTL_MS };
      }
      return rows;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return globalLeaderboardCache?.rows ?? [];
    } finally {
      if (globalLeaderboardInFlight === flight) {
        globalLeaderboardInFlight = null;
      }
    }
  })();

  globalLeaderboardInFlight = flight;
  return (await flight).slice(0, limitCount);
}

export const getGlobalLeaderboard = fetchGlobalLeaderboard;

export async function fetchTrophyLeaderboard(
  limitCount = 100,
  options?: { forceRefresh?: boolean },
): Promise<GlobalLeaderboardRow[]> {
  const effectiveLimit = Math.max(limitCount, 100);
  if (!isFirebaseConfigured()) {
    return Object.values(readLocalUsers())
      .map((d) => {
        const trophies = Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0)));
        return {
          nickname: d.nickname,
          nicknameLower: d.nicknameLower,
          clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
          characterId: d.selectedCharacter || 'yura',
          skinId: d.selectedSkinId || 'yura_fat',
          bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
          bestSurvivalTime: Number(d.bestSurvivalTime ?? d.saveData?.stats?.bestSurvivalTime ?? 0),
          onlineWins: Number(d.onlineWins ?? d.saveData?.stats?.onlineWins ?? 0),
          trophies,
          maxTrophies: Math.max(
            trophies,
            Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0)),
          ),
        };
      })
      .sort((a, b) => (b.trophies ?? 0) - (a.trophies ?? 0) || b.bestWeight - a.bestWeight)
      .slice(0, limitCount);
  }

  const forceRefresh = Boolean(options?.forceRefresh);
  if (forceRefresh) {
    trophyLeaderboardCache = null;
    trophyLeaderboardInFlight = null;
  }
  const now = Date.now();
  if (
    !forceRefresh &&
    trophyLeaderboardCache &&
    trophyLeaderboardCache.rows.length > 1 &&
    now < trophyLeaderboardCache.expiresAt
  ) {
    return trophyLeaderboardCache.rows.slice(0, limitCount);
  }
  if (!(await ensureFirestoreReady())) {
    return trophyLeaderboardCache ? trophyLeaderboardCache.rows.slice(0, limitCount) : [];
  }
  if (!forceRefresh && trophyLeaderboardInFlight) {
    return (await trophyLeaderboardInFlight).slice(0, limitCount);
  }

  const db = getDb();
  let flight: Promise<GlobalLeaderboardRow[]> | null = null;
  flight = (async () => {
    try {
      const q = query(collection(db, 'users'), orderBy('trophies', 'desc'), limit(effectiveLimit));
      const [snap, weightRows] = await Promise.all([
        withFirestoreRetry(() => getDocs(q), FIRESTORE_READ_TIMEOUT_MS, 2).catch((err) => {
          markFirestoreQuotaExhausted(err);
          return null;
        }),
        fetchGlobalLeaderboard(effectiveLimit, { forceRefresh }),
      ]);

      const byNick = new Map<string, GlobalLeaderboardRow>();
      if (snap) {
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Partial<CloudUserProfile>;
          const nickLower = (d.nicknameLower || d.nickname || docSnap.id).trim().toLowerCase();
          if (!nickLower) return;
          const trophies = Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0)));
          const maxTrophies = Math.max(
            trophies,
            Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0)),
          );
          byNick.set(nickLower, {
            nickname: d.nickname || docSnap.id,
            nicknameLower: nickLower,
            clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
            characterId: d.selectedCharacter || 'yura',
            skinId: d.selectedSkinId || 'yura_fat',
            bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
            bestSurvivalTime: Number(d.bestSurvivalTime ?? d.saveData?.stats?.bestSurvivalTime ?? 0),
            onlineWins: Number(d.onlineWins ?? d.saveData?.stats?.onlineWins ?? 0),
            trophies,
            maxTrophies,
          });
        });
      }

      // Backfill legacy users whose Firestore docs don't yet have a `trophies` field
      for (const row of weightRows) {
        if (!byNick.has(row.nicknameLower)) {
          byNick.set(row.nicknameLower, row);
        }
      }

      const merged = Array.from(byNick.values()).sort(
        (a, b) => (b.trophies ?? 0) - (a.trophies ?? 0) || b.bestWeight - a.bestWeight,
      );
      if (merged.length > 0) {
        trophyLeaderboardCache = { rows: merged, expiresAt: Date.now() + LEADERBOARD_CACHE_TTL_MS };
      }
      return merged;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return trophyLeaderboardCache?.rows ?? [];
    } finally {
      if (trophyLeaderboardInFlight === flight) {
        trophyLeaderboardInFlight = null;
      }
    }
  })();

  trophyLeaderboardInFlight = flight;
  return (await flight).slice(0, limitCount);
}

export async function fetchPlayerPublicProfile(
  rawNickname: string,
  viewerNickname?: string | null,
): Promise<PublicPlayerProfile | null> {
  const nicknameLower = rawNickname.trim().toLowerCase();
  const viewerLower = viewerNickname?.trim().toLowerCase() ?? '';
  if (nicknameLower.length < 2) return null;

  const computeRank = async (): Promise<number | null> => {
    try {
      const rows = trophyLeaderboardCache?.rows ?? (await fetchTrophyLeaderboard(100));
      const idx = rows.findIndex((r) => r.nicknameLower === nicknameLower);
      return idx >= 0 ? idx + 1 : null;
    } catch {
      return null;
    }
  };

  const checkViewerIsFriend = (targetFriendsList: string[]): boolean => {
    if (!viewerLower || viewerLower === nicknameLower) return false;
    if (targetFriendsList.some((f) => String(f ?? '').trim().toLowerCase() === viewerLower)) {
      return true;
    }
    const cachedFriends = friendsListCache.get(viewerLower)?.rows;
    if (cachedFriends?.some((f) => f.nicknameLower === nicknameLower)) {
      return true;
    }
    const cachedViewer = readCachedCloudProfile(viewerLower);
    if (cachedViewer?.friends?.some((f) => String(f ?? '').trim().toLowerCase() === nicknameLower)) {
      return true;
    }
    if (!isFirebaseConfigured()) {
      const localViewer = readLocalUsers()[viewerLower];
      if (localViewer?.friends?.some((f) => String(f ?? '').trim().toLowerCase() === nicknameLower)) {
        return true;
      }
    }
    return false;
  };

  const toPublic = async (
    d: Partial<CloudUserProfile>,
    fallbackId: string,
  ): Promise<{ profile: PublicPlayerProfile; respectSenders: string[]; friendIds: string[] }> => {
    const trophies = Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0)));
    const maxTrophies = Math.max(
      trophies,
      Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0)),
    );
    const respectSenders = Array.isArray(d.respectSenders) ? d.respectSenders : [];
    const respectCount = Math.max(
      Number(d.respectCount ?? 0),
      respectSenders.length,
    );
    const friendIds = Array.isArray(d.friends)
      ? d.friends.map((f) => String(f ?? '').trim().toLowerCase()).filter(Boolean)
      : [];
    let clanName: string | null = null;
    const clanId = d.clanId ?? d.saveData?.clanId ?? null;
    if (clanId) {
      const localClan = readLocalClans()[clanId];
      if (localClan?.name) {
        clanName = localClan.name;
      } else if (isFirebaseConfigured() && (await ensureFirestoreReady())) {
        try {
          const clan = await withFirestoreTimeout(fetchClanById(clanId), 2200);
          clanName = clan?.name ?? null;
        } catch {
          clanName = null;
        }
      }
    }
    const globalRank = await computeRank();
    const unlockedSkinsArr = Array.isArray(d.saveData?.unlockedSkins) ? d.saveData.unlockedSkins : [];
    const statusMotto = String(d.statusMotto ?? d.saveData?.statusMotto ?? '').trim().slice(0, 60);
    return {
      respectSenders,
      friendIds,
      profile: {
        nickname: d.nickname || fallbackId,
        nicknameLower: d.nicknameLower || fallbackId,
        clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
        clanName,
        characterId: d.selectedCharacter || d.saveData?.selectedCharacter || 'yura',
        skinId: d.selectedSkinId || d.saveData?.selectedSkins?.[d.selectedCharacter || 'yura'] || 'yura_fat',
        petId: d.saveData?.selectedPet ?? null,
        trophies,
        maxTrophies,
        bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
        bestSurvivalTime: Number(d.bestSurvivalTime ?? d.saveData?.stats?.bestSurvivalTime ?? 0),
        onlineWins: Number(d.onlineWins ?? d.saveData?.stats?.onlineWins ?? 0),
        gamesPlayed: Number(d.saveData?.stats?.gamesPlayed ?? 0),
        respectCount,
        respectGivenByMe: viewerLower ? respectSenders.includes(viewerLower) : false,
        isFriendByMe: checkViewerIsFriend(friendIds),
        statusMotto,
        globalRank,
        unlockedSkinsCount: unlockedSkinsArr.length || 5,
        totalSkinsCount: SKINS.length,
        presenceStatus: computeFriendPresence(Number(d.lastSeen ?? 0), d.presenceStatus ?? 'offline'),
        lastSeen: Number(d.lastSeen ?? 0),
      },
    };
  };

  if (!isFirebaseConfigured()) {
    const u = readLocalUsers()[nicknameLower];
    return u ? (await toPublic(u, nicknameLower)).profile : null;
  }

  const cached = publicProfileCache.get(nicknameLower);
  if (cached && Date.now() < cached.expiresAt) {
    return {
      ...cached.profile,
      respectGivenByMe: viewerLower ? cached.respectSenders.includes(viewerLower) : false,
      isFriendByMe: checkViewerIsFriend(cached.friendIds ?? []),
    };
  }

  const localCachedSelf = readCachedCloudProfile(nicknameLower);
  if (!(await ensureFirestoreReady())) {
    if (cached) {
      return {
        ...cached.profile,
        respectGivenByMe: viewerLower ? cached.respectSenders.includes(viewerLower) : false,
        isFriendByMe: checkViewerIsFriend(cached.friendIds ?? []),
      };
    }
    return localCachedSelf ? (await toPublic(localCachedSelf, nicknameLower)).profile : null;
  }

  const db = getDb();
  try {
    const snap = await withFirestoreTimeout(getDoc(doc(db, 'users', nicknameLower)), AUTH_FIRESTORE_TIMEOUT_MS);
    if (!snap.exists()) return null;
    const built = await toPublic(snap.data() as Partial<CloudUserProfile>, nicknameLower);
    publicProfileCache.set(nicknameLower, {
      profile: built.profile,
      respectSenders: built.respectSenders,
      friendIds: built.friendIds,
      expiresAt: Date.now() + 25_000,
    });
    return built.profile;
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    if (cached) {
      return {
        ...cached.profile,
        respectGivenByMe: viewerLower ? cached.respectSenders.includes(viewerLower) : false,
        isFriendByMe: checkViewerIsFriend(cached.friendIds ?? []),
      };
    }
    return localCachedSelf ? (await toPublic(localCachedSelf, nicknameLower)).profile : null;
  }
}

export async function updatePlayerStatusMotto(
  rawNickname: string,
  rawMotto: string,
): Promise<{ ok: boolean; statusMotto: string }> {
  const nicknameLower = rawNickname.trim().toLowerCase();
  const statusMotto = rawMotto.trim().slice(0, 60);
  if (nicknameLower.length < 2) {
    return { ok: false, statusMotto };
  }

  publicProfileCache.delete(nicknameLower);
  lastSyncedProfileSnapshot = null;

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const existing = users[nicknameLower];
    if (existing) {
      users[nicknameLower] = {
        ...existing,
        statusMotto,
        saveData: {
          ...existing.saveData,
          statusMotto,
        },
        lastSeen: Date.now(),
      };
      writeLocalUsers(users);
    }
    return { ok: true, statusMotto };
  }

  const cached = readCachedCloudProfile(nicknameLower);
  if (cached) {
    writeCachedCloudProfile({
      ...cached,
      statusMotto,
      saveData: {
        ...cached.saveData,
        statusMotto,
      },
      lastSeen: Date.now(),
    });
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, statusMotto };
  }
  const db = getDb();
  try {
    await withFirestoreTimeout(
      updateDoc(doc(db, 'users', nicknameLower), {
        statusMotto,
        'saveData.statusMotto': statusMotto,
        lastSeen: Date.now(),
      }),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );
    return { ok: true, statusMotto };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, statusMotto };
  }
}

export async function fetchOnlinePlayersCount(): Promise<number> {
  if (!isFirebaseConfigured()) {
    const cutoff = Date.now() - 210_000;
    const count = Object.values(readLocalUsers()).filter(
      (u) => u.presenceStatus !== 'offline' && Number(u.lastSeen ?? 0) >= cutoff,
    ).length;
    return Math.max(1, count);
  }
  const now = Date.now();
  if (onlineCountCache && now < onlineCountCache.expiresAt) {
    return onlineCountCache.count;
  }
  if (!(await ensureFirestoreReady())) {
    return onlineCountCache?.count ?? 1;
  }
  try {
    const db = getDb();
    const cutoff = now - 210_000;
    const q = query(collection(db, 'users'), where('lastSeen', '>=', cutoff), limit(100));
    const snap = await withFirestoreTimeout(getDocs(q), AUTH_FIRESTORE_TIMEOUT_MS);
    let active = 0;
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<CloudUserProfile>;
      if (d.presenceStatus !== 'offline' && Number(d.lastSeen ?? 0) >= cutoff) {
        active += 1;
      }
    });
    const count = Math.max(1, active);
    onlineCountCache = { count, expiresAt: Date.now() + 30_000 };
    return count;
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return onlineCountCache?.count ?? 1;
  }
}

export async function giveRespectToPlayer(
  fromNickname: string,
  targetNickname: string,
): Promise<{ ok: boolean; respectCount: number; alreadyGiven: boolean; error?: string }> {
  const fromLower = fromNickname.trim().toLowerCase();
  const targetLower = targetNickname.trim().toLowerCase();
  if (fromLower.length < 2 || targetLower.length < 2 || fromLower === targetLower) {
    return { ok: false, respectCount: 0, alreadyGiven: false, error: 'INVALID_TARGET' };
  }

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const target = users[targetLower];
    if (!target) return { ok: false, respectCount: 0, alreadyGiven: false, error: 'NOT_FOUND' };
    const senders = Array.isArray(target.respectSenders) ? target.respectSenders : [];
    const currentCount = Math.max(Number(target.respectCount ?? 0), senders.length);
    if (senders.includes(fromLower)) {
      return { ok: false, respectCount: currentCount, alreadyGiven: true };
    }
    const nextSenders = [...senders, fromLower];
    const nextCount = currentCount + 1;
    users[targetLower] = { ...target, respectSenders: nextSenders, respectCount: nextCount };
    writeLocalUsers(users);
    publicProfileCache.delete(targetLower);
    return { ok: true, respectCount: nextCount, alreadyGiven: false };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, respectCount: 0, alreadyGiven: false, error: 'NETWORK_ERROR' };
  }
  const db = getDb();
  try {
    const targetRef = doc(db, 'users', targetLower);
    const txRes = await withFirestoreTimeout(
      runTransaction(db, async (tx) => {
        const snap = await tx.get(targetRef);
        if (!snap.exists()) {
          return { ok: false, respectCount: 0, alreadyGiven: false, error: 'NOT_FOUND' };
        }
        const d = snap.data() as Partial<CloudUserProfile>;
        const senders = Array.isArray(d.respectSenders) ? [...d.respectSenders] : [];
        const currentCount = Math.max(Number(d.respectCount ?? 0), senders.length);
        if (senders.includes(fromLower)) {
          return { ok: false, respectCount: currentCount, alreadyGiven: true };
        }
        senders.push(fromLower);
        const nextCount = currentCount + 1;
        tx.update(targetRef, {
          respectSenders: senders,
          respectCount: nextCount,
        });
        return { ok: true, respectCount: nextCount, alreadyGiven: false };
      }),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );
    publicProfileCache.delete(targetLower);
    return txRes;
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, respectCount: 0, alreadyGiven: false, error: 'NETWORK_ERROR' };
  }
}

export async function giftCoinsToPlayer(
  fromNickname: string,
  targetNickname: string,
  rawAmount: number,
): Promise<{
  ok: boolean;
  newSenderCoins?: number;
  reason?: 'INVALID_AMOUNT' | 'SELF' | 'INSUFFICIENT_COINS' | 'NOT_FOUND' | 'NETWORK_ERROR';
}> {
  const fromLower = fromNickname.trim().toLowerCase();
  const targetLower = targetNickname.trim().toLowerCase();
  const amount = Math.floor(Number(rawAmount));
  if (!Number.isFinite(amount) || amount < 1 || amount > 100_000) {
    return { ok: false, reason: 'INVALID_AMOUNT' };
  }
  if (fromLower.length < 2 || targetLower.length < 2 || fromLower === targetLower) {
    return { ok: false, reason: 'SELF' };
  }

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const sender = users[fromLower];
    const target = users[targetLower];
    if (!sender || !target) return { ok: false, reason: 'NOT_FOUND' };
    const senderCoins = Number(sender.saveData?.coins ?? 0);
    if (senderCoins < amount) return { ok: false, reason: 'INSUFFICIENT_COINS' };
    const newSenderCoins = senderCoins - amount;
    users[fromLower] = {
      ...sender,
      saveData: { ...sender.saveData, coins: newSenderCoins },
    };
    users[targetLower] = {
      ...target,
      saveData: { ...target.saveData, coins: Number(target.saveData?.coins ?? 0) + amount },
    };
    writeLocalUsers(users);
    publicProfileCache.delete(targetLower);
    return { ok: true, newSenderCoins };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, reason: 'NETWORK_ERROR' };
  }
  const db = getDb();
  try {
    const senderRef = doc(db, 'users', fromLower);
    const targetRef = doc(db, 'users', targetLower);
    const res = await withFirestoreTimeout(
      runTransaction(db, async (tx) => {
        const [senderSnap, targetSnap] = await Promise.all([tx.get(senderRef), tx.get(targetRef)]);
        if (!senderSnap.exists() || !targetSnap.exists()) {
          return { ok: false as const, reason: 'NOT_FOUND' as const };
        }
        const senderData = senderSnap.data() as CloudUserProfile;
        const targetData = targetSnap.data() as CloudUserProfile;
        const senderCoins = Number(senderData.saveData?.coins ?? 0);
        if (senderCoins < amount) {
          return { ok: false as const, reason: 'INSUFFICIENT_COINS' as const };
        }
        const newSenderCoins = senderCoins - amount;
        const nextTargetCoins = Number(targetData.saveData?.coins ?? 0) + amount;
        const nextSenderSave: SaveData = { ...senderData.saveData, coins: newSenderCoins };
        const nextTargetSave: SaveData = { ...targetData.saveData, coins: nextTargetCoins };

        tx.update(senderRef, { saveData: nextSenderSave, lastSeen: Date.now() });
        tx.update(targetRef, { saveData: nextTargetSave });
        return { ok: true as const, newSenderCoins, targetDisplay: targetData.nickname || targetNickname };
      }),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );

    if (!res.ok) return res;

    publicProfileCache.delete(targetLower);
    const cachedSender = readCachedCloudProfile(fromLower);
    if (cachedSender) {
      writeCachedCloudProfile({
        ...cachedSender,
        saveData: { ...cachedSender.saveData, coins: res.newSenderCoins },
      });
    }

    // Fire-and-forget notification message in Direct Chat
    void sendDirectMessage({
      fromNickname,
      toNickname: res.targetDisplay,
      text: `+${amount} 🪙`,
      type: 'coin_gift',
      giftCoins: amount,
    });

    return { ok: true, newSenderCoins: res.newSenderCoins };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, reason: 'NETWORK_ERROR' };
  }
}

export function computeFriendPresence(
  lastSeen: number,
  storedStatus: PresenceStatus,
): PresenceStatus {
  if (storedStatus === 'offline') return 'offline';
  // Consider offline if no heartbeat in 210 seconds (accommodates 120s heartbeat cadence)
  if (Date.now() - lastSeen > 210_000) return 'offline';
  return storedStatus;
}

export async function searchPlayersByNickname(
  queryStr: string,
  selfNicknameLower: string,
): Promise<FriendProfileInfo[]> {
  const trimmed = queryStr.trim().toLowerCase();
  if (trimmed.length < 2) return [];
  if (!isFirebaseConfigured()) {
    return Object.values(readLocalUsers())
      .filter((d) => d.nicknameLower !== selfNicknameLower && d.nicknameLower.includes(trimmed))
      .slice(0, 12)
      .map((d) => ({
        nickname: d.nickname,
        nicknameLower: d.nicknameLower,
        clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
        bestWeight: Number(d.bestWeight ?? 60),
        trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
        maxTrophies: Math.max(0, Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0))),
        lastSeen: Number(d.lastSeen ?? 0),
        presenceStatus: computeFriendPresence(Number(d.lastSeen ?? 0), d.presenceStatus ?? 'offline'),
        lobbyCode: d.lobbyCode ?? null,
        characterId: d.selectedCharacter || 'yura',
        skinId: d.selectedSkinId || 'yura_fat',
      }));
  }
  if (!(await ensureFirestoreReady())) return [];
  const db = getDb();
  const results = new Map<string, FriendProfileInfo>();

  const toInfo = (d: CloudUserProfile): FriendProfileInfo => ({
    nickname: d.nickname,
    nicknameLower: d.nicknameLower,
    clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
    bestWeight: Number(d.bestWeight ?? 60),
    trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
    maxTrophies: Math.max(0, Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0))),
    lastSeen: Number(d.lastSeen ?? 0),
    presenceStatus: computeFriendPresence(Number(d.lastSeen ?? 0), d.presenceStatus ?? 'offline'),
    lobbyCode: d.lobbyCode ?? null,
    characterId: d.selectedCharacter || 'yura',
    skinId: d.selectedSkinId || 'yura_fat',
  });

  try {
    // Exact match
    const exactSnap = await getDoc(doc(db, 'users', trimmed));
    if (exactSnap.exists()) {
      const data = exactSnap.data() as CloudUserProfile;
      if (data.nicknameLower !== selfNicknameLower) {
        results.set(data.nicknameLower, toInfo(data));
      }
    }

    // Prefix search
    const prefixQuery = query(
      collection(db, 'users'),
      where('nicknameLower', '>=', trimmed),
      where('nicknameLower', '<=', `${trimmed}\uf8ff`),
      limit(12),
    );
    const prefixSnap = await getDocs(prefixQuery);
    prefixSnap.forEach((docSnap) => {
      const data = docSnap.data() as CloudUserProfile;
      if (data.nicknameLower && data.nicknameLower !== selfNicknameLower) {
        results.set(data.nicknameLower, toInfo(data));
      }
    });

    return Array.from(results.values());
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return [];
  }
}

export async function sendFriendRequest(
  fromNickname: string,
  toNickname: string,
): Promise<{ ok: boolean; reason?: 'ALREADY_SENT' | 'ALREADY_FRIENDS' | 'ERROR' }> {
  const fromLower = fromNickname.trim().toLowerCase();
  const toLower = toNickname.trim().toLowerCase();
  if (!fromLower || !toLower || fromLower === toLower) {
    return { ok: false, reason: 'ERROR' };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, reason: 'ERROR' };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false, reason: 'ERROR' };
  }

  const db = getDb();
  try {
    // Check if already friends
    const meSnap = await getDoc(doc(db, 'users', fromLower));
    const meData = meSnap.data() as Partial<CloudUserProfile> | undefined;
    if (meData?.friends?.includes(toLower)) {
      return { ok: false, reason: 'ALREADY_FRIENDS' };
    }

    // Check existing pending request in either direction
    const outgoingSnap = await getDocs(
      query(collection(db, 'friendRequests'), where('fromNicknameLower', '==', fromLower)),
    );
    let duplicate = false;
    outgoingSnap.forEach((d) => {
      const data = d.data() as FriendRequestItem;
      if (data.toNicknameLower === toLower && data.status === 'pending') {
        duplicate = true;
      }
    });
    if (duplicate) {
      return { ok: false, reason: 'ALREADY_SENT' };
    }

    await addDoc(collection(db, 'friendRequests'), {
      fromNickname,
      fromNicknameLower: fromLower,
      toNickname,
      toNicknameLower: toLower,
      status: 'pending',
      createdAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, reason: 'ERROR' };
  }
}

export function subscribeIncomingFriendRequests(
  myNicknameLower: string,
  onChange: (requests: FriendRequestItem[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured() || isFirestoreQuotaCooldownActive()) {
    onChange([]);
    return () => {};
  }
  const db = getDb();
  const q = query(
    collection(db, 'friendRequests'),
    where('toNicknameLower', '==', myNicknameLower),
  );
  const rawUnsub = onSnapshot(
    q,
    (snap) => {
      const items: FriendRequestItem[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Omit<FriendRequestItem, 'id'>;
        if (data.status === 'pending') {
          items.push({ id: docSnap.id, ...data });
        }
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onChange(items);
    },
    (err) => {
      markFirestoreQuotaExhausted(err);
      onChange([]);
    },
  );
  return registerQuotaManagedUnsub(rawUnsub);
}

export async function respondFriendRequest(
  request: FriendRequestItem,
  accept: boolean,
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    const reqRef = doc(db, 'friendRequests', request.id);
    await updateDoc(reqRef, { status: accept ? 'accepted' : 'declined' });
    if (accept) {
      await Promise.all([
        updateDoc(doc(db, 'users', request.toNicknameLower), {
          friends: arrayUnion(request.fromNicknameLower),
        }),
        updateDoc(doc(db, 'users', request.fromNicknameLower), {
          friends: arrayUnion(request.toNicknameLower),
        }),
      ]);
      invalidateFriendsCache(request.toNicknameLower);
      invalidateFriendsCache(request.fromNicknameLower);
      publicProfileCache.delete(request.toNicknameLower);
      publicProfileCache.delete(request.fromNicknameLower);
    }
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function removeFriend(
  myNicknameLower: string,
  friendNicknameLower: string,
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    await Promise.all([
      updateDoc(doc(db, 'users', myNicknameLower), {
        friends: arrayRemove(friendNicknameLower),
      }),
      updateDoc(doc(db, 'users', friendNicknameLower), {
        friends: arrayRemove(myNicknameLower),
      }),
    ]);
    invalidateFriendsCache(myNicknameLower);
    invalidateFriendsCache(friendNicknameLower);
    publicProfileCache.delete(myNicknameLower);
    publicProfileCache.delete(friendNicknameLower);
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function fetchFriendsList(
  myNicknameLower: string,
  options?: { forceRefresh?: boolean },
): Promise<FriendProfileInfo[]> {
  const normalizedMe = myNicknameLower.trim().toLowerCase();
  if (!normalizedMe) return [];

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const me = users[normalizedMe];
    if (!me || !Array.isArray(me.friends)) return [];
    return me.friends
      .map((fid) => users[String(fid ?? '').trim().toLowerCase()])
      .filter((d): d is CloudUserProfile => Boolean(d))
      .map((d) => ({
        nickname: d.nickname,
        nicknameLower: d.nicknameLower,
        clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
        bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
        trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
        maxTrophies: Math.max(0, Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0))),
        lastSeen: Number(d.lastSeen ?? 0),
        presenceStatus: computeFriendPresence(
          Number(d.lastSeen ?? 0),
          d.presenceStatus ?? 'offline',
        ),
        lobbyCode: d.lobbyCode ?? null,
        characterId: d.selectedCharacter || 'yura',
        skinId: d.selectedSkinId || 'yura_fat',
      }));
  }

  const forceRefresh = Boolean(options?.forceRefresh);
  if (forceRefresh) {
    friendsListCache.delete(normalizedMe);
    friendsListInFlight.delete(normalizedMe);
  }
  const cached = friendsListCache.get(normalizedMe);
  if (!forceRefresh && cached && cached.rows.length > 0 && Date.now() < cached.expiresAt) {
    return cached.rows;
  }
  if (!(await ensureFirestoreReady())) {
    return cached?.rows ?? [];
  }
  const existingFlight = !forceRefresh ? friendsListInFlight.get(normalizedMe) : undefined;
  if (existingFlight) {
    return existingFlight;
  }

  const db = getDb();
  let promise: Promise<FriendProfileInfo[]> | null = null;
  promise = (async () => {
    try {
      const foundMe = await withFirestoreRetry(
        () => findUserDocInFirestore(db, normalizedMe),
        FIRESTORE_READ_TIMEOUT_MS,
        2,
      );
      if (!foundMe) return cached?.rows ?? [];
      const meData = foundMe.data as Partial<CloudUserProfile>;
      const rawFriends = Array.isArray(meData.friends) ? meData.friends : [];
      const friendIds = Array.from(
        new Set(
          rawFriends
            .map((fid) => String(fid ?? '').trim().toLowerCase())
            .filter((fid) => fid.length >= 2 && fid !== normalizedMe),
        ),
      );
      if (friendIds.length === 0) {
        return [];
      }

      let hadReadError = false;
      const resolvedDocs = await Promise.all(
        friendIds.map(async (fid) => {
          try {
            const directSnap = await withFirestoreRetry(
              () => getDoc(doc(db, 'users', fid)),
              FIRESTORE_READ_TIMEOUT_MS,
              2,
            );
            if (directSnap.exists()) {
              return { id: directSnap.id, data: directSnap.data() as CloudUserProfile };
            }
            const fallbackFound = await withFirestoreRetry(
              () => findUserDocInFirestore(db, fid),
              FIRESTORE_READ_TIMEOUT_MS,
              2,
            );
            if (fallbackFound) {
              return { id: fallbackFound.docId, data: fallbackFound.data };
            }
            return null;
          } catch (err) {
            hadReadError = true;
            markFirestoreQuotaExhausted(err);
            return null;
          }
        }),
      );

      const friends: FriendProfileInfo[] = [];
      const seen = new Set<string>();
      for (const entry of resolvedDocs) {
        if (!entry) continue;
        const d = entry.data;
        const nickLower = (d.nicknameLower || d.nickname || entry.id).trim().toLowerCase();
        if (!nickLower || seen.has(nickLower)) continue;
        seen.add(nickLower);
        friends.push({
          nickname: d.nickname || entry.id,
          nicknameLower: nickLower,
          clanTag: d.clanTag ?? d.saveData?.clanTag ?? null,
          bestWeight: Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60),
          trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
          maxTrophies: Math.max(0, Math.round(Number(d.maxTrophies ?? d.saveData?.maxTrophies ?? 0))),
          lastSeen: Number(d.lastSeen ?? 0),
          presenceStatus: computeFriendPresence(
            Number(d.lastSeen ?? 0),
            d.presenceStatus ?? 'offline',
          ),
          lobbyCode: d.lobbyCode ?? null,
          characterId: d.selectedCharacter || 'yura',
          skinId: d.selectedSkinId || 'yura_fat',
        });
      }

      const orderWeight = (s: PresenceStatus) => (s === 'in_lobby' ? 0 : s === 'online' ? 1 : 2);
      friends.sort(
        (a, b) =>
          orderWeight(a.presenceStatus) - orderWeight(b.presenceStatus) ||
          b.bestWeight - a.bestWeight,
      );
      if (!hadReadError && friends.length > 0) {
        friendsListCache.set(normalizedMe, {
          rows: friends,
          expiresAt: Date.now() + FRIENDS_CACHE_TTL_MS,
        });
      }
      return friends;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return cached?.rows ?? [];
    } finally {
      if (friendsListInFlight.get(normalizedMe) === promise) {
        friendsListInFlight.delete(normalizedMe);
      }
    }
  })();

  friendsListInFlight.set(normalizedMe, promise);
  return promise;
}

export const getFriends = fetchFriendsList;

export async function sendLobbyInvite(
  fromNickname: string,
  toNicknameLower: string,
  roomCode: string,
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    await addDoc(collection(db, 'lobbyInvites'), {
      fromNickname,
      fromNicknameLower: fromNickname.trim().toLowerCase(),
      toNicknameLower,
      roomCode,
      createdAt: Date.now(),
    });
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export function subscribeLobbyInvites(
  myNicknameLower: string,
  onChange: (invites: LobbyInviteItem[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured() || isFirestoreQuotaCooldownActive()) {
    onChange([]);
    return () => {};
  }
  const db = getDb();
  const q = query(
    collection(db, 'lobbyInvites'),
    where('toNicknameLower', '==', myNicknameLower),
  );
  const rawUnsub = onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 10 * 60 * 1000;
      const items: LobbyInviteItem[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Omit<LobbyInviteItem, 'id'>;
        if (data.createdAt >= cutoff && data.roomCode) {
          items.push({ id: docSnap.id, ...data });
        }
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onChange(items);
    },
    (err) => {
      markFirestoreQuotaExhausted(err);
      onChange([]);
    },
  );
  return registerQuotaManagedUnsub(rawUnsub);
}

export async function dismissLobbyInvite(inviteId: string): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    await deleteDoc(doc(db, 'lobbyInvites', inviteId));
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

// ===== CLANS (BANDS) SYSTEM =====

export type ClanErrorCode =
  | 'INVALID_NAME'
  | 'INVALID_TAG'
  | 'TAG_TAKEN'
  | 'ALREADY_IN_CLAN'
  | 'NOT_FOUND'
  | 'CLAN_FULL'
  | 'NETWORK_ERROR';

function toClanInfo(id: string, raw: Record<string, unknown>): ClanInfo {
  const iconRaw = String(raw.icon ?? 'flame');
  const icon = (CLAN_CONSTANTS.ICONS as string[]).includes(iconRaw)
    ? (iconRaw as ClanIconId)
    : 'flame';
  const colorRaw = String(raw.color ?? CLAN_CONSTANTS.COLORS[0]);
  const color = CLAN_CONSTANTS.COLORS.includes(colorRaw) ? colorRaw : CLAN_CONSTANTS.COLORS[0];
  const memberNicknames = Array.isArray(raw.memberNicknames)
    ? raw.memberNicknames.filter((m): m is string => typeof m === 'string')
    : [];
  return {
    id,
    name: String(raw.name ?? 'Clan'),
    tag: String(raw.tag ?? 'CLAN'),
    icon,
    color,
    leaderNickname: String(raw.leaderNickname ?? ''),
    leaderNicknameLower: String(raw.leaderNicknameLower ?? ''),
    memberNicknames,
    createdAt: Number(raw.createdAt ?? Date.now()),
    totalBestWeight: Number(raw.totalBestWeight ?? 0),
  };
}

function toClanLeaderboardRow(clan: ClanInfo): ClanLeaderboardRow {
  return {
    id: clan.id,
    name: clan.name,
    tag: clan.tag,
    icon: clan.icon,
    color: clan.color,
    memberCount: clan.memberNicknames.length,
    totalBestWeight: Math.round(clan.totalBestWeight),
    leaderNickname: clan.leaderNickname,
  };
}

export async function recomputeClanTotalWeight(clanId: string): Promise<number> {
  if (!isFirebaseConfigured()) {
    const clans = readLocalClans();
    const clan = clans[clanId];
    if (!clan) return 0;
    const users = readLocalUsers();
    const total = Math.round(
      clan.memberNicknames.reduce((sum, m) => sum + Number(users[m]?.bestWeight ?? 60), 0),
    );
    clans[clanId] = { ...clan, totalBestWeight: total };
    writeLocalClans(clans);
    return total;
  }
  if (!(await ensureFirestoreReady())) return 0;
  const db = getDb();
  try {
    const clanRef = doc(db, 'clans', clanId);
    const snap = await getDoc(clanRef);
    if (!snap.exists()) return 0;
    const clan = toClanInfo(snap.id, snap.data() as Record<string, unknown>);
    const memberSnaps = await Promise.all(
      clan.memberNicknames.map((m) =>
        getDoc(doc(db, 'users', m)).catch((err) => {
          markFirestoreQuotaExhausted(err);
          return null;
        }),
      ),
    );
    let total = 0;
    for (const ms of memberSnaps) {
      if (!ms || !ms.exists()) continue;
      const d = ms.data() as Partial<CloudUserProfile>;
      total += Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60);
    }
    const rounded = Math.round(total);
    if (rounded !== Math.round(clan.totalBestWeight)) {
      await updateDoc(clanRef, { totalBestWeight: rounded }).catch((err) => {
        markFirestoreQuotaExhausted(err);
      });
    }
    return rounded;
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return 0;
  }
}

export async function createClan(
  ownerNickname: string,
  rawName: string,
  rawTag: string,
  icon: ClanIconId,
  color: string,
  ownerBestWeight: number,
): Promise<{ ok: boolean; error?: ClanErrorCode; clan?: ClanInfo }> {
  const name = sanitizeClanName(rawName);
  if (name.length < CLAN_CONSTANTS.NAME_MIN_LEN || name.length > CLAN_CONSTANTS.NAME_MAX_LEN) {
    return { ok: false, error: 'INVALID_NAME' };
  }
  const tag = sanitizeClanTag(rawTag);
  if (tag.length < CLAN_CONSTANTS.TAG_MIN_LEN || tag.length > CLAN_CONSTANTS.TAG_MAX_LEN) {
    return { ok: false, error: 'INVALID_TAG' };
  }

  const ownerLower = ownerNickname.trim().toLowerCase();
  const tagLower = tag.toLowerCase();
  const safeIcon = CLAN_CONSTANTS.ICONS.includes(icon) ? icon : 'flame';
  const safeColor = CLAN_CONSTANTS.COLORS.includes(color) ? color : CLAN_CONSTANTS.COLORS[0];

  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const clans = readLocalClans();
    if (users[ownerLower]?.clanId) {
      return { ok: false, error: 'ALREADY_IN_CLAN' };
    }
    if (Object.values(clans).some((c) => c.tag.toLowerCase() === tagLower)) {
      return { ok: false, error: 'TAG_TAKEN' };
    }
    const id = `clan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const clan: ClanInfo = {
      id,
      name,
      tag,
      icon: safeIcon,
      color: safeColor,
      leaderNickname: ownerNickname,
      leaderNicknameLower: ownerLower,
      memberNicknames: [ownerLower],
      createdAt: Date.now(),
      totalBestWeight: Math.max(60, Math.round(ownerBestWeight)),
    };
    clans[id] = clan;
    writeLocalClans(clans);
    if (users[ownerLower]) {
      users[ownerLower] = { ...users[ownerLower], clanId: id, clanTag: tag };
      writeLocalUsers(users);
    }
    return { ok: true, clan };
  }

  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
  const db = getDb();

  try {
    const userRef = doc(db, 'users', ownerLower);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const userData = userSnap.data() as Partial<CloudUserProfile>;
      if (userData.clanId) {
        return { ok: false, error: 'ALREADY_IN_CLAN' };
      }
    }

    const existingTagSnap = await getDocs(
      query(collection(db, 'clans'), where('tagLower', '==', tagLower), limit(1)),
    );
    if (!existingTagSnap.empty) {
      return { ok: false, error: 'TAG_TAKEN' };
    }

    const clanRef = doc(collection(db, 'clans'));
    const now = Date.now();
    const initialWeight = Math.max(60, Math.round(ownerBestWeight));
    const docPayload = {
      name,
      nameLower: name.toLowerCase(),
      tag,
      tagLower,
      icon: safeIcon,
      color: safeColor,
      leaderNickname: ownerNickname,
      leaderNicknameLower: ownerLower,
      memberNicknames: [ownerLower],
      createdAt: now,
      totalBestWeight: initialWeight,
    };

    await setDoc(clanRef, docPayload);
    await updateDoc(userRef, {
      clanId: clanRef.id,
      clanTag: tag,
    });

    const createdClan = toClanInfo(clanRef.id, docPayload);
    cacheLocalClan(createdClan);
    invalidateLeaderboardAndClanCaches();
    return {
      ok: true,
      clan: createdClan,
    };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function fetchClanByIdStatus(
  clanId: string,
): Promise<{ status: 'ok'; clan: ClanInfo } | { status: 'not_found' } | { status: 'error'; cachedClan?: ClanInfo }> {
  if (!clanId) return { status: 'not_found' };
  if (!isFirebaseConfigured()) {
    const local = readLocalClans()[clanId];
    return local ? { status: 'ok', clan: local } : { status: 'not_found' };
  }
  const cachedLocal = readLocalClans()[clanId];
  if (!(await ensureFirestoreReady())) {
    return cachedLocal ? { status: 'error', cachedClan: cachedLocal } : { status: 'error' };
  }
  const db = getDb();
  try {
    const snap = await getDoc(doc(db, 'clans', clanId));
    if (!snap.exists()) return { status: 'not_found' };
    const info = toClanInfo(snap.id, snap.data() as Record<string, unknown>);
    cacheLocalClan(info);
    return { status: 'ok', clan: info };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return cachedLocal ? { status: 'error', cachedClan: cachedLocal } : { status: 'error' };
  }
}

export async function fetchClanById(clanId: string): Promise<ClanInfo | null> {
  const res = await fetchClanByIdStatus(clanId);
  if (res.status === 'ok') return res.clan;
  if (res.status === 'error' && res.cachedClan) return res.cachedClan;
  return null;
}

export async function fetchClanMembers(clan: ClanInfo): Promise<{
  members: ClanMemberInfo[];
  totalBestWeight: number;
}> {
  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const members: ClanMemberInfo[] = [];
    let totalWeight = 0;
    for (const m of clan.memberNicknames) {
      const d = users[m];
      if (!d) continue;
      const bestW = Math.round(Number(d.bestWeight ?? 60));
      totalWeight += bestW;
      members.push({
        nickname: d.nickname,
        nicknameLower: d.nicknameLower,
        bestWeight: bestW,
        onlineWins: Number(d.onlineWins ?? 0),
        trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
        characterId: d.selectedCharacter || 'yura',
        skinId: d.selectedSkinId || 'yura_fat',
        isLeader: d.nicknameLower === clan.leaderNicknameLower,
        presenceStatus: computeFriendPresence(Number(d.lastSeen ?? 0), d.presenceStatus ?? 'offline'),
      });
    }
    return { members, totalBestWeight: totalWeight };
  }

  const cached = clanMembersCache.get(clan.id);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }
  if (!(await ensureFirestoreReady())) {
    return cached?.data ?? { members: [], totalBestWeight: clan.totalBestWeight };
  }
  const existingFlight = clanMembersInFlight.get(clan.id);
  if (existingFlight) {
    return existingFlight;
  }

  const db = getDb();
  const promise = (async () => {
    try {
      const snaps = await Promise.all(
        clan.memberNicknames.map((nickLower) =>
          getDoc(doc(db, 'users', nickLower)).catch((err) => {
            markFirestoreQuotaExhausted(err);
            return null;
          }),
        ),
      );
      const members: ClanMemberInfo[] = [];
      let totalWeight = 0;

      for (const s of snaps) {
        if (!s || !s.exists()) continue;
        const d = s.data() as CloudUserProfile;
        const bestW = Math.round(Number(d.bestWeight ?? d.saveData?.stats?.maxWeightEver ?? 60));
        totalWeight += bestW;
        members.push({
          nickname: d.nickname,
          nicknameLower: d.nicknameLower,
          bestWeight: bestW,
          onlineWins: Number(d.onlineWins ?? 0),
          trophies: Math.max(0, Math.round(Number(d.trophies ?? d.saveData?.trophies ?? 0))),
          characterId: d.selectedCharacter || 'yura',
          skinId: d.selectedSkinId || 'yura_fat',
          isLeader: d.nicknameLower === clan.leaderNicknameLower,
          presenceStatus: computeFriendPresence(
            Number(d.lastSeen ?? 0),
            d.presenceStatus ?? 'offline',
          ),
        });
      }

      members.sort((a, b) => {
        if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
        return b.bestWeight - a.bestWeight;
      });

      const result = {
        members,
        totalBestWeight: totalWeight > 0 ? totalWeight : clan.totalBestWeight,
      };
      clanMembersCache.set(clan.id, {
        data: result,
        expiresAt: Date.now() + CLAN_MEMBERS_CACHE_TTL_MS,
      });
      return result;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return cached?.data ?? { members: [], totalBestWeight: clan.totalBestWeight };
    } finally {
      clanMembersInFlight.delete(clan.id);
    }
  })();

  clanMembersInFlight.set(clan.id, promise);
  return promise;
}

export async function fetchTopClansLeaderboard(limitCount = 30): Promise<ClanLeaderboardRow[]> {
  if (!isFirebaseConfigured()) {
    return Object.values(readLocalClans())
      .sort((a, b) => b.totalBestWeight - a.totalBestWeight)
      .slice(0, limitCount)
      .map(toClanLeaderboardRow);
  }
  const now = Date.now();
  if (topClansCache && now < topClansCache.expiresAt) {
    return topClansCache.rows.slice(0, limitCount);
  }
  if (!(await ensureFirestoreReady())) {
    return topClansCache ? topClansCache.rows.slice(0, limitCount) : [];
  }
  if (topClansInFlight) {
    return (await topClansInFlight).slice(0, limitCount);
  }

  const db = getDb();
  topClansInFlight = (async () => {
    try {
      const q = query(collection(db, 'clans'), orderBy('totalBestWeight', 'desc'), limit(Math.max(limitCount, 50)));
      const snap = await getDocs(q);
      const rows: ClanLeaderboardRow[] = [];
      snap.forEach((docSnap) => {
        const info = toClanInfo(docSnap.id, docSnap.data() as Record<string, unknown>);
        cacheLocalClan(info);
        rows.push(toClanLeaderboardRow(info));
      });
      topClansCache = { rows, expiresAt: Date.now() + LEADERBOARD_CACHE_TTL_MS };
      return rows;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return topClansCache?.rows ?? [];
    } finally {
      topClansInFlight = null;
    }
  })();

  return (await topClansInFlight).slice(0, limitCount);
}

export async function searchClans(queryStr: string): Promise<ClanLeaderboardRow[]> {
  const trimmed = queryStr.trim().toLowerCase();
  if (!isFirebaseConfigured()) {
    return Object.values(readLocalClans())
      .filter((info) => !trimmed || info.name.toLowerCase().includes(trimmed) || info.tag.toLowerCase().includes(trimmed))
      .sort((a, b) => b.totalBestWeight - a.totalBestWeight)
      .slice(0, 50)
      .map(toClanLeaderboardRow);
  }

  const filterRows = (rows: ClanLeaderboardRow[]) =>
    rows.filter(
      (info) =>
        !trimmed ||
        info.name.toLowerCase().includes(trimmed) ||
        info.tag.toLowerCase().includes(trimmed),
    );

  const now = Date.now();
  if (clansListCache && now < clansListCache.expiresAt) {
    return filterRows(clansListCache.rows);
  }
  if (!(await ensureFirestoreReady())) {
    return clansListCache ? filterRows(clansListCache.rows) : [];
  }
  if (clansListInFlight) {
    return filterRows(await clansListInFlight);
  }

  const db = getDb();
  clansListInFlight = (async () => {
    try {
      const topSnap = await getDocs(
        query(collection(db, 'clans'), orderBy('totalBestWeight', 'desc'), limit(50)),
      );
      const rows: ClanLeaderboardRow[] = [];
      topSnap.forEach((docSnap) => {
        const info = toClanInfo(docSnap.id, docSnap.data() as Record<string, unknown>);
        cacheLocalClan(info);
        rows.push(toClanLeaderboardRow(info));
      });
      clansListCache = { rows, expiresAt: Date.now() + CLAN_SEARCH_CACHE_TTL_MS };
      return rows;
    } catch (err) {
      markFirestoreQuotaExhausted(err);
      return clansListCache?.rows ?? [];
    } finally {
      clansListInFlight = null;
    }
  })();

  return filterRows(await clansListInFlight);
}

export async function joinClan(
  userNickname: string,
  clanId: string,
): Promise<{ ok: boolean; error?: ClanErrorCode; clan?: ClanInfo }> {
  const userLower = userNickname.trim().toLowerCase();
  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const clans = readLocalClans();
    if (users[userLower]?.clanId && users[userLower]?.clanId !== clanId) {
      return { ok: false, error: 'ALREADY_IN_CLAN' };
    }
    const clan = clans[clanId];
    if (!clan) return { ok: false, error: 'NOT_FOUND' };
    if (!clan.memberNicknames.includes(userLower)) {
      if (clan.memberNicknames.length >= CLAN_CONSTANTS.MAX_MEMBERS) {
        return { ok: false, error: 'CLAN_FULL' };
      }
      clan.memberNicknames = [...clan.memberNicknames, userLower];
    }
    clans[clanId] = clan;
    writeLocalClans(clans);
    if (users[userLower]) {
      users[userLower] = { ...users[userLower], clanId: clan.id, clanTag: clan.tag };
      writeLocalUsers(users);
    }
    clan.totalBestWeight = await recomputeClanTotalWeight(clan.id);
    return { ok: true, clan };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
  const db = getDb();
  try {
    const userRef = doc(db, 'users', userLower);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.data() as Partial<CloudUserProfile> | undefined;
    if (userData?.clanId && userData.clanId !== clanId) {
      return { ok: false, error: 'ALREADY_IN_CLAN' };
    }

    const clanRef = doc(db, 'clans', clanId);
    const clanSnap = await getDoc(clanRef);
    if (!clanSnap.exists()) {
      return { ok: false, error: 'NOT_FOUND' };
    }
    const clan = toClanInfo(clanSnap.id, clanSnap.data() as Record<string, unknown>);
    if (!clan.memberNicknames.includes(userLower)) {
      if (clan.memberNicknames.length >= CLAN_CONSTANTS.MAX_MEMBERS) {
        return { ok: false, error: 'CLAN_FULL' };
      }
      await updateDoc(clanRef, {
        memberNicknames: arrayUnion(userLower),
      });
      clan.memberNicknames = [...clan.memberNicknames, userLower];
    }

    await updateDoc(userRef, {
      clanId: clan.id,
      clanTag: clan.tag,
    });

    clan.totalBestWeight = await recomputeClanTotalWeight(clan.id);
    cacheLocalClan(clan);
    clanMembersCache.delete(clan.id);
    invalidateLeaderboardAndClanCaches();
    return { ok: true, clan };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function leaveOrDisbandClan(
  userNickname: string,
  clanId: string,
  disband = false,
): Promise<{ ok: boolean; disbanded: boolean }> {
  const userLower = userNickname.trim().toLowerCase();
  if (!isFirebaseConfigured()) {
    const users = readLocalUsers();
    const clans = readLocalClans();
    const clan = clans[clanId];
    if (!clan) {
      if (users[userLower]) {
        users[userLower] = { ...users[userLower], clanId: null, clanTag: null };
        writeLocalUsers(users);
      }
      return { ok: true, disbanded: true };
    }
    const isLeader = clan.leaderNicknameLower === userLower;
    const remaining = clan.memberNicknames.filter((m) => m !== userLower);
    if ((isLeader && disband) || remaining.length === 0) {
      for (const m of clan.memberNicknames) {
        if (users[m]) users[m] = { ...users[m], clanId: null, clanTag: null };
      }
      delete clans[clanId];
      writeLocalUsers(users);
      writeLocalClans(clans);
      return { ok: true, disbanded: true };
    }
    clan.memberNicknames = remaining;
    if (isLeader && remaining.length > 0) {
      clan.leaderNicknameLower = remaining[0];
      clan.leaderNickname = users[remaining[0]]?.nickname ?? remaining[0];
    }
    if (users[userLower]) users[userLower] = { ...users[userLower], clanId: null, clanTag: null };
    clans[clanId] = clan;
    writeLocalUsers(users);
    writeLocalClans(clans);
    await recomputeClanTotalWeight(clanId);
    return { ok: true, disbanded: false };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false, disbanded: false };
  }
  const db = getDb();
  try {
    const clanRef = doc(db, 'clans', clanId);
    const clanSnap = await getDoc(clanRef);
    if (!clanSnap.exists()) {
      await updateDoc(doc(db, 'users', userLower), { clanId: null, clanTag: null }).catch(() => {});
      return { ok: true, disbanded: true };
    }

    const clan = toClanInfo(clanSnap.id, clanSnap.data() as Record<string, unknown>);
    const isLeader = clan.leaderNicknameLower === userLower;
    const remaining = clan.memberNicknames.filter((m) => m !== userLower);

    if ((isLeader && disband) || remaining.length === 0) {
      await Promise.all(
        clan.memberNicknames.map((m) =>
          updateDoc(doc(db, 'users', m), { clanId: null, clanTag: null }).catch(() => {}),
        ),
      );
      await deleteDoc(clanRef).catch(() => {});
      clanMembersCache.delete(clanId);
      invalidateLeaderboardAndClanCaches();
      return { ok: true, disbanded: true };
    }

    const updates: Record<string, unknown> = {
      memberNicknames: arrayRemove(userLower),
    };

    if (isLeader && remaining.length > 0) {
      const nextLeaderLower = remaining[0];
      let nextLeaderDisplay = nextLeaderLower;
      const nextLeaderSnap = await getDoc(doc(db, 'users', nextLeaderLower)).catch(() => null);
      if (nextLeaderSnap?.exists()) {
        const d = nextLeaderSnap.data() as Partial<CloudUserProfile>;
        if (d.nickname) nextLeaderDisplay = d.nickname;
      }
      updates.leaderNickname = nextLeaderDisplay;
      updates.leaderNicknameLower = nextLeaderLower;
    }

    await updateDoc(clanRef, updates);
    await updateDoc(doc(db, 'users', userLower), { clanId: null, clanTag: null }).catch(() => {});
    await recomputeClanTotalWeight(clanId);
    clanMembersCache.delete(clanId);
    invalidateLeaderboardAndClanCaches();

    return { ok: true, disbanded: false };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, disbanded: false };
  }
}

export async function sendClanInvite(
  fromNickname: string,
  toNicknameLower: string,
  clan: ClanInfo,
): Promise<{ ok: boolean; reason?: 'ALREADY_MEMBER' | 'ALREADY_INVITED' | 'CLAN_FULL' | 'ERROR' }> {
  const fromLower = fromNickname.trim().toLowerCase();
  const targetLower = toNicknameLower.trim().toLowerCase();
  if (!fromLower || !targetLower || fromLower === targetLower) {
    return { ok: false, reason: 'ERROR' };
  }
  if (clan.memberNicknames.includes(targetLower)) {
    return { ok: false, reason: 'ALREADY_MEMBER' };
  }
  if (clan.memberNicknames.length >= CLAN_CONSTANTS.MAX_MEMBERS) {
    return { ok: false, reason: 'CLAN_FULL' };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, reason: 'ERROR' };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false, reason: 'ERROR' };
  }

  const db = getDb();
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'clanInvites'), where('toNicknameLower', '==', targetLower)),
    );
    let duplicate = false;
    existingSnap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<ClanInviteItem>;
      if (data.clanId === clan.id) {
        duplicate = true;
      }
    });
    if (duplicate) {
      return { ok: false, reason: 'ALREADY_INVITED' };
    }

    await addDoc(collection(db, 'clanInvites'), {
      clanId: clan.id,
      clanName: clan.name,
      clanTag: clan.tag,
      fromNickname,
      fromNicknameLower: fromLower,
      toNicknameLower: targetLower,
      createdAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false, reason: 'ERROR' };
  }
}

export function subscribeClanInvites(
  myNicknameLower: string,
  onChange: (invites: ClanInviteItem[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured() || isFirestoreQuotaCooldownActive()) {
    onChange([]);
    return () => {};
  }
  const db = getDb();
  const q = query(
    collection(db, 'clanInvites'),
    where('toNicknameLower', '==', myNicknameLower),
  );
  const rawUnsub = onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
      const items: ClanInviteItem[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Omit<ClanInviteItem, 'id'>;
        if (data.createdAt >= cutoff && data.clanId) {
          items.push({ id: docSnap.id, ...data });
        }
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onChange(items);
    },
    (err) => {
      markFirestoreQuotaExhausted(err);
      onChange([]);
    },
  );
  return registerQuotaManagedUnsub(rawUnsub);
}

export async function dismissClanInvite(inviteId: string): Promise<void> {
  if (!isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const db = getDb();
  try {
    await deleteDoc(doc(db, 'clanInvites', inviteId));
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export async function respondClanInvite(
  invite: ClanInviteItem,
  myNickname: string,
  accept: boolean,
): Promise<{ ok: boolean; error?: ClanErrorCode; clan?: ClanInfo }> {
  await dismissClanInvite(invite.id);
  if (!accept) {
    return { ok: true };
  }
  return joinClan(myNickname, invite.clanId);
}

// ===== SECRET PROMO CODES =====

export async function redeemPromoCode(
  nickname: string | null | undefined,
  rawCode: string,
  currentSave: SaveData,
): Promise<PromoRedeemResult> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) {
    return { ok: false, reason: 'invalid_code' };
  }

  if (cleanCode === ADMIN_GOD_PROMO_CODE) {
    const nextSave = applyAdminGodPromoToSave(currentSave);
    const trimmedNick = nickname?.trim() ?? '';
    if (trimmedNick.length >= 2) {
      const userLower = trimmedNick.toLowerCase();
      if (!isFirebaseConfigured()) {
        const users = readLocalUsers();
        const existing = users[userLower];
        if (existing) {
          users[userLower] = {
            ...existing,
            saveData: nextSave,
            bestWeight: nextSave.stats.maxWeightEver,
            bestSurvivalTime: nextSave.stats.bestSurvivalTime,
            onlineWins: nextSave.stats.onlineWins,
            selectedCharacter: nextSave.selectedCharacter,
            selectedSkinId: nextSave.selectedSkins[nextSave.selectedCharacter],
            lastSeen: Date.now(),
          };
          writeLocalUsers(users);
        }
      } else if (await ensureFirestoreReady()) {
        try {
          const db = getDb();
          await updateDoc(doc(db, 'users', userLower), {
            saveData: nextSave,
            redeemedCodes: arrayUnion(cleanCode),
            lastSeen: Date.now(),
          });
        } catch (err) {
          markFirestoreQuotaExhausted(err);
        }
      }
    }
    return {
      ok: true,
      coinsAwarded: ADMIN_GOD_PROMO_COINS,
      isAdminAllUnlock: true,
      save: nextSave,
    };
  }

  if (!nickname || nickname.trim().length < 2) {
    return { ok: false, reason: 'not_logged_in' };
  }
  if ((currentSave.redeemedPromoCodes ?? []).includes(cleanCode)) {
    return { ok: false, reason: 'already_redeemed' };
  }
  if (!isFirebaseConfigured()) {
    return { ok: false, reason: 'invalid_code' };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false, reason: 'network' };
  }

  const db = getDb();
  const userLower = nickname.trim().toLowerCase();
  const promoRef = doc(db, 'promocodes', cleanCode);
  const userRef = doc(db, 'users', userLower);

  try {
    const result = await runTransaction(db, async (tx) => {
      const promoSnap = await tx.get(promoRef);
      if (!promoSnap.exists()) {
        throw new Error('PROMO_INVALID');
      }
      const p = promoSnap.data() as Record<string, unknown>;
      if (p.active !== true) {
        throw new Error('PROMO_INACTIVE');
      }
      const maxUses = Number(p.maxUses ?? 0);
      const usedCount = Number(p.usedCount ?? 0);
      if (maxUses > 0 && usedCount >= maxUses) {
        throw new Error('PROMO_EXHAUSTED');
      }

      const userSnap = await tx.get(userRef);
      const userData = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};
      const redeemedArr = Array.isArray(userData.redeemedCodes)
        ? userData.redeemedCodes.map((c) => String(c).toUpperCase())
        : [];
      if (redeemedArr.includes(cleanCode)) {
        throw new Error('PROMO_ALREADY');
      }

      const rewardCoins = Math.max(0, Math.round(Number(p.coins ?? p.rewardCoins ?? 0)));
      const rawTrail = typeof p.trailId === 'string' ? (p.trailId as TrailId) : null;
      const trailValid = rawTrail && TRAILS.some((t) => t.id === rawTrail) ? rawTrail : null;
      const rawPet = typeof p.petId === 'string' ? (p.petId as PetId) : null;
      const petValid = rawPet && PETS.some((pet) => pet.id === rawPet) ? rawPet : null;
      const rawSkin = typeof p.skinId === 'string' ? p.skinId : null;
      const skinValid = rawSkin && SKINS.some((s) => s.id === rawSkin) ? rawSkin : null;

      const nextTrails =
        trailValid && !currentSave.unlockedTrails.includes(trailValid)
          ? [...currentSave.unlockedTrails, trailValid]
          : currentSave.unlockedTrails;
      const nextPets =
        petValid && !(currentSave.unlockedPets ?? []).includes(petValid)
          ? [...(currentSave.unlockedPets ?? []), petValid]
          : (currentSave.unlockedPets ?? []);
      const nextSkins =
        skinValid && !currentSave.unlockedSkins.includes(skinValid)
          ? [...currentSave.unlockedSkins, skinValid]
          : currentSave.unlockedSkins;

      const nextSave: SaveData = {
        ...currentSave,
        coins: currentSave.coins + rewardCoins,
        unlockedTrails: nextTrails,
        unlockedPets: nextPets,
        unlockedSkins: nextSkins,
        redeemedPromoCodes: Array.from(new Set([...(currentSave.redeemedPromoCodes ?? []), cleanCode])),
      };

      tx.update(promoRef, { usedCount: usedCount + 1 });
      if (userSnap.exists()) {
        tx.update(userRef, {
          redeemedCodes: arrayUnion(cleanCode),
          saveData: nextSave,
          lastSeen: Date.now(),
        });
      }

      return {
        coinsAwarded: rewardCoins,
        trailId: trailValid,
        petId: petValid,
        skinId: skinValid,
        save: nextSave,
      };
    });

    return {
      ok: true,
      coinsAwarded: result.coinsAwarded,
      trailId: result.trailId,
      petId: result.petId,
      skinId: result.skinId,
      save: result.save,
    };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'PROMO_INVALID') return { ok: false, reason: 'invalid_code' };
    if (msg === 'PROMO_INACTIVE') return { ok: false, reason: 'inactive' };
    if (msg === 'PROMO_EXHAUSTED') return { ok: false, reason: 'exhausted' };
    if (msg === 'PROMO_ALREADY') return { ok: false, reason: 'already_redeemed' };
    return { ok: false, reason: 'network' };
  }
}

// ===== REAL-TIME DIRECT CHAT WITH FRIENDS (directMessages) =====

export function makeDmThreadId(nickA: string, nickB: string): string {
  return [nickA.trim().toLowerCase(), nickB.trim().toLowerCase()].sort().join('__');
}

export async function sendDirectMessage(params: {
  fromNickname: string;
  toNickname: string;
  text: string;
  type?: 'text' | 'sticker' | 'room_invite' | 'coin_gift';
  roomCode?: string | null;
  giftCoins?: number;
}): Promise<{ ok: boolean; message?: DirectMessage }> {
  const fromLower = params.fromNickname.trim().toLowerCase();
  const toLower = params.toNickname.trim().toLowerCase();
  const text = params.text.trim().slice(0, 280);
  if (!fromLower || !toLower || fromLower === toLower || !text) {
    return { ok: false };
  }
  const threadId = makeDmThreadId(fromLower, toLower);
  const createdAt = Date.now();
  const payload: Omit<DirectMessage, 'id'> = {
    threadId,
    fromNickname: params.fromNickname.trim(),
    fromNicknameLower: fromLower,
    toNickname: params.toNickname.trim(),
    toNicknameLower: toLower,
    text,
    type: params.type ?? 'text',
    roomCode: params.roomCode ?? null,
    ...(params.giftCoins ? { giftCoins: params.giftCoins } : {}),
    createdAt,
    read: false,
  };

  if (!isFirebaseConfigured()) {
    return { ok: true, message: { id: `local_dm_${createdAt}`, ...payload } };
  }
  if (!(await ensureFirestoreReady())) {
    return { ok: false };
  }

  try {
    const db = getDb();
    const docRef = await withFirestoreTimeout(
      addDoc(collection(db, 'directMessages'), payload),
      AUTH_FIRESTORE_TIMEOUT_MS,
    );
    return { ok: true, message: { id: docRef.id, ...payload } };
  } catch (err) {
    markFirestoreQuotaExhausted(err);
    return { ok: false };
  }
}

export function subscribeDirectMessages(
  myNickname: string,
  peerNickname: string,
  onChange: (messages: DirectMessage[]) => void,
): Unsubscribe {
  const myLower = myNickname.trim().toLowerCase();
  const peerLower = peerNickname.trim().toLowerCase();
  if (!myLower || !peerLower || !isFirebaseConfigured() || isFirestoreQuotaCooldownActive()) {
    onChange([]);
    return () => {};
  }
  const threadId = makeDmThreadId(myLower, peerLower);
  const db = getDb();
  const q = query(collection(db, 'directMessages'), where('threadId', '==', threadId));
  const rawUnsub = onSnapshot(
    q,
    (snap) => {
      const list: DirectMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Omit<DirectMessage, 'id'>;
        if (d && typeof d.text === 'string') {
          list.push({ id: docSnap.id, ...d });
        }
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onChange(list.slice(-80));
    },
    (err) => {
      markFirestoreQuotaExhausted(err);
    },
  );
  return registerQuotaManagedUnsub(rawUnsub);
}

export async function markDirectMessagesRead(
  myNickname: string,
  peerNickname: string,
): Promise<void> {
  const myLower = myNickname.trim().toLowerCase();
  const peerLower = peerNickname.trim().toLowerCase();
  if (!myLower || !peerLower || !isFirebaseConfigured()) return;
  if (!(await ensureFirestoreReady())) return;
  const threadId = makeDmThreadId(myLower, peerLower);
  try {
    const db = getDb();
    const q = query(collection(db, 'directMessages'), where('threadId', '==', threadId));
    const snap = await getDocs(q);
    const updates: Promise<void>[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<DirectMessage>;
      if (d.toNicknameLower === myLower && d.read !== true) {
        updates.push(updateDoc(doc(db, 'directMessages', docSnap.id), { read: true }));
      }
    });
    if (updates.length > 0) {
      await Promise.all(updates);
    }
  } catch (err) {
    markFirestoreQuotaExhausted(err);
  }
}

export function subscribeUnreadDirectMessages(
  myNickname: string,
  onChange: (counts: { total: number; bySender: Record<string, number> }) => void,
): Unsubscribe {
  const myLower = myNickname.trim().toLowerCase();
  if (!myLower || !isFirebaseConfigured() || isFirestoreQuotaCooldownActive()) {
    onChange({ total: 0, bySender: {} });
    return () => {};
  }
  const db = getDb();
  const q = query(collection(db, 'directMessages'), where('toNicknameLower', '==', myLower));
  const rawUnsub = onSnapshot(
    q,
    (snap) => {
      let total = 0;
      const bySender: Record<string, number> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Partial<DirectMessage>;
        if (d.read !== true && d.fromNicknameLower) {
          total += 1;
          bySender[d.fromNicknameLower] = (bySender[d.fromNicknameLower] ?? 0) + 1;
        }
      });
      onChange({ total, bySender });
    },
    (err) => {
      markFirestoreQuotaExhausted(err);
      onChange({ total: 0, bySender: {} });
    },
  );
  return registerQuotaManagedUnsub(rawUnsub);
}

// ===== LIVE MODE PRESENCE TRACKER (FIREBASE REALTIME DATABASE — ZERO FIRESTORE READS/WRITES) =====

let rtdbPresenceSessionId: string | null = null;
let currentRtdbPresence: { mode: RtdbPresenceMode; subMode: RtdbPresenceSubMode } = {
  mode: 'lobby',
  subMode: null,
};
let rtdbConnectionUnsub: (() => void) | null = null;

export function createEmptyLivePresenceCounts(): LivePresenceCounts {
  return {
    totalOnline: 0,
    classicCount: 0,
    specialCount: 0,
    rankedTotal: 0,
    ranked1v1: 0,
    ranked2v2: 0,
    onlineTotal: 0,
    online1v1: 0,
    online2v2: 0,
    online3v3: 0,
    online4v4: 0,
  };
}

export function aggregateRtdbPresenceCounts(raw: unknown): LivePresenceCounts {
  const counts = createEmptyLivePresenceCounts();
  if (!raw || typeof raw !== 'object') return counts;

  for (const entry of Object.values(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const { mode, subMode } = entry as Partial<RtdbPresenceEntry>;
    if (
      mode !== 'lobby' &&
      mode !== 'classic' &&
      mode !== 'special' &&
      mode !== 'ranked' &&
      mode !== 'online'
    ) {
      continue;
    }

    counts.totalOnline += 1;

    if (mode === 'classic') {
      counts.classicCount += 1;
    } else if (mode === 'special') {
      counts.specialCount += 1;
    } else if (mode === 'ranked') {
      counts.rankedTotal += 1;
      if (subMode === '1v1') counts.ranked1v1 += 1;
      else if (subMode === '2v2') counts.ranked2v2 += 1;
    } else if (mode === 'online') {
      counts.onlineTotal += 1;
      if (subMode === '1v1') counts.online1v1 += 1;
      else if (subMode === '2v2') counts.online2v2 += 1;
      else if (subMode === '3v3') counts.online3v3 += 1;
      else if (subMode === '4v4') counts.online4v4 += 1;
    }
  }

  return counts;
}

export function getRtdbPresenceSessionId(): string {
  if (!rtdbPresenceSessionId) {
    const rand = Math.random().toString(36).slice(2, 10);
    rtdbPresenceSessionId = `s_${Date.now().toString(36)}_${rand}`;
  }
  return rtdbPresenceSessionId;
}

function normalizeRtdbSubMode(
  mode: RtdbPresenceMode,
  subMode: RtdbPresenceSubMode,
): RtdbPresenceSubMode {
  if (mode === 'ranked') {
    return subMode === '2v2' ? '2v2' : subMode === '1v1' ? '1v1' : null;
  }
  if (mode === 'online') {
    return subMode === '1v1' || subMode === '2v2' || subMode === '3v3' || subMode === '4v4'
      ? subMode
      : null;
  }
  return null;
}

function writeCurrentRtdbPresence(): void {
  if (!isFirebaseConfigured()) return;
  try {
    const rtdb = getRtdb();
    const sessionId = getRtdbPresenceSessionId();
    const presenceRef = rtdbRef(rtdb, `presence/${sessionId}`);
    void rtdbOnDisconnect(presenceRef)
      .remove()
      .then(() =>
        rtdbSet(presenceRef, {
          mode: currentRtdbPresence.mode,
          subMode: currentRtdbPresence.subMode,
          updatedAt: rtdbServerTimestamp(),
        }),
      )
      .catch(() => {
        void rtdbSet(presenceRef, {
          mode: currentRtdbPresence.mode,
          subMode: currentRtdbPresence.subMode,
          updatedAt: rtdbServerTimestamp(),
        }).catch(() => {});
      });
  } catch {
    // ignore RTDB transient errors
  }
}

function ensureRtdbPresenceConnectionListener(): void {
  if (rtdbConnectionUnsub || !isFirebaseConfigured()) return;
  try {
    const rtdb = getRtdb();
    const connectedRef = rtdbRef(rtdb, '.info/connected');
    rtdbConnectionUnsub = rtdbOnValue(
      connectedRef,
      (snap) => {
        if (snap.val() === true) {
          writeCurrentRtdbPresence();
        }
      },
      () => {},
    );
  } catch {
    // ignore RTDB connection listener setup errors
  }
}

export function syncRtdbPresence(
  mode: RtdbPresenceMode,
  subMode: RtdbPresenceSubMode = null,
): void {
  const normalizedSubMode = normalizeRtdbSubMode(mode, subMode);
  currentRtdbPresence = { mode, subMode: normalizedSubMode };
  if (!isFirebaseConfigured()) return;
  ensureRtdbPresenceConnectionListener();
  writeCurrentRtdbPresence();
}

export function clearRtdbPresence(): void {
  if (rtdbConnectionUnsub) {
    try {
      rtdbConnectionUnsub();
    } catch {
      // ignore
    }
    rtdbConnectionUnsub = null;
  }
  if (!isFirebaseConfigured() || !rtdbPresenceSessionId) return;
  try {
    const rtdb = getRtdb();
    const presenceRef = rtdbRef(rtdb, `presence/${rtdbPresenceSessionId}`);
    void rtdbOnDisconnect(presenceRef).cancel().catch(() => {});
    void rtdbRemove(presenceRef).catch(() => {});
  } catch {
    // ignore
  }
}

export function subscribeRtdbPresenceCounts(
  onCounts: (counts: LivePresenceCounts) => void,
): () => void {
  if (!isFirebaseConfigured()) {
    onCounts({ ...createEmptyLivePresenceCounts(), totalOnline: 1 });
    return () => {};
  }
  try {
    const rtdb = getRtdb();
    const rootRef = rtdbRef(rtdb, 'presence');
    return rtdbOnValue(
      rootRef,
      (snap) => {
        onCounts(aggregateRtdbPresenceCounts(snap.val()));
      },
      () => {},
    );
  } catch {
    return () => {};
  }
}



