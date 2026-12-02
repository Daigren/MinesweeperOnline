/**
 * game.js — Core minesweeper game logic (field management, win/lose detection)
 * Shared between host and client.
 */

/* ============================================================
   FIELD / MATRIX
   ============================================================ */

/** @type {Array<Array<{row,col,type,number,revealed,flag}>>} */
let matrix = [];

function initMatrix() {
    matrix = [];
    for (let r = 0; r < ROWS; r++) {
        matrix[r] = [];
        for (let c = 0; c < COLS; c++) {
            matrix[r][c] = { row: r, col: c, type: FieldType.None, number: 0, revealed: false, flag: false };
        }
    }
}

function getField(px, py) {
    const c = Math.max(0, Math.min(COLS - 1, Math.floor(px / CELL)));
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor(py / CELL)));
    return matrix[r][c];
}

function getSurrounding(field) {
    const { row: r, col: c } = field;
    const result = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) result.push(matrix[nr][nc]);
        }
    }
    return result;
}

/* ============================================================
   GAME STATE (HOST ONLY — clients receive updates)
   ============================================================ */

let flagsLeft = BOMB_COUNT;
let elapsedTime = 0;
let timerHandle = null;
let gameStarted = false;
let revealedCount = 0;

function resetGameState() {
    flagsLeft = BOMB_COUNT;
    elapsedTime = 0;
    gameStarted = false;
    revealedCount = 0;
    stopTimer();
    initMatrix();
}

function startTimer(onTick) {
    stopTimer();
    timerHandle = setInterval(() => {
        if (elapsedTime < 999) {
            elapsedTime++;
            if (onTick) onTick(elapsedTime);
        }
    }, 1000);
}

function stopTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
}

/* ---- Bomb placement ---- */
function markSafe(startField) {
    startField.type = FieldType.NoBomb;
    getSurrounding(startField).forEach(f => { f.type = FieldType.NoBomb; });
}

function placeBombs() {
    let placed = 0;
    while (placed < BOMB_COUNT) {
        const r = Math.floor(Math.random() * ROWS);
        const c = Math.floor(Math.random() * COLS);
        const f = matrix[r][c];
        if (f.type !== FieldType.Bomb && f.type !== FieldType.NoBomb) {
            f.type = FieldType.Bomb;
            placed++;
        }
    }
}

function assignNumbers() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const f = matrix[r][c];
            if (f.type === FieldType.Bomb) continue;
            const bombs = getSurrounding(f).filter(n => n.type === FieldType.Bomb).length;
            f.type = bombs > 0 ? FieldType.Number : FieldType.Empty;
            f.number = bombs;
        }
    }
}

/* ---- Reveal (flood fill) ---- */
function revealField(field, result = []) {
    if (field.revealed || field.flag) return result;
    field.revealed = true;
    result.push(field);
    if (field.type === FieldType.Empty) {
        getSurrounding(field).forEach(n => revealField(n, result));
    }
    return result;
}

function getAllBombs() {
    const bombs = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const f = matrix[r][c];
            if (f.type === FieldType.Bomb && !f.revealed) {
                f.revealed = true;
                bombs.push(f);
            }
        }
    }
    return bombs;
}

/* ---- Serialize/deserialize for network ---- */
function serializeFields(fields) {
    return fields.map(f => ({
        r: f.row, c: f.col, t: f.type, n: f.number, rv: f.revealed, fl: f.flag
    }));
}

function applyFields(data) {
    const changed = [];
    data.forEach(d => {
        const f = matrix[d.r][d.c];
        f.type = d.t; f.number = d.n; f.revealed = d.rv; f.flag = d.fl;
        changed.push(f);
    });
    return changed;
}

/* ============================================================
   SHARED UI HELPERS
   ============================================================ */

const $overlay      = () => document.getElementById('overlay');
const $resultPanel  = () => document.getElementById('result-panel');
const $setupPanel   = () => document.getElementById('setup-panel');
const $flagsDisplay = () => document.getElementById('flags-display');
const $timerDisplay = () => document.getElementById('timer-display');
const $gameUI       = () => document.getElementById('game-ui');

function showGameUI() {
    const ov = $overlay();
    if (ov) ov.style.display = 'none';
    const rp = $resultPanel();
    if (rp) rp.style.display = 'none';
    document.querySelector('.canvas-wrapper')?.classList.remove('win-glow', 'shake');
    const ui = $gameUI();
    if (ui) ui.style.display = 'flex';
}

function showResultScreen(won, timeSeconds) {
    const ov = $overlay();
    if (ov) ov.style.display = 'flex';
    const sp = $setupPanel();
    if (sp) sp.style.display = 'none';
    const jp = document.getElementById('join-panel');
    if (jp) jp.style.display = 'none';
    const rp = $resultPanel();
    if (rp) rp.style.display = 'block';

    const icon  = document.getElementById('result-icon');
    const title = document.getElementById('result-title');
    const sub   = document.getElementById('result-subtitle');

    if (icon) icon.style.display = 'none';

    if (won) {
        if (title) {
            title.textContent = 'MISSION ACCOMPLISHED';
            title.style.color = '#fcee0a';
        }
        if (sub) sub.textContent = `All hazards cleared in ${timeSeconds} seconds.`;
        document.querySelector('.canvas-wrapper')?.classList.add('win-glow');
    } else {
        if (title) {
            title.textContent = 'FLATLINED';
            title.style.color = '#ff003c';
        }
        if (sub) sub.textContent = `Detonation triggered after ${timeSeconds} seconds.`;
        document.querySelector('.canvas-wrapper')?.classList.add('shake');
        setTimeout(() => document.querySelector('.canvas-wrapper')?.classList.remove('shake'), 500);
    }
}

function updateFlagsDisplay(n) {
    const el = $flagsDisplay();
    if (el) el.textContent = n;
}

function updateTimerDisplay(s) {
    const el = $timerDisplay();
    if (el) el.textContent = String(s).padStart(3, '0');
}

function updatePlayerIndicators(players) {
    const el = document.getElementById('player-indicators');
    if (!el) return;
    el.innerHTML = '';
    players.forEach((p) => {
        const colorIdx = (p && p.idx !== undefined) ? p.idx : 0;
        const color = PLAYER_COLORS[colorIdx] || PLAYER_COLORS[0];
        const dot = document.createElement('div');
        dot.className = 'player-dot';
        dot.style.background = color;
        dot.style.color = color;
        dot.style.boxShadow = `0 0 8px ${color}`;
        el.appendChild(dot);
    });
}
