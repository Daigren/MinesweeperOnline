/**
 * renderer.js — Clean minimalist canvas drawing for Co-op Minesweeper
 */

/* ====================================================
   CANVAS SETUP
   ==================================================== */

const gameCanvas   = document.getElementById('game-canvas');
const cursorCanvas = document.getElementById('cursor-canvas');
const gCtx = gameCanvas.getContext('2d');
const cCtx = cursorCanvas.getContext('2d');

gameCanvas.width    = CANVAS_W;
gameCanvas.height   = CANVAS_H;
cursorCanvas.width  = CANVAS_W;
cursorCanvas.height = CANVAS_H;

/* ====================================================
   THEME PALETTE (MINIMALIST LIGHT)
   ==================================================== */

const COLORS = {
    gridBg:       '#e5e8f0',
    cellBorder:   '#d8dde8',
    cellUnrev:    '#dde2eb',
    cellUnrevTop: 'rgba(255, 255, 255, 0.72)',
    cellUnrevBot: 'rgba(15, 23, 42, 0.09)',
    cellRevealed: '#f8f9fc',
    cellRevAlt:   '#f3f5f9',
    bombBg:       '#fee2e2',
    bombBorder:   '#fca5a5',
    flagBg:       '#fef2f2',
    flagBorder:   '#fca5a5',

    num: [
        '',
        '#2563eb', // 1: Blue
        '#16a34a', // 2: Green
        '#dc2626', // 3: Red
        '#4f46e5', // 4: Indigo
        '#b45309', // 5: Amber
        '#0d9488', // 6: Teal
        '#334155', // 7: Slate
        '#64748b', // 8: Muted
    ],
};

/* ====================================================
   VECTOR GRAPHICS (MINES & FLAGS)
   ==================================================== */

function drawFlag(x, y) {
    gCtx.save();

    // Slender pole
    gCtx.strokeStyle = '#334155';
    gCtx.lineWidth = 1.8;
    gCtx.lineCap = 'round';
    gCtx.beginPath();
    gCtx.moveTo(x + 11, y + 7);
    gCtx.lineTo(x + 11, y + 24);
    gCtx.stroke();

    // Base stand
    gCtx.beginPath();
    gCtx.moveTo(x + 8, y + 24);
    gCtx.lineTo(x + 15, y + 24);
    gCtx.stroke();

    // Clean coral pennant
    gCtx.fillStyle = '#ef4444';
    gCtx.beginPath();
    gCtx.moveTo(x + 11, y + 7);
    gCtx.lineTo(x + 23, y + 12);
    gCtx.lineTo(x + 11, y + 17);
    gCtx.closePath();
    gCtx.fill();

    gCtx.restore();
}

function drawMine(x, y) {
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;

    gCtx.save();

    // 8 crisp pins
    gCtx.strokeStyle = '#1e293b';
    gCtx.lineWidth = 1.6;
    gCtx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        gCtx.beginPath();
        gCtx.moveTo(cx + Math.cos(angle) * 5.5, cy + Math.sin(angle) * 5.5);
        gCtx.lineTo(cx + Math.cos(angle) * 10, cy + Math.sin(angle) * 10);
        gCtx.stroke();
    }

    // Mine body
    gCtx.fillStyle = '#1e293b';
    gCtx.beginPath();
    gCtx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    gCtx.fill();

    // Soft highlight dot
    gCtx.fillStyle = '#f8fafc';
    gCtx.beginPath();
    gCtx.arc(cx - 2, cy - 2, 1.5, 0, Math.PI * 2);
    gCtx.fill();

    gCtx.restore();
}

/* ====================================================
   DRAW HELPERS
   ==================================================== */

function drawCell(r, c, fillColor) {
    const x = c * CELL, y = r * CELL;
    gCtx.fillStyle = fillColor;
    gCtx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
}

function drawNumber(r, c, number) {
    const x = c * CELL, y = r * CELL;
    const color = COLORS.num[number] || '#334155';

    gCtx.save();
    gCtx.fillStyle = color;
    gCtx.font = "700 16px 'Inter', -apple-system, sans-serif";
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'middle';
    gCtx.fillText(String(number), x + CELL / 2, y + CELL / 2 + 0.5);
    gCtx.restore();
}

/* ====================================================
   BOARD DRAWING
   ==================================================== */

function drawBackground() {
    gCtx.fillStyle = COLORS.gridBg;
    gCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    gCtx.strokeStyle = COLORS.cellBorder;
    gCtx.lineWidth = 1;
    gCtx.beginPath();
    for (let c = 0; c <= COLS; c++) {
        gCtx.moveTo(c * CELL + 0.5, 0);
        gCtx.lineTo(c * CELL + 0.5, CANVAS_H);
    }
    for (let r = 0; r <= ROWS; r++) {
        gCtx.moveTo(0, r * CELL + 0.5);
        gCtx.lineTo(CANVAS_W, r * CELL + 0.5);
    }
    gCtx.stroke();
}

