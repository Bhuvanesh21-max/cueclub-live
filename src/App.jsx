import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Flame,
  Home as HomeIcon,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  User,
  UserPlus,
  Users,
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
  setDoc,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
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
 * STORAGE LAYER (localStorage adapter — synced with Firebase Firestore)
 * ============================================================================ */

const STORAGE_KEYS = {
  currentUser: 'cueclub_live_user_v2',
  profiles: 'cueclub_live_profiles_v2',
  activeMatch: 'cueclub_live_match_v2',
  rooms: 'cueclub_live_rooms_v2',
  leaderboard: 'cueclub_live_leaderboard_v2',
  clans: 'cueclub_live_clans_v2',
};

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
};

async function syncRoomToCloud(code, matchData) {
  if (!code || !matchData) return;
  try {
    await setDoc(doc(db, 'rooms', code), matchData, { merge: true });
  } catch (err) {
    console.error('Failed to sync room to Firestore:', err);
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

function triggerHaptic(pattern) {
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
    clanId: player.clanId || null,
    clanTag: player.clanTag || null,
    snooker: { points: 0, ballsPotted: 0, highestBreak: 0, strikes: 0 },
    eightball: { points: 0, ballsPotted: 0, strikes: 0 },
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
    history: [], // Stack of { matchSnapshot, leaderboardEntryBefore, playerId }
  };
}

function getMatchSnapshot(match) {
  const { history, ...rest } = match;
  return cloneObj(rest);
}

/* ============================================================================
 * REUSABLE UI COMPONENTS
 * ============================================================================ */

function Avatar({ name, hue = 'emerald', isGuest = false, size = 'md' }) {
  const dims =
    size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-12 w-12 text-base' : 'h-10 w-10 text-sm';
  const colorClass = isGuest ? AVATAR_STYLES.slate : AVATAR_STYLES[hue] || AVATAR_STYLES.emerald;
  return (
    <div
      className={`${dims} ${colorClass} shrink-0 rounded-full border font-bold tracking-tight flex items-center justify-center select-none`}
    >
      {getInitials(name)}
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

  // UI form state
  const [loginName, setLoginName] = useState('');
  const [guestLoginName, setGuestLoginName] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);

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
          clanId: data.clanId || null,
          clanTag: data.clanTag || null,
          snooker: {
            points: data.snooker?.points || 0,
            ballsPotted: data.snooker?.ballsPotted || 0,
            highestBreak: data.snooker?.highestBreak || 0,
            strikes: data.snooker?.strikes || 0,
          },
          eightball: {
            points: data.eightball?.points || 0,
            ballsPotted: data.eightball?.ballsPotted || 0,
            strikes: data.eightball?.strikes || 0,
          },
        };
      }
    });
    return nextBoard;
  }, []);

  // Real-time Firestore listener: current season leaderboard (auto-resets on the 25th)
  useEffect(() => {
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
  }, [currentSeason.seasonId, mapSeasonSnapshot]);

  // Real-time Firestore listener: previous archived season (only while viewing Previous Season)
  useEffect(() => {
    if (seasonView !== 'previous') return undefined;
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
  }, [seasonView, previousSeason.seasonId, mapSeasonSnapshot]);

  // Real-time Firestore listener: player-created clans
  useEffect(() => {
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
  }, []);

  // Auto-join room when app loads with ?room=XXXX in URL
  const autoJoinedRoomRef = useRef(false);
  useEffect(() => {
    if (autoJoinedRoomRef.current) return;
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
        setTab(found.status === 'live' ? 'play' : 'lobby');
        showToast(`Joined Room ${code}`, 'success');
      } else {
        showToast(`Room ${code} not found`, 'error');
      }
    })();
  }, [showToast]);

  // Real-time Firestore listener: active room (only apply if cloud updatedAt is newer)
  useEffect(() => {
    if (!activeCode) return undefined;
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
  }, [activeCode]);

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
    },
    [activeCode, rooms, leaderboard, currentSeason.seasonId]
  );

  // Ensure a ranked player exists in the leaderboard dictionary
  const ensureLeaderboardPlayer = useCallback(
    (board, player) => {
      if (!player || player.isGuest) return board;
      const liveClan = playerClanMap[player.id];
      const resolvedClanId = liveClan?.clanId ?? player.clanId ?? null;
      const resolvedClanTag = liveClan?.clanTag ?? player.clanTag ?? null;
      if (board[player.id]) {
        const cur = board[player.id];
        if (
          cur.name !== player.name ||
          (resolvedClanId && cur.clanId !== resolvedClanId) ||
          (resolvedClanTag && cur.clanTag !== resolvedClanTag)
        ) {
          return {
            ...board,
            [player.id]: {
              ...cur,
              name: player.name,
              clanId: resolvedClanId || cur.clanId || null,
              clanTag: resolvedClanTag || cur.clanTag || null,
            },
          };
        }
        return board;
      }
      return {
        ...board,
        [player.id]: emptyLeaderboardEntry({
          ...player,
          clanId: resolvedClanId,
          clanTag: resolvedClanTag,
        }),
      };
    },
    [playerClanMap]
  );

  // Ensure a ranked player document exists in the current season without overwriting existing stats
  const ensurePlayerInCloud = useCallback(
    async (player) => {
      if (!player || player.isGuest) return;
      const cloudEntry = await fetchPlayerStatsFromCloud(currentSeason.seasonId, player.id);
      if (cloudEntry) {
        const merged = {
          ...cloudEntry,
          playerId: player.id,
          name: player.name,
          clanId: player.clanId ?? cloudEntry.clanId ?? null,
          clanTag: player.clanTag ?? cloudEntry.clanTag ?? null,
        };
        setLeaderboard((prev) => ({ ...prev, [player.id]: merged }));
        if (
          cloudEntry.name !== player.name ||
          merged.clanId !== (cloudEntry.clanId ?? null) ||
          merged.clanTag !== (cloudEntry.clanTag ?? null)
        ) {
          syncPlayerStatsToCloud(currentSeason.seasonId, merged);
        }
      } else {
        const created = emptyLeaderboardEntry(player);
        setLeaderboard((prev) => (prev[player.id] ? prev : { ...prev, [player.id]: created }));
        await syncPlayerStatsToCloud(currentSeason.seasonId, created);
      }
    },
    [currentSeason.seasonId]
  );

  // Keep local profiles + per-player Firestore season doc synced for a Google user
  const syncGoogleUserProfile = useCallback(
    async (firebaseUser) => {
      const existingLocal = profiles.find((p) => p.id === firebaseUser.uid);
      const googleUser = {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || firebaseUser.email,
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL || null,
        isGuest: false,
        avatarHue: pickHue(firebaseUser.displayName || 'Player'),
        clanId: existingLocal?.clanId || null,
        clanTag: existingLocal?.clanTag || null,
      };

      setCurrentUser((prev) => ({
        ...googleUser,
        clanId: prev?.id === googleUser.id ? prev.clanId || googleUser.clanId : googleUser.clanId,
        clanTag: prev?.id === googleUser.id ? prev.clanTag || googleUser.clanTag : googleUser.clanTag,
      }));
      setProfiles((prev) => {
        const idx = prev.findIndex((p) => p.id === googleUser.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...googleUser };
          return updated;
        }
        return [...prev, googleUser];
      });

      setLeaderboard((prev) => ensureLeaderboardPlayer(prev, googleUser));
      await ensurePlayerInCloud(googleUser);

      return googleUser;
    },
    [profiles, ensureLeaderboardPlayer, ensurePlayerInCloud]
  );

  // Firebase Google Auth persistence across page refreshes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        syncGoogleUserProfile(firebaseUser);
      }
    });
    return () => unsubscribe();
  }, [syncGoogleUserProfile]);

  /* -------------------- AUTH ACTIONS -------------------- */

  const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const googleUser = await syncGoogleUserProfile(result.user);
      setShowAuthModal(false);
      showToast(`Signed in with Google as ${googleUser.name}`, 'success');
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        showToast('Google sign-in cancelled', 'info');
      } else if (err?.code === 'auth/popup-blocked') {
        showToast('Pop-up blocked — allow pop-ups and try again', 'warning');
      } else {
        console.error('Google sign-in error:', err);
        showToast(err?.message || 'Google sign-in failed', 'error');
      }
    }
  };

  const handleSignInByName = (e) => {
    e.preventDefault();
    const cleaned = loginName.trim();
    if (!cleaned) {
      showToast('Enter your name to sign in', 'warning');
      return;
    }
    const existing = profiles.find((p) => p.name.toLowerCase() === cleaned.toLowerCase());
    if (existing) {
      setCurrentUser(existing);
      setLeaderboard((prev) => ensureLeaderboardPlayer(prev, existing));
      ensurePlayerInCloud(existing);
      setLoginName('');
      setShowAuthModal(false);
      showToast(`Welcome back, ${existing.name}`, 'success');
      return;
    }
    const id = `prof-${slugifyName(cleaned) || Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const newProfile = { id, name: cleaned, isGuest: false, avatarHue: pickHue(cleaned) };
    setProfiles((prev) => [...prev, newProfile]);
    setLeaderboard((prev) => ensureLeaderboardPlayer(prev, newProfile));
    ensurePlayerInCloud(newProfile);
    setCurrentUser(newProfile);
    setLoginName('');
    setShowAuthModal(false);
    showToast(`Signed in as ${newProfile.name} (Ranked)`, 'success');
  };

  const handleQuickSelectProfile = (profile) => {
    setCurrentUser(profile);
    setLeaderboard((prev) => ensureLeaderboardPlayer(prev, profile));
    ensurePlayerInCloud(profile);
    setShowAuthModal(false);
    showToast(`Signed in as ${profile.name}`, 'success');
  };

  const handleContinueAsGuest = () => {
    const nick = guestLoginName.trim() || `Guest ${Math.floor(10 + Math.random() * 89)}`;
    const guest = {
      id: `guest-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: nick,
      isGuest: true,
      avatarHue: 'slate',
    };
    setCurrentUser(guest);
    setGuestLoginName('');
    setShowAuthModal(false);
    showToast(`Continuing as ${guest.name} (Unranked)`, 'info');
  };

  const handleSignOut = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Firebase sign-out error:', err);
    }
    setCurrentUser(null);
    setShowAuthModal(false);
    setTab('home');
    showToast('Signed out of club profile', 'info');
  };

  /* -------------------- MATCH CREATION & QUICK JOIN -------------------- */

  const handleCreateMatch = () => {
    const host =
      currentUser || {
        id: `guest-${Date.now()}`,
        name: 'Guest Host',
        isGuest: true,
        avatarHue: 'slate',
      };
    if (!currentUser) setCurrentUser(host);
    const code = generateRoomCode(rooms);
    const match = createEmptyMatch({
      code,
      gameType: newGameType,
      format: newFormat,
      raceTo: newRaceTo,
      host,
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
    setTab(found.status === 'live' ? 'play' : 'lobby');
    showToast(`Joined Room ${cleaned}`, 'success');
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
      next.teams[teamKey].players[slotIndex] = {
        id: player.id,
        name: player.name,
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

  const handleAddGuestToSlot = (teamKey, slotIndex) => {
    const nick = guestSlotName.trim() || `Guest ${teamKey}${slotIndex + 1}`;
    handleAssignSlot(teamKey, slotIndex, {
      id: `guest-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      name: nick,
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
                isGuest: false,
                avatarHue: candidate.avatarHue || pickHue(candidate.name),
              };
              nextBoard = ensureLeaderboardPlayer(nextBoard, candidate);
              cursor += 1;
            } else {
              next.teams[teamKey].players[i] = {
                id: `guest-auto-${teamKey}${i + 1}-${Date.now()}`,
                name: `Guest ${teamKey}${i + 1}`,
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

  const pushUndo = (match, matchBefore, playerId = null, boardBefore = null) => {
    const record = {
      matchSnapshot: matchBefore,
      playerId,
      leaderboardEntryBefore: playerId && boardBefore ? cloneObj(boardBefore[playerId] || null) : null,
    };
    match.history = [...(match.history || []).slice(-49), record];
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

  // SNOOKER: Pot Ball (+1 to +7)
  const handleSnookerPot = (ball) => {
    commitMatchUpdate((match, board) => {
      if (ball.key === 'red' && match.redsRemaining <= 0) {
        showToast('No reds remaining on the table', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot) return null;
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
        entry.snooker.points += ball.value;
        entry.snooker.ballsPotted += 1;
        if (next.currentBreak > entry.snooker.highestBreak) {
          entry.snooker.highestBreak = next.currentBreak;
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
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot) return null;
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

  // 8-BALL: Win Rack (+5 leaderboard pts)
  const handleEightBallWin = (viaBallTap = false) => {
    commitMatchUpdate((match, board) => {
      if (match.rackWinner) {
        showToast('Rack already finished — tap Next Rack', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot) return null;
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
        nextBoard[trackedId].eightball.points += 5;
        nextBoard[trackedId].eightball.ballsPotted += 1;
      } else {
        pushUndo(next, before);
      }

      pushLog(next, {
        type: 'win',
        text: `${viaBallTap ? 'Potted 8-Ball!' : '8-Ball Win!'} ${next.teams[slot.team].name} takes Rack #${next.frameNumber}`,
        playerName: shooter?.name || slot.label,
        team: slot.team,
        points: '+5',
        color: '#eab308',
      });

      triggerHaptic(20);
      triggerScorePulse(slot.team);
      showToast(`8-Ball Rack Win! ${next.teams[slot.team].name} (+5 pts)`, 'success');
      return { nextMatch: next, nextLeaderboard: nextBoard };
    });
  };

  // 8-BALL: Scratch Loss (opponent wins rack, no +5 bonus)
  const handleEightBallScratchLoss = () => {
    commitMatchUpdate((match) => {
      if (match.rackWinner) {
        showToast('Rack already finished — tap Next Rack', 'warning');
        return null;
      }
      const order = buildTurnOrder(match);
      const slot = order[match.turnIndex % order.length];
      if (!slot) return null;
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

  // 8-BALL: Tap ball 1–15
  const handlePoolBallTap = (ball) => {
    if (!activeMatch) return;
    if (activeMatch.rackWinner) {
      showToast('Rack finished — tap Next Rack to continue', 'warning');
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
      if (!slot) return null;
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
        nextBoard[trackedId].eightball.points += 1;
        nextBoard[trackedId].eightball.ballsPotted += 1;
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
      showToast(`Ball #${ball.num} potted by ${shooter?.name || slot.label} (+1 pt)`, 'success');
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
      } else if (attributedPlayer && !attributedPlayer.isGuest && delta < 0) {
        nextBoard = ensureLeaderboardPlayer(nextBoard, attributedPlayer);
        trackedId = attributedPlayer.id;
        pushUndo(next, before, trackedId, board);
        nextBoard[trackedId][modeKey].strikes = Math.max(
          0,
          nextBoard[trackedId][modeKey].strikes + delta
        );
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
      if (last.playerId) {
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
        if (rankFilter === 'snooker') {
          return {
            playerId: entry.playerId,
            name: entry.name,
            clanTag: resolvedTag,
            points: entry.snooker?.points || 0,
            ballsPotted: entry.snooker?.ballsPotted || 0,
            highestBreak: entry.snooker?.highestBreak || 0,
            strikes: entry.snooker?.strikes || 0,
          };
        }
        if (rankFilter === 'eightball') {
          return {
            playerId: entry.playerId,
            name: entry.name,
            clanTag: resolvedTag,
            points: entry.eightball?.points || 0,
            ballsPotted: entry.eightball?.ballsPotted || 0,
            highestBreak: 0,
            strikes: entry.eightball?.strikes || 0,
          };
        }
        return {
          playerId: entry.playerId,
          name: entry.name,
          clanTag: resolvedTag,
          points: (entry.snooker?.points || 0) + (entry.eightball?.points || 0),
          ballsPotted: (entry.snooker?.ballsPotted || 0) + (entry.eightball?.ballsPotted || 0),
          highestBreak: entry.snooker?.highestBreak || 0,
          strikes: (entry.snooker?.strikes || 0) + (entry.eightball?.strikes || 0),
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
        return { ...row, rank: null, displayRank: '—', isTied: false };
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
      return { ...row, rank: numericRank, displayRank: numericRank, isTied: Boolean(sameAsPrev) };
    });
  }, [activeLeaderboard, rankFilter, seasonView, playerClanMap]);

  const currentUserRank = useMemo(() => {
    if (!currentUser || currentUser.isGuest) return null;
    const entries = Object.values(leaderboard || {});
    const sorted = entries
      .map((entry) => ({
        playerId: entry.playerId,
        name: entry.name,
        points: (entry.snooker?.points || 0) + (entry.eightball?.points || 0),
        ballsPotted: (entry.snooker?.ballsPotted || 0) + (entry.eightball?.ballsPotted || 0),
        highestBreak: entry.snooker?.highestBreak || 0,
        strikes: (entry.snooker?.strikes || 0) + (entry.eightball?.strikes || 0),
      }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.ballsPotted - a.ballsPotted ||
          b.highestBreak - a.highestBreak ||
          a.strikes - b.strikes ||
          a.name.localeCompare(b.name)
      );
    const idx = sorted.findIndex((r) => r.playerId === currentUser.id);
    if (idx === -1) return null;
    const row = sorted[idx];
    return { ...row, rank: row.points > 0 ? idx + 1 : null };
  }, [leaderboard, currentUser]);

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
  const recentRooms = useMemo(
    () =>
      Object.values(rooms)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, 4),
    [rooms]
  );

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
   * RENDER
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

            {currentUser ? (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="flex items-center gap-2 rounded-xl border border-club-border bg-club-surface px-2.5 py-1.5 hover:border-emerald-500/50 transition-colors"
              >
                <Avatar name={currentUser.name} hue={currentUser.avatarHue} isGuest={currentUser.isGuest} size="sm" />
                <div className="hidden sm:block text-left leading-tight max-w-[120px]">
                  <div className="truncate text-xs font-bold text-white">{currentUser.name}</div>
                  <div className={`text-[10px] font-semibold ${currentUser.isGuest ? 'text-slate-400' : 'text-emerald-400'}`}>
                    {currentUser.isGuest ? 'Guest · Unranked' : 'Club Ranked'}
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="flex items-center gap-1.5 rounded-xl bg-felt-bright px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
              >
                <User className="h-3.5 w-3.5" />
                Sign In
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

                {/* Signed-in Status or Sign In CTA */}
                <div className="w-full md:w-auto rounded-xl border border-white/15 bg-[#0b1120]/70 p-3.5 sm:p-4 backdrop-blur-sm md:min-w-[260px]">
                  {currentUser ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={currentUser.name}
                          hue={currentUser.avatarHue}
                          isGuest={currentUser.isGuest}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-white">{currentUser.name}</div>
                          <div
                            className={`text-xs font-semibold truncate ${
                              currentUser.isGuest ? 'text-slate-400' : 'text-emerald-400'
                            }`}
                          >
                            {currentUser.isGuest
                              ? 'Guest · Unranked session'
                              : currentUserRank && currentUserRank.rank !== null
                                ? `Rank #${currentUserRank.rank} · ${currentUserRank.points} pts`
                                : currentUserRank
                                  ? `— · ${currentUserRank.points} pts`
                                  : 'Ranked Club Member'}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAuthModal(true)}
                          className="flex-1 rounded-lg border border-slate-600/80 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                        >
                          Switch Profile
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="rounded-lg border border-slate-600/80 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300 transition-colors"
                          title="Sign out"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-gold">Player Sign-In</div>
                      <p className="text-xs text-slate-300">
                        Sign in to rank on the Public Leaderboard, or continue as Guest.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="w-full rounded-xl bg-gold px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-gold-bright transition-colors"
                      >
                        Sign In / Pick Profile
                      </button>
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

            {/* Inline Login Card (when signed out and saved profiles exist) */}
            {!currentUser && profiles.length > 0 && (
              <section className="rounded-2xl border border-club-border bg-club-surface p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Quick Club Sign-In</h2>
                    <p className="text-xs text-slate-400">
                      Pick a club profile to track your points &amp; highest break on the Public Leaderboard.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {profiles.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickSelectProfile(p)}
                      className="flex flex-col items-center gap-2 rounded-xl border border-club-border bg-club-card p-3 hover:border-emerald-500/60 transition-all active:scale-95"
                    >
                      <Avatar name={p.name} hue={p.avatarHue} />
                      <span className="truncate w-full text-center text-xs font-semibold text-slate-200">
                        {p.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ======================== TAB: LOBBY ======================== */}
        {tab === 'lobby' && (
          <div className="space-y-5">
            {!activeMatch ? (
              <div className="rounded-2xl border border-dashed border-club-border bg-club-surface p-10 text-center space-y-4">
                <Users className="mx-auto h-10 w-10 text-slate-500" />
                <h2 className="font-display text-2xl font-bold text-white">No Active Table Selected</h2>
                <p className="mx-auto max-w-md text-sm text-slate-400">
                  Create a new Snooker or 8-Ball Pool match or enter a 4-digit Room Code in Quick Join.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('home')}
                  className="inline-flex items-center gap-2 rounded-xl bg-felt-bright px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
                >
                  Go to Home
                </button>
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
                          {team.players.map((player, idx) => (
                            <div
                              key={`${teamKey}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-xl border border-club-border bg-club-card p-2.5 sm:p-3 min-w-0"
                            >
                              {player ? (
                                <>
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold ${badgeBg}`}>
                                      {teamKey}
                                      {idx + 1}
                                    </span>
                                    <Avatar
                                      name={player.name}
                                      hue={player.avatarHue}
                                      isGuest={player.isGuest}
                                      size="sm"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-sm font-bold text-white">{player.name}</div>
                                      <div
                                        className={`truncate text-[10px] sm:text-[11px] font-semibold ${
                                          player.isGuest ? 'text-slate-400' : 'text-emerald-400'
                                        }`}
                                      >
                                        {player.isGuest ? 'Guest · Unranked' : 'Club Ranked'}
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
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>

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
              <div className="rounded-2xl border border-dashed border-club-border bg-club-surface p-10 text-center space-y-4">
                <Play className="mx-auto h-10 w-10 text-slate-500" />
                <h2 className="font-display text-2xl font-bold text-white">No Live Match Running</h2>
                <p className="mx-auto max-w-md text-sm text-slate-400">
                  Start a Snooker or 8-Ball Pool table from Home, fill your slots in the Lobby, and tap Start Live Match.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('home')}
                  className="inline-flex items-center gap-2 rounded-xl bg-felt-bright px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
                >
                  Create a Match
                </button>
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

                  {/* Gold "On Strike" Turn Rotation Banner */}
                  <div className="animate-strike-pulse rounded-xl border border-gold/65 bg-gradient-to-r from-amber-500/20 via-gold/15 to-amber-500/10 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <Avatar
                        name={activePlayer?.name || activeTurnSlot?.label || '?'}
                        hue={activePlayer?.avatarHue || 'amber'}
                        isGuest={activePlayer?.isGuest}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-[0.16em] sm:tracking-[0.2em] text-gold">
                            On Strike · {activeTurnSlot?.label}
                          </span>
                          {activePlayer?.isGuest ? (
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
                          {activePlayer?.name || activeTurnSlot?.label || 'Assign player in Lobby'}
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
                          const disabled = ball.key === 'red' && activeMatch.redsRemaining <= 0;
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
                              onClick={() => handleSnookerFoul(pts)}
                              className="rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 sm:py-3 font-mono text-sm sm:text-base font-extrabold text-rose-200 hover:bg-rose-500/25 active:scale-95 transition-all"
                            >
                              Foul +{pts}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Award Frame Quick Controls */}
                      <div className="pt-3 border-t border-club-border grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAwardSnookerFrame('A')}
                          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20 transition-colors truncate"
                        >
                          Award Frame: {activeMatch.teams.A.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAwardSnookerFrame('B')}
                          className="rounded-xl border border-sky-500/40 bg-sky-500/10 py-2.5 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/20 transition-colors truncate"
                        >
                          Award Frame: {activeMatch.teams.B.name}
                        </button>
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
                        <div className="flex items-center gap-3">
                          <Crown className="h-7 w-7 text-gold shrink-0" />
                          <div>
                            <div className="text-xs font-black uppercase tracking-widest text-gold">
                              {matchRaceWinner ? 'Match Winner!' : `Rack #${activeMatch.frameNumber} Winner`}
                            </div>
                            <div className="font-display text-2xl font-extrabold text-white">
                              {activeMatch.teams[activeMatch.rackWinner].name}{' '}
                              <span className="text-sm font-medium text-amber-200">
                                ({activeMatch.rackWinReason === 'scratch' ? 'via 8-Ball Scratch' : 'via 8-Ball Win'})
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleNewFrame}
                          className="rounded-xl bg-gold px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                        >
                          Start Rack #{activeMatch.frameNumber + 1}
                        </button>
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
                              disabled={potted || Boolean(activeMatch.rackWinner)}
                              className="group flex flex-col items-center gap-1 rounded-xl p-1 sm:p-1.5 transition-transform active:scale-90 disabled:cursor-not-allowed"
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
                          disabled={Boolean(activeMatch.rackWinner)}
                          className="flex items-center justify-center gap-2 rounded-xl bg-felt-bright py-3.5 px-4 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-40 transition-all"
                        >
                          <Trophy className="h-4 w-4 text-gold" />
                          8-Ball Win (+5 pts · Rack Win)
                        </button>
                        <button
                          type="button"
                          onClick={handleEightBallScratchLoss}
                          disabled={Boolean(activeMatch.rackWinner)}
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
                    Every legal pot updates your ranking live. Guest players remain unranked.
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
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-2xl font-extrabold ${
                            isFirst
                              ? 'bg-gold text-slate-950'
                              : row.rank === 2
                                ? 'bg-slate-300 text-slate-950'
                                : 'bg-amber-700 text-white'
                          }`}
                        >
                          {isFirst ? <Crown className="h-6 w-6" /> : `#${row.rank}`}
                        </div>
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
                            · {row.ballsPotted} potted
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
                      : 'Sign in with a player name and pot balls in a live match to appear on this season leaderboard. Guests stay unranked.'}
                  </p>
                  {seasonView === 'current' && (
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-felt-bright px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
                    >
                      <User className="h-4 w-4" />
                      Sign In / Add Player
                    </button>
                  )}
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
                          <Avatar name={row.name} hue={pickHue(row.name)} size="sm" />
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
                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0b1120]/65 px-2.5 py-1.5 text-center text-[11px]">
                        <div>
                          <div className="text-[10px] uppercase text-slate-400">Potted</div>
                          <div className="font-mono font-bold text-slate-200 tabular-nums">{row.ballsPotted}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-slate-400">High Break</div>
                          <div className="font-mono font-bold text-emerald-300 tabular-nums">
                            {rankFilter === 'eightball' ? '—' : row.highestBreak}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-slate-400">Strikes</div>
                          <div
                            className={`font-mono font-bold tabular-nums ${
                              row.strikes >= 3 ? 'text-rose-400' : row.strikes > 0 ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {row.strikes}
                          </div>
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
                    <tr className="border-b border-club-border bg-[#0b1120]/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 pl-4 pr-2 w-16">Rank</th>
                      <th className="py-3.5 px-3">Player</th>
                      <th className="py-3.5 px-3 text-right">Points</th>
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
                              <Avatar name={row.name} hue={pickHue(row.name)} size="sm" />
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
                  Snooker: exact ball value (+1 to +7) &amp; highest break · 8-Ball: +1 object ball, +5 8-ball win.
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
            {!currentUser || currentUser.isGuest ? (
              <section className="rounded-2xl border border-club-border bg-club-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-bold text-white">Sign In to Join a Clan</h2>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Guest players can browse the Clan Leaderboard below. Sign in with Google or a ranked profile to create or join a clan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-gold-bright active:scale-95 transition-all"
                >
                  <User className="h-4 w-4" />
                  Sign In
                </button>
              </section>
            ) : myClan ? (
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
                        {myClan.ownerId === currentUser.id && (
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
                      const memberName =
                        leaderboard[mid]?.name ||
                        profiles.find((p) => p.id === mid)?.name ||
                        (mid === currentUser.id ? currentUser.name : 'Member');
                      return (
                        <span
                          key={mid}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-club-border bg-club-card px-2.5 py-1 text-xs font-semibold text-slate-200"
                        >
                          {mid === myClan.ownerId && <Crown className="h-3 w-3 text-gold" />}
                          <span>{memberName}</span>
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

      {/* ======================== MODAL: PLAYER SIGN-IN ======================== */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-club-border bg-club-surface p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Player Sign-In</h2>
                <p className="text-xs text-slate-400">
                  Profiles &amp; rankings sync live with Firebase Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="rounded-lg border border-club-border p-2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Continue with Google */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-club-border bg-club-card px-4 py-2.5 text-sm font-bold text-white hover:border-gold/60 hover:bg-club-elevated active:scale-[0.99] transition-all"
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
                <span>or</span>
                <span className="h-px flex-1 bg-club-border" />
              </div>
            </div>

            {/* Sign in by name */}
            <form onSubmit={handleSignInByName} className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Sign In / Create Ranked Profile
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="Enter your name"
                  className="flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-felt-bright px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 transition-colors"
                >
                  Go
                </button>
              </div>
            </form>

            {/* Quick-Select Club Profiles */}
            {profiles.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Quick-Select Club Profiles
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickSelectProfile(p)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                        currentUser?.id === p.id
                          ? 'border-gold bg-gold/10'
                          : 'border-club-border bg-club-card hover:border-emerald-500/50'
                      }`}
                    >
                      <Avatar name={p.name} hue={p.avatarHue} size="sm" />
                      <span className="truncate text-xs font-bold text-white">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Continue as Guest */}
            <div className="pt-3 border-t border-club-border space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Continue as Guest (Unranked)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guestLoginName}
                  onChange={(e) => setGuestLoginName(e.target.value)}
                  placeholder="Optional nickname"
                  className="flex-1 min-w-0 rounded-xl border border-club-border bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  Guest
                </button>
              </div>
            </div>

            {currentUser && (
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out ({currentUser.name})
              </button>
            )}
          </div>
        </div>
      )}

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
                  {activeMatch.teams[editingSlot.team].name} — Add a ranked player or unranked guest.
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

            {/* Add Guest Nickname */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Add Guest Player (Unranked)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guestSlotName}
                  onChange={(e) => setGuestSlotName(e.target.value)}
                  placeholder={`Guest ${editingSlot.team}${editingSlot.index + 1}`}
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
                  No saved club players yet. Add a guest above, or sign in with a player name first to create a ranked player.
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
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} hue={p.avatarHue} size="sm" />
                        <div>
                          <div className="text-sm font-bold text-white">{p.name}</div>
                          <div className="text-[10px] font-semibold text-emerald-400">Club Ranked</div>
                        </div>
                      </div>
                      <Plus className="h-4 w-4 text-emerald-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* In-App Toast Notifications */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
