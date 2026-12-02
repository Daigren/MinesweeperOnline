/**
 * config.js — Game constants and shared configuration
 */

const COLS = 30;
const ROWS = 16;
const CELL = 32;                 // pixels per cell
const TOTAL_CELLS = COLS * ROWS; // 480
const BOMB_COUNT = 99;
const SAFE_CELLS = TOTAL_CELLS - BOMB_COUNT; // 381

const CANVAS_W = COLS * CELL;    // 960
const CANVAS_H = ROWS * CELL;    // 512

// Calm accessible player palette
const PLAYER_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed'];
const PLAYER_NAMES  = ['Host', 'Player 2', 'Player 3', 'Player 4'];

const MAX_PLAYERS = 4;

const DEFAULT_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
];

const TURN_STORAGE_KEY = 'msw_turn_config';

function getSavedTurnConfig() {
    try {
        const params = new URLSearchParams(window.location.search);
        const qTurn = params.get('turn');
        if (qTurn && qTurn.trim()) {
            return {
                urls: qTurn.trim(),
                username: (params.get('user') || '').trim(),
                credential: (params.get('pass') || '').trim(),
            };
        }
        const raw = localStorage.getItem(TURN_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.urls && String(parsed.urls).trim()) {
            return {
                urls: String(parsed.urls).trim(),
                username: String(parsed.username || '').trim(),
                credential: String(parsed.credential || '').trim(),
            };
        }
    } catch (e) {}
    return null;
}

function saveTurnConfig(urls, username, credential) {
    try {
        const trimmed = (urls || '').trim();
        if (!trimmed) {
            localStorage.removeItem(TURN_STORAGE_KEY);
            return;
        }
        localStorage.setItem(TURN_STORAGE_KEY, JSON.stringify({
            urls: trimmed,
            username: (username || '').trim(),
            credential: (credential || '').trim(),
        }));
    } catch (e) {}
}

function getPeerConfig() {
    const iceServers = DEFAULT_ICE_SERVERS.map(s => ({ ...s }));
    const turn = getSavedTurnConfig();
    if (turn) {
        const entry = { urls: turn.urls };
        if (turn.username) entry.username = turn.username;
        if (turn.credential) entry.credential = turn.credential;
        iceServers.push(entry);
    }
    return {
        host: '0.peerjs.com',
        port: 443,
        secure: true,
        path: '/',
        debug: 0,
        config: {
            iceServers,
            iceCandidatePoolSize: 4,
        }
    };
}

const PEER_CONFIG = getPeerConfig();

function initTurnSettingsUI() {
    const urlEl = document.getElementById('turn-url');
    const userEl = document.getElementById('turn-user');
    const passEl = document.getElementById('turn-pass');
    const saveBtn = document.getElementById('turn-save-btn');
    const clearBtn = document.getElementById('turn-clear-btn');
    if (!urlEl || !saveBtn || !clearBtn) return;

    const current = getSavedTurnConfig();
    if (current) {
        urlEl.value = current.urls || '';
        if (userEl) userEl.value = current.username || '';
        if (passEl) passEl.value = current.credential || '';
    }

    saveBtn.addEventListener('click', () => {
        saveTurnConfig(urlEl.value, userEl ? userEl.value : '', passEl ? passEl.value : '');
        window.location.reload();
    });

    clearBtn.addEventListener('click', () => {
        saveTurnConfig('', '', '');
        const cleanUrl = window.location.pathname;
        window.location.href = cleanUrl;
    });
}

const FieldType = Object.freeze({ None: 0, NoBomb: 1, Empty: 2, Number: 3, Bomb: 4 });

const ServerEvent = Object.freeze({
    GameState: 'gs',
    GameWon:   'gw',
    GameOver:  'go',
    NewGame:   'ng',
    Cursor:    'cu',
    Players:   'pl',
});

const ClientEvent = Object.freeze({
    Click:   'ck',
    Flag:    'fl',
    NewGame: 'ng',
    Cursor:  'cu',
});