function drawField(field) {
    const { row: r, col: c, revealed, flag, type, number } = field;
    const x = c * CELL, y = r * CELL;

    gCtx.fillStyle = COLORS.gridBg;
    gCtx.fillRect(x, y, CELL, CELL);
    gCtx.strokeStyle = COLORS.cellBorder;
    gCtx.lineWidth = 1;
    gCtx.strokeRect(x + 0.5, y + 0.5, CELL, CELL);

    if (flag) {
        drawCell(r, c, COLORS.flagBg);
        gCtx.strokeStyle = COLORS.flagBorder;
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        drawFlag(x, y);
    } else if (!revealed) {
        drawCell(r, c, COLORS.cellUnrev);

        // Soft top-left highlight
        gCtx.fillStyle = COLORS.cellUnrevTop;
        gCtx.fillRect(x + 1, y + 1, CELL - 2, 1.5);
        gCtx.fillRect(x + 1, y + 1, 1.5, CELL - 2);

        // Soft bottom-right bevel
        gCtx.fillStyle = COLORS.cellUnrevBot;
        gCtx.fillRect(x + 1, y + CELL - 2.5, CELL - 2, 1.5);
        gCtx.fillRect(x + CELL - 2.5, y + 1, 1.5, CELL - 2);
    } else if (type === FieldType.Bomb) {
        drawCell(r, c, COLORS.bombBg);
        gCtx.strokeStyle = COLORS.bombBorder;
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        drawMine(x, y);
    } else if (type === FieldType.Number) {
        drawCell(r, c, (r + c) % 2 === 0 ? COLORS.cellRevealed : COLORS.cellRevAlt);
        drawNumber(r, c, number);
    } else {
        drawCell(r, c, (r + c) % 2 === 0 ? COLORS.cellRevealed : COLORS.cellRevAlt);
    }
}

function redrawAll() {
    drawBackground();
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            drawField(matrix[r][c]);
        }
    }
}

function drawFields(fields) {
    fields.forEach(f => drawField(f));
}

/* ====================================================
   CURSOR LAYER (CLEAN MULTIPLAYER CURSORS)
   ==================================================== */

const cursors = {};

function drawAllCursors() {
    cCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    Object.entries(cursors).forEach(([idx, cur]) => {
        if (cur == null) return;
        const color = PLAYER_COLORS[idx] || '#2563eb';
        const name  = PLAYER_NAMES[idx] || `Player ${Number(idx) + 1}`;

        const cellX = cur.col * CELL;
        const cellY = cur.row * CELL;

        // Subtle cell highlight & border
        cCtx.fillStyle = color + '14';
        cCtx.fillRect(cellX + 1, cellY + 1, CELL - 2, CELL - 2);
        cCtx.strokeStyle = color + '99';
        cCtx.lineWidth = 1.5;
        cCtx.strokeRect(cellX + 1.5, cellY + 1.5, CELL - 3, CELL - 3);

        // Clean cursor dot
        const px = cur.px, py = cur.py;
        cCtx.save();
        cCtx.fillStyle = color;
        cCtx.strokeStyle = '#ffffff';
        cCtx.lineWidth = 1.5;
        cCtx.beginPath();
        cCtx.arc(px, py, 3.5, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.stroke();
        cCtx.restore();

        // Compact rounded pill label
        cCtx.font = "600 11px 'Inter', -apple-system, sans-serif";
        const tagW = cCtx.measureText(name).width + 12;
        const tagH = 18;
        const tagX = Math.max(2, Math.min(px + 9, CANVAS_W - tagW - 2));
        const tagY = Math.max(2, Math.min(py + 8, CANVAS_H - tagH - 2));

        cCtx.save();
        cCtx.fillStyle = color;
        cCtx.beginPath();
        if (cCtx.roundRect) {
            cCtx.roundRect(tagX, tagY, tagW, tagH, 5);
        } else {
            cCtx.rect(tagX, tagY, tagW, tagH);
        }
        cCtx.fill();

        cCtx.fillStyle = '#ffffff';
        cCtx.textAlign = 'left';
        cCtx.textBaseline = 'middle';
        cCtx.fillText(name, tagX + 6, tagY + tagH / 2 + 0.5);
        cCtx.restore();
    });
}

function setCursor(playerIdx, px, py) {
    const col = Math.max(0, Math.min(COLS - 1, Math.floor(px / CELL)));
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor(py / CELL)));
    cursors[playerIdx] = { px, py, row, col };
    drawAllCursors();
}

function removeCursor(playerIdx) {
    delete cursors[playerIdx];
    drawAllCursors();
}

function getCanvasPos(e) {
    const rect = cursorCanvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
        px: (e.clientX - rect.left) * scaleX,
        py: (e.clientY - rect.top)  * scaleY,
    };
}

initMatrix();
redrawAll();
