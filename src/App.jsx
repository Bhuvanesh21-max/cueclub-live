import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  History,
  Home as HomeIcon,
  LogOut,
  Mail,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Undo2,
  User,
  UserPlus,
  Users,
  Vibrate,
  X,
} from 'lucide-react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, db, googleProvider } from './firebase';

/* ============================================================================
 * SEASON CYCLE HELPERS (25th-to-24th monthly cycle)
 * ============================================================================ */

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getCurrentSeasonInfo(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  const startYear = day >= 25 ? year : month === 0 ? year - 1 : year;
  const startMonth = day >= 25 ? month : month === 0 ? 11 : month - 1;
  const endYear = startMonth === 11 ? startYear + 1 : startYear;
  const endMonth = (startMonth + 1) % 12;

  const startsAt = new Date(startYear, startMonth, 25, 0, 0, 0, 0);
  const nextReset = new Date(endYear, endMonth, 25, 0, 0, 0, 0);
  const endsAt = new Date(endYear, endMonth, 24, 23, 59, 59, 999);

  const seasonId = `${startYear}-${String(startMonth + 1).padStart(2, '0')}`;
  const label = `${MONTH_SHORT[startMonth]} 25 – ${MONTH_SHORT[endMonth]} 24`;
  const daysLeft = Math.max(0, Math.ceil((nextReset.getTime() - date.getTime()) / 86400000));

  return { seasonId, label, startsAt, endsAt, daysLeft };
}

function getPreviousSeasonInfo(date = new Date()) {
  const current = getCurrentSeasonInfo(date);
  const prevRef = new Date(current.startsAt.getTime() - 86400000 * 5);
  return getCurrentSeasonInfo(prevRef);
}

const INVITE_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateClanCode(existingClans = {}) {
  const used = new Set(Object.values(existingClans).map((c) => c.code));
  for (let i = 0; i < 40; i += 1) {
    let code = '';
    for (let j = 0; j < 6; j += 1) {
      code += INVITE_CODE_CHARS[Math.floor(Math.random() * INVITE_CODE_CHARS.length)];
    }
    if (!used.has(code)) return code;
  }
  return String(Date.now()).slice(-6).toUpperCase();
}

/* ============================================================================
 * CLIENT-SIDE AVATAR COMPRESSION (HTML5 Canvas 160x160 JPEG — zero Storage)
 * ============================================================================ */

function compressAvatarImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image is too large. Please pick an image under 10 MB.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize image compressor.');
        }
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - side) / 2;
        const sy = ((img.naturalHeight || img.height) - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to load that image. Please try another file.'));
    };
    img.src = objectUrl;
  });
}

/* ============================================================================
 * STORAGE LAYER (localStorage cache — synced with Firebase Firestore)
 * ============================================================================ */

const STORAGE_KEYS = {
  currentUser: 'cueclub_live_user_v2',
  profiles: 'cueclub_live_profiles_v2',
  activeMatch: 'cueclub_live_match_v2',
  rooms: 'cueclub_live_rooms_v2',
  leaderboard: 'cueclub_live_leaderboard_v2',
  clans: 'cueclub_live_clans_v2',
  settings: 'cueclub_live_settings_v2',
};

const MATCH_WIN_POINTS = 10;

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

const CueClubStore = {
  getCurrentUser: () => safeRead(STORAGE_KEYS.currentUser, null),
  setCurrentUser: (user) => safeWrite(STORAGE_KEYS.currentUser, user),
  clearCurrentUser: () => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.currentUser);
    } catch {
      // Ignore
    }
  },
  getProfiles: () => safeRead(STORAGE_KEYS.profiles, []),
  setProfiles: (profiles) => safeWrite(STORAGE_KEYS.profiles, profiles),
  getLeaderboard: (seasonId) =>
    safeRead(seasonId ? `${STORAGE_KEYS.leaderboard}_${seasonId}` : STORAGE_KEYS.leaderboard, {}),
  setLeaderboard: (board, seasonId) =>
    safeWrite(seasonId ? `${STORAGE_KEYS.leaderboard}_${seasonId}` : STORAGE_KEYS.leaderboard, board),
  getClans: () => safeRead(STORAGE_KEYS.clans, {}),
  setClans: (clans) => safeWrite(STORAGE_KEYS.clans, clans),
  getRooms: () => safeRead(STORAGE_KEYS.rooms, {}),
  setRooms: (rooms) => safeWrite(STORAGE_KEYS.rooms, rooms),
  getActiveMatchCode: () => safeRead(STORAGE_KEYS.activeMatch, null),
  setActiveMatchCode: (code) => safeWrite(STORAGE_KEYS.activeMatch, code),
  getSettings: () => safeRead(STORAGE_KEYS.settings, { hapticsEnabled: true, wakeLockEnabled: false }),
  setSettings: (settings) => safeWrite(STORAGE_KEYS.settings, settings),
};

async function syncRoomToCloud(code, matchData) {
  if (!code || !matchData) return;
  try {
    await setDoc(doc(db, 'rooms', code), matchData, { merge: true });
  } catch (err) {
    console.error('Failed to sync room to Firestore:', err);
  }
}

async function syncProfileToCloud(profile) {
  if (!profile?.id) return;
  try {
    const identityPayload = {
      id: profile.id,
      name: profile.name,
      displayName: profile.name,
      email: profile.email || null,
      photoURL: profile.photoURL || null,
      googlePhotoURL: profile.googlePhotoURL || null,
      bio: profile.bio || '',
      preferredMode: profile.preferredMode || 'both',
      avatarHue: profile.avatarHue || pickHue(profile.name),
      clanId: profile.clanId || null,
      clanTag: profile.clanTag || null,
      isGuest: false,
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, 'profiles', profile.id), identityPayload, { merge: true });
  } catch (err) {
    console.error('Failed to sync profile to Firestore:', err);
  }
}

async function fetchProfileFromCloud(uid) {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.error('Failed to fetch profile from Firestore:', err);
    return null;
  }
}

async function saveMatchHistoryToCloud(record) {
  if (!record?.id) return;
  try {
    await setDoc(doc(db, 'matchHistory', record.id), record);
  } catch (err) {
    console.error('Failed to save match history to Firestore:', err);
  }
}

async function syncPlayerStatsToCloud(seasonId, playerEntry) {
  if (!seasonId || !playerEntry?.playerId) return;
  try {
    await setDoc(
      doc(db, 'seasons', seasonId, 'leaderboard', playerEntry.playerId),
      playerEntry,
      { merge: true }
    );
  } catch (err) {
    console.error('Failed to sync player stats to Firestore:', err);
  }
}

async function deletePlayerStatsFromCloud(seasonId, playerId) {
  if (!seasonId || !playerId) return;
  try {
    await deleteDoc(doc(db, 'seasons', seasonId, 'leaderboard', playerId));
  } catch (err) {
    console.error('Failed to delete player stats from Firestore:', err);
  }
}

async function fetchPlayerStatsFromCloud(seasonId, playerId) {
  if (!seasonId || !playerId) return null;
  try {
    const snap = await getDoc(doc(db, 'seasons', seasonId, 'leaderboard', playerId));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.error('Failed to fetch player stats from Firestore:', err);
    return null;
  }
}

async function syncClanToCloud(clan) {
  if (!clan?.id) return;
  try {
    await setDoc(doc(db, 'clans', clan.id), clan, { merge: true });
  } catch (err) {
    console.error('Failed to sync clan to Firestore:', err);
  }
}

async function addClanMemberInCloud(clanId, memberId) {
  if (!clanId || !memberId) return;
  try {
    await setDoc(doc(db, 'clans', clanId), { memberIds: arrayUnion(memberId) }, { merge: true });
  } catch (err) {
    console.error('Failed to add clan member in Firestore:', err);
  }
}

async function removeClanMemberInCloud(clanId, memberId, extraPatch = {}) {
  if (!clanId || !memberId) return;
  try {
    await setDoc(
      doc(db, 'clans', clanId),
      { memberIds: arrayRemove(memberId), ...extraPatch },
      { merge: true }
    );
  } catch (err) {
    console.error('Failed to remove clan member in Firestore:', err);
  }
}

async function deleteClanFromCloud(clanId) {
  if (!clanId) return;
  try {
    await deleteDoc(doc(db, 'clans', clanId));
  } catch (err) {
    console.error('Failed to delete clan from Firestore:', err);
  }
}

async function fetchRoomFromCloud(code) {
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', code));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.error('Failed to fetch room from Firestore:', err);
    return null;
  }
}

let globalHapticsEnabled = true;

function triggerHaptic(pattern) {
  if (!globalHapticsEnabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors on unsupported devices
  }
}

/* ============================================================================
 * CONSTANTS & HELPERS
 * ============================================================================ */

const AVATAR_STYLES = {
  emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  amber: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
  sky: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
  rose: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
  teal: 'bg-teal-500/20 text-teal-300 border-teal-500/35',
  orange: 'bg-orange-500/20 text-orange-300 border-orange-500/35',
  slate: 'bg-slate-600/30 text-slate-300 border-slate-500/40',
};

const HUE_KEYS = ['emerald', 'amber', 'sky', 'rose', 'teal', 'orange'];

const SNOOKER_BALLS = [
  { key: 'red', label: 'Red', value: 1, bg: '#dc2626', ring: '#fca5a5', text: '#ffffff' },
  { key: 'yellow', label: 'Yellow', value: 2, bg: '#eab308', ring: '#fef08a', text: '#0b1120' },
  { key: 'green', label: 'Green', value: 3, bg: '#15803d', ring: '#86efac', text: '#ffffff' },
  { key: 'brown', label: 'Brown', value: 4, bg: '#92400e', ring: '#fcd34d', text: '#ffffff' },
  { key: 'blue', label: 'Blue', value: 5, bg: '#1d4ed8', ring: '#93c5fd', text: '#ffffff' },
  { key: 'pink', label: 'Pink', value: 6, bg: '#ec4899', ring: '#f9a8d4', text: '#ffffff' },
  { key: 'black', label: 'Black', value: 7, bg: '#111827', ring: '#64748b', text: '#f8fafc' },
];

const FOUL_VALUES = [4, 5, 6, 7];

const EIGHT_BALL_SET = [
  { num: 1, color: '#eab308', stripe: false, group: 'solids', name: '1 Solid' },
  { num: 2, color: '#2563eb', stripe: false, group: 'solids', name: '2 Solid' },
  { num: 3, color: '#dc2626', stripe: false, group: 'solids', name: '3 Solid' },
  { num: 4, color: '#581c87', stripe: false, group: 'solids', name: '4 Solid' },
  { num: 5, color: '#ea580c', stripe: false, group: 'solids', name: '5 Solid' },
  { num: 6, color: '#15803d', stripe: false, group: 'solids', name: '6 Solid' },
  { num: 7, color: '#881337', stripe: false, group: 'solids', name: '7 Solid' },
  { num: 8, color: '#0f172a', stripe: false, group: 'eight', name: '8-Ball' },
  { num: 9, color: '#eab308', stripe: true, group: 'stripes', name: '9 Stripe' },
  { num: 10, color: '#2563eb', stripe: true, group: 'stripes', name: '10 Stripe' },
  { num: 11, color: '#dc2626', stripe: true, group: 'stripes', name: '11 Stripe' },
  { num: 12, color: '#581c87', stripe: true, group: 'stripes', name: '12 Stripe' },
  { num: 13, color: '#ea580c', stripe: true, group: 'stripes', name: '13 Stripe' },
  { num: 14, color: '#15803d', stripe: true, group: 'stripes', name: '14 Stripe' },
  { num: 15, color: '#881337', stripe: true, group: 'stripes', name: '15 Stripe' },
];

const FORMAT_SIZES = { '1v1': 1, '2v2': 2, '3v3': 3 };

