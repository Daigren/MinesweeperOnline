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

// PeerJS public cloud server
const PEER_CONFIG = {
    host: '0.peerjs.com',
    port: 443,
    secure: true,
    path: '/',
    debug: 0,
    config: {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:global.stun.twilio.com:3478' },
        ]
    }
};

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