function slugifyName(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function getInitials(name = '?') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function pickHue(seed = '') {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return HUE_KEYS[sum % HUE_KEYS.length];
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function generateRoomCode(existingRooms = {}) {
  for (let i = 0; i < 40; i += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!existingRooms[code]) return code;
  }
  return String(Date.now()).slice(-4);
}

async function copyToClipboard(text) {
  // Primary Clipboard API
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  // Hidden textarea fallback (works inside sandboxed iframes & non-HTTPS contexts)
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function buildTurnOrder(match) {
  if (!match) return [];
  const size = FORMAT_SIZES[match.format] || 1;
  const order = [];
  for (let i = 0; i < size; i += 1) {
    order.push({ team: 'A', slotIndex: i, label: `A${i + 1}`, player: match.teams.A.players[i] || null });
    order.push({ team: 'B', slotIndex: i, label: `B${i + 1}`, player: match.teams.B.players[i] || null });
  }
  return order;
}

function emptyLeaderboardEntry(player) {
  return {
    playerId: player.id,
    name: player.name,
    photoURL: player.photoURL || null,
    clanId: player.clanId || null,
    clanTag: player.clanTag || null,
    snooker: { points: 0, ballsPotted: 0, highestBreak: 0, strikes: 0, matchesPlayed: 0, wins: 0 },
    eightball: { points: 0, ballsPotted: 0, strikes: 0, matchesPlayed: 0, wins: 0 },
  };
}

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function createEmptyMatch({ code, gameType, format, raceTo = 3, host }) {
  const size = FORMAT_SIZES[format] || 1;
  const playersA = Array(size).fill(null);
  const playersB = Array(size).fill(null);
  if (host) {
    playersA[0] = {
      id: host.id,
      name: host.name,
      photoURL: host.photoURL || null,
      isGuest: Boolean(host.isGuest),
      avatarHue: host.avatarHue || (host.isGuest ? 'slate' : pickHue(host.name)),
    };
  }
  return {
    code,
    gameType, // 'snooker' | 'eightball'
    format, // '1v1' | '2v2' | '3v3'
    status: 'lobby', // 'lobby' | 'live'
    createdAt: Date.now(),
    updatedAt: Date.now(),
    frameNumber: 1,
    turnIndex: 0,
    currentBreak: 0,
    redsRemaining: 15,
    pottedBalls: [],
    groupAssignments: { A: null, B: null }, // 'solids' | 'stripes' | null
    raceTo: raceTo || 3,
    rackWinner: null, // 'A' | 'B' | null
    rackWinReason: null, // 'eightball' | 'scratch' | null
    matchFinished: false,
    matchWinner: null, // 'A' | 'B' | null
    matchHistoryId: null,
    matchStats: {}, // { [playerId]: { ballsPotted, highestBreak, strikes } }
    teams: {
      A: { name: 'Team A', score: 0, framesWon: 0, strikes: 0, players: playersA },
      B: { name: 'Team B', score: 0, framesWon: 0, strikes: 0, players: playersB },
    },
    shotLog: [
      {
        id: `log-${Date.now()}`,
        type: 'info',
        text: `Room ${code} created (${gameType === 'snooker' ? 'Snooker' : '8-Ball Pool'} · ${format})`,
        playerName: host?.name || 'Host',
        team: null,
        points: null,
        color: '#059669',
        timestamp: Date.now(),
      },
    ],
    history: [], // Stack of { matchSnapshot, leaderboardBeforeMap }
  };
}

function getMatchSnapshot(match) {
  const { history, ...rest } = match;
  return cloneObj(rest);
}

/* ============================================================================
 * REUSABLE UI COMPONENTS
 * ============================================================================ */

function PlayerAvatar({ name, hue = 'emerald', photoURL = null, isGuest = false, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  const dims =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
        ? 'h-8 w-8 text-xs'
        : size === 'lg'
          ? 'h-12 w-12 text-base'
          : size === 'xl'
            ? 'h-20 w-20 text-2xl'
            : 'h-10 w-10 text-sm';
  const colorClass = isGuest ? AVATAR_STYLES.slate : AVATAR_STYLES[hue] || AVATAR_STYLES.emerald;

  return (
    <div
      className={`${dims} ${colorClass} ${className} shrink-0 overflow-hidden rounded-full border font-bold tracking-tight flex items-center justify-center select-none`}
    >
      {photoURL && !imgFailed ? (
        <img
          src={photoURL}
          alt={name || 'Player avatar'}
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

function PoolBallIcon({ ball, potted = false, size = 'md' }) {
  const dims =
    size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 sm:h-14 sm:w-14 text-xs sm:text-base';
  const badgeDims =
    size === 'sm' ? 'h-4 w-4 text-[10px]' : 'h-4 w-4 sm:h-6 sm:w-6 text-[10px] sm:text-xs';
  return (
    <div
      className={`${dims} relative rounded-full flex items-center justify-center font-extrabold select-none transition-transform duration-150 ${
        potted ? 'opacity-25 scale-90 grayscale-[35%]' : 'ball-sphere'
      }`}
      style={{
        background: ball.stripe
          ? `linear-gradient(180deg, #f8fafc 0%, #f8fafc 20%, ${ball.color} 20%, ${ball.color} 80%, #f8fafc 80%, #f8fafc 100%)`
          : ball.color,
      }}
    >
      {/* Subtle specular sheen */}
      <div
        className="pointer-events-none absolute top-[12%] left-[20%] h-[22%] w-[32%] rounded-full opacity-45"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, transparent 75%)' }}
      />
      <span
        className={`${badgeDims} relative z-10 rounded-full bg-slate-50 text-slate-950 font-mono font-bold flex items-center justify-center shadow-sm`}
      >
        {potted ? <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 stroke-[3] text-emerald-700" /> : ball.num}
      </span>
    </div>
  );
}

function StrikeIndicator({ teamKey, strikes, onSetStrikes, compact = false }) {
  const atLimit = strikes >= 3;
  return (
    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5" aria-label={`Team ${teamKey} strikes`}>
      <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${atLimit ? 'text-rose-400' : 'text-slate-400'}`}>
        {compact ? 'Str' : 'Strikes'}
      </span>
      <div className="flex items-center gap-1">
        {[1, 2, 3].map((idx) => {
          const active = strikes >= idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSetStrikes(teamKey, active && strikes === idx ? idx - 1 : idx)}
              title={active ? `Set strikes to ${idx - 1}` : `Set strikes to ${idx}`}
              className={`h-6 w-6 sm:h-7 sm:w-7 rounded-md border font-mono text-[11px] sm:text-xs font-extrabold flex items-center justify-center transition-all active:scale-90 ${
                active
                  ? atLimit
                    ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-sm shadow-rose-900/50'
                    : 'bg-amber-500/20 border-amber-400/80 text-amber-300'
                  : 'bg-slate-900/60 border-slate-700/80 text-slate-600 hover:border-slate-500 hover:text-slate-400'
              }`}
            >
              X
            </button>
          );
        })}
      </div>
      {strikes > 0 && (
        <button
          type="button"
          onClick={() => onSetStrikes(teamKey, 0)}
          title="Clear strikes"
          className="rounded-md border border-slate-700/80 bg-slate-900/60 px-1.5 py-0.5 sm:py-1 text-[10px] font-semibold text-slate-400 hover:border-emerald-500/50 hover:text-emerald-300 transition-colors"
        >
          Clear
        </button>
      )}
    </div>
  );
}

function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const tones = {
    success: 'border-emerald-500/50 bg-[#0d2218]/95 text-emerald-100',
    warning: 'border-amber-500/60 bg-[#251b06]/95 text-amber-100',
    error: 'border-rose-500/60 bg-[#281016]/95 text-rose-100',
    info: 'border-sky-500/50 bg-[#0f1f36]/95 text-sky-100',
  };
  const Icon =
    toast.tone === 'success'
      ? Check
      : toast.tone === 'warning' || toast.tone === 'error'
        ? AlertTriangle
        : Sparkles;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-toast-in fixed left-1/2 bottom-24 md:bottom-6 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 shadow-2xl backdrop-blur-md w-[calc(100vw-24px)] sm:w-auto max-w-[92vw] sm:max-w-md ${
        tones[toast.tone] || tones.info
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 text-sm font-semibold leading-snug">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 rounded p-0.5 opacity-70 hover:opacity-100 transition-opacity"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/* ============================================================================
 * MAIN APPLICATION
 * ============================================================================ */

export default function App() {
  const currentSeason = useMemo(() => getCurrentSeasonInfo(), []);
  const previousSeason = useMemo(() => getPreviousSeasonInfo(), []);

  // Firebase Auth Gate state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const isVerifiedUser = Boolean(firebaseUser && emailVerified);

  // Full-screen Login / Verify form state
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'signup'
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [verifyCooldown, setVerifyCooldown] = useState(0);
  const [verifyRefreshing, setVerifyRefreshing] = useState(false);

  const [tab, setTab] = useState('home'); // 'home' | 'lobby' | 'play' | 'ranks' | 'clans'
  const [currentUser, setCurrentUser] = useState(() => CueClubStore.getCurrentUser());
  const [profiles, setProfiles] = useState(() => CueClubStore.getProfiles());
  const [leaderboard, setLeaderboard] = useState(() =>
    CueClubStore.getLeaderboard(currentSeason.seasonId)
  );
  const [prevLeaderboard, setPrevLeaderboard] = useState(() =>
    CueClubStore.getLeaderboard(previousSeason.seasonId)
  );
  const [seasonView, setSeasonView] = useState('current'); // 'current' | 'previous'
  const [clans, setClans] = useState(() => CueClubStore.getClans());
  const [rooms, setRooms] = useState(() => CueClubStore.getRooms());
  const [activeCode, setActiveCode] = useState(() => CueClubStore.getActiveMatchCode());
  const [matchHistory, setMatchHistory] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  // Settings (Haptics & Keep Screen Awake)
  const [settings, setSettings] = useState(() => CueClubStore.getSettings());
  const wakeLockRef = useRef(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Profile Modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMatchComplete, setShowMatchComplete] = useState(false);
  const [profileSection, setProfileSection] = useState('edit'); // 'edit' | 'stats' | 'history' | 'settings'
  const [statsScope, setStatsScope] = useState('season'); // 'season' | 'career'
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'snooker' | 'eightball'
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editPreferredMode, setEditPreferredMode] = useState('both');
  const [editPhotoURL, setEditPhotoURL] = useState(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const photoInputRef = useRef(null);

  // Match creation state
  const [newGameType, setNewGameType] = useState('snooker');
  const [newFormat, setNewFormat] = useState('1v1');
  const [newRaceTo, setNewRaceTo] = useState(3);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  // Lobby slot picker state
  const [editingSlot, setEditingSlot] = useState(null); // { team: 'A'|'B', index: number }
  const [guestSlotName, setGuestSlotName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Clans UI state
  const [clanNameInput, setClanNameInput] = useState('');
  const [clanTagInput, setClanTagInput] = useState('');
  const [joinClanCodeInput, setJoinClanCodeInput] = useState('');
  const [copiedClanCode, setCopiedClanCode] = useState(false);
  const [confirmLeaveClan, setConfirmLeaveClan] = useState(false);

  // Leaderboard filter & cloud sync state
  const [rankFilter, setRankFilter] = useState('overall'); // 'overall' | 'snooker' | 'eightball'
  const [cloudSyncLive, setCloudSyncLive] = useState(false);

  // Score animation cue
  const [scorePulseTeam, setScorePulseTeam] = useState(null);

  // Toast notifications (zero browser alert/confirm)
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    try {
      [
        'cueclub_live_user_v1',
        'cueclub_live_profiles_v1',
        'cueclub_live_match_v1',
        'cueclub_live_rooms_v1',
        'cueclub_live_leaderboard_v1',
      ].forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Resend verification email cooldown ticker
  useEffect(() => {
    if (verifyCooldown <= 0) return undefined;
    const id = setTimeout(() => setVerifyCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [verifyCooldown]);

  // Sync settings to localStorage & global haptics toggle
  useEffect(() => {
    globalHapticsEnabled = Boolean(settings.hapticsEnabled);
    CueClubStore.setSettings(settings);
  }, [settings]);

  // Keep Screen Awake (Wake Lock API)
  useEffect(() => {
    if (!isVerifiedUser || !settings.wakeLockEnabled) {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
      return undefined;
    }

    let cancelled = false;
    const requestLock = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.wakeLock ||
        typeof navigator.wakeLock.request !== 'function' ||
        document.visibilityState !== 'visible'
      ) {
        setWakeLockActive(false);
        return;
      }
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        wakeLockRef.current = lock;
        setWakeLockActive(true);
        lock.addEventListener('release', () => {
          setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') requestLock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
    };
  }, [isVerifiedUser, settings.wakeLockEnabled]);

  // Persist changes through CueClubStore
  useEffect(() => {
    if (currentUser) CueClubStore.setCurrentUser(currentUser);
    else CueClubStore.clearCurrentUser();
  }, [currentUser]);

  useEffect(() => {
    CueClubStore.setProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    CueClubStore.setLeaderboard(leaderboard, currentSeason.seasonId);
  }, [leaderboard, currentSeason.seasonId]);

  useEffect(() => {
    CueClubStore.setLeaderboard(prevLeaderboard, previousSeason.seasonId);
  }, [prevLeaderboard, previousSeason.seasonId]);

  useEffect(() => {
    CueClubStore.setClans(clans);
  }, [clans]);

  useEffect(() => {
    CueClubStore.setRooms(rooms);
  }, [rooms]);

  useEffect(() => {
    CueClubStore.setActiveMatchCode(activeCode);
  }, [activeCode]);

  const mapSeasonSnapshot = useCallback((snap) => {
    const nextBoard = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data) {
        nextBoard[docSnap.id] = {
          playerId: data.playerId || docSnap.id,
          name: data.name || 'Player',
          photoURL: data.photoURL || null,
          clanId: data.clanId || null,
          clanTag: data.clanTag || null,
          snooker: {
            points: data.snooker?.points || 0,
            ballsPotted: data.snooker?.ballsPotted || 0,
            highestBreak: data.snooker?.highestBreak || 0,
            strikes: data.snooker?.strikes || 0,
            matchesPlayed: data.snooker?.matchesPlayed || 0,
            wins: data.snooker?.wins || 0,
          },
          eightball: {
            points: data.eightball?.points || 0,
            ballsPotted: data.eightball?.ballsPotted || 0,
            strikes: data.eightball?.strikes || 0,
            matchesPlayed: data.eightball?.matchesPlayed || 0,
            wins: data.eightball?.wins || 0,
          },
        };
      }
    });
    return nextBoard;
  }, []);

  // Build quick lookup map of verified profiles (for live photoURL & display names everywhere)
  const profilesMap = useMemo(() => {
    const map = {};
    profiles.forEach((p) => {
      if (p?.id) map[p.id] = p;
    });
    if (currentUser?.id) map[currentUser.id] = { ...(map[currentUser.id] || {}), ...currentUser };
    return map;
  }, [profiles, currentUser]);

  // Real-time Firestore listener: verified player profiles (only when signed in & verified)
  useEffect(() => {
    if (!isVerifiedUser) return undefined;
    const unsubscribe = onSnapshot(
      collection(db, 'profiles'),
      (snap) => {
        const list = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data) {
            list.push({
              ...data,
              id: data.id || docSnap.id,
              name: data.name || data.displayName || 'Player',
              isGuest: false,
            });
          }
        });
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setProfiles(list);
      },
      (err) => {
        console.error('Firestore profiles listener error:', err);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser]);

  // Real-time Firestore listener: current season leaderboard (auto-resets on the 25th)
  useEffect(() => {
    if (!isVerifiedUser) return undefined;
    const unsubscribe = onSnapshot(
      collection(db, 'seasons', currentSeason.seasonId, 'leaderboard'),
      (snap) => {
        setLeaderboard(mapSeasonSnapshot(snap));
        setCloudSyncLive(true);
      },
      (err) => {
        console.error('Firestore current season listener error:', err);
        setCloudSyncLive(false);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser, currentSeason.seasonId, mapSeasonSnapshot]);

  // Real-time Firestore listener: previous archived season (only while viewing Previous Season)
  useEffect(() => {
    if (!isVerifiedUser || seasonView !== 'previous') return undefined;
    const unsubscribe = onSnapshot(
      collection(db, 'seasons', previousSeason.seasonId, 'leaderboard'),
      (snap) => {
        setPrevLeaderboard(mapSeasonSnapshot(snap));
      },
      (err) => {
        console.error('Firestore previous season listener error:', err);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser, seasonView, previousSeason.seasonId, mapSeasonSnapshot]);

  // Real-time Firestore listener: player-created clans
  useEffect(() => {
    if (!isVerifiedUser) return undefined;
    const unsubscribe = onSnapshot(
      collection(db, 'clans'),
      (snap) => {
        const nextClans = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data) {
            nextClans[docSnap.id] = {
              ...data,
              id: data.id || docSnap.id,
              memberIds: Array.isArray(data.memberIds) ? data.memberIds : [],
            };
          }
        });
        setClans(nextClans);
      },
      (err) => {
        console.error('Firestore clans listener error:', err);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser]);

  // Real-time Firestore listener: current user's immutable match history
  useEffect(() => {
    if (!isVerifiedUser || !firebaseUser?.uid) {
      setMatchHistory([]);
      return undefined;
    }
    const q = query(
      collection(db, 'matchHistory'),
      where('participantIds', 'array-contains', firebaseUser.uid)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data) items.push({ ...data, id: data.id || docSnap.id });
        });
        items.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
        setMatchHistory(items);
      },
      (err) => {
        console.error('Firestore matchHistory listener error:', err);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser, firebaseUser?.uid]);

  // Auto-join room when app loads with ?room=XXXX in URL (after email verified)
  const autoJoinedRoomRef = useRef(false);
  useEffect(() => {
    if (!isVerifiedUser || autoJoinedRoomRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) return;
    autoJoinedRoomRef.current = true;

    (async () => {
      const localFound = CueClubStore.getRooms()?.[code];
      const found = localFound || (await fetchRoomFromCloud(code));
      if (found) {
        setRooms((prev) => ({ ...prev, [code]: found }));
        setActiveCode(code);
        setTab('lobby');
        showToast(`Joined Room ${code} — Tap an open slot to sit`, 'success');
      } else {
        showToast(`Room ${code} not found`, 'error');
      }
    })();
  }, [isVerifiedUser, showToast]);

  // Real-time Firestore listener: active room (only apply if cloud updatedAt is newer)
  useEffect(() => {
    if (!isVerifiedUser || !activeCode) return undefined;
    const unsubscribe = onSnapshot(
      doc(db, 'rooms', activeCode),
      (snap) => {
        if (!snap.exists()) return;
        const cloudRoom = snap.data();
        if (!cloudRoom) return;
        setRooms((prev) => {
          const localRoom = prev[activeCode];
          const cloudTs = cloudRoom.updatedAt || 0;
          const localTs = localRoom?.updatedAt || 0;
          if (!localRoom || cloudTs > localTs) {
            return { ...prev, [activeCode]: cloudRoom };
          }
          return prev;
        });
      },
      (err) => {
        console.error('Firestore room listener error:', err);
      }
    );
    return () => unsubscribe();
  }, [isVerifiedUser, activeCode]);

  const activeMatch = activeCode ? rooms[activeCode] || null : null;

  // Derived turn rotation order
  const turnOrder = useMemo(() => buildTurnOrder(activeMatch), [activeMatch]);
  const safeTurnIndex = activeMatch && turnOrder.length ? activeMatch.turnIndex % turnOrder.length : 0;
  const activeTurnSlot = turnOrder[safeTurnIndex] || null;
  const activePlayer = activeTurnSlot?.player || null;
  const activeTeamKey = activeTurnSlot?.team || 'A';
  const opponentTeamKey = activeTeamKey === 'A' ? 'B' : 'A';

  const triggerScorePulse = useCallback((teamKey) => {
    setScorePulseTeam(teamKey);
    setTimeout(() => setScorePulseTeam((prev) => (prev === teamKey ? null : prev)), 280);
  }, []);

  // Resolve current user's clan from live clans collection
  const myClan = useMemo(() => {
    if (!currentUser || currentUser.isGuest) return null;
    if (currentUser.clanId && clans[currentUser.clanId]?.memberIds?.includes(currentUser.id)) {
      return clans[currentUser.clanId];
    }
    return (
      Object.values(clans).find((c) => Array.isArray(c.memberIds) && c.memberIds.includes(currentUser.id)) ||
      null
    );
  }, [clans, currentUser]);

  // Helper to resolve player's clanTag from live clans map or stored entry
  const playerClanMap = useMemo(() => {
    const map = {};
    Object.values(clans).forEach((c) => {
      (c.memberIds || []).forEach((mid) => {
        map[mid] = { clanId: c.id, clanTag: c.tag };
      });
    });
    return map;
  }, [clans]);

  // Helper to commit match + per-player current-season leaderboard delta atomically
  const commitMatchUpdate = useCallback(
    (updater) => {
      if (!activeCode || !rooms[activeCode]) return;
      const currentMatch = rooms[activeCode];
      const result = updater(currentMatch, leaderboard);
      if (!result || !result.nextMatch) return;
      const stamped = { ...result.nextMatch, updatedAt: Date.now() };
      setRooms((prev) => ({ ...prev, [activeCode]: stamped }));
      syncRoomToCloud(activeCode, stamped);
      if (result.nextLeaderboard) {
        const nextBoard = result.nextLeaderboard;
        setLeaderboard(nextBoard);
        Object.keys(nextBoard).forEach((id) => {
          const prevEntry = leaderboard[id];
          const nextEntry = nextBoard[id];
          if (!prevEntry || JSON.stringify(prevEntry) !== JSON.stringify(nextEntry)) {
            syncPlayerStatsToCloud(currentSeason.seasonId, nextEntry);
          }
        });
        Object.keys(leaderboard).forEach((id) => {
          if (!(id in nextBoard)) {
            deletePlayerStatsFromCloud(currentSeason.seasonId, id);
          }
        });
      }
      if (result.matchHistoryRecord) {
        saveMatchHistoryToCloud(result.matchHistoryRecord);
      }
    },
    [activeCode, rooms, leaderboard, currentSeason.seasonId]
  );

  // Ensure a ranked player exists in the leaderboard dictionary
  const ensureLeaderboardPlayer = useCallback(
    (board, player) => {
      if (!player || player.isGuest) return board;
      const liveClan = playerClanMap[player.id];
      const liveProfile = profilesMap[player.id];
      const resolvedClanId = liveClan?.clanId ?? player.clanId ?? null;
      const resolvedClanTag = liveClan?.clanTag ?? player.clanTag ?? null;
      const resolvedPhoto = liveProfile?.photoURL ?? player.photoURL ?? null;
      if (board[player.id]) {
        const cur = board[player.id];
        const nextEntry = {
          ...cur,
          name: player.name,
          photoURL: resolvedPhoto,
          clanId: resolvedClanId || cur.clanId || null,
          clanTag: resolvedClanTag || cur.clanTag || null,
          snooker: {
            points: cur.snooker?.points || 0,
            ballsPotted: cur.snooker?.ballsPotted || 0,
            highestBreak: cur.snooker?.highestBreak || 0,
            strikes: cur.snooker?.strikes || 0,
            matchesPlayed: cur.snooker?.matchesPlayed || 0,
            wins: cur.snooker?.wins || 0,
          },
          eightball: {
            points: cur.eightball?.points || 0,
            ballsPotted: cur.eightball?.ballsPotted || 0,
            strikes: cur.eightball?.strikes || 0,
            matchesPlayed: cur.eightball?.matchesPlayed || 0,
            wins: cur.eightball?.wins || 0,
          },
        };
        if (JSON.stringify(cur) !== JSON.stringify(nextEntry)) {
          return { ...board, [player.id]: nextEntry };
        }
        return board;
      }
      return {
        ...board,
        [player.id]: emptyLeaderboardEntry({
          ...player,
          photoURL: resolvedPhoto,
          clanId: resolvedClanId,
          clanTag: resolvedClanTag,
        }),
      };
    },
    [playerClanMap, profilesMap]
  );

  // Sync verified Firebase Auth user profile & current-season leaderboard doc
  const syncVerifiedAuthUser = useCallback(
    async (fbUser) => {
      if (!fbUser || !fbUser.emailVerified) return null;

      const cloudProfile = await fetchProfileFromCloud(fbUser.uid);
      const fallbackName =
        fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Player');
      const resolvedName = (cloudProfile?.name || cloudProfile?.displayName || fallbackName).slice(0, 20);
      const resolvedGooglePhoto = fbUser.photoURL || cloudProfile?.googlePhotoURL || null;
      const resolvedPhoto =
        cloudProfile && Object.prototype.hasOwnProperty.call(cloudProfile, 'photoURL')
          ? cloudProfile.photoURL
          : resolvedGooglePhoto;

      const userObj = {
        id: fbUser.uid,
        name: resolvedName,
        email: fbUser.email || cloudProfile?.email || null,
        photoURL: resolvedPhoto || null,
        googlePhotoURL: resolvedGooglePhoto,
        bio: cloudProfile?.bio || '',
        preferredMode: cloudProfile?.preferredMode || 'both',
        isGuest: false,
        avatarHue: cloudProfile?.avatarHue || pickHue(resolvedName),
        clanId: cloudProfile?.clanId || null,
        clanTag: cloudProfile?.clanTag || null,
      };

      setCurrentUser(userObj);
      setProfiles((prev) => {
        const idx = prev.findIndex((p) => p.id === userObj.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...userObj };
          return updated;
        }
        return [...prev, userObj];
      });

      if (!cloudProfile) {
        await syncProfileToCloud(userObj);
      }

      // Ensure season leaderboard doc exists without overwriting existing stats
      const cloudEntry = await fetchPlayerStatsFromCloud(currentSeason.seasonId, userObj.id);
      if (cloudEntry) {
        const merged = {
          ...cloudEntry,
          playerId: userObj.id,
          name: userObj.name,
          photoURL: userObj.photoURL || null,
          clanId: userObj.clanId ?? cloudEntry.clanId ?? null,
          clanTag: userObj.clanTag ?? cloudEntry.clanTag ?? null,
          snooker: {
            points: cloudEntry.snooker?.points || 0,
            ballsPotted: cloudEntry.snooker?.ballsPotted || 0,
            highestBreak: cloudEntry.snooker?.highestBreak || 0,
            strikes: cloudEntry.snooker?.strikes || 0,
            matchesPlayed: cloudEntry.snooker?.matchesPlayed || 0,
            wins: cloudEntry.snooker?.wins || 0,
          },
          eightball: {
            points: cloudEntry.eightball?.points || 0,
            ballsPotted: cloudEntry.eightball?.ballsPotted || 0,
            strikes: cloudEntry.eightball?.strikes || 0,
            matchesPlayed: cloudEntry.eightball?.matchesPlayed || 0,
            wins: cloudEntry.eightball?.wins || 0,
          },
        };
        setLeaderboard((prev) => ({ ...prev, [userObj.id]: merged }));
        if (
          cloudEntry.name !== userObj.name ||
          (cloudEntry.photoURL || null) !== (userObj.photoURL || null)
        ) {
          syncPlayerStatsToCloud(currentSeason.seasonId, merged);
        }
      } else {
        const created = emptyLeaderboardEntry(userObj);
        setLeaderboard((prev) => (prev[userObj.id] ? prev : { ...prev, [userObj.id]: created }));
        await syncPlayerStatsToCloud(currentSeason.seasonId, created);
      }

      return userObj;
    },
    [currentSeason.seasonId]
  );

  // Firebase Auth Gate listener (mandatory — blocks entire app when signed out or unverified)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser || null);
      setEmailVerified(Boolean(fbUser?.emailVerified));
      setAuthReady(true);
      if (fbUser?.emailVerified) {
        syncVerifiedAuthUser(fbUser);
      } else if (!fbUser) {
        setCurrentUser(null);
        setShowProfileModal(false);
        setCloudSyncLive(false);
      }
    });
    return () => unsubscribe();
  }, [syncVerifiedAuthUser]);

  // Open Profile modal and pre-fill editable fields
  const openProfileModal = useCallback(
    (section = 'edit') => {
      if (!currentUser) return;
      setEditDisplayName(currentUser.name || '');
      setEditBio(currentUser.bio || '');
      setEditPreferredMode(currentUser.preferredMode || 'both');
      setEditPhotoURL(currentUser.photoURL || null);
      setProfileSection(section);
      setShowProfileModal(true);
    },
    [currentUser]
  );

  /* -------------------- AUTH ACTIONS -------------------- */

  const formatAuthError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please try again.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try signing in.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google sign-in was cancelled.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Pop-up blocked — allow pop-ups and try again.';
    }
    return err?.message || 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(result.user);
      setEmailVerified(Boolean(result.user.emailVerified));
      if (result.user.emailVerified) {
        const userObj = await syncVerifiedAuthUser(result.user);
        showToast(`Welcome, ${userObj?.name || result.user.displayName}!`, 'success');
      }
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg, err?.code === 'auth/popup-closed-by-user' ? 'info' : 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const email = authEmail.trim();
    if (!email || !authPassword) {
      setAuthError('Please enter both email and password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      if (authMode === 'signup') {
        const desiredName = authDisplayName.trim().slice(0, 20);
        if (desiredName && desiredName.length < 2) {
          setAuthError('Display name must be at least 2 characters.');
          setAuthSubmitting(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email, authPassword);
        if (desiredName) {
          try {
            await updateProfile(cred.user, { displayName: desiredName });
          } catch {
            // Non-blocking
          }
        }
        await sendEmailVerification(cred.user);
        setVerifyCooldown(30);
        setFirebaseUser(cred.user);
        setEmailVerified(Boolean(cred.user.emailVerified));
        showToast('Verification email sent! Please check your inbox.', 'success');
      } else {
        const cred = await signInWithEmailAndPassword(auth, email, authPassword);
        setFirebaseUser(cred.user);
        setEmailVerified(Boolean(cred.user.emailVerified));
        if (cred.user.emailVerified) {
          await syncVerifiedAuthUser(cred.user);
          showToast('Signed in successfully!', 'success');
        } else {
          showToast('Please verify your email before continuing.', 'warning');
        }
      }
      setAuthPassword('');
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg, 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError('');
    const email = authEmail.trim();
    if (!email) {
      setAuthError('Enter your email address above first, then tap Forgot password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      showToast(`Password reset email sent to ${email}`, 'success');
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      showToast(msg, 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setVerifyRefreshing(true);
    try {
      await auth.currentUser.reload();
      const verified = Boolean(auth.currentUser.emailVerified);
      setFirebaseUser(auth.currentUser);
      setEmailVerified(verified);
      if (verified) {
        await syncVerifiedAuthUser(auth.currentUser);
        showToast('Email verified! Welcome to CueClub Live.', 'success');
      } else {
        showToast('Not verified yet — click the link in your email and try again.', 'warning');
      }
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    } finally {
      setVerifyRefreshing(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser || verifyCooldown > 0) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setVerifyCooldown(30);
      showToast(`Verification email resent to ${auth.currentUser.email}`, 'success');
    } catch (err) {
      showToast(formatAuthError(err), 'error');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Firebase sign-out error:', err);
    }
    setFirebaseUser(null);
    setEmailVerified(false);
    setCurrentUser(null);
    setShowProfileModal(false);
    setAuthError('');
    setTab('home');
    showToast('Signed out', 'info');
  };

  /* -------------------- PROFILE PHOTO & EDIT HANDLERS -------------------- */

  const handlePhotoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUser) return;
    setCompressingPhoto(true);
    try {
      const dataUrl = await compressAvatarImage(file);
      setEditPhotoURL(dataUrl);
      const updatedUser = { ...currentUser, photoURL: dataUrl };
      setCurrentUser(updatedUser);
      setProfiles((prev) =>
        prev.map((p) => (p.id === updatedUser.id ? { ...p, photoURL: dataUrl } : p))
      );
      await syncProfileToCloud(updatedUser);
      setLeaderboard((prev) => {
        if (!prev[updatedUser.id]) return prev;
        const nextEntry = { ...prev[updatedUser.id], photoURL: dataUrl };
        syncPlayerStatsToCloud(currentSeason.seasonId, nextEntry);
        return { ...prev, [updatedUser.id]: nextEntry };
      });
      // Update photo inside active room if seated
      if (activeCode && rooms[activeCode]) {
        const curRoom = rooms[activeCode];
        let touched = false;
        const nextRoom = cloneObj(curRoom);
        ['A', 'B'].forEach((t) => {
          nextRoom.teams[t].players = nextRoom.teams[t].players.map((pl) => {
            if (pl && pl.id === updatedUser.id) {
              touched = true;
              return { ...pl, photoURL: dataUrl };
            }
            return pl;
          });
        });
        if (touched) {
          nextRoom.updatedAt = Date.now();
          setRooms((prev) => ({ ...prev, [activeCode]: nextRoom }));
          syncRoomToCloud(activeCode, nextRoom);
        }
      }
      showToast('Profile photo updated!', 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to compress image', 'error');
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!currentUser) return;
    const resetTarget =
      editPhotoURL && currentUser.googlePhotoURL && editPhotoURL !== currentUser.googlePhotoURL
        ? currentUser.googlePhotoURL
        : null;
    setEditPhotoURL(resetTarget);
    const updatedUser = { ...currentUser, photoURL: resetTarget };
    setCurrentUser(updatedUser);
    setProfiles((prev) =>
      prev.map((p) => (p.id === updatedUser.id ? { ...p, photoURL: resetTarget } : p))
    );
    await syncProfileToCloud(updatedUser);
    setLeaderboard((prev) => {
      if (!prev[updatedUser.id]) return prev;
      const nextEntry = { ...prev[updatedUser.id], photoURL: resetTarget };
      syncPlayerStatsToCloud(currentSeason.seasonId, nextEntry);
      return { ...prev, [updatedUser.id]: nextEntry };
    });
    if (activeCode && rooms[activeCode]) {
      const curRoom = rooms[activeCode];
      let touched = false;
      const nextRoom = cloneObj(curRoom);
      ['A', 'B'].forEach((t) => {
        nextRoom.teams[t].players = nextRoom.teams[t].players.map((pl) => {
          if (pl && pl.id === updatedUser.id) {
            touched = true;
            return { ...pl, photoURL: resetTarget };
          }
          return pl;
        });
      });
      if (touched) {
        nextRoom.updatedAt = Date.now();
        setRooms((prev) => ({ ...prev, [activeCode]: nextRoom }));
        syncRoomToCloud(activeCode, nextRoom);
      }
    }
    showToast(resetTarget ? 'Reset to Google photo.' : 'Profile photo removed.', 'info');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const cleanName = editDisplayName.trim().slice(0, 20);
    if (cleanName.length < 2) {
      showToast('Display name must be 2–20 characters', 'warning');
      return;
    }
    const cleanBio = editBio.trim().slice(0, 48);
    setSavingProfile(true);
    try {
      const updatedUser = {
        ...currentUser,
        name: cleanName,
        bio: cleanBio,
        preferredMode: editPreferredMode,
        photoURL: editPhotoURL || null,
      };
      setCurrentUser(updatedUser);
      setProfiles((prev) => {
        const idx = prev.findIndex((p) => p.id === updatedUser.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ...updatedUser };
          return copy;
        }
        return [...prev, updatedUser];
      });

      if (auth.currentUser && auth.currentUser.displayName !== cleanName) {
        try {
          await updateProfile(auth.currentUser, { displayName: cleanName });
        } catch {
          // Non-blocking
        }
      }

      await syncProfileToCloud(updatedUser);

      // Sync display name & photoURL to current-season leaderboard doc
      setLeaderboard((prev) => {
        const base = prev[updatedUser.id] || emptyLeaderboardEntry(updatedUser);
        const nextEntry = {
          ...base,
          name: cleanName,
          photoURL: editPhotoURL || null,
        };
        syncPlayerStatsToCloud(currentSeason.seasonId, nextEntry);
        return { ...prev, [updatedUser.id]: nextEntry };
      });

      // Sync display name & photoURL into any active rooms where player is seated
      const roomUpdates = {};
      Object.values(rooms).forEach((room) => {
        let changed = false;
        const copy = cloneObj(room);
        ['A', 'B'].forEach((t) => {
          copy.teams[t].players = copy.teams[t].players.map((pl) => {
            if (pl && pl.id === updatedUser.id) {
              changed = true;
              return { ...pl, name: cleanName, photoURL: editPhotoURL || null };
            }
            return pl;
          });
        });
        if (changed) {
          copy.updatedAt = Date.now();
          roomUpdates[room.code] = copy;
          syncRoomToCloud(room.code, copy);
        }
      });
      if (Object.keys(roomUpdates).length > 0) {
        setRooms((prev) => ({ ...prev, ...roomUpdates }));
      }

      showToast('Profile saved!', 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to save profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  /* -------------------- MATCH CREATION & QUICK JOIN -------------------- */

  const handleCreateMatch = () => {
    if (!currentUser) return;
    const code = generateRoomCode(rooms);
    const match = createEmptyMatch({
      code,
      gameType: newGameType,
      format: newFormat,
      raceTo: newRaceTo,
      host: currentUser,
    });
    setRooms((prev) => ({ ...prev, [code]: match }));
    syncRoomToCloud(code, match);
    setActiveCode(code);
    setTab('lobby');
    showToast(
      `Room ${code} ready · ${newGameType === 'snooker' ? 'Snooker' : '8-Ball Pool'} ${newFormat}`,
      'success'
    );
  };

  const handleQuickJoin = async (e) => {
    e?.preventDefault();
    const cleaned = joinCodeInput.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      showToast('Enter a valid 4-digit Room Code', 'warning');
      return;
    }
    let found = rooms[cleaned];
    if (!found) {
      found = await fetchRoomFromCloud(cleaned);
      if (found) {
        setRooms((prev) => ({ ...prev, [cleaned]: found }));
      }
    }
    if (!found) {
      showToast(`Room ${cleaned} not found`, 'error');
      return;
    }
    setActiveCode(cleaned);
    setJoinCodeInput('');
    setTab('lobby');
    showToast(`Joined Room ${cleaned} — Tap an open slot to sit`, 'success');
  };

  const handleCopyCode = async (codeToCopy) => {
    const ok = await copyToClipboard(codeToCopy);
    if (ok) {
      setCopiedCode(true);
      showToast(`Copied Room Code: ${codeToCopy}`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    } else {
      showToast(`Room Code: ${codeToCopy}`, 'warning');
    }
  };

  const handleShareLink = async (codeToShare) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${codeToShare}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `CueClub Live — Room #${codeToShare}`,
          text: `Join live scoreboard Room #${codeToShare} on CueClub Live:`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
        // Fall through to clipboard copy
      }
    }
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      showToast(`Share link copied for Room #${codeToShare}`, 'success');
    } else {
      showToast(`Join link: ?room=${codeToShare}`, 'info');
    }
  };

  /* -------------------- LOBBY ACTIONS -------------------- */

  const handleAssignSlot = (teamKey, slotIndex, player) => {
    commitMatchUpdate((match) => {
      // Prevent adding same ranked profile to multiple slots
      if (!player.isGuest) {
        const dupInA = match.teams.A.players.some((p, i) => p && p.id === player.id && !(teamKey === 'A' && i === slotIndex));
        const dupInB = match.teams.B.players.some((p, i) => p && p.id === player.id && !(teamKey === 'B' && i === slotIndex));
        if (dupInA || dupInB) {
          showToast(`${player.name} is already in another slot`, 'warning');
          return null;
        }
      }
      const next = cloneObj(match);
      const liveClan = !player.isGuest ? playerClanMap[player.id] : null;
      next.teams[teamKey].players[slotIndex] = {
        id: player.id,
        name: player.name,
        photoURL: profilesMap[player.id]?.photoURL ?? player.photoURL ?? null,
        clanId: liveClan?.clanId ?? player.clanId ?? null,
        clanTag: liveClan?.clanTag ?? player.clanTag ?? null,
        isGuest: Boolean(player.isGuest),
        avatarHue: player.avatarHue || (player.isGuest ? 'slate' : pickHue(player.name)),
      };
      const nextBoard = ensureLeaderboardPlayer(leaderboard, player);
      setEditingSlot(null);
      setGuestSlotName('');
      showToast(`${player.name} added to ${next.teams[teamKey].name} (${teamKey}${slotIndex + 1})`, 'success');
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  const handleSitInSlot = (teamKey, slotIndex) => {
    if (!currentUser || !activeMatch) return;
    if (activeMatch.teams[teamKey]?.players?.[slotIndex]) {
      showToast('That slot is already taken', 'warning');
      return;
    }
    handleAssignSlot(teamKey, slotIndex, {
      ...currentUser,
      photoURL: profilesMap[currentUser.id]?.photoURL ?? currentUser.photoURL ?? null,
      clanId: myClan?.id ?? playerClanMap[currentUser.id]?.clanId ?? currentUser.clanId ?? null,
      clanTag: myClan?.tag ?? playerClanMap[currentUser.id]?.clanTag ?? currentUser.clanTag ?? null,
      isGuest: false,
    });
  };

  const handleAddGuestToSlot = (teamKey, slotIndex) => {
    const nick = guestSlotName.trim() || `Guest ${teamKey}${slotIndex + 1}`;
    handleAssignSlot(teamKey, slotIndex, {
      id: `guest-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: nick,
      photoURL: null,
      isGuest: true,
      avatarHue: 'slate',
    });
  };

  const handleClearSlot = (teamKey, slotIndex) => {
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      const removed = next.teams[teamKey].players[slotIndex];
      next.teams[teamKey].players[slotIndex] = null;
      if (removed) showToast(`Removed ${removed.name} from ${teamKey}${slotIndex + 1}`, 'info');
      return { nextMatch: next };
    });
  };

  const handleRenameTeam = (teamKey, name) => {
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      next.teams[teamKey].name = name.slice(0, 20);
      return { nextMatch: next };
    });
  };

  const handleChangeMatchMeta = (patch) => {
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      if (patch.gameType && patch.gameType !== next.gameType) {
        next.gameType = patch.gameType;
        next.frameNumber = 1;
        next.turnIndex = 0;
        next.redsRemaining = 15;
        next.pottedBalls = [];
        next.groupAssignments = { A: null, B: null };
        next.currentBreak = 0;
        next.rackWinner = null;
        next.rackWinReason = null;
        next.matchFinished = false;
        next.matchWinner = null;
        next.matchHistoryId = null;
        next.matchStats = {};
        next.teams.A.score = 0;
        next.teams.B.score = 0;
        next.teams.A.framesWon = 0;
        next.teams.B.framesWon = 0;
        next.teams.A.strikes = 0;
        next.teams.B.strikes = 0;
        next.history = [];
        pushLog(next, {
          type: 'info',
          text: `Switched mode to ${patch.gameType === 'snooker' ? 'Snooker' : '8-Ball Pool'} — Table reset`,
          playerName: null,
          team: null,
          points: null,
          color: '#059669',
        });
      }
      if (patch.format && FORMAT_SIZES[patch.format]) {
        const newSize = FORMAT_SIZES[patch.format];
        next.format = patch.format;
        ['A', 'B'].forEach((t) => {
          const oldPlayers = next.teams[t].players;
          const resized = Array(newSize).fill(null);
          for (let i = 0; i < Math.min(newSize, oldPlayers.length); i += 1) {
            resized[i] = oldPlayers[i];
          }
          next.teams[t].players = resized;
        });
        next.turnIndex = 0;
      }
      if (patch.raceTo) {
        next.raceTo = patch.raceTo;
      }
      return { nextMatch: next };
    });
  };

  const handleAutoFillSlots = () => {
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      const size = FORMAT_SIZES[next.format] || 1;
      const usedIds = new Set(
        [...next.teams.A.players, ...next.teams.B.players].filter(Boolean).map((p) => p.id)
      );
      const available = profiles.filter((p) => !usedIds.has(p.id));
      let nextBoard = { ...leaderboard };
      let filled = 0;
      let cursor = 0;

      // Alternate A1, B1, A2, B2...
      for (let i = 0; i < size; i += 1) {
        for (const teamKey of ['A', 'B']) {
          if (!next.teams[teamKey].players[i]) {
            const candidate = available[cursor];
            if (candidate) {
              next.teams[teamKey].players[i] = {
                id: candidate.id,
                name: candidate.name,
                photoURL: profilesMap[candidate.id]?.photoURL ?? candidate.photoURL ?? null,
                isGuest: false,
                avatarHue: candidate.avatarHue || pickHue(candidate.name),
              };
              nextBoard = ensureLeaderboardPlayer(nextBoard, candidate);
              cursor += 1;
            } else {
              next.teams[teamKey].players[i] = {
                id: `guest-auto-${teamKey}${i + 1}-${Date.now()}`,
                name: `Guest ${teamKey}${i + 1}`,
                photoURL: null,
                isGuest: true,
                avatarHue: 'slate',
              };
            }
            filled += 1;
          }
        }
      }

      if (filled === 0) {
        showToast('All team slots are already filled', 'info');
        return null;
      }
      showToast(`Auto-filled ${filled} empty slot${filled === 1 ? '' : 's'}`, 'success');
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  const handleStartLiveMatch = () => {
    if (!activeMatch) return;
    const allFilled =
      activeMatch.teams.A.players.every(Boolean) && activeMatch.teams.B.players.every(Boolean);
    if (!allFilled) {
      showToast('Fill all slots or tap Auto-Fill Empty Slots first', 'warning');
      return;
    }
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      next.status = 'live';
      next.shotLog = [
        {
          id: `log-${Date.now()}`,
          type: 'info',
          text: `${match.status === 'live' ? 'Resumed' : 'Started'} live match — ${next.gameType === 'snooker' ? 'Frame' : 'Rack'} #${next.frameNumber}`,
          playerName: null,
          team: null,
          points: null,
          color: '#eab308',
          timestamp: Date.now(),
        },
        ...next.shotLog,
      ].slice(0, 30);
      return { nextMatch: next };
    });
    setTab('play');
    showToast('Match is LIVE! Good luck on the table', 'success');
  };

  /* -------------------- SCOREBOARD ACTIONS (WITH FULL UNDO) -------------------- */

  const pushLog = (match, entry) => {
    match.shotLog = [{ id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: Date.now(), ...entry }, ...match.shotLog].slice(0, 30);
  };

  const pushUndo = (match, matchBefore, playerId = null, boardBefore = null, affectedIds = null) => {
    let leaderboardBeforeMap = null;
    if (Array.isArray(affectedIds) && boardBefore) {
      leaderboardBeforeMap = {};
      affectedIds.forEach((id) => {
        leaderboardBeforeMap[id] = boardBefore[id] ? cloneObj(boardBefore[id]) : null;
      });
    } else if (playerId && boardBefore) {
      leaderboardBeforeMap = {
        [playerId]: boardBefore[playerId] ? cloneObj(boardBefore[playerId]) : null,
      };
    }
    const record = {
      matchSnapshot: matchBefore,
      playerId,
      leaderboardEntryBefore: playerId && boardBefore ? cloneObj(boardBefore[playerId] || null) : null,
      leaderboardBeforeMap,
    };
    match.history = [...(match.history || []).slice(-49), record];
  };

  const ensureMatchStats = (match, playerId) => {
    if (!match.matchStats) match.matchStats = {};
    if (!match.matchStats[playerId]) {
      match.matchStats[playerId] = { ballsPotted: 0, highestBreak: 0, strikes: 0 };
    }
    return match.matchStats[playerId];
  };

  const handleNextPlayer = (silentReset = false) => {
    commitMatchUpdate((match) => {
      const order = buildTurnOrder(match);
      if (!order.length) return null;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      const prevSlot = order[next.turnIndex % order.length];
      next.turnIndex = (next.turnIndex + 1) % order.length;
      const newSlot = order[next.turnIndex];
      const prevBreak = next.currentBreak;
      next.currentBreak = 0;

      pushUndo(next, before);
      pushLog(next, {
        type: 'turn',
        text:
          prevBreak > 0
            ? `Break ended (${prevBreak} pts) · On Strike: ${newSlot.player?.name || newSlot.label}`
            : `Turn switched to ${newSlot.player?.name || newSlot.label}`,
        playerName: prevSlot?.player?.name || prevSlot?.label || 'Player',
        team: newSlot.team,
        points: null,
        color: '#eab308',
      });

      if (!silentReset) {
        showToast(`On Strike: ${newSlot.player?.name || newSlot.label} (${newSlot.label})`, 'info');
      }
      return { nextMatch: next };
    });
  };

  const handleSelectTurnSlot = (idx) => {
    commitMatchUpdate((match) => {
      const order = buildTurnOrder(match);
      if (!order[idx] || idx === match.turnIndex % order.length) return null;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      next.turnIndex = idx;
      next.currentBreak = 0;
      const target = order[idx];
      pushUndo(next, before);
      pushLog(next, {
        type: 'turn',
        text: `Manual override · On Strike: ${target.player?.name || target.label}`,
        playerName: target.player?.name || target.label,
        team: target.team,
        points: null,
        color: '#eab308',
      });
      showToast(`On Strike: ${target.player?.name || target.label}`, 'info');
      return { nextMatch: next };
    });
  };

  // SNOOKER: Pot Ball (+1 to +7 on table scoreboard; rank points awarded only on match win)
  const handleSnookerPot = (ball) => {
    commitMatchUpdate((match, board) => {
      if (match.matchFinished) {
        showToast('Match finished — start a rematch or switch rooms', 'warning');
        return null;
      }
      if (ball.key === 'red' && match.redsRemaining <= 0) {
        showToast('No reds remaining on the table', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot || !slot.player) {
        showToast('Seat a player in this slot in the Lobby first', 'warning');
        return null;
      }
      const shooter = slot.player;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      let nextBoard = cloneObj(board);

      next.teams[slot.team].score += ball.value;
      next.currentBreak += ball.value;
      if (ball.key === 'red') {
        next.redsRemaining = Math.max(0, next.redsRemaining - 1);
      }

      let trackedId = null;
      if (shooter && !shooter.isGuest) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, shooter);
        trackedId = shooter.id;
        pushUndo(next, before, trackedId, board);
        const entry = nextBoard[trackedId];
        entry.snooker.ballsPotted += 1;
        if (next.currentBreak > entry.snooker.highestBreak) {
          entry.snooker.highestBreak = next.currentBreak;
        }
        const mStats = ensureMatchStats(next, trackedId);
        mStats.ballsPotted += 1;
        if (next.currentBreak > mStats.highestBreak) {
          mStats.highestBreak = next.currentBreak;
        }
      } else {
        pushUndo(next, before);
      }

      pushLog(next, {
        type: 'pot',
        text: `Potted ${ball.label} (Break: ${next.currentBreak})`,
        playerName: shooter?.name || slot.label,
        team: slot.team,
        points: `+${ball.value}`,
        color: ball.bg,
      });

      triggerHaptic(20);
      triggerScorePulse(slot.team);
      showToast(
        `${shooter?.name || slot.label} potted ${ball.label} (+${ball.value}) · Break ${next.currentBreak}`,
        'success'
      );
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  // SNOOKER: Foul (+4, +5, +6, +7) -> points to opponent, reset break, advance turn
  const handleSnookerFoul = (points) => {
    commitMatchUpdate((match) => {
      if (match.matchFinished) {
        showToast('Match finished — start a rematch or switch rooms', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot || !slot.player) {
        showToast('Seat a player in this slot in the Lobby first', 'warning');
        return null;
      }
      const opp = slot.team === 'A' ? 'B' : 'A';
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);

      next.teams[opp].score += points;
      next.currentBreak = 0;
      next.turnIndex = (next.turnIndex + 1) % order.length;
      const nextSlot = order[next.turnIndex];

      pushUndo(next, before);
      pushLog(next, {
        type: 'foul',
        text: `Foul committed (+${points} to ${next.teams[opp].name}) · Next: ${nextSlot.player?.name || nextSlot.label}`,
        playerName: slot.player?.name || slot.label,
        team: opp,
        points: `+${points}`,
        color: '#f43f5e',
      });

      triggerHaptic([30, 40, 30]);
      triggerScorePulse(opp);
      showToast(`Foul! +${points} awarded to ${next.teams[opp].name}`, 'warning');
      return { nextMatch: next };
    });
  };

  // SNOOKER: Award Frame
  const handleAwardSnookerFrame = (winnerTeam) => {
    commitMatchUpdate((match) => {
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      next.teams[winnerTeam].framesWon += 1;
      next.rackWinner = winnerTeam;
      next.rackWinReason = 'frame';
      pushUndo(next, before);
      pushLog(next, {
        type: 'win',
        text: `Won Frame #${next.frameNumber} (${next.teams.A.score}–${next.teams.B.score})`,
        playerName: next.teams[winnerTeam].name,
        team: winnerTeam,
        points: 'WIN',
        color: '#eab308',
      });
      triggerScorePulse(winnerTeam);
      showToast(`${next.teams[winnerTeam].name} wins Frame #${next.frameNumber}!`, 'success');
      return { nextMatch: next };
    });
  };

  // 8-BALL: Assign Groups (Solids 1–7 / Stripes 9–15)
  const handleAssignGroup = (teamKey, group) => {
    commitMatchUpdate((match) => {
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      const opp = teamKey === 'A' ? 'B' : 'A';
      if (group === null) {
        next.groupAssignments = { A: null, B: null };
        showToast('Table reset to Open Table', 'info');
      } else {
        const oppGroup = group === 'solids' ? 'stripes' : 'solids';
        next.groupAssignments = {
          [teamKey]: group,
          [opp]: oppGroup,
        };
        showToast(
          `${next.teams[teamKey].name}: ${group === 'solids' ? 'Solids (1–7)' : 'Stripes (9–15)'}`,
          'success'
        );
      }
      pushUndo(next, before);
      pushLog(next, {
        type: 'info',
        text:
          group === null
            ? 'Groups cleared (Open Table)'
            : `${next.teams[teamKey].name} assigned ${group === 'solids' ? 'Solids (1–7)' : 'Stripes (9–15)'}`,
        playerName: null,
        team: group ? teamKey : null,
        points: null,
        color: '#0ea5e9',
      });
      return { nextMatch: next };
    });
  };

  // 8-BALL: Win Rack (table score +5; ranking points awarded only on official Match Finish)
  const handleEightBallWin = (viaBallTap = false) => {
    commitMatchUpdate((match, board) => {
      if (match.matchFinished) {
        showToast('Match finished — start a rematch or switch rooms', 'warning');
        return null;
      }
      if (match.rackWinner) {
        showToast('Rack already finished — tap Next Rack or Finish Match', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot || !slot.player) {
        showToast('Seat a player in this slot in the Lobby first', 'warning');
        return null;
      }
      const shooter = slot.player;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      let nextBoard = cloneObj(board);

      if (!next.pottedBalls.includes(8)) {
        next.pottedBalls = [...next.pottedBalls, 8];
      }
      next.teams[slot.team].framesWon += 1;
      next.teams[slot.team].score += 5;
      next.rackWinner = slot.team;
      next.rackWinReason = 'eightball';

      let trackedId = null;
      if (shooter && !shooter.isGuest) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, shooter);
        trackedId = shooter.id;
        pushUndo(next, before, trackedId, board);
        nextBoard[trackedId].eightball.ballsPotted += 1;
        const mStats = ensureMatchStats(next, trackedId);
        mStats.ballsPotted += 1;
      } else {
        pushUndo(next, before);
      }

      pushLog(next, {
        type: 'win',
        text: `${viaBallTap ? 'Potted 8-Ball!' : '8-Ball Win!'} ${next.teams[slot.team].name} takes Rack #${next.frameNumber}`,
        playerName: shooter?.name || slot.label,
        team: slot.team,
        points: 'RACK',
        color: '#eab308',
      });

      triggerHaptic(20);
      triggerScorePulse(slot.team);
      showToast(`8-Ball Rack Win! ${next.teams[slot.team].name}`, 'success');
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  // 8-BALL: Scratch Loss (opponent wins rack)
  const handleEightBallScratchLoss = () => {
    commitMatchUpdate((match) => {
      if (match.matchFinished) {
        showToast('Match finished — start a rematch or switch rooms', 'warning');
        return null;
      }
      if (match.rackWinner) {
        showToast('Rack already finished — tap Next Rack or Finish Match', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot || !slot.player) {
        showToast('Seat a player in this slot in the Lobby first', 'warning');
        return null;
      }
      const opp = slot.team === 'A' ? 'B' : 'A';
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);

      if (!next.pottedBalls.includes(8)) {
        next.pottedBalls = [...next.pottedBalls, 8];
      }
      next.teams[opp].framesWon += 1;
      next.rackWinner = opp;
      next.rackWinReason = 'scratch';

      pushUndo(next, before);
      pushLog(next, {
        type: 'foul',
        text: `8-Ball Scratch Loss · ${next.teams[opp].name} wins Rack #${next.frameNumber}`,
        playerName: slot.player?.name || slot.label,
        team: opp,
        points: 'LOSS',
        color: '#f43f5e',
      });

      triggerHaptic([30, 40, 30]);
      triggerScorePulse(opp);
      showToast(`8-Ball Scratch! Rack awarded to ${next.teams[opp].name}`, 'warning');
      return { nextMatch: next };
    });
  };

  // 8-BALL: Tap ball 1–15 (ranking points awarded only on official Match Finish)
  const handlePoolBallTap = (ball) => {
    if (!activeMatch) return;
    if (activeMatch.matchFinished) {
      showToast('Match finished — start a rematch or switch rooms', 'warning');
      return;
    }
    if (activeMatch.rackWinner) {
      showToast('Rack finished — tap Next Rack or Finish Match', 'warning');
      return;
    }
    if (activeMatch.pottedBalls.includes(ball.num)) {
      showToast(`Ball #${ball.num} is already potted`, 'info');
      return;
    }
    if (ball.num === 8) {
      handleEightBallWin(true);
      return;
    }

    commitMatchUpdate((match, board) => {
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot || !slot.player) {
        showToast('Seat a player in this slot in the Lobby first', 'warning');
        return null;
      }
      const shooter = slot.player;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      let nextBoard = cloneObj(board);

      next.pottedBalls = [...next.pottedBalls, ball.num];
      next.teams[slot.team].score += 1;

      let trackedId = null;
      if (shooter && !shooter.isGuest) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, shooter);
        trackedId = shooter.id;
        pushUndo(next, before, trackedId, board);
        nextBoard[trackedId].eightball.ballsPotted += 1;
        const mStats = ensureMatchStats(next, trackedId);
        mStats.ballsPotted += 1;
      } else {
        pushUndo(next, before);
      }

      pushLog(next, {
        type: 'pot',
        text: `Potted Ball #${ball.num} (${ball.stripe ? 'Stripe' : 'Solid'})`,
        playerName: shooter?.name || slot.label,
        team: slot.team,
        points: '+1',
        color: ball.color,
      });

      triggerHaptic(20);
      triggerScorePulse(slot.team);
      showToast(`Ball #${ball.num} potted by ${shooter?.name || slot.label}`, 'success');
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  // 3-Strike System (add or clear strikes; reverts via Undo on both team & player leaderboard)
  const handleSetStrikes = (teamKey, targetStrikes) => {
    commitMatchUpdate((match, board) => {
      const clamped = Math.max(0, Math.min(3, targetStrikes));
      const current = match.teams[teamKey].strikes;
      if (clamped === current) return null;

      const delta = clamped - current;
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      const attributedPlayer =
        slot && slot.team === teamKey ? slot.player : match.teams[teamKey].players.find(Boolean);

      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      let nextBoard = cloneObj(board);
      next.teams[teamKey].strikes = clamped;

      const modeKey = next.gameType === 'snooker' ? 'snooker' : 'eightball';
      let trackedId = null;
      if (attributedPlayer && !attributedPlayer.isGuest && delta > 0) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, attributedPlayer);
        trackedId = attributedPlayer.id;
        pushUndo(next, before, trackedId, board);
        nextBoard[trackedId][modeKey].strikes += delta;
        const mStats = ensureMatchStats(next, trackedId);
        mStats.strikes += delta;
      } else if (attributedPlayer && !attributedPlayer.isGuest && delta < 0) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, attributedPlayer);
        trackedId = attributedPlayer.id;
        pushUndo(next, before, trackedId, board);
        nextBoard[trackedId][modeKey].strikes = Math.max(
          0,
          nextBoard[trackedId][modeKey].strikes + delta
        );
        const mStats = ensureMatchStats(next, trackedId);
        mStats.strikes = Math.max(0, mStats.strikes + delta);
      } else {
        pushUndo(next, before);
      }

      pushLog(next, {
        type: clamped === 0 ? 'info' : 'strike',
        text:
          clamped === 0
            ? `Cleared strikes for ${next.teams[teamKey].name}`
            : `${next.teams[teamKey].name} strike count: ${clamped}/3${clamped === 3 ? ' (3-Strike Limit!)' : ''}`,
        playerName: attributedPlayer?.name || next.teams[teamKey].name,
        team: teamKey,
        points: delta > 0 ? `+${delta} X` : 'CLR',
        color: clamped >= 3 ? '#f43f5e' : '#f59e0b',
      });

      if (delta > 0) {
        triggerHaptic([30, 40, 30]);
      }

      if (clamped >= 3) {
        showToast(`${next.teams[teamKey].name} reached 3 Strikes!`, 'error');
      } else if (clamped === 0) {
        showToast(`Strikes cleared for ${next.teams[teamKey].name}`, 'info');
      } else {
        showToast(`${next.teams[teamKey].name}: ${clamped}/3 Strikes`, 'warning');
      }
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  // OFFICIAL MATCH FINISH: Awards +10 ranking pts to winners, increments matchesPlayed/wins, writes immutable matchHistory
  const handleFinishMatch = (winnerTeam) => {
    if (!activeMatch) return;
    if (activeMatch.matchFinished) {
      showToast('This match has already been finalized', 'info');
      return;
    }
    if (winnerTeam !== 'A' && winnerTeam !== 'B') return;

    commitMatchUpdate((match, board) => {
      if (match.matchFinished) return null;
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      let nextBoard = cloneObj(board);
      const modeKey = next.gameType === 'snooker' ? 'snooker' : 'eightball';

      const teamAPlayers = (next.teams.A.players || []).filter(Boolean);
      const teamBPlayers = (next.teams.B.players || []).filter(Boolean);
      const rankedA = teamAPlayers.filter((p) => !p.isGuest);
      const rankedB = teamBPlayers.filter((p) => !p.isGuest);
      const allRanked = [...rankedA, ...rankedB];
      const affectedIds = allRanked.map((p) => p.id);

      // Snapshot affected players BEFORE updating so Undo restores everyone
      pushUndo(next, before, null, board, affectedIds);

      allRanked.forEach((p) => {
        nextBoard = ensureLeaderboardPlayer(nextBoard, p);
      });

      rankedA.forEach((p) => {
        const entry = nextBoard[p.id];
        entry[modeKey].matchesPlayed = (entry[modeKey].matchesPlayed || 0) + 1;
        if (winnerTeam === 'A') {
          entry[modeKey].wins = (entry[modeKey].wins || 0) + 1;
          entry[modeKey].points = (entry[modeKey].points || 0) + MATCH_WIN_POINTS;
        }
      });

      rankedB.forEach((p) => {
        const entry = nextBoard[p.id];
        entry[modeKey].matchesPlayed = (entry[modeKey].matchesPlayed || 0) + 1;
        if (winnerTeam === 'B') {
          entry[modeKey].wins = (entry[modeKey].wins || 0) + 1;
          entry[modeKey].points = (entry[modeKey].points || 0) + MATCH_WIN_POINTS;
        }
      });

      const completedAt = Date.now();
      const historyId = `${next.code}-${completedAt}`;
      next.matchFinished = true;
      next.matchWinner = winnerTeam;
      next.matchHistoryId = historyId;

      const participantIds = [...new Set(affectedIds)];
      const playerStats = {};
      allRanked.forEach((p) => {
        const ms = next.matchStats?.[p.id] || {};
        playerStats[p.id] = {
          ballsPotted: ms.ballsPotted || 0,
          highestBreak: ms.highestBreak || 0,
          strikes: ms.strikes || 0,
        };
      });

      const matchHistoryRecord =
        participantIds.length > 0
          ? {
              id: historyId,
              roomCode: next.code,
              gameType: next.gameType,
              format: next.format,
              seasonId: currentSeason.seasonId,
              seasonLabel: currentSeason.label,
              winnerTeam,
              teamAName: next.teams.A.name,
              teamBName: next.teams.B.name,
              scoreA: next.gameType === 'snooker' ? next.teams.A.score : next.teams.A.framesWon,
              scoreB: next.gameType === 'snooker' ? next.teams.B.score : next.teams.B.framesWon,
              framesA: next.teams.A.framesWon,
              framesB: next.teams.B.framesWon,
              participantIds,
              participants: {
                A: teamAPlayers.map((p) => ({
                  id: p.id,
                  name: p.name,
                  photoURL: profilesMap[p.id]?.photoURL ?? p.photoURL ?? null,
                  isGuest: Boolean(p.isGuest),
                })),
                B: teamBPlayers.map((p) => ({
                  id: p.id,
                  name: p.name,
                  photoURL: profilesMap[p.id]?.photoURL ?? p.photoURL ?? null,
                  isGuest: Boolean(p.isGuest),
                })),
              },
              playerStats,
              pointsAwarded: MATCH_WIN_POINTS,
              completedAt,
            }
          : null;

      pushLog(next, {
        type: 'win',
        text: `Match Finished! ${next.teams[winnerTeam].name} wins (+${MATCH_WIN_POINTS} rank pts to winners)`,
        playerName: next.teams[winnerTeam].name,
        team: winnerTeam,
        points: `+${MATCH_WIN_POINTS}`,
        color: '#eab308',
      });

      triggerHaptic([30, 50, 30]);
      triggerScorePulse(winnerTeam);
      showToast(
        `${next.teams[winnerTeam].name} wins the match! +${MATCH_WIN_POINTS} rank pts awarded`,
        'success'
      );

      // Optimistically prepend to local matchHistory if currentUser participated
      if (matchHistoryRecord && currentUser && participantIds.includes(currentUser.id)) {
        setMatchHistory((prev) =>
          [matchHistoryRecord, ...prev.filter((m) => m.id !== matchHistoryRecord.id)].slice(0, 30)
        );
      }

      setShowMatchComplete(true);
      return { nextMatch: next, nextLeaderboard: nextBoard, matchHistoryRecord };
    });
  };

  // UNDO last action (reverts BOTH scoreboard AND individual leaderboard stats!)
  const handleUndo = () => {
    if (!activeMatch || !activeMatch.history?.length) {
      showToast('Nothing to undo', 'info');
      return;
    }
    commitMatchUpdate((match, board) => {
      const historyStack = [...match.history];
      const last = historyStack.pop();
      const restored = cloneObj(last.matchSnapshot);
      restored.history = historyStack;

      const nextBoard = { ...board };
      if (last.leaderboardBeforeMap) {
        Object.entries(last.leaderboardBeforeMap).forEach(([pid, prevEntry]) => {
          if (prevEntry) {
            nextBoard[pid] = cloneObj(prevEntry);
          } else {
            delete nextBoard[pid];
          }
        });
      } else if (last.playerId) {
        if (last.leaderboardEntryBefore) {
          nextBoard[last.playerId] = cloneObj(last.leaderboardEntryBefore);
        } else {
          delete nextBoard[last.playerId];
        }
      }

      showToast('Undid last action (scoreboard & rankings restored)', 'info');
      return { nextMatch: restored, nextLeaderboard: nextBoard };
    });
  };

  // NEW FRAME / NEXT RACK
  const handleNewFrame = () => {
    commitMatchUpdate((match) => {
      const before = getMatchSnapshot(match);
      const next = cloneObj(match);
      next.frameNumber += 1;
      next.currentBreak = 0;
      next.redsRemaining = 15;
      next.pottedBalls = [];
      next.groupAssignments = { A: null, B: null };
      next.rackWinner = null;
      next.rackWinReason = null;
      next.teams.A.score = 0;
      next.teams.B.score = 0;
      next.teams.A.strikes = 0;
      next.teams.B.strikes = 0;

      pushUndo(next, before);
      pushLog(next, {
        type: 'info',
        text: `Started ${next.gameType === 'snooker' ? 'Frame' : 'Rack'} #${next.frameNumber} — Table reset`,
        playerName: null,
        team: null,
        points: null,
        color: '#059669',
      });
      showToast(`${next.gameType === 'snooker' ? 'Frame' : 'Rack'} #${next.frameNumber} ready!`, 'success');
      return { nextMatch: next };
    });
  };

  // START REMATCH (fresh match after finish)
  const handleRematch = () => {
    commitMatchUpdate((match) => {
      const next = cloneObj(match);
      next.frameNumber = 1;
      next.turnIndex = 0;
      next.currentBreak = 0;
      next.redsRemaining = 15;
      next.pottedBalls = [];
      next.groupAssignments = { A: null, B: null };
      next.rackWinner = null;
      next.rackWinReason = null;
      next.matchFinished = false;
      next.matchWinner = null;
      next.matchHistoryId = null;
      next.matchStats = {};
      next.teams.A.score = 0;
      next.teams.B.score = 0;
      next.teams.A.framesWon = 0;
      next.teams.B.framesWon = 0;
      next.teams.A.strikes = 0;
      next.teams.B.strikes = 0;
      next.history = [];
      pushLog(next, {
        type: 'info',
        text: `Rematch started — ${next.gameType === 'snooker' ? 'Frame' : 'Rack'} #1`,
        playerName: null,
        team: null,
        points: null,
        color: '#eab308',
      });
      showToast('Rematch ready! Scores reset cleanly', 'success');
      return { nextMatch: next };
    });
    setShowMatchComplete(false);
    setTab('play');
  };

  /* -------------------- LEADERBOARD & CLAN COMPUTATION -------------------- */

  const activeLeaderboard = seasonView === 'previous' ? prevLeaderboard : leaderboard;
  const activeSeasonInfo = seasonView === 'previous' ? previousSeason : currentSeason;

  const rankedRows = useMemo(() => {
    const entries = Object.values(activeLeaderboard || {});
    const sorted = entries
      .map((entry) => {
        const resolvedTag =
          (seasonView === 'current' ? playerClanMap[entry.playerId]?.clanTag : null) ||
          entry.clanTag ||
          null;
        const resolvedPhoto =
          profilesMap[entry.playerId]?.photoURL ?? entry.photoURL ?? null;
        if (rankFilter === 'snooker') {
          const matchesPlayed = entry.snooker?.matchesPlayed || 0;
          const wins = entry.snooker?.wins || 0;
          const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
          return {
            playerId: entry.playerId,
            name: entry.name,
            photoURL: resolvedPhoto,
            clanTag: resolvedTag,
            points: entry.snooker?.points || 0,
            wins,
            matchesPlayed,
            winRate,
            ballsPotted: entry.snooker?.ballsPotted || 0,
            highestBreak: entry.snooker?.highestBreak || 0,
            strikes: entry.snooker?.strikes || 0,
          };
        }
        if (rankFilter === 'eightball') {
          const matchesPlayed = entry.eightball?.matchesPlayed || 0;
          const wins = entry.eightball?.wins || 0;
          const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
          return {
            playerId: entry.playerId,
            name: entry.name,
            photoURL: resolvedPhoto,
            clanTag: resolvedTag,
            points: entry.eightball?.points || 0,
            wins,
            matchesPlayed,
            winRate,
            ballsPotted: entry.eightball?.ballsPotted || 0,
            highestBreak: 0,
            strikes: entry.eightball?.strikes || 0,
          };
        }
        const matchesPlayed =
          (entry.snooker?.matchesPlayed || 0) + (entry.eightball?.matchesPlayed || 0);
        const wins = (entry.snooker?.wins || 0) + (entry.eightball?.wins || 0);
        const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
        return {
          playerId: entry.playerId,
          name: entry.name,
          photoURL: resolvedPhoto,
          clanTag: resolvedTag,
          points: (entry.snooker?.points || 0) + (entry.eightball?.points || 0),
          wins,
          matchesPlayed,
          winRate,
          ballsPotted: (entry.snooker?.ballsPotted || 0) + (entry.eightball?.ballsPotted || 0),
          highestBreak: entry.snooker?.highestBreak || 0,
          strikes: (entry.snooker?.strikes || 0) + (entry.eightball?.strikes || 0),
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.wins - a.wins ||
          b.winRate - a.winRate ||
          b.highestBreak - a.highestBreak ||
          b.ballsPotted - a.ballsPotted ||
          a.strikes - b.strikes ||
          a.name.localeCompare(b.name)
      );

    let lastRank = 0;
    return sorted.map((row, idx) => {
      if (row.points <= 0) {
        return { ...row, rank: null, displayRank: '—', isTied: false };
      }
      const prev = idx > 0 ? sorted[idx - 1] : null;
      const sameAsPrev =
        prev &&
        prev.points === row.points &&
        prev.wins === row.wins &&
        prev.winRate === row.winRate &&
        prev.highestBreak === row.highestBreak &&
        prev.ballsPotted === row.ballsPotted &&
        prev.strikes === row.strikes;
      const numericRank = sameAsPrev ? lastRank : idx + 1;
      lastRank = numericRank;
      return { ...row, rank: numericRank, displayRank: numericRank, isTied: Boolean(sameAsPrev) };
    });
  }, [activeLeaderboard, rankFilter, seasonView, playerClanMap, profilesMap]);

  const currentUserRank = useMemo(() => {
    if (!currentUser || currentUser.isGuest) return null;
    const entries = Object.values(leaderboard || {});
    const sorted = entries
      .map((entry) => {
        const matchesPlayed =
          (entry.snooker?.matchesPlayed || 0) + (entry.eightball?.matchesPlayed || 0);
        const wins = (entry.snooker?.wins || 0) + (entry.eightball?.wins || 0);
        const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
        return {
          playerId: entry.playerId,
          name: entry.name,
          points: (entry.snooker?.points || 0) + (entry.eightball?.points || 0),
          wins,
          matchesPlayed,
          winRate,
          ballsPotted: (entry.snooker?.ballsPotted || 0) + (entry.eightball?.ballsPotted || 0),
          highestBreak: entry.snooker?.highestBreak || 0,
          strikes: (entry.snooker?.strikes || 0) + (entry.eightball?.strikes || 0),
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.wins - a.wins ||
          b.winRate - a.winRate ||
          b.highestBreak - a.highestBreak ||
          b.ballsPotted - a.ballsPotted ||
          a.strikes - b.strikes ||
          a.name.localeCompare(b.name)
      );
    const idx = sorted.findIndex((r) => r.playerId === currentUser.id);
    if (idx === -1) return null;
    const row = sorted[idx];
    return { ...row, rank: row.points > 0 ? idx + 1 : null };
  }, [leaderboard, currentUser]);

  // Read-only Season & Career Stats for Profile Modal
  const userSeasonStats = useMemo(() => {
    if (!currentUser) {
      return { points: 0, matches: 0, wins: 0, winRate: 0, ballsPotted: 0, highestBreak: 0, strikes: 0 };
    }
    const entry = leaderboard[currentUser.id];
    const points = (entry?.snooker?.points || 0) + (entry?.eightball?.points || 0);
    const matches = (entry?.snooker?.matchesPlayed || 0) + (entry?.eightball?.matchesPlayed || 0);
    const wins = (entry?.snooker?.wins || 0) + (entry?.eightball?.wins || 0);
    const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;
    const ballsPotted = (entry?.snooker?.ballsPotted || 0) + (entry?.eightball?.ballsPotted || 0);
    const highestBreak = entry?.snooker?.highestBreak || 0;
    const strikes = (entry?.snooker?.strikes || 0) + (entry?.eightball?.strikes || 0);
    return { points, matches, wins, winRate, ballsPotted, highestBreak, strikes };
  }, [leaderboard, currentUser]);

  const userCareerStats = useMemo(() => {
    if (!currentUser) {
      return { points: 0, matches: 0, wins: 0, winRate: 0, ballsPotted: 0, highestBreak: 0, strikes: 0 };
    }
    let points = 0;
    let matches = 0;
    let wins = 0;
    let ballsPotted = 0;
    let highestBreak = 0;
    let strikes = 0;
    matchHistory.forEach((m) => {
      const inA = (m.participants?.A || []).some((p) => p.id === currentUser.id);
      const inB = (m.participants?.B || []).some((p) => p.id === currentUser.id);
      if (!inA && !inB) return;
      matches += 1;
      const myTeam = inA ? 'A' : 'B';
      if (m.winnerTeam === myTeam) {
        wins += 1;
        points += m.pointsAwarded || MATCH_WIN_POINTS;
      }
      const ps = m.playerStats?.[currentUser.id] || {};
      ballsPotted += ps.ballsPotted || 0;
      if ((ps.highestBreak || 0) > highestBreak) highestBreak = ps.highestBreak;
      strikes += ps.strikes || 0;
    });
    // Ensure career never looks smaller than current season totals
    points = Math.max(points, userSeasonStats.points);
    matches = Math.max(matches, userSeasonStats.matches);
    wins = Math.max(wins, userSeasonStats.wins);
    ballsPotted = Math.max(ballsPotted, userSeasonStats.ballsPotted);
    highestBreak = Math.max(highestBreak, userSeasonStats.highestBreak);
    strikes = Math.max(strikes, userSeasonStats.strikes);
    const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;
    return { points, matches, wins, winRate, ballsPotted, highestBreak, strikes };
  }, [matchHistory, currentUser, userSeasonStats]);

  // Live Clan Leaderboard summing current season stats across each clan's members
  const clanRankedRows = useMemo(() => {
    const sorted = Object.values(clans || {})
      .map((clan) => {
        const memberIds = Array.isArray(clan.memberIds) ? clan.memberIds : [];
        let points = 0;
        let ballsPotted = 0;
        let highestBreak = 0;
        let strikes = 0;

        memberIds.forEach((mid) => {
          const entry = leaderboard[mid];
          if (!entry) return;
          points += (entry.snooker?.points || 0) + (entry.eightball?.points || 0);
          ballsPotted += (entry.snooker?.ballsPotted || 0) + (entry.eightball?.ballsPotted || 0);
          if ((entry.snooker?.highestBreak || 0) > highestBreak) {
            highestBreak = entry.snooker.highestBreak;
          }
          strikes += (entry.snooker?.strikes || 0) + (entry.eightball?.strikes || 0);
        });

        return {
          ...clan,
          memberCount: memberIds.length,
          points,
          ballsPotted,
          highestBreak,
          strikes,
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.ballsPotted - a.ballsPotted ||
          b.highestBreak - a.highestBreak ||
          a.strikes - b.strikes ||
          a.name.localeCompare(b.name)
      );

    let lastRank = 0;
    return sorted.map((row, idx) => {
      if (row.points <= 0) {
        return { ...row, rank: null, displayRank: '—' };
      }
      const prev = idx > 0 ? sorted[idx - 1] : null;
      const sameAsPrev =
        prev &&
        prev.points === row.points &&
        prev.ballsPotted === row.ballsPotted &&
        prev.highestBreak === row.highestBreak &&
        prev.strikes === row.strikes;
      const numericRank = sameAsPrev ? lastRank : idx + 1;
      lastRank = numericRank;
      return { ...row, rank: numericRank, displayRank: numericRank };
    });
  }, [clans, leaderboard]);

  /* -------------------- CLAN ACTIONS -------------------- */

  const updatePlayerClanFields = useCallback(
    async (player, clanId, clanTag) => {
      if (!player || player.isGuest) return;
      const updatedUser = { ...player, clanId: clanId || null, clanTag: clanTag || null };
      setCurrentUser((prev) => (prev?.id === player.id ? { ...prev, clanId: updatedUser.clanId, clanTag: updatedUser.clanTag } : prev));
      setProfiles((prev) =>
        prev.map((p) => (p.id === player.id ? { ...p, clanId: updatedUser.clanId, clanTag: updatedUser.clanTag } : p))
      );
      setLeaderboard((prev) => {
        const base = prev[player.id] || emptyLeaderboardEntry(updatedUser);
        const nextEntry = { ...base, clanId: updatedUser.clanId, clanTag: updatedUser.clanTag };
        syncPlayerStatsToCloud(currentSeason.seasonId, nextEntry);
        return { ...prev, [player.id]: nextEntry };
      });
    },
    [currentSeason.seasonId]
  );

  const handleCreateClan = async (e) => {
    e.preventDefault();
    if (!currentUser || currentUser.isGuest) {
      showToast('Sign in with a ranked account to create a clan', 'warning');
      return;
    }
    if (myClan) {
      showToast(`Leave [${myClan.tag}] before creating a new clan`, 'warning');
      return;
    }
    const cleanName = clanNameInput.trim().slice(0, 28);
    const cleanTag = clanTagInput
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);

    if (cleanName.length < 2) {
      showToast('Enter a clan name (at least 2 characters)', 'warning');
      return;
    }
    if (cleanTag.length < 2 || cleanTag.length > 4) {
      showToast('Clan tag must be 2–4 letters or digits', 'warning');
      return;
    }

    const clanId = `clan-${slugifyName(cleanName) || 'club'}-${Date.now().toString(36)}`;
    const code = generateClanCode(clans);
    const newClan = {
      id: clanId,
      name: cleanName,
      tag: cleanTag,
      code,
      ownerId: currentUser.id,
      ownerName: currentUser.name,
      memberIds: [currentUser.id],
      createdAt: Date.now(),
    };

    setClans((prev) => ({ ...prev, [clanId]: newClan }));
    await syncClanToCloud(newClan);
    await updatePlayerClanFields(currentUser, clanId, cleanTag);
    setClanNameInput('');
    setClanTagInput('');
    showToast(`Clan [${cleanTag}] ${cleanName} created!`, 'success');
  };

  const handleJoinClan = async (e) => {
    e.preventDefault();
    if (!currentUser || currentUser.isGuest) {
      showToast('Sign in with a ranked account to join a clan', 'warning');
      return;
    }
    if (myClan) {
      showToast(`Leave [${myClan.tag}] before joining another clan`, 'warning');
      return;
    }
    const cleanCode = joinClanCodeInput
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (cleanCode.length !== 6) {
      showToast('Enter a valid 6-character invite code', 'warning');
      return;
    }
    const target = Object.values(clans).find((c) => (c.code || '').toUpperCase() === cleanCode);
    if (!target) {
      showToast(`No clan found with code ${cleanCode}`, 'error');
      return;
    }

    setClans((prev) => ({
      ...prev,
      [target.id]: {
        ...target,
        memberIds: target.memberIds.includes(currentUser.id)
          ? target.memberIds
          : [...target.memberIds, currentUser.id],
      },
    }));
    await addClanMemberInCloud(target.id, currentUser.id);
    await updatePlayerClanFields(currentUser, target.id, target.tag);
    setJoinClanCodeInput('');
    showToast(`Joined [${target.tag}] ${target.name}!`, 'success');
  };

  const handleLeaveClan = async () => {
    if (!myClan || !currentUser) return;
    const remaining = (myClan.memberIds || []).filter((id) => id !== currentUser.id);
    const isSoleOwner = myClan.ownerId === currentUser.id && remaining.length === 0;

    if (isSoleOwner) {
      setClans((prev) => {
        const next = { ...prev };
        delete next[myClan.id];
        return next;
      });
      await deleteClanFromCloud(myClan.id);
      await updatePlayerClanFields(currentUser, null, null);
      setConfirmLeaveClan(false);
      showToast(`Disbanded [${myClan.tag}] ${myClan.name}`, 'info');
      return;
    }

    const extraPatch = {};
    if (myClan.ownerId === currentUser.id && remaining.length > 0) {
      const nextOwnerId = remaining[0];
      const nextOwnerName =
        leaderboard[nextOwnerId]?.name ||
        profiles.find((p) => p.id === nextOwnerId)?.name ||
        'Clan Member';
      extraPatch.ownerId = nextOwnerId;
      extraPatch.ownerName = nextOwnerName;
    }

    setClans((prev) => ({
      ...prev,
      [myClan.id]: {
        ...prev[myClan.id],
        memberIds: remaining,
        ...extraPatch,
      },
    }));
    await removeClanMemberInCloud(myClan.id, currentUser.id, extraPatch);
    await updatePlayerClanFields(currentUser, null, null);
    setConfirmLeaveClan(false);
    showToast(`Left [${myClan.tag}] ${myClan.name}`, 'info');
  };

  const handleCopyClanCode = async (codeToCopy) => {
    const ok = await copyToClipboard(codeToCopy);
    if (ok) {
      setCopiedClanCode(true);
      showToast(`Copied clan invite code: ${codeToCopy}`, 'success');
      setTimeout(() => setCopiedClanCode(false), 1800);
    } else {
      showToast(`Invite code: ${codeToCopy}`, 'info');
    }
  };

  /* -------------------- COMPUTED SNOOKER / POOL VALUES -------------------- */

  const pointsRemainingOnTable = activeMatch ? activeMatch.redsRemaining * 8 + 27 : 147;
  const recentRooms = useMemo(() => {
    const THREE_MINUTES_MS = 3 * 60 * 1000;
    const toMillis = (val) => {
      if (!val) return 0;
      const ms = typeof val.toMillis === 'function' ? val.toMillis() : Number(val);
      return Number.isFinite(ms) ? ms : 0;
    };
    const getLastActivityMs = (room) =>
      Math.max(toMillis(room?.updatedAt), toMillis(room?.endedAt), toMillis(room?.createdAt));

    return Object.values(rooms)
      .map((room) => ({ room, ts: getLastActivityMs(room) }))
      .filter(({ ts }) => ts > 0 && nowMs - ts < THREE_MINUTES_MS)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 4)
      .map(({ room }) => room);
  }, [rooms, nowMs]);

  const matchRaceWinner = useMemo(() => {
    if (!activeMatch || activeMatch.gameType !== 'eightball') return null;
    if (activeMatch.teams.A.framesWon >= activeMatch.raceTo) return 'A';
    if (activeMatch.teams.B.framesWon >= activeMatch.raceTo) return 'B';
    return null;
  }, [activeMatch]);

  const navItems = [
    { id: 'home', label: 'Home', icon: HomeIcon },
    { id: 'lobby', label: 'Lobby', icon: Users, badge: activeMatch ? activeMatch.code : null },
    { id: 'play', label: 'Play', icon: Play, dot: activeMatch?.status === 'live' },
    { id: 'ranks', label: 'Ranks', icon: Trophy },
    { id: 'clans', label: 'Clans', icon: Shield },
  ];

  /* ==========================================================================
   * MANDATORY FULL-SCREEN AUTH GATE (NO BYPASS)
   * ========================================================================== */

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-felt border border-gold/50 shadow-felt animate-pulse">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-950 ring-1 ring-slate-700">
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[9px] font-black text-slate-950">
                8
              </span>
            </div>
          </div>
          <div className="text-center space-y-1">
            <div className="font-display text-2xl font-extrabold tracking-wide text-white">
              CueClub <span className="text-gold">Live</span>
            </div>
            <p className="text-xs font-medium text-emerald-300/80">Checking account session...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col items-center justify-center px-3 py-8 sm:p-6 relative overflow-x-hidden">
        <div
          className="pointer-events-none fixed inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(15, 81, 50, 0.55), transparent 70%), radial-gradient(ellipse 40% 35% at 85% 95%, rgba(234, 179, 8, 0.12), transparent 70%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-[400px] min-w-0 rounded-2xl border border-club-border bg-club-surface/95 p-5 sm:p-7 shadow-2xl space-y-5 backdrop-blur-md">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-felt border border-gold/55 shadow-felt">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-950 ring-1 ring-slate-700">
                <span className="flex h-3 w-3 items-center justify-center rounded-full bg-white text-[8px] font-black text-slate-950">
                  8
                </span>
              </div>
            </div>
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-wide text-white leading-none">
                CueClub <span className="text-gold">Live</span>
              </h1>
              <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
                Verified Club Access Only
              </p>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              Sign in with Google or a verified email account to join live tables, track stats, and compete in monthly seasons.
            </p>
          </div>

          {/* Primary: Continue with Google */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={authSubmitting}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-bold text-slate-950 hover:bg-slate-100 active:scale-[0.99] transition-all shadow-md disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span className="h-px flex-1 bg-club-border" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-club-border" />
            </div>
          </div>

          {/* Sign In / Create Account Toggle */}
          <div className="grid grid-cols-2 rounded-xl border border-club-border bg-[#0b1120] p-1">
            {[
              { id: 'signin', label: 'Sign In' },
              { id: 'signup', label: 'Create Account' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setAuthMode(m.id);
                  setAuthError('');
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-all ${
                  authMode === m.id
                    ? 'bg-felt text-white ring-1 ring-emerald-400/40 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Email & Password Form */}
          <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
            {authMode === 'signup' && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Display Name (optional)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={authDisplayName}
                  onChange={(e) => setAuthDisplayName(e.target.value)}
                  placeholder="e.g. Alex Carter"
                  autoComplete="name"
                  className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Email Address
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Password
                </label>
                {authMode === 'signin' && (
                  <button
                    type="button"
                    disabled={authSubmitting}
                    onClick={handleForgotPassword}
                    className="text-[11px] font-semibold text-gold hover:text-gold-bright transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={authMode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 leading-snug">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gold py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-[0.99] transition-all shadow-lg disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              <span>
                {authSubmitting
                  ? authMode === 'signup'
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : authMode === 'signup'
                    ? 'Create Account & Verify Email'
                    : 'Sign In'}
              </span>
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-500 leading-snug">
            New email accounts must confirm their verification link before entering the club.
          </p>
        </div>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    );
  }

  if (!emailVerified) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col items-center justify-center px-3 py-8 sm:p-6 relative overflow-x-hidden">
        <div
          className="pointer-events-none fixed inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(15, 81, 50, 0.55), transparent 70%), radial-gradient(ellipse 40% 35% at 85% 95%, rgba(234, 179, 8, 0.12), transparent 70%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-[400px] min-w-0 rounded-2xl border border-gold/45 bg-club-surface/95 p-5 sm:p-7 shadow-2xl space-y-5 text-center backdrop-blur-md">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gold/50 bg-gold/15 text-gold">
            <Mail className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">
              One Step Left
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white">
              Verify Your Email
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              We sent a verification link to:
            </p>
            <div className="rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2 font-mono text-xs font-bold text-emerald-300 break-all">
              {firebaseUser.email}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Click the link in your inbox (check Spam/Junk too), then tap the refresh button below to enter CueClub Live.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={verifyRefreshing}
              onClick={handleRefreshVerification}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-felt-bright py-3 text-sm font-extrabold text-white hover:bg-emerald-500 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${verifyRefreshing ? 'animate-spin' : ''}`} />
              <span>{verifyRefreshing ? 'Checking...' : "I've Verified — Refresh"}</span>
            </button>

            <button
              type="button"
              disabled={verifyCooldown > 0}
              onClick={handleResendVerification}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-gold/45 bg-gold/10 py-2.5 text-xs font-bold text-gold hover:bg-gold/20 transition-colors disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>
                {verifyCooldown > 0
                  ? `Resend Verification Email (${verifyCooldown}s)`
                  : 'Resend Verification Email'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-club-border bg-club-card py-2.5 text-xs font-bold text-slate-300 hover:border-rose-500/60 hover:text-rose-300 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    );
  }

  /* ==========================================================================
   * RENDER (AUTHENTICATED & EMAIL-VERIFIED)
   * ========================================================================== */

  return (
    <div className="club-backdrop min-h-screen flex flex-col text-slate-100">
      {/* Desktop Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-club-border/80 bg-[#0b1120]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setTab('home')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-felt border border-gold/45 shadow-md group-hover:border-gold transition-colors">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-950 ring-1 ring-slate-700">
                <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-white text-[7px] font-black text-slate-950">
                  8
                </span>
              </div>
            </div>
            <div className="leading-none">
              <div className="font-display text-xl font-extrabold tracking-wide text-white flex items-center gap-1">
                <span>CueClub</span>
                <span className="text-gold">Live</span>
              </div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-emerald-400/90">
                Snooker &amp; 8-Ball
              </div>
            </div>
          </button>

          {/* Desktop Tabs */}
          <nav className="hidden md:flex items-center gap-1 rounded-xl border border-club-border bg-club-surface/90 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative flex items-center gap-2 rounded-lg px-3 lg:px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-felt text-white shadow-sm ring-1 ring-emerald-400/35'
                      : 'text-slate-300 hover:bg-club-elevated hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-gold' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {item.dot && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Active Room Chip + User Pill */}
          <div className="flex items-center gap-2">
            {activeMatch && (
              <button
                type="button"
                onClick={() => handleCopyCode(activeMatch.code)}
                className="hidden sm:flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1.5 font-mono text-xs font-bold text-gold hover:bg-gold/20 transition-colors"
                title="Copy Room Code"
              >
                <span>#{activeMatch.code}</span>
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            )}

            {currentUser && (
              <button
                type="button"
                onClick={() => openProfileModal('edit')}
                className="flex items-center gap-2 rounded-xl border border-club-border bg-club-surface px-2.5 py-1.5 hover:border-emerald-500/50 transition-colors"
                title="Profile, Stats & Settings"
              >
                <PlayerAvatar
                  name={currentUser.name}
                  photoURL={currentUser.photoURL}
                  hue={currentUser.avatarHue}
                  size="sm"
                />
                <div className="hidden sm:block text-left leading-tight max-w-[120px]">
                  <div className="truncate text-xs font-bold text-white">{currentUser.name}</div>
                  <div className="text-[10px] font-semibold text-emerald-400">
                    {currentUser.bio ? currentUser.bio : 'Profile & Settings'}
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 sm:px-4 pt-3.5 sm:pt-5 pb-28 md:pb-12 scroll-pb-28">
        {/* ======================== TAB: HOME ======================== */}
        {tab === 'home' && (
          <div className="space-y-4 sm:space-y-6">
            {/* Hero / Felt Welcome Strip */}
            <section className="felt-surface relative overflow-hidden rounded-2xl border border-emerald-500/30 p-4 sm:p-7 shadow-felt">
              <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-2 max-w-xl">
                  <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] sm:tracking-[0.2em] text-gold">
                    Live Table Console · 1v1 · 2v2 · 3v3
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.02]">
                    Every Break, Foul &amp; Frame — Tracked Live.
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                    Launch a Snooker or 8-Ball Pool table in seconds. Share a 4-digit room code,
                    rotate turns automatically, and climb the live club leaderboard.
                  </p>
                </div>

                {/* Signed-in Player Profile & Quick Actions */}
                <div className="w-full md:w-auto rounded-xl border border-white/15 bg-[#0b1120]/70 p-3.5 sm:p-4 backdrop-blur-sm md:min-w-[270px]">
                  {currentUser && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          name={currentUser.name}
                          photoURL={currentUser.photoURL}
                          hue={currentUser.avatarHue}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-white">{currentUser.name}</div>
                          {currentUser.bio && (
                            <div className="truncate text-[11px] text-slate-300">{currentUser.bio}</div>
                          )}
                          <div className="text-xs font-semibold truncate text-emerald-400">
                            {currentUserRank && currentUserRank.rank !== null
                              ? `Rank #${currentUserRank.rank} · ${currentUserRank.points} pts`
                              : currentUserRank
                                ? `Unranked · ${currentUserRank.points} pts`
                                : 'Verified Club Member'}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openProfileModal('edit')}
                          className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                        >
                          Edit Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => openProfileModal('stats')}
                          className="rounded-lg border border-slate-600/80 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                          title="Stats & History"
                        >
                          Stats
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="rounded-lg border border-slate-600/80 bg-slate-800/80 px-2.5 py-2 text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300 transition-colors"
                          title="Sign out"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Primary Actions Grid: Create Match & Quick Join */}
            <div className="grid gap-4 sm:gap-5 lg:grid-cols-12 min-w-0">
              {/* Create New Match Card */}
              <section className="min-w-0 lg:col-span-7 rounded-2xl border border-club-border bg-club-surface p-4 sm:p-6 shadow-xl space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                      Create Live Match
                    </h2>
                    <p className="text-xs text-slate-400">
                      Generates a 4-digit Room Code for instant lobby setup.
                    </p>
                  </div>
                  <div className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    Host Controls
                  </div>
                </div>

                {/* Game Type Toggle */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Game Type
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setNewGameType('snooker')}
                      className={`rounded-xl border p-3 sm:p-4 text-left transition-all active:scale-[0.98] min-w-0 ${
                        newGameType === 'snooker'
                          ? 'felt-surface border-gold/70 shadow-gold'
                          : 'border-club-border bg-club-card hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="h-5 w-5 shrink-0 rounded-full bg-red-600 ball-sphere inline-block" />
                        {newGameType === 'snooker' && (
                          <span className="text-[9px] sm:text-[10px] font-bold uppercase text-gold">Selected</span>
                        )}
                      </div>
                      <div className="font-display text-lg sm:text-xl font-bold text-white leading-tight">Snooker</div>
                      <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300/80 leading-snug">15 Reds · Break &amp; Fouls</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNewGameType('eightball')}
                      className={`rounded-xl border p-3 sm:p-4 text-left transition-all active:scale-[0.98] min-w-0 ${
                        newGameType === 'eightball'
                          ? 'felt-surface border-gold/70 shadow-gold'
                          : 'border-club-border bg-club-card hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="h-5 w-5 shrink-0 rounded-full bg-slate-950 border border-slate-500 flex items-center justify-center text-[9px] font-black text-white">
                          8
                        </span>
                        {newGameType === 'eightball' && (
                          <span className="text-[9px] sm:text-[10px] font-bold uppercase text-gold">Selected</span>
                        )}
                      </div>
                      <div className="font-display text-lg sm:text-xl font-bold text-white leading-tight">8-Ball Pool</div>
                      <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300/80 leading-snug">Solids/Stripes · Race-to-X</div>
                    </button>
                  </div>
                </div>

                {/* Format Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Team Format
                  </label>
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                    {['1v1', '2v2', '3v3'].map((fmt) => {
                      const active = newFormat === fmt;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setNewFormat(fmt)}
                          className={`rounded-xl border py-2.5 sm:py-3 px-1.5 sm:px-2 text-center transition-all active:scale-95 ${
                            active
                              ? 'border-emerald-400 bg-felt text-white shadow-sm'
                              : 'border-club-border bg-club-card text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <div className="font-display text-xl sm:text-2xl font-extrabold leading-none">{fmt}</div>
                          <div className="mt-1 text-[10px] font-medium leading-tight opacity-80">
                            {FORMAT_SIZES[fmt]} {FORMAT_SIZES[fmt] === 1 ? 'player' : 'players'} / team
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Race-to-X for 8-Ball */}
                {newGameType === 'eightball' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Race to Racks
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[1, 3, 5, 7].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setNewRaceTo(r)}
                          className={`rounded-lg border py-2.5 px-2 font-mono text-xs sm:text-sm font-bold transition-colors ${
                            newRaceTo === r
                              ? 'border-gold bg-gold/15 text-gold'
                              : 'border-club-border bg-club-card text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          Race {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreateMatch}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-felt-bright py-3.5 sm:py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-emerald-950/60 hover:bg-emerald-500 active:scale-[0.99] transition-all"
                >
                  <Plus className="h-5 w-5" />
                  Create Room &amp; Open Lobby
                </button>
              </section>

              {/* Quick Join & Recent Rooms Column */}
              <div className="min-w-0 lg:col-span-5 space-y-4 sm:space-y-5">
                {/* Quick Join */}
                <section className="rounded-2xl border border-club-border bg-club-surface p-4 sm:p-6 shadow-xl space-y-4 min-w-0">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                      Quick Join Room
                    </h2>
                    <p className="text-xs text-slate-400">
                      Enter a 4-digit Room Code to jump straight into the table.
                    </p>
                  </div>
                  <form onSubmit={handleQuickJoin} className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      size={4}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="0000"
                      aria-label="4-digit Room Code"
                      className="w-full flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3 sm:px-4 py-3 text-center font-mono text-xl sm:text-2xl font-bold tracking-[0.2em] sm:tracking-[0.35em] text-gold placeholder:text-slate-600 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-gold px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                    >
                      Join
                    </button>
                  </form>
                </section>

                {/* Active / Recent Tables */}
                <section className="rounded-2xl border border-club-border bg-club-surface p-5 shadow-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Recent Tables
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500">
                      {recentRooms.length} saved
                    </span>
                  </div>

                  {recentRooms.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-club-border bg-[#0b1120]/50 p-5 text-center text-xs text-slate-400">
                      No active tables yet. Create a match to generate a 4-digit Room Code.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {recentRooms.map((room) => (
                        <button
                          key={room.code}
                          type="button"
                          onClick={() => {
                            setActiveCode(room.code);
                            setTab(room.status === 'live' ? 'play' : 'lobby');
                          }}
                          className="w-full flex items-center justify-between gap-3 rounded-xl border border-club-border bg-club-card px-3.5 py-3 text-left hover:border-emerald-500/50 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-gold">#{room.code}</span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                                {room.gameType === 'snooker' ? 'Snooker' : '8-Ball'} · {room.format}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase ${
                                  room.status === 'live' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {room.status === 'live' ? 'Live' : 'Lobby'}
                              </span>
                            </div>
                            <div className="mt-1 truncate text-xs text-slate-300">
                              {room.teams.A.name} ({room.gameType === 'snooker' ? room.teams.A.score : room.teams.A.framesWon}) vs{' '}
                              {room.teams.B.name} ({room.gameType === 'snooker' ? room.teams.B.score : room.teams.B.framesWon})
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>

          </div>
        )}

        {/* ======================== TAB: LOBBY ======================== */}
        {tab === 'lobby' && (
          <div className="space-y-5">
            {!activeMatch ? (
              <div className="rounded-2xl border border-dashed border-club-border bg-club-surface p-6 sm:p-10 text-center space-y-5">
                <Users className="mx-auto h-10 w-10 text-slate-500" />
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">No Active Match</h2>
                  <p className="mx-auto max-w-md text-sm text-slate-400">
                    Create a new room or enter a 4-digit join code to start playing.
                  </p>
                </div>
                <div className="mx-auto flex w-full max-w-md flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setTab('home')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-felt-bright px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-500 active:scale-[0.99] transition-all"
                  >
                    <Plus className="h-4 w-4" />
                    Create Match
                  </button>
                  <form onSubmit={handleQuickJoin} className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      size={4}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit code"
                      aria-label="Join with 4-digit room code"
                      className="flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.2em] text-gold placeholder:text-slate-500 placeholder:text-xs placeholder:tracking-normal focus:border-gold focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-gold px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                    >
                      Join
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <>
                {/* Room Code Header Card */}
                <section className="felt-surface rounded-2xl border border-emerald-500/35 p-4 sm:p-5 shadow-felt">
                  <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.15em] sm:tracking-[0.18em] text-emerald-300">
                          Match Lobby · Room Code
                        </span>
                        <span className="rounded bg-slate-950/60 px-2 py-0.5 text-[10px] font-bold uppercase text-gold">
                          {activeMatch.gameType === 'snooker' ? 'Snooker' : '8-Ball Pool'} · {activeMatch.format}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <span className="font-mono text-3xl sm:text-5xl font-extrabold tracking-[0.14em] sm:tracking-[0.18em] text-gold tabular-nums">
                          {activeMatch.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(activeMatch.code)}
                          className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-gold/50 bg-gold/15 px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all"
                        >
                          {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {copiedCode ? 'Copied!' : 'Copy Code'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareLink(activeMatch.code)}
                          className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs sm:text-sm font-bold text-emerald-200 hover:bg-emerald-500/25 active:scale-95 transition-all"
                          title="Share join link"
                        >
                          <Share2 className="h-4 w-4" />
                          <span>Share Link</span>
                        </button>
                      </div>
                    </div>

                    {/* Quick Settings & Actions */}
                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAutoFillSlots}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/60 px-4 py-2.5 sm:py-3 text-xs font-bold text-white hover:border-gold hover:text-gold transition-colors"
                      >
                        <Sparkles className="h-4 w-4 shrink-0" />
                        Auto-Fill Empty Slots
                      </button>
                      <button
                        type="button"
                        onClick={handleStartLiveMatch}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-gold-bright active:scale-95 transition-all"
                      >
                        <Play className="h-4 w-4 fill-slate-950 shrink-0" />
                        {activeMatch.status === 'live' ? 'Resume Live Table' : 'Start Live Match'}
                      </button>
                    </div>
                  </div>

                  {/* Format & Game Switcher Bar */}
                  <div className="mt-3.5 pt-3.5 border-t border-white/10 grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-3">
                    <div className="grid grid-cols-2 sm:flex rounded-lg border border-white/15 bg-slate-950/50 p-1">
                      {[
                        { id: 'snooker', label: 'Snooker' },
                        { id: 'eightball', label: '8-Ball Pool' },
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleChangeMatchMeta({ gameType: g.id })}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                            activeMatch.gameType === g.id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-emerald-100/75 hover:text-white'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 sm:flex rounded-lg border border-white/15 bg-slate-950/50 p-1">
                      {['1v1', '2v2', '3v3'].map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => handleChangeMatchMeta({ format: fmt })}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                            activeMatch.format === fmt
                              ? 'bg-gold text-slate-950'
                              : 'text-emerald-100/75 hover:text-white'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    {activeMatch.gameType === 'eightball' && (
                      <div className="flex items-center justify-between sm:justify-start gap-1.5 rounded-lg border border-white/15 bg-slate-950/50 px-2.5 py-1.5">
                        <span className="text-[10px] font-bold uppercase text-emerald-200/80 shrink-0 mr-1">Race</span>
                        <div className="flex flex-1 sm:flex-initial items-center gap-1">
                          {[1, 3, 5, 7].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => handleChangeMatchMeta({ raceTo: r })}
                              className={`flex-1 sm:flex-initial rounded px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                                activeMatch.raceTo === r ? 'bg-gold text-slate-950' : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* Team A vs Team B Slots */}
                {(() => {
                  const isCurrentUserSeated = Boolean(
                    currentUser &&
                      [...activeMatch.teams.A.players, ...activeMatch.teams.B.players].some(
                        (p) => p && p.id === currentUser.id
                      )
                  );
                  return (
                    <>
                      {!isCurrentUserSeated && (
                        <div className="rounded-xl border border-gold/45 bg-gold/10 px-3.5 py-2.5 text-xs font-semibold text-gold flex items-center gap-2">
                          <UserPlus className="h-4 w-4 shrink-0" />
                          <span>Tap any open slot below to sit down and join the match.</span>
                        </div>
                      )}
                      <div className="grid gap-3.5 sm:gap-5 sm:grid-cols-2">
                        {(['A', 'B']).map((teamKey) => {
                          const team = activeMatch.teams[teamKey];
                          const accentText = teamKey === 'A' ? 'text-emerald-400' : 'text-sky-400';
                          const accentBorder =
                            teamKey === 'A' ? 'border-emerald-500/35' : 'border-sky-500/35';
                          const badgeBg =
                            teamKey === 'A' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-sky-500/15 text-sky-300';

                          return (
                            <section
                              key={teamKey}
                              className={`rounded-2xl border ${accentBorder} bg-club-surface p-3.5 sm:p-5 space-y-2.5 sm:space-y-4 min-w-0`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <span className={`shrink-0 rounded-lg px-2 py-1 font-mono text-xs font-extrabold ${badgeBg}`}>
                                    {teamKey}
                                  </span>
                                  <input
                                    type="text"
                                    value={team.name}
                                    onChange={(e) => handleRenameTeam(teamKey, e.target.value)}
                                    aria-label={`Team ${teamKey} name`}
                                    className="w-full min-w-0 rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 font-display text-xl sm:text-2xl font-bold text-white focus:border-club-border focus:bg-[#0b1120] focus:outline-none"
                                  />
                                </div>
                                <span className={`shrink-0 whitespace-nowrap text-[11px] sm:text-xs font-semibold ${accentText}`}>
                                  {team.players.filter(Boolean).length}/{team.players.length} Filled
                                </span>
                              </div>

                              <div className="space-y-2">
                                {team.players.map((player, idx) => {
                                  const seatClanTag =
                                    player && !player.isGuest
                                      ? playerClanMap[player.id]?.clanTag || player.clanTag || null
                                      : null;
                                  const isMeSeated = Boolean(player && currentUser && player.id === currentUser.id);
                                  return (
                                    <div
                                      key={`${teamKey}-${idx}`}
                                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 sm:p-3 min-w-0 transition-colors ${
                                        player
                                          ? isMeSeated
                                            ? 'border-emerald-400/55 bg-emerald-500/[0.08]'
                                            : 'border-club-border bg-club-card'
                                          : !isCurrentUserSeated
                                            ? 'border-dashed border-gold/60 bg-gold/[0.07] hover:bg-gold/[0.12]'
                                            : 'border-dashed border-club-border bg-club-card'
                                      }`}
                                    >
                                      {player ? (
                                        <>
                                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold ${badgeBg}`}>
                                              {teamKey}
                                              {idx + 1}
                                            </span>
                                            <PlayerAvatar
                                              name={player.name}
                                              photoURL={
                                                !player.isGuest
                                                  ? profilesMap[player.id]?.photoURL ?? player.photoURL
                                                  : null
                                              }
                                              hue={player.avatarHue}
                                              isGuest={player.isGuest}
                                              size="sm"
                                            />
                                            <div className="min-w-0 flex-1">
                                              <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="truncate text-sm font-bold text-white">{player.name}</span>
                                                {seatClanTag && (
                                                  <span className="shrink-0 rounded border border-gold/45 bg-gold/15 px-1 py-0.5 font-mono text-[9px] font-bold text-gold leading-none">
                                                    [{seatClanTag}]
                                                  </span>
                                                )}
                                              </div>
                                              <div
                                                className={`truncate text-[10px] sm:text-[11px] font-semibold ${
                                                  player.isGuest ? 'text-slate-400' : 'text-emerald-400'
                                                }`}
                                              >
                                                {player.isGuest ? 'Guest · Unranked' : isMeSeated ? 'You · Club Ranked' : 'Club Ranked'}
                                              </div>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => handleClearSlot(teamKey, idx)}
                                            className="shrink-0 rounded-lg border border-slate-700 p-1.5 sm:p-2 text-slate-400 hover:border-rose-500/60 hover:text-rose-300 transition-colors"
                                            aria-label={`Remove ${player.name}`}
                                          >
                                            <X className="h-4 w-4" />
                                          </button>
                                        </>
                                      ) : !isCurrentUserSeated ? (
                                        <div className="flex w-full items-center gap-2 min-w-0">
                                          <button
                                            type="button"
                                            onClick={() => handleSitInSlot(teamKey, idx)}
                                            className="flex flex-1 min-w-0 items-center justify-between gap-2 text-left text-gold hover:text-gold-bright transition-colors py-1"
                                          >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                              <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold ${badgeBg}`}>
                                                {teamKey}
                                                {idx + 1}
                                              </span>
                                              <span className="truncate text-xs sm:text-sm font-extrabold">
                                                Tap to Sit Here
                                              </span>
                                            </div>
                                            <Check className="h-4 w-4 shrink-0 text-gold" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingSlot({ team: teamKey, index: idx });
                                              setGuestSlotName('');
                                            }}
                                            className="shrink-0 rounded-lg border border-club-border bg-club-surface p-1.5 text-slate-300 hover:border-emerald-400/60 hover:text-emerald-300 transition-colors"
                                            aria-label={`Assign another player to ${teamKey}${idx + 1}`}
                                            title="Assign another player or nickname"
                                          >
                                            <UserPlus className="h-4 w-4" />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSlot({ team: teamKey, index: idx });
                                            setGuestSlotName('');
                                          }}
                                          className="flex w-full min-w-0 items-center justify-between gap-2 text-left text-slate-400 hover:text-white transition-colors py-1"
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold ${badgeBg}`}>
                                              {teamKey}
                                              {idx + 1}
                                            </span>
                                            <span className="truncate text-xs sm:text-sm font-medium">
                                              Empty Slot — Tap to Add
                                            </span>
                                          </div>
                                          <UserPlus className="h-4 w-4 shrink-0 text-emerald-400" />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}

                {/* Alternating Turn Rotation Preview */}
                <section className="rounded-2xl border border-club-border bg-club-surface p-3 sm:p-4 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="mr-1 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gold">
                    Turn Order:
                  </span>
                  {turnOrder.map((slot, idx) => (
                    <React.Fragment key={slot.label}>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] sm:text-xs font-semibold ${
                          slot.team === 'A'
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                            : 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                        }`}
                      >
                        <span className="font-mono font-bold">{slot.label}</span>
                        {slot.player && <span className="opacity-80 truncate max-w-[75px]">{slot.player.name.split(' ')[0]}</span>}
                      </span>
                      {idx < turnOrder.length - 1 && <span className="text-slate-500 font-bold text-xs">→</span>}
                    </React.Fragment>
                  ))}
                </section>
              </>
            )}
          </div>
        )}

        {/* ======================== TAB: PLAY (LIVE SCOREBOARD) ======================== */}
        {tab === 'play' && (
          <div className="space-y-4">
            {!activeMatch ? (
              <div className="rounded-2xl border border-dashed border-club-border bg-club-surface p-6 sm:p-10 text-center space-y-5">
                <Play className="mx-auto h-10 w-10 text-slate-500" />
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">No Active Match</h2>
                  <p className="mx-auto max-w-md text-sm text-slate-400">
                    Create a new room or enter a 4-digit join code to start playing.
                  </p>
                </div>
                <div className="mx-auto flex w-full max-w-md flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setTab('home')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-felt-bright px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-500 active:scale-[0.99] transition-all"
                  >
                    <Plus className="h-4 w-4" />
                    Create Match
                  </button>
                  <form onSubmit={handleQuickJoin} className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      size={4}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit code"
                      aria-label="Join with 4-digit room code"
                      className="flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.2em] text-gold placeholder:text-slate-500 placeholder:text-xs placeholder:tracking-normal focus:border-gold focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-xl bg-gold px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                    >
                      Join
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <>
                {/* Compact Match Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-club-border bg-club-surface px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeMatch.code)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-1.5 font-mono text-xs font-bold text-gold hover:bg-gold/20 transition-colors"
                    >
                      <span>#{activeMatch.code}</span>
                      <Copy className="h-3 w-3" />
                    </button>
                    <span className="rounded-lg bg-club-elevated px-2.5 py-1.5 text-xs font-bold text-slate-200">
                      {activeMatch.gameType === 'snooker' ? 'Snooker' : '8-Ball'} · {activeMatch.format}
                    </span>
                    <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-xs font-bold text-emerald-300">
                      {activeMatch.gameType === 'snooker' ? 'Frame' : 'Rack'} #{activeMatch.frameNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={!activeMatch.history?.length}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-club-border bg-club-card px-3 py-1.5 text-xs font-bold text-slate-100 hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={handleNewFrame}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-felt px-3 py-1.5 text-xs font-bold text-white hover:bg-felt-bright active:scale-95 transition-all"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {activeMatch.gameType === 'snooker' ? 'New Frame' : 'New Rack'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('lobby')}
                      className="rounded-lg border border-club-border bg-club-card px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                    >
                      Lobby
                    </button>
                  </div>
                </div>

                {/* Live Felt Scoreboard Panel */}
                <section className="felt-surface rounded-2xl border border-emerald-500/35 p-3 sm:p-5 shadow-felt space-y-3 sm:space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:gap-5 items-stretch">
                    {(['A', 'B']).map((teamKey) => {
                      const team = activeMatch.teams[teamKey];
                      const isTeamOnStrike = activeTeamKey === teamKey;
                      const group = activeMatch.groupAssignments[teamKey];
                      const pulse = scorePulseTeam === teamKey;

                      return (
                        <div
                          key={teamKey}
                          className={`rounded-xl border p-2.5 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0 transition-all ${
                            isTeamOnStrike
                              ? 'border-gold/80 bg-[#0b1120]/75 shadow-gold'
                              : 'border-white/10 bg-[#0b1120]/55'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 flex-wrap">
                                <span
                                  className={`font-display text-base sm:text-xl font-bold truncate max-w-full ${
                                    teamKey === 'A' ? 'text-emerald-300' : 'text-sky-300'
                                  }`}
                                >
                                  {team.name}
                                </span>
                                {isTeamOnStrike && (
                                  <span className="rounded bg-gold px-1.5 py-0.5 text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-slate-950">
                                    Shooting
                                  </span>
                                )}
                              </div>
                              {/* Group pill for 8-ball */}
                              {activeMatch.gameType === 'eightball' && (
                                <div className="mt-1">
                                  {group ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-900/80 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase text-slate-200 max-w-full truncate">
                                      <span
                                        className="h-2 w-2 sm:h-2.5 sm:w-2.5 shrink-0 rounded-full"
                                        style={{
                                          background:
                                            group === 'stripes'
                                              ? 'linear-gradient(180deg, #fff 25%, #2563eb 25%, #2563eb 75%, #fff 75%)'
                                              : '#eab308',
                                        }}
                                      />
                                      <span>
                                        {group === 'solids' ? 'Solids' : 'Stripes'}
                                        <span className="hidden sm:inline">
                                          {group === 'solids' ? ' (1–7)' : ' (9–15)'}
                                        </span>
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                      Open Table
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {activeMatch.gameType === 'snooker' ? 'Frames' : `Race ${activeMatch.raceTo}`}
                              </div>
                              <div className="font-mono text-xs sm:text-sm font-bold text-gold tabular-nums">
                                {team.framesWon}
                              </div>
                            </div>
                          </div>

                          {/* Big Tabular Score */}
                          <div className="flex items-end justify-between gap-1.5 sm:gap-2">
                            <div
                              className={`font-display text-4xl sm:text-6xl font-extrabold leading-none tabular-nums text-white ${
                                pulse ? 'animate-score-pop' : ''
                              }`}
                            >
                              {activeMatch.gameType === 'snooker' ? team.score : team.framesWon}
                            </div>
                            <div className="text-right text-[10px] sm:text-[11px] font-medium text-slate-400 leading-tight shrink-0">
                              {activeMatch.gameType === 'snooker' ? 'Frame Pts' : (
                                <span>
                                  Racks<br />
                                  <span className="text-emerald-300 font-mono">{team.score} pts</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Interactive 3-Strike Indicator (X X X) */}
                          <div className="pt-2 border-t border-white/10">
                            <StrikeIndicator
                              teamKey={teamKey}
                              strikes={team.strikes}
                              onSetStrikes={handleSetStrikes}
                              compact
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Gold "On Strike" Turn Rotation Banner (Guarded for Empty Slots) */}
                  {activePlayer ? (
                    <div className="animate-strike-pulse rounded-xl border border-gold/65 bg-gradient-to-r from-amber-500/20 via-gold/15 to-amber-500/10 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <PlayerAvatar
                          name={activePlayer.name}
                          photoURL={
                            !activePlayer.isGuest
                              ? profilesMap[activePlayer.id]?.photoURL ?? activePlayer.photoURL
                              : null
                          }
                          hue={activePlayer.avatarHue || 'amber'}
                          isGuest={activePlayer.isGuest}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-[0.16em] sm:tracking-[0.2em] text-gold">
                              On Strike · {activeTurnSlot?.label}
                            </span>
                            {activePlayer.isGuest ? (
                              <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                Guest · Unranked
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Ranked
                              </span>
                            )}
                          </div>
                          <div className="truncate font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                            {activePlayer.name}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleNextPlayer(false)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all shrink-0"
                      >
                        <ArrowRightLeft className="h-4 w-4" />
                        Switch Turn / Next Player
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-amber-500/45 bg-club-card p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-500 bg-slate-900 text-slate-400">
                          <UserPlus className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              Empty Slot · {activeTurnSlot?.label || 'Unassigned'}
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-slate-200 leading-snug">
                            Seat a player in the Lobby before scoring shots or fouls.
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setTab('lobby')}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 active:scale-95 transition-all"
                        >
                          <Users className="h-4 w-4" />
                          Seat in Lobby
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNextPlayer(false)}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-club-border bg-club-surface px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-gold hover:text-gold transition-colors"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          Next
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Tap Turn Order Strip */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {turnOrder.map((slot, idx) => {
                      const active = idx === safeTurnIndex;
                      return (
                        <button
                          key={slot.label}
                          type="button"
                          onClick={() => handleSelectTurnSlot(idx)}
                          className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all ${
                            active
                              ? 'border-gold bg-gold text-slate-950 shadow-sm'
                              : slot.team === 'A'
                                ? 'border-emerald-500/30 bg-slate-950/50 text-emerald-200 hover:border-emerald-400'
                                : 'border-sky-500/30 bg-slate-950/50 text-sky-200 hover:border-sky-400'
                          }`}
                        >
                          <span className="font-mono">{slot.label}</span>
                          <span className="opacity-85 max-w-[80px] truncate">
                            {slot.player ? slot.player.name.split(' ')[0] : 'Empty'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* =================== SNOOKER MODE =================== */}
                {activeMatch.gameType === 'snooker' && (
                  <div className="space-y-4">
                    {/* Live Snooker Counters */}
                    <section className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div className="rounded-xl border border-club-border bg-club-surface p-2.5 sm:p-3.5 text-center">
                        <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-rose-300">
                          Reds Left
                        </div>
                        <div className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-white tabular-nums">
                          {activeMatch.redsRemaining}
                        </div>
                      </div>
                      <div className="rounded-xl border border-gold/40 bg-club-surface p-2.5 sm:p-3.5 text-center">
                        <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gold flex items-center justify-center gap-1">
                          <Flame className="h-3.5 w-3.5" /> Break
                        </div>
                        <div className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-gold tabular-nums">
                          {activeMatch.currentBreak}
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-500/30 bg-club-surface p-2.5 sm:p-3.5 text-center">
                        <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-300">
                          Pts Left
                        </div>
                        <div className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-emerald-300 tabular-nums">
                          {pointsRemainingOnTable}
                        </div>
                      </div>
                    </section>

                    {/* One-Tap Snooker Ball Keypad */}
                    <section className="rounded-2xl border border-club-border bg-club-surface p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                          Pot Ball — One-Tap Keypad
                        </h2>
                        <span className="text-xs font-mono text-slate-400">
                          Lead:{' '}
                          <strong className="text-white">
                            {activeMatch.teams.A.score === activeMatch.teams.B.score
                              ? 'Tied'
                              : `${
                                  activeMatch.teams.A.score > activeMatch.teams.B.score
                                    ? activeMatch.teams.A.name
                                    : activeMatch.teams.B.name
                                } +${Math.abs(activeMatch.teams.A.score - activeMatch.teams.B.score)}`}
                          </strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2.5">
                        {SNOOKER_BALLS.map((ball) => {
                          const disabled =
                            (ball.key === 'red' && activeMatch.redsRemaining <= 0) ||
                            !activePlayer ||
                            Boolean(activeMatch.matchFinished);
                          return (
                            <button
                              key={ball.key}
                              type="button"
                              disabled={disabled}
                              onClick={() => handleSnookerPot(ball)}
                              className={`flex flex-col items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-club-border bg-club-card py-2.5 sm:py-3.5 px-1 sm:px-2 transition-all active:scale-90 hover:border-emerald-400/60 hover:bg-club-elevated disabled:opacity-35 disabled:pointer-events-none ${
                                ball.key === 'red' ? 'col-span-2 sm:col-span-1' : ''
                              }`}
                            >
                              <div
                                className="ball-sphere h-10 w-10 sm:h-14 sm:w-14 rounded-full flex items-center justify-center font-mono text-sm sm:text-lg font-extrabold border"
                                style={{
                                  backgroundColor: ball.bg,
                                  borderColor: ball.ring,
                                  color: ball.text,
                                }}
                              >
                                +{ball.value}
                              </div>
                              <div className="text-center leading-tight">
                                <div className="text-[11px] sm:text-xs font-bold text-slate-100">{ball.label}</div>
                                {ball.key === 'red' && (
                                  <div className="text-[10px] font-mono text-rose-300">
                                    {activeMatch.redsRemaining} left
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Foul Buttons (+4, +5, +6, +7) */}
                      <div className="pt-3 border-t border-club-border space-y-2">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-rose-400">
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                            <span>Foul → Credits {activeMatch.teams[opponentTeamKey].name} &amp; Switches Turn</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {FOUL_VALUES.map((pts) => (
                            <button
                              key={pts}
                              type="button"
                              disabled={!activePlayer || Boolean(activeMatch.matchFinished)}
                              onClick={() => handleSnookerFoul(pts)}
                              className="rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 sm:py-3 font-mono text-sm sm:text-base font-extrabold text-rose-200 hover:bg-rose-500/25 active:scale-95 transition-all disabled:opacity-35 disabled:pointer-events-none"
                            >
                              Foul +{pts}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Award Frame & Finish Match Controls */}
                      <div className="pt-3 border-t border-club-border space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={activeMatch.matchFinished}
                            onClick={() => handleAwardSnookerFrame('A')}
                            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20 transition-colors truncate disabled:opacity-40"
                          >
                            Award Frame: {activeMatch.teams.A.name}
                          </button>
                          <button
                            type="button"
                            disabled={activeMatch.matchFinished}
                            onClick={() => handleAwardSnookerFrame('B')}
                            className="rounded-xl border border-sky-500/40 bg-sky-500/10 py-2.5 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/20 transition-colors truncate disabled:opacity-40"
                          >
                            Award Frame: {activeMatch.teams.B.name}
                          </button>
                        </div>

                        {activeMatch.matchFinished ? (
                          <div className="rounded-xl border border-gold bg-gold/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <Crown className="h-5 w-5 text-gold shrink-0" />
                              <div className="min-w-0">
                                <div className="text-[10px] font-black uppercase tracking-widest text-gold">
                                  Match Official · +{MATCH_WIN_POINTS} Rank Pts
                                </div>
                                <div className="text-sm font-extrabold text-white truncate">
                                  {activeMatch.teams[activeMatch.matchWinner].name} Wins!
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={handleRematch}
                              className="rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-gold-bright transition-colors shrink-0"
                            >
                              Start Rematch
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleFinishMatch('A')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 py-2.5 px-3 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 transition-colors truncate"
                            >
                              <Trophy className="h-3.5 w-3.5 shrink-0 text-gold" />
                              <span className="truncate">Finish: {activeMatch.teams.A.name} (+{MATCH_WIN_POINTS})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFinishMatch('B')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/50 py-2.5 px-3 text-xs font-extrabold text-sky-200 hover:bg-sky-500/30 transition-colors truncate"
                            >
                              <Trophy className="h-3.5 w-3.5 shrink-0 text-gold" />
                              <span className="truncate">Finish: {activeMatch.teams.B.name} (+{MATCH_WIN_POINTS})</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                )}

                {/* =================== 8-BALL POOL MODE =================== */}
                {activeMatch.gameType === 'eightball' && (
                  <div className="space-y-4">
                    {/* Race-to-X Rack Progress Banner */}
                    <section className="rounded-2xl border border-club-border bg-club-surface p-4 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Trophy className="h-4 w-4 text-gold" />
                          <span className="font-display text-lg font-bold text-white">
                            Race to {activeMatch.raceTo} Racks
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 3, 5, 7].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => handleChangeMatchMeta({ raceTo: r })}
                              className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold transition-colors ${
                                activeMatch.raceTo === r
                                  ? 'bg-gold text-slate-950'
                                  : 'bg-club-card text-slate-400 hover:text-white'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        {(['A', 'B']).map((tKey) => {
                          const won = activeMatch.teams[tKey].framesWon;
                          return (
                            <div key={tKey} className="space-y-1.5">
                              <div className="flex justify-between text-xs font-semibold">
                                <span className={tKey === 'A' ? 'text-emerald-300' : 'text-sky-300'}>
                                  {activeMatch.teams[tKey].name}
                                </span>
                                <span className="font-mono text-slate-300">
                                  {won}/{activeMatch.raceTo}
                                </span>
                              </div>
                              <div className="flex gap-1.5">
                                {Array.from({ length: activeMatch.raceTo }).map((_, i) => (
                                  <div
                                    key={i}
                                    className={`h-2.5 flex-1 rounded-full transition-colors ${
                                      i < won
                                        ? tKey === 'A'
                                          ? 'bg-emerald-400'
                                          : 'bg-sky-400'
                                        : 'bg-slate-800'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Rack / Match Winner Banner */}
                    {activeMatch.rackWinner && (
                      <div className="rounded-2xl border border-gold bg-gold/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Crown className="h-7 w-7 text-gold shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-black uppercase tracking-widest text-gold">
                              {activeMatch.matchFinished
                                ? `Match Official · +${MATCH_WIN_POINTS} Rank Pts Awarded`
                                : matchRaceWinner
                                  ? 'Match Winner Ready!'
                                  : `Rack #${activeMatch.frameNumber} Winner`}
                            </div>
                            <div className="font-display text-2xl font-extrabold text-white truncate">
                              {activeMatch.teams[activeMatch.matchWinner || activeMatch.rackWinner].name}{' '}
                              <span className="text-sm font-medium text-amber-200">
                                ({activeMatch.rackWinReason === 'scratch' ? 'via 8-Ball Scratch' : 'via 8-Ball Win'})
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!activeMatch.matchFinished && (
                            <button
                              type="button"
                              onClick={() => handleFinishMatch(matchRaceWinner || activeMatch.rackWinner)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-emerald-400 active:scale-95 transition-all"
                            >
                              <Trophy className="h-4 w-4" />
                              Finish Match (+{MATCH_WIN_POINTS} pts)
                            </button>
                          )}
                          {activeMatch.matchFinished ? (
                            <button
                              type="button"
                              onClick={handleRematch}
                              className="rounded-xl bg-gold px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                            >
                              Start Rematch
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleNewFrame}
                              className="rounded-xl bg-gold px-4 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                            >
                              Start Rack #{activeMatch.frameNumber + 1}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Group Assignment Controls */}
                    <section className="rounded-2xl border border-club-border bg-club-surface p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Group Assignment
                        </span>
                        {activeMatch.groupAssignments.A && (
                          <button
                            type="button"
                            onClick={() => handleAssignGroup('A', null)}
                            className="text-xs font-semibold text-slate-400 hover:text-white shrink-0"
                          >
                            Reset Open Table
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAssignGroup(activeTeamKey, 'solids')}
                          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 sm:py-3 px-3 text-xs sm:text-sm font-bold transition-all active:scale-95 min-w-0 ${
                            activeMatch.groupAssignments[activeTeamKey] === 'solids'
                              ? 'border-gold bg-gold/20 text-gold'
                              : 'border-club-border bg-club-card text-slate-200 hover:border-emerald-400/50'
                          }`}
                        >
                          <span className="h-4 w-4 shrink-0 rounded-full bg-amber-500 border border-amber-200/70" />
                          <span className="truncate">{activeMatch.teams[activeTeamKey].name}: Solids (1–7)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAssignGroup(activeTeamKey, 'stripes')}
                          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 sm:py-3 px-3 text-xs sm:text-sm font-bold transition-all active:scale-95 min-w-0 ${
                            activeMatch.groupAssignments[activeTeamKey] === 'stripes'
                              ? 'border-gold bg-gold/20 text-gold'
                              : 'border-club-border bg-club-card text-slate-200 hover:border-sky-400/50'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                            style={{
                              background: 'linear-gradient(180deg, #fff 24%, #2563eb 24%, #2563eb 76%, #fff 76%)',
                            }}
                          />
                          <span className="truncate">{activeMatch.teams[activeTeamKey].name}: Stripes (9–15)</span>
                        </button>
                      </div>
                    </section>

                    {/* Visual Rack of Balls 1–15 */}
                    <section className="rounded-2xl border border-club-border bg-club-surface p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                      <div className="flex items-center justify-between flex-wrap gap-1.5 sm:gap-2">
                        <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                          Tap Ball to Pot (1–15)
                        </h2>
                        <span className="text-[11px] sm:text-xs font-mono text-slate-400">
                          {activeMatch.pottedBalls.length}/15 potted · Object = +1 pt · 8-Ball = +5 pts
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 sm:gap-3 justify-items-center">
                        {EIGHT_BALL_SET.map((ball) => {
                          const potted = activeMatch.pottedBalls.includes(ball.num);
                          return (
                            <button
                              key={ball.num}
                              type="button"
                              onClick={() => handlePoolBallTap(ball)}
                              disabled={potted || Boolean(activeMatch.rackWinner) || Boolean(activeMatch.matchFinished) || !activePlayer}
                              className="group flex flex-col items-center gap-1 rounded-xl p-1 sm:p-1.5 transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-45"
                              title={`Pot ${ball.name}`}
                            >
                              <PoolBallIcon ball={ball} potted={potted} />
                              <span className="text-[9px] sm:text-[10px] font-semibold text-slate-400 group-hover:text-white">
                                {ball.num === 8 ? '8-Ball' : ball.stripe ? 'Stripe' : 'Solid'}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* 8-Ball Win & 8-Ball Scratch Loss Buttons */}
                      <div className="pt-3 border-t border-club-border grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => handleEightBallWin(false)}
                          disabled={Boolean(activeMatch.rackWinner) || Boolean(activeMatch.matchFinished) || !activePlayer}
                          className="flex items-center justify-center gap-2 rounded-xl bg-felt-bright py-3.5 px-4 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-40 transition-all"
                        >
                          <Trophy className="h-4 w-4 text-gold" />
                          8-Ball Win (+5 pts · Rack Win)
                        </button>
                        <button
                          type="button"
                          onClick={handleEightBallScratchLoss}
                          disabled={Boolean(activeMatch.rackWinner) || Boolean(activeMatch.matchFinished) || !activePlayer}
                          className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 py-3.5 px-4 text-sm font-extrabold text-rose-200 hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-40 transition-all"
                        >
                          <AlertTriangle className="h-4 w-4" />
                          8-Ball Scratch Loss
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {/* Recent Shot Log */}
                <section className="rounded-2xl border border-club-border bg-club-surface p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-white">Recent Shot Log</h3>
                    <span className="font-mono text-[11px] text-slate-400">
                      {activeMatch.shotLog.length} events
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {activeMatch.shotLog.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2.5 rounded-lg border border-club-border/70 bg-[#0b1120]/70 px-3 py-2 text-xs"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
                            style={{ backgroundColor: item.color || '#64748b' }}
                          />
                          <div className="min-w-0 flex-1 leading-snug break-words">
                            {item.playerName && (
                              <span className="font-bold text-white mr-1.5">{item.playerName}</span>
                            )}
                            <span className="text-slate-300">{item.text}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.points && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                item.type === 'foul' || item.type === 'strike'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : item.type === 'win'
                                    ? 'bg-gold/20 text-gold'
                                    : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {item.points}
                            </span>
                          )}
                          <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
                            {formatTime(item.timestamp)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* ======================== TAB: RANKS (PUBLIC LEADERBOARD) ======================== */}
        {tab === 'ranks' && (
          <div className="space-y-4 sm:space-y-5">
            {/* Compact Season Banner (25th-to-24th automatic cycle) */}
            <section className="rounded-2xl border border-gold/35 bg-gradient-to-r from-amber-500/10 via-club-surface to-emerald-500/10 p-3.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-gold/15 text-gold">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold text-white leading-tight">
                      Season: {activeSeasonInfo.label}
                    </span>
                    <span className="rounded-full border border-white/15 bg-slate-900/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                      {seasonView === 'current'
                        ? `Resets in ${currentSeason.daysLeft} ${currentSeason.daysLeft === 1 ? 'day' : 'days'}`
                        : 'Archived'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {seasonView === 'current'
                      ? 'Auto-resets every 25th of the month. Past seasons stay archived.'
                      : `Viewing archived standings from ${previousSeason.label}.`}
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-xl border border-white/15 bg-[#0b1120]/75 p-1 self-start sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => setSeasonView('current')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all whitespace-nowrap ${
                    seasonView === 'current'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Current Season
                </button>
                <button
                  type="button"
                  onClick={() => setSeasonView('previous')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all whitespace-nowrap ${
                    seasonView === 'previous'
                      ? 'bg-gold text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Previous Season
                </button>
              </div>
            </section>

            <section className="felt-surface rounded-2xl border border-emerald-500/35 p-4 sm:p-6 shadow-felt">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">
                    Public Individual Rankings
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white flex items-center gap-2.5 flex-wrap">
                    <span>Club Leaderboard</span>
                    {cloudSyncLive && seasonView === 'current' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                        Live
                      </span>
                    )}
                  </h1>
                  <p className="mt-1 text-xs text-emerald-100/80">
                    Ranked by match wins (+{MATCH_WIN_POINTS} pts per official match win), win %, high break &amp; potted balls.
                  </p>
                </div>

                {/* Filter Tabs: Overall, Snooker, 8-Ball Pool */}
                <div className="inline-flex rounded-xl border border-white/15 bg-[#0b1120]/70 p-1 self-start">
                  {[
                    { id: 'overall', label: 'Overall' },
                    { id: 'snooker', label: 'Snooker' },
                    { id: 'eightball', label: '8-Ball Pool' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setRankFilter(f.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
                        rankFilter === f.id
                          ? 'bg-gold text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Top 3 Podium Cards (only crown players with > 0 pts) */}
            {rankedRows.some((r) => r.points > 0) && (
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {rankedRows
                  .filter((r) => r.points > 0)
                  .slice(0, 3)
                  .map((row) => {
                    const isFirst = row.rank === 1;
                    const medalColor =
                      row.rank === 1
                        ? 'border-gold/70 bg-gradient-to-b from-amber-500/20 to-club-surface shadow-gold'
                        : row.rank === 2
                          ? 'border-slate-400/50 bg-club-surface'
                          : 'border-amber-700/50 bg-club-surface';
                    return (
                      <div key={row.playerId} className={`rounded-2xl border p-4 ${medalColor} flex items-center gap-3`}>
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold ${
                            isFirst
                              ? 'bg-gold text-slate-950'
                              : row.rank === 2
                                ? 'bg-slate-300 text-slate-950'
                                : 'bg-amber-700 text-white'
                          }`}
                        >
                          {isFirst ? <Crown className="h-5 w-5" /> : `#${row.rank}`}
                        </div>
                        <PlayerAvatar
                          name={row.name}
                          photoURL={row.photoURL}
                          hue={profilesMap[row.playerId]?.avatarHue || pickHue(row.name)}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate font-bold text-white">{row.name}</span>
                            {row.clanTag && (
                              <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                                [{row.clanTag}]
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-slate-300">
                            <span className={isFirst ? 'text-gold font-bold' : 'text-emerald-300 font-bold'}>
                              {row.points} pts
                            </span>{' '}
                            · {row.wins}W/{row.matchesPlayed}M ({row.winRate}%)
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </section>
            )}

            {/* Full Leaderboard Table (Desktop/Tablet) + Stacked Cards (Mobile) */}
            <section className="rounded-2xl border border-club-border bg-club-surface overflow-hidden shadow-xl">
              {rankedRows.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Trophy className="mx-auto h-10 w-10 text-slate-600" />
                  <h2 className="font-display text-2xl font-bold text-white">
                    {seasonView === 'previous' ? 'No Archived Entries' : 'No Ranked Players Yet'}
                  </h2>
                  <p className="mx-auto max-w-sm text-sm text-slate-400">
                    {seasonView === 'previous'
                      ? `No ranked stats were recorded during ${previousSeason.label}.`
                      : `Finish a live match to earn +${MATCH_WIN_POINTS} rank pts for winning and appear on this season leaderboard.`}
                  </p>
                </div>
              ) : (
                <>
              {/* Mobile Cards (< 640px) */}
              <div className="sm:hidden divide-y divide-club-border/60">
                {rankedRows.map((row) => {
                  const isMe = currentUser && !currentUser.isGuest && currentUser.id === row.playerId;
                  return (
                    <div
                      key={row.playerId}
                      className={`p-3.5 space-y-2.5 ${
                        isMe ? 'bg-emerald-500/10' : row.rank === 1 ? 'bg-gold/[0.06]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                              row.rank === 1
                                ? 'bg-gold text-slate-950'
                                : row.rank === 2
                                  ? 'bg-slate-300/90 text-slate-950'
                                  : row.rank === 3
                                    ? 'bg-amber-700/90 text-white'
                                    : row.rank === null
                                      ? 'bg-slate-800/80 text-slate-500'
                                      : 'bg-club-elevated text-slate-300'
                            }`}
                          >
                            {row.displayRank}
                          </span>
                          <PlayerAvatar
                            name={row.name}
                            photoURL={row.photoURL}
                            hue={profilesMap[row.playerId]?.avatarHue || pickHue(row.name)}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-white flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{row.name}</span>
                              {row.clanTag && (
                                <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1 py-0.5 font-mono text-[9px] font-bold text-gold">
                                  [{row.clanTag}]
                                </span>
                              )}
                              {isMe && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  You
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono text-lg font-extrabold leading-none tabular-nums ${
                              row.rank === 1 ? 'text-gold' : 'text-white'
                            }`}
                          >
                            {row.points}
                          </div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            pts
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#0b1120]/65 px-2 py-1.5 text-center text-[11px]">
                        <div>
                          <div className="text-[9px] uppercase text-slate-400">W/M</div>
                          <div className="font-mono font-bold text-slate-200 tabular-nums">
                            {row.wins}/{row.matchesPlayed}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400">Win%</div>
                          <div className="font-mono font-bold text-gold tabular-nums">
                            {row.winRate}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400">Potted</div>
                          <div className="font-mono font-bold text-slate-200 tabular-nums">{row.ballsPotted}</div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400">
                            {rankFilter === 'eightball' ? 'Strikes' : 'HB'}
                          </div>
                          <div
                            className={`font-mono font-bold tabular-nums ${
                              rankFilter === 'eightball'
                                ? row.strikes >= 3
                                  ? 'text-rose-400'
                                  : row.strikes > 0
                                    ? 'text-amber-300'
                                    : 'text-slate-500'
                                : 'text-emerald-300'
                            }`}
                          >
                            {rankFilter === 'eightball' ? row.strikes : row.highestBreak}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Table (>= 640px) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[660px]">
                  <thead>
                    <tr className="border-b border-club-border bg-[#0b1120]/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 pl-4 pr-2 w-16">Rank</th>
                      <th className="py-3.5 px-3">Player</th>
                      <th className="py-3.5 px-3 text-right">Points</th>
                      <th className="py-3.5 px-3 text-right">W / M</th>
                      <th className="py-3.5 px-3 text-right">Win %</th>
                      <th className="py-3.5 px-3 text-right">Balls Potted</th>
                      <th className="py-3.5 px-3 text-right">High Break</th>
                      <th className="py-3.5 pl-3 pr-4 text-right">Strikes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-club-border/60">
                    {rankedRows.map((row) => {
                      const isMe = currentUser && !currentUser.isGuest && currentUser.id === row.playerId;
                      return (
                        <tr
                          key={row.playerId}
                          className={`transition-colors ${
                            isMe
                              ? 'bg-emerald-500/10'
                              : row.rank === 1
                                ? 'bg-gold/[0.06]'
                                : 'hover:bg-club-card/70'
                          }`}
                        >
                          <td className="py-3.5 pl-4 pr-2">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                                row.rank === 1
                                  ? 'bg-gold text-slate-950'
                                  : row.rank === 2
                                    ? 'bg-slate-300/90 text-slate-950'
                                    : row.rank === 3
                                      ? 'bg-amber-700/90 text-white'
                                      : row.rank === null
                                        ? 'bg-slate-800/80 text-slate-500'
                                        : 'bg-club-elevated text-slate-300'
                              }`}
                            >
                              {row.displayRank}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <PlayerAvatar
                                name={row.name}
                                photoURL={row.photoURL}
                                hue={profilesMap[row.playerId]?.avatarHue || pickHue(row.name)}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                                  <span className="truncate">{row.name}</span>
                                  {row.clanTag && (
                                    <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                                      [{row.clanTag}]
                                    </span>
                                  )}
                                  {isMe && (
                                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                      You
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className={`py-3.5 px-3 text-right font-mono text-base font-extrabold tabular-nums ${row.rank === 1 ? 'text-gold' : 'text-white'}`}>
                            {row.points}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-sm text-slate-200 tabular-nums">
                            {row.wins}/{row.matchesPlayed}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-sm font-bold text-gold tabular-nums">
                            {row.winRate}%
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-sm text-slate-300 tabular-nums">
                            {row.ballsPotted}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-sm text-emerald-300 tabular-nums">
                            {rankFilter === 'eightball' ? '—' : row.highestBreak}
                          </td>
                          <td className="py-3.5 pl-3 pr-4 text-right font-mono text-sm tabular-nums">
                            <span
                              className={
                                row.strikes >= 3
                                  ? 'font-bold text-rose-400'
                                  : row.strikes > 0
                                    ? 'text-amber-300'
                                    : 'text-slate-500'
                              }
                            >
                              {row.strikes}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
                </>
              )}

              {/* Footer Scoring Rules Disclaimer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-club-border bg-[#0b1120]/60 px-4 py-3 text-xs text-slate-400">
                <span>
                  Match-Win Ranking: +{MATCH_WIN_POINTS} pts per official match win · Pots &amp; breaks tracked live during play.
                </span>
                <span className="font-mono text-[11px] text-emerald-300/80">
                  Auto-resets monthly on the 25th
                </span>
              </div>
            </section>
          </div>
        )}

        {/* ======================== TAB: CLANS ======================== */}
        {tab === 'clans' && (
          <div className="space-y-4 sm:space-y-5">
            <section className="felt-surface rounded-2xl border border-emerald-500/35 p-4 sm:p-6 shadow-felt">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">
                    Squads &amp; Rivalry · {currentSeason.label}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white flex items-center gap-2.5 flex-wrap">
                    <span>Club Clans</span>
                    {cloudSyncLive && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                        Live
                      </span>
                    )}
                  </h1>
                  <p className="mt-1 text-xs text-emerald-100/80">
                    Create or join a clan to pool your current season stats on the live Clan Leaderboard.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0b1120]/70 px-3 py-2 font-mono text-xs font-bold text-slate-200 self-start">
                  <Shield className="h-4 w-4 text-gold" />
                  {clanRankedRows.length} {clanRankedRows.length === 1 ? 'Clan' : 'Clans'}
                </span>
              </div>
            </section>

            {/* User Clan Section */}
            {myClan ? (
              <section className="rounded-2xl border border-gold/45 bg-club-surface p-4 sm:p-6 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold/50 bg-gold/15 font-mono text-sm font-extrabold text-gold">
                      {myClan.tag}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                          My Clan
                        </span>
                        {myClan.ownerId === currentUser?.id && (
                          <span className="inline-flex items-center gap-1 rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                            <Crown className="h-3 w-3" /> Owner
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                        {myClan.name}{' '}
                        <span className="font-mono text-lg font-bold text-gold">[{myClan.tag}]</span>
                      </h2>
                      <p className="text-xs text-slate-400">
                        {myClan.memberIds.length} {myClan.memberIds.length === 1 ? 'member' : 'members'} · Owner: {myClan.ownerName}
                      </p>
                    </div>
                  </div>

                  {/* Invite Code + Copy */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 rounded-xl border border-club-border bg-[#0b1120] px-3 py-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Code
                      </span>
                      <span className="font-mono text-base sm:text-lg font-extrabold tracking-[0.18em] text-gold">
                        {myClan.code}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyClanCode(myClan.code)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gold/50 bg-gold/15 px-3.5 py-2.5 text-xs font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all"
                    >
                      {copiedClanCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copiedClanCode ? 'Copied!' : 'Copy Code'}
                    </button>
                  </div>
                </div>

                {/* Members chips + Leave/Disband */}
                <div className="pt-3 border-t border-club-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {myClan.memberIds.map((mid) => {
                      const memberProfile = profilesMap[mid];
                      const memberName =
                        memberProfile?.name ||
                        leaderboard[mid]?.name ||
                        (mid === currentUser?.id ? currentUser.name : 'Member');
                      const memberPhoto =
                        memberProfile?.photoURL ??
                        leaderboard[mid]?.photoURL ??
                        (mid === currentUser?.id ? currentUser?.photoURL : null);
                      return (
                        <span
                          key={mid}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-club-border bg-club-card pl-1.5 pr-2.5 py-1 text-xs font-semibold text-slate-200"
                        >
                          <PlayerAvatar
                            name={memberName}
                            photoURL={memberPhoto}
                            hue={memberProfile?.avatarHue || pickHue(memberName)}
                            size="xs"
                          />
                          {mid === myClan.ownerId && <Crown className="h-3 w-3 text-gold shrink-0" />}
                          <span className="truncate max-w-[140px]">{memberName}</span>
                        </span>
                      );
                    })}
                  </div>

                  {!confirmLeaveClan ? (
                    <button
                      type="button"
                      onClick={() => setConfirmLeaveClan(true)}
                      className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition-colors shrink-0"
                    >
                      {myClan.ownerId === currentUser.id && myClan.memberIds.length === 1 ? (
                        <>
                          <Trash2 className="h-3.5 w-3.5" />
                          Disband Clan
                        </>
                      ) : (
                        <>
                          <LogOut className="h-3.5 w-3.5" />
                          Leave Clan
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                      <span className="text-xs font-semibold text-amber-300">
                        {myClan.ownerId === currentUser.id && myClan.memberIds.length === 1
                          ? 'Disband clan?'
                          : 'Leave clan?'}
                      </span>
                      <button
                        type="button"
                        onClick={handleLeaveClan}
                        className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveClan(false)}
                        className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 min-w-0">
                {/* Create Clan Card */}
                <form
                  onSubmit={handleCreateClan}
                  className="min-w-0 rounded-2xl border border-club-border bg-club-surface p-4 sm:p-5 space-y-3.5 shadow-xl"
                >
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">Create Clan</h2>
                    <p className="text-xs text-slate-400">
                      Start a squad with a unique 6-character invite code.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Clan Name
                      </label>
                      <input
                        type="text"
                        maxLength={28}
                        value={clanNameInput}
                        onChange={(e) => setClanNameInput(e.target.value)}
                        placeholder="e.g. Cue Masters"
                        className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Tag (2–4 characters)
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={clanTagInput}
                        onChange={(e) =>
                          setClanTagInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))
                        }
                        placeholder="e.g. CM"
                        className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-widest text-gold placeholder:text-slate-500 focus:border-gold focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-felt-bright py-3 text-sm font-extrabold text-white hover:bg-emerald-500 active:scale-[0.99] transition-all"
                  >
                    <Plus className="h-4 w-4" />
                    Create Clan
                  </button>
                </form>

                {/* Join Clan Card */}
                <form
                  onSubmit={handleJoinClan}
                  className="min-w-0 rounded-2xl border border-club-border bg-club-surface p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl"
                >
                  <div className="space-y-3.5">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white">Join Clan</h2>
                      <p className="text-xs text-slate-400">
                        Enter a 6-character invite code from your clan owner.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Invite Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        size={6}
                        value={joinClanCodeInput}
                        onChange={(e) =>
                          setJoinClanCodeInput(
                            e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                          )
                        }
                        placeholder="XXXXXX"
                        className="w-full min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-3 text-center font-mono text-xl font-bold uppercase tracking-[0.25em] text-gold placeholder:text-slate-600 focus:border-gold focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gold py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-[0.99] transition-all"
                  >
                    <Shield className="h-4 w-4" />
                    Join Clan
                  </button>
                </form>
              </div>
            )}

            {/* Live Clan Leaderboard */}
            <section className="rounded-2xl border border-club-border bg-club-surface overflow-hidden shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-club-border bg-[#0b1120]/70 px-4 py-3">
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-gold" />
                  Clan Leaderboard ({currentSeason.label})
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  Summed current season stats
                </span>
              </div>

              {clanRankedRows.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Shield className="mx-auto h-9 w-9 text-slate-600" />
                  <p className="font-display text-xl font-bold text-white">No Clans Created Yet</p>
                  <p className="text-xs text-slate-400">
                    Be the first player to create a clan and compete on the live club board.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< 640px) */}
                  <div className="sm:hidden divide-y divide-club-border/60">
                    {clanRankedRows.map((clan) => {
                      const isMyClan = myClan?.id === clan.id;
                      return (
                        <div
                          key={clan.id}
                          className={`p-3.5 space-y-2.5 ${
                            isMyClan ? 'bg-emerald-500/10' : clan.rank === 1 ? 'bg-gold/[0.06]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                                  clan.rank === 1
                                    ? 'bg-gold text-slate-950'
                                    : clan.rank === 2
                                      ? 'bg-slate-300/90 text-slate-950'
                                      : clan.rank === 3
                                        ? 'bg-amber-700/90 text-white'
                                        : clan.rank === null
                                          ? 'bg-slate-800/80 text-slate-500'
                                          : 'bg-club-elevated text-slate-300'
                                }`}
                              >
                                {clan.displayRank}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-sm text-white flex items-center gap-1.5 flex-wrap">
                                  <span className="truncate">{clan.name}</span>
                                  <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                                    [{clan.tag}]
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {clan.memberCount} {clan.memberCount === 1 ? 'member' : 'members'}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`font-mono text-lg font-extrabold leading-none tabular-nums ${
                                  clan.rank === 1 ? 'text-gold' : 'text-white'
                                }`}
                              >
                                {clan.points}
                              </div>
                              <div className="text-[10px] font-semibold uppercase text-slate-400">pts</div>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0b1120]/65 px-2.5 py-1.5 text-center text-[11px]">
                            <div>
                              <div className="text-[10px] uppercase text-slate-400">Potted</div>
                              <div className="font-mono font-bold text-slate-200 tabular-nums">{clan.ballsPotted}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase text-slate-400">High Break</div>
                              <div className="font-mono font-bold text-emerald-300 tabular-nums">{clan.highestBreak}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase text-slate-400">Strikes</div>
                              <div className="font-mono font-bold text-amber-300 tabular-nums">{clan.strikes}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop / Tablet Table (>= 640px) */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[540px]">
                      <thead>
                        <tr className="border-b border-club-border bg-[#0b1120]/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <th className="py-3 pl-4 pr-2 w-16">Rank</th>
                          <th className="py-3 px-3">Clan</th>
                          <th className="py-3 px-3 text-right">Members</th>
                          <th className="py-3 px-3 text-right">Points</th>
                          <th className="py-3 px-3 text-right">Balls Potted</th>
                          <th className="py-3 px-3 text-right">High Break</th>
                          <th className="py-3 pl-3 pr-4 text-right">Strikes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-club-border/60">
                        {clanRankedRows.map((clan) => {
                          const isMyClan = myClan?.id === clan.id;
                          return (
                            <tr
                              key={clan.id}
                              className={`transition-colors ${
                                isMyClan
                                  ? 'bg-emerald-500/10'
                                  : clan.rank === 1
                                    ? 'bg-gold/[0.06]'
                                    : 'hover:bg-club-card/70'
                              }`}
                            >
                              <td className="py-3.5 pl-4 pr-2">
                                <span
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-extrabold ${
                                    clan.rank === 1
                                      ? 'bg-gold text-slate-950'
                                      : clan.rank === 2
                                        ? 'bg-slate-300/90 text-slate-950'
                                        : clan.rank === 3
                                          ? 'bg-amber-700/90 text-white'
                                          : clan.rank === null
                                            ? 'bg-slate-800/80 text-slate-500'
                                            : 'bg-club-elevated text-slate-300'
                                  }`}
                                >
                                  {clan.displayRank}
                                </span>
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white">{clan.name}</span>
                                  <span className="rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                                    [{clan.tag}]
                                  </span>
                                  {isMyClan && (
                                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                      Mine
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono text-sm text-slate-300 tabular-nums">
                                {clan.memberCount}
                              </td>
                              <td
                                className={`py-3.5 px-3 text-right font-mono text-base font-extrabold tabular-nums ${
                                  clan.rank === 1 ? 'text-gold' : 'text-white'
                                }`}
                              >
                                {clan.points}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono text-sm text-slate-300 tabular-nums">
                                {clan.ballsPotted}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono text-sm text-emerald-300 tabular-nums">
                                {clan.highestBreak}
                              </td>
                              <td className="py-3.5 pl-3 pr-4 text-right font-mono text-sm tabular-nums text-amber-300">
                                {clan.strikes}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (Mobile — 5 compact tabs fitting cleanly on 360px) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-club-border bg-[#0b1120]/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 px-0.5 text-[10px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 min-w-0 ${
                  active ? 'text-gold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className="h-[18px] w-[18px]" />
                  {item.dot && (
                    <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </div>
                <span className="truncate max-w-full">{item.label}</span>
                {active && <span className="absolute top-0 h-0.5 w-7 rounded-full bg-gold" />}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ======================== MODAL: PROFILE, STATS & SETTINGS ======================== */}
      {showProfileModal && currentUser && (() => {
        const userClanTag = myClan?.tag || playerClanMap[currentUser.id]?.clanTag || currentUser.clanTag || null;
        return (
        <div className="fixed inset-0 z-50 sm:flex sm:items-center sm:justify-center sm:bg-black/80 sm:p-4 sm:backdrop-blur-sm">
          <div className="fixed inset-0 h-[100dvh] w-full rounded-none flex flex-col bg-[#0b1120] sm:static sm:inset-auto sm:h-auto sm:max-h-[88vh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-club-border sm:bg-club-surface sm:shadow-2xl overflow-hidden min-w-0">
            {/* Pinned Header */}
            <div className="flex items-center justify-between gap-3 border-b border-club-border bg-[#0b1120]/95 sm:bg-[#0b1120]/70 px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 sm:py-3.5 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={currentUser.name}
                  photoURL={currentUser.photoURL}
                  hue={currentUser.avatarHue}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate font-display text-xl font-bold text-white leading-tight">
                      {currentUser.name}
                    </span>
                    {userClanTag && (
                      <span className="shrink-0 rounded border border-gold/45 bg-gold/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold leading-none">
                        [{userClanTag}]
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] font-medium text-emerald-400">
                    {firebaseUser?.email || currentUser.email || 'Verified Member'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Close profile modal"
                className="shrink-0 rounded-lg border border-club-border bg-club-surface sm:bg-transparent p-2 text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Pinned 4-Tab Bar (fits cleanly at 360px) */}
            <div className="grid grid-cols-4 gap-1 border-b border-club-border bg-[#0b1120] sm:bg-[#0b1120]/50 p-1.5 shrink-0">
              {[
                { id: 'edit', label: 'Edit', icon: User },
                { id: 'stats', label: 'Stats', icon: Trophy },
                { id: 'history', label: 'History', icon: History },
                { id: 'settings', label: 'Settings', icon: Sparkles },
              ].map((s) => {
                const Icon = s.icon;
                const active = profileSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setProfileSection(s.id)}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] sm:text-xs font-bold transition-all min-w-0 ${
                      active
                        ? 'bg-felt text-white ring-1 ring-emerald-400/40'
                        : 'text-slate-400 hover:bg-club-card hover:text-white'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-gold' : ''}`} />
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Content Area */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 pt-4 pb-8 sm:p-5 space-y-4 min-w-0">
              {/* -------- EDIT PROFILE -------- */}
              {profileSection === 'edit' && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  {/* Clickable Avatar + Live Profile Overview */}
                  <div className="flex items-center gap-3.5 sm:gap-4 rounded-xl border border-club-border bg-club-card p-3.5 sm:p-4 min-w-0">
                    <label
                      htmlFor="profile-avatar-upload"
                      className={`group relative shrink-0 rounded-full focus-within:ring-2 focus-within:ring-gold/70 ${
                        compressingPhoto ? 'pointer-events-none opacity-80' : 'cursor-pointer'
                      }`}
                      title="Tap to change profile photo"
                      aria-label="Change profile photo"
                    >
                      <input
                        id="profile-avatar-upload"
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        disabled={compressingPhoto}
                        onChange={handlePhotoFileChange}
                        className="sr-only"
                      />
                      <PlayerAvatar
                        name={editDisplayName || currentUser.name}
                        photoURL={editPhotoURL}
                        hue={currentUser.avatarHue}
                        size="xl"
                        className="ring-2 ring-emerald-500/35 group-hover:ring-gold/70 transition-all group-active:scale-95"
                      />
                      {compressingPhoto && (
                        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 backdrop-blur-[1px]">
                          <RefreshCw className="h-5 w-5 text-gold animate-spin" />
                        </span>
                      )}
                      <span
                        className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-club-card bg-felt-bright text-white shadow-md transition-transform group-hover:scale-105 group-hover:bg-emerald-500 group-active:scale-95"
                        aria-hidden="true"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </span>
                    </label>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                          {editDisplayName.trim() || currentUser.name}
                        </span>
                        {userClanTag && (
                          <span className="shrink-0 rounded border border-gold/45 bg-gold/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold leading-none">
                            [{userClanTag}]
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs font-medium text-emerald-300/90">
                        {editBio.trim() ||
                          (editPreferredMode === 'snooker'
                            ? 'Snooker'
                            : editPreferredMode === 'eightball'
                              ? '8-Ball Pool'
                              : 'Snooker • 8-Ball')}
                      </div>
                      <div className="font-mono text-[11px] font-semibold text-slate-300 tabular-nums truncate">
                        <span className="text-gold">{userSeasonStats.points} Pts</span>
                        <span className="text-slate-500"> • </span>
                        <span>
                          {userSeasonStats.wins} {userSeasonStats.wins === 1 ? 'Win' : 'Wins'}
                        </span>
                        <span className="text-slate-500"> • </span>
                        <span className="text-emerald-300">{userSeasonStats.winRate}% WR</span>
                      </div>
                    </div>
                  </div>

                  {/* Display Name */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        Display Name
                      </label>
                      <span className="font-mono text-[10px] text-slate-500">
                        {editDisplayName.trim().length}/20
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={20}
                      minLength={2}
                      required
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      placeholder="Your club display name"
                      className="w-full min-w-0 rounded-xl border border-club-border bg-club-surface sm:bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  {/* Short Bio / Club Title */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Bio / Club Title (optional)
                      </label>
                      <span className="font-mono text-[10px] text-slate-500">
                        {editBio.length}/48
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={48}
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      placeholder='e.g. "8-Ball Specialist" or "Century Hunter"'
                      className="w-full min-w-0 rounded-xl border border-club-border bg-club-surface sm:bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  {/* Preferred Game Mode */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Preferred Game Mode
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'snooker', label: 'Snooker' },
                        { id: 'eightball', label: '8-Ball' },
                        { id: 'both', label: 'Both' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setEditPreferredMode(m.id)}
                          className={`rounded-xl border py-2.5 text-xs font-bold transition-all ${
                            editPreferredMode === m.id
                              ? 'border-gold bg-gold/15 text-gold'
                              : 'border-club-border bg-club-card text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile || compressingPhoto}
                    className="w-full rounded-xl bg-gold py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-[0.99] transition-all shadow-lg disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving Profile...' : 'Save Profile Changes'}
                  </button>
                </form>
              )}

              {/* -------- READ-ONLY STATS -------- */}
              {profileSection === 'stats' && (() => {
                const stats = statsScope === 'career' ? userCareerStats : userSeasonStats;
                const losses = Math.max(0, stats.matches - stats.wins);
                return (
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-gold">
                          Verified Stats (Read-Only)
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Points (+{MATCH_WIN_POINTS}) are awarded only on official match wins.
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border border-club-border bg-club-surface sm:bg-[#0b1120] p-0.5">
                        {[
                          { id: 'season', label: 'Season' },
                          { id: 'career', label: 'Career' },
                        ].map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setStatsScope(sc.id)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                              statsScope === sc.id
                                ? 'bg-gold text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sc.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Row 1: Points & Matches */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-gold">Points</div>
                        <div className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums">
                          {stats.points}
                        </div>
                      </div>
                      <div className="rounded-xl border border-club-border bg-club-card p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Matches</div>
                        <div className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums">
                          {stats.matches}
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Wins, Losses & Win % */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-emerald-300">Wins</div>
                        <div className="mt-1 font-display text-2xl font-extrabold text-emerald-300 tabular-nums">
                          {stats.wins}
                        </div>
                      </div>
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-rose-300">Losses</div>
                        <div className="mt-1 font-display text-2xl font-extrabold text-rose-300 tabular-nums">
                          {losses}
                        </div>
                      </div>
                      <div className="rounded-xl border border-club-border bg-club-card p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Win %</div>
                        <div className="mt-1 font-display text-2xl font-extrabold text-gold tabular-nums">
                          {stats.winRate}%
                        </div>
                      </div>
                    </div>

                    {/* Row 3: Balls Potted, High Break & Strikes */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-club-border bg-club-card p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Balls Potted</div>
                        <div className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">
                          {stats.ballsPotted}
                        </div>
                      </div>
                      <div className="rounded-xl border border-club-border bg-club-card p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-400">High Break</div>
                        <div className="mt-1 font-mono text-lg font-extrabold text-emerald-300 tabular-nums">
                          {stats.highestBreak}
                        </div>
                      </div>
                      <div className="rounded-xl border border-club-border bg-club-card p-3 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Strikes</div>
                        <div
                          className={`mt-1 font-mono text-lg font-extrabold tabular-nums ${
                            stats.strikes >= 3
                              ? 'text-rose-400'
                              : stats.strikes > 0
                                ? 'text-amber-300'
                                : 'text-slate-400'
                          }`}
                        >
                          {stats.strikes}
                        </div>
                      </div>
                    </div>

                    {statsScope === 'season' && (
                      <div className="rounded-xl border border-club-border bg-club-surface sm:bg-[#0b1120]/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">Active Season</span>
                        <span className="font-mono font-bold text-emerald-300">
                          {currentSeason.label} ({currentSeason.daysLeft}d left)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* -------- READ-ONLY PLAY HISTORY TIMELINE -------- */}
              {profileSection === 'history' && (() => {
                const filteredHistory = matchHistory
                  .filter((m) => historyFilter === 'all' || m.gameType === historyFilter)
                  .slice(0, 20);
                return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-gold">
                      Play History (Last 20)
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">Immutable Record</span>
                  </div>

                  {/* Mode Filter Pills */}
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-club-border bg-club-surface sm:bg-[#0b1120] p-1">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'snooker', label: 'Snooker' },
                      { id: 'eightball', label: '8-Ball' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHistoryFilter(f.id)}
                        className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                          historyFilter === f.id
                            ? 'bg-gold text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {filteredHistory.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-club-border bg-club-surface/50 sm:bg-[#0b1120]/50 p-6 text-center space-y-2">
                      <History className="mx-auto h-8 w-8 text-slate-600" />
                      <div className="text-sm font-bold text-white">
                        {historyFilter === 'all'
                          ? 'No Completed Matches Yet'
                          : `No ${historyFilter === 'snooker' ? 'Snooker' : '8-Ball'} Matches Yet`}
                      </div>
                      <p className="text-xs text-slate-400 leading-snug">
                        {historyFilter === 'all'
                          ? <>Tap <strong className="text-slate-200">Finish Match</strong> at the end of a game to record the result and earn +{MATCH_WIN_POINTS} rank pts for winning.</>
                          : 'Switch to All or finish a match in this mode to see it listed here.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredHistory.map((m) => {
                        const inA = (m.participants?.A || []).some((p) => p.id === currentUser.id);
                        const myTeam = inA ? 'A' : 'B';
                        const oppTeam = inA ? 'B' : 'A';
                        const isWin = m.winnerTeam === myTeam;
                        const opponents = (m.participants?.[oppTeam] || [])
                          .map((p) => p.name)
                          .join(', ');
                        const myStats = m.playerStats?.[currentUser.id] || {};
                        const dateStr = m.completedAt
                          ? new Date(m.completedAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })
                          : '';
                        return (
                          <div
                            key={m.id}
                            className={`rounded-xl border p-3 space-y-2 ${
                              isWin
                                ? 'border-emerald-500/40 bg-emerald-500/[0.07]'
                                : 'border-rose-500/35 bg-rose-500/[0.05]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                                      isWin
                                        ? 'bg-emerald-500/25 text-emerald-300'
                                        : 'bg-rose-500/25 text-rose-300'
                                    }`}
                                  >
                                    {isWin ? 'WIN' : 'LOSS'}
                                  </span>
                                  <span className="text-xs font-bold text-white">
                                    {m.gameType === 'snooker' ? 'Snooker' : '8-Ball'} · {m.format}
                                  </span>
                                  {m.seasonLabel && (
                                    <span className="rounded border border-club-border bg-[#0b1120] px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                                      {m.seasonLabel}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-300 break-words">
                                  vs {opponents || m[`team${oppTeam}Name`] || 'Opponents'}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono text-sm font-extrabold text-white tabular-nums">
                                  {m.scoreA}–{m.scoreB}
                                </div>
                                <div className="text-[10px] text-slate-400">{dateStr}</div>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 pt-1.5 border-t border-white/5 flex-wrap">
                              <span>
                                {isWin ? `+${m.pointsAwarded || MATCH_WIN_POINTS} pts` : '+0 pts'}
                              </span>
                              <span>
                                {myStats.ballsPotted || 0} potted
                                {m.gameType === 'snooker' && myStats.highestBreak
                                  ? ` · HB ${myStats.highestBreak}`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })()}

              {/* -------- SETTINGS & ACCOUNT CONTROLS -------- */}
              {profileSection === 'settings' && (
                <div className="space-y-3.5">
                  {/* Haptics Toggle */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-club-border bg-club-card p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                        <Vibrate className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Haptic Feedback</div>
                        <div className="text-[11px] text-slate-400 leading-snug">
                          Subtle phone vibration on pots, fouls, and strikes.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(settings.hapticsEnabled)}
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }))
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        settings.hapticsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          settings.hapticsEnabled ? 'left-5' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Keep Screen Awake Toggle (Wake Lock API) */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-club-border bg-club-card p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-gold">
                        <Sun className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-white">Keep Screen Awake</span>
                          {settings.keepAwake && wakeLockActive && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-300">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 leading-snug">
                          Prevents your phone from sleeping beside the table.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(settings.keepAwake)}
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, keepAwake: !prev.keepAwake }))
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        settings.keepAwake ? 'bg-gold' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          settings.keepAwake ? 'left-5' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Linked Email Badge */}
                  <div className="rounded-xl border border-club-border bg-club-surface sm:bg-[#0b1120]/80 p-3.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Linked Account
                    </div>
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="truncate font-mono text-xs font-semibold text-white">
                        {firebaseUser?.email || currentUser.email || 'Verified account'}
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <Check className="h-3 w-3" /> Verified
                      </span>
                    </div>
                  </div>

                  {/* Sign Out */}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/10 py-3 text-sm font-bold text-rose-300 hover:bg-rose-500/20 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ======================== MODAL: LOBBY SLOT PICKER ======================== */}
      {editingSlot && activeMatch && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-club-border bg-club-surface p-5 sm:p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Assign Slot {editingSlot.team}
                  {editingSlot.index + 1}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeMatch.teams[editingSlot.team].name} — Add a ranked club player or an unranked table nickname.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg border border-club-border p-2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Add Unranked Nickname */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Add Table Nickname (Unranked)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guestSlotName}
                  onChange={(e) => setGuestSlotName(e.target.value)}
                  placeholder={`Player ${editingSlot.team}${editingSlot.index + 1}`}
                  className="flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAddGuestToSlot(editingSlot.team, editingSlot.index)}
                  className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Club Profiles List */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Club Players (Ranked)
              </div>
              {profiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-club-border bg-[#0b1120]/50 p-4 text-center text-xs text-slate-400">
                  No club players synced yet. Add a nickname above or invite friends to sign in.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAssignSlot(editingSlot.team, editingSlot.index, p)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-club-border bg-club-card px-3 py-2.5 text-left hover:border-emerald-500/60 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          name={p.name}
                          photoURL={profilesMap[p.id]?.photoURL ?? p.photoURL}
                          hue={p.avatarHue}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-white">{p.name}</div>
                          <div className="text-[10px] font-semibold text-emerald-400">
                            {p.bio || 'Club Ranked'}
                          </div>
                        </div>
                      </div>
                      <Plus className="h-4 w-4 text-emerald-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================== MODAL: MATCH COMPLETE (POST-MATCH REMATCH PROMPT) ======================== */}
      {showMatchComplete && activeMatch && activeMatch.matchFinished && activeMatch.matchWinner && (() => {
        const winnerKey = activeMatch.matchWinner;
        const winnerTeam = activeMatch.teams[winnerKey];
        const isSnooker = activeMatch.gameType === 'snooker';
        const scoreA = isSnooker ? activeMatch.teams.A.score : activeMatch.teams.A.framesWon;
        const scoreB = isSnooker ? activeMatch.teams.B.score : activeMatch.teams.B.framesWon;
        const scoreLabel = isSnooker ? 'Final Score' : 'Final Racks';
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm min-w-0 rounded-2xl border border-gold/55 bg-club-surface p-5 sm:p-6 shadow-2xl space-y-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gold/60 bg-gold/15 text-gold shadow-gold">
                <Crown className="h-8 w-8" />
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                  Match Complete
                </p>
                <h2 className="font-display text-3xl font-extrabold text-white leading-tight break-words">
                  {winnerTeam.name} Wins!
                </h2>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/15 px-3 py-1 font-mono text-xs font-extrabold text-gold">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>+{MATCH_WIN_POINTS} Rank Pts</span>
                </div>
              </div>

              {/* Final Scoreline */}
              <div className="rounded-xl border border-club-border bg-[#0b1120] p-4 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {scoreLabel} · {isSnooker ? 'Snooker' : '8-Ball Pool'} {activeMatch.format}
                </div>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1 text-left">
                    <div
                      className={`truncate text-xs font-bold ${
                        winnerKey === 'A' ? 'text-emerald-300' : 'text-slate-400'
                      }`}
                    >
                      {activeMatch.teams.A.name}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-2xl font-extrabold text-white tabular-nums px-2">
                    {scoreA} – {scoreB}
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <div
                      className={`truncate text-xs font-bold ${
                        winnerKey === 'B' ? 'text-sky-300' : 'text-slate-400'
                      }`}
                    >
                      {activeMatch.teams.B.name}
                    </div>
                  </div>
                </div>
                {isSnooker && (activeMatch.teams.A.framesWon > 0 || activeMatch.teams.B.framesWon > 0) && (
                  <div className="text-[11px] font-mono text-slate-400">
                    Frames: {activeMatch.teams.A.framesWon} – {activeMatch.teams.B.framesWon}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleRematch}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gold py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-[0.99] transition-all shadow-lg"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Request Rematch</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMatchComplete(false);
                    setTab('lobby');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-500/15 py-2.5 text-sm font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                >
                  <Users className="h-4 w-4" />
                  <span>Back to Lobby</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMatchComplete(false);
                    setActiveCode(null);
                    setTab('home');
                  }}
                  className="w-full rounded-xl border border-club-border bg-club-card py-2.5 text-sm font-bold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
                >
                  Close / Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* In-App Toast Notifications */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
