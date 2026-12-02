/**
 * renderer.js — Canvas drawing for Cyberpunk Minesweeper
 * Uses crisp vector rendering for tiles, mines, flags, and targeting reticles.
 * Zero emojis / stickers — 100% clean vector HUD graphics.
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
   THEME PALETTE (CYBERPUNK.NET)
   ==================================================== */

const COLORS = {
    gridBg:       '#050608',
    cellBorder:   '#181a22',
    cellUnrev:    '#12131a',
    cellUnrevTop: 'rgba(255, 255, 255, 0.12)',
    cellRevealed: '#08080c',
    cellRevAlt:   '#0b0c10',
    bombBg:       '#25040a',
    bombBorder:   '#ff003c',
    flagBg:       '#1f1d04',
    flagBorder:   '#fcee0a',

    // Cyberpunk Number Palette
    num: [
        '',
        '#00f0ff', // 1: Cyan
        '#fcee0a', // 2: Yellow
        '#ff003c', // 3: Red
        '#9d4edd', // 4: Purple
        '#ff7b00', // 5: Orange
        '#00e676', // 6: Green
        '#f72585', // 7: Pink
        '#ffffff', // 8: White
    ],
};

/* ====================================================
   VECTOR GRAPHICS (MINES & FLAGS)
   ==================================================== */

/**
 * Draws a clean vector tactical flag in Cyberpunk Yellow
 */
function drawFlag(x, y) {
    gCtx.save();
    gCtx.shadowColor = '#fcee0a';
    gCtx.shadowBlur = 6;

    // Staff
    gCtx.strokeStyle = '#fcee0a';
    gCtx.lineWidth = 2;
    gCtx.beginPath();
    gCtx.moveTo(x + 11, y + 7);
    gCtx.lineTo(x + 11, y + 25);
    gCtx.stroke();

    // Base stand
    gCtx.lineWidth = 2;
    gCtx.beginPath();
    gCtx.moveTo(x + 7, y + 25);
    gCtx.lineTo(x + 16, y + 25);
    gCtx.stroke();

    // Triangle pennant
    gCtx.fillStyle = '#fcee0a';
    gCtx.beginPath();
    gCtx.moveTo(x + 11, y + 7);
    gCtx.lineTo(x + 23, y + 12);
    gCtx.lineTo(x + 11, y + 17);
    gCtx.closePath();
    gCtx.fill();

    gCtx.restore();
}

/**
 * Draws a clean vector proximity mine in Cyberpunk Red
 */
function drawMine(x, y) {
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;

    gCtx.save();
    gCtx.shadowColor = '#ff003c';
    gCtx.shadowBlur = 8;

    // 8 spikes / detonator pins
    gCtx.strokeStyle = '#ff003c';
    gCtx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const x1 = cx + Math.cos(angle) * 6;
        const y1 = cy + Math.sin(angle) * 6;
        const x2 = cx + Math.cos(angle) * 11;
        const y2 = cy + Math.sin(angle) * 11;
        gCtx.beginPath();
        gCtx.moveTo(x1, y1);
        gCtx.lineTo(x2, y2);
        gCtx.stroke();
    }

    // Outer mine ring
    gCtx.fillStyle = '#ff003c';
    gCtx.beginPath();
    gCtx.arc(cx, cy, 7, 0, Math.PI * 2);
    gCtx.fill();

    // Inner dark core
    gCtx.fillStyle = '#100205';
    gCtx.beginPath();
    gCtx.arc(cx, cy, 4, 0, Math.PI * 2);
    gCtx.fill();

    // Center active LED
    gCtx.fillStyle = '#ffffff';
    gCtx.beginPath();
    gCtx.arc(cx, cy, 1.5, 0, Math.PI * 2);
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
    const color = COLORS.num[number] || '#ffffff';

    gCtx.save();
    gCtx.fillStyle = color;
    gCtx.shadowColor = color;
    gCtx.shadowBlur = 4;
    gCtx.font = "900 17px 'Barlow Condensed', 'Rajdhani', sans-serif";
    gCtx.textAlign = 'center';
    gCtx.textBaseline = 'middle';
    gCtx.fillText(String(number), x + CELL / 2, y + CELL / 2 + 1);
    gCtx.restore();
}

/* ====================================================
   BOARD DRAWING
   ==================================================== */

function drawBackground() {
    gCtx.fillStyle = COLORS.gridBg;
    gCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle grid lines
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
        // Flagged cell
        drawCell(r, c, COLORS.flagBg);
        gCtx.strokeStyle = COLORS.flagBorder;
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        drawFlag(x, y);
    } else if (!revealed) {
        // Unrevealed plate
        drawCell(r, c, COLORS.cellUnrev);

        // Top-left highlight
        gCtx.fillStyle = COLORS.cellUnrevTop;
        gCtx.fillRect(x + 1, y + 1, CELL - 2, 1);
        gCtx.fillRect(x + 1, y + 1, 1, CELL - 2);

        // Bottom-right shadow
        gCtx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        gCtx.fillRect(x + 1, y + CELL - 2, CELL - 2, 1);
        gCtx.fillRect(x + CELL - 2, y + 1, 1, CELL - 2);

        // Corner cut detail (bottom right)
        gCtx.fillStyle = 'rgba(252, 238, 10, 0.2)';
        gCtx.fillRect(x + CELL - 3, y + CELL - 3, 2, 2);
    } else if (type === FieldType.Bomb) {
        // Detonated bomb
        drawCell(r, c, COLORS.bombBg);
        gCtx.strokeStyle = COLORS.bombBorder;
        gCtx.lineWidth = 1.5;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        drawMine(x, y);
    } else if (type === FieldType.Number) {
        // Revealed number
        drawCell(r, c, (r + c) % 2 === 0 ? COLORS.cellRevealed : COLORS.cellRevAlt);
        gCtx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        drawNumber(r, c, number);
    } else {
        // Empty revealed cell
        drawCell(r, c, (r + c) % 2 === 0 ? COLORS.cellRevealed : COLORS.cellRevAlt);
        gCtx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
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
   CURSOR LAYER (TACTICAL HUD RETICLE)
   ==================================================== */

const cursors = {};

function drawAllCursors() {
    cCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    Object.entries(cursors).forEach(([idx, cur]) => {
        if (cur == null) return;
        const color = PLAYER_COLORS[idx] || '#fcee0a';
        const name  = PLAYER_NAMES[idx] || `PLAYER ${Number(idx) + 1}`;

        const cellX = cur.col * CELL;
        const cellY = cur.row * CELL;

        // Targeted cell highlight
        cCtx.fillStyle = color + '15';
        cCtx.fillRect(cellX + 1, cellY + 1, CELL - 2, CELL - 2);

        // Corner brackets [ ]
        cCtx.strokeStyle = color;
        cCtx.lineWidth = 1.5;
        const b = 5;

        cCtx.beginPath();
        // Top-left
        cCtx.moveTo(cellX + 1, cellY + 1 + b);
        cCtx.lineTo(cellX + 1, cellY + 1);
        cCtx.lineTo(cellX + 1 + b, cellY + 1);
        // Top-right
        cCtx.moveTo(cellX + CELL - 1 - b, cellY + 1);
        cCtx.lineTo(cellX + CELL - 1, cellY + 1);
        cCtx.lineTo(cellX + CELL - 1, cellY + 1 + b);
        // Bottom-left
        cCtx.moveTo(cellX + 1, cellY + CELL - 1 - b);
        cCtx.lineTo(cellX + 1, cellY + CELL - 1);
        cCtx.lineTo(cellX + 1 + b, cellY + CELL - 1);
        // Bottom-right
        cCtx.moveTo(cellX + CELL - 1 - b, cellY + CELL - 1);
        cCtx.lineTo(cellX + CELL - 1, cellY + CELL - 1);
        cCtx.lineTo(cellX + CELL - 1, cellY + CELL - 1 - b);
        cCtx.stroke();

        // Mouse reticle crosshair
        const px = cur.px, py = cur.py;
        cCtx.save();
        cCtx.strokeStyle = color;
        cCtx.lineWidth = 1.5;
        cCtx.shadowColor = color;
        cCtx.shadowBlur = 6;

        cCtx.beginPath();
        cCtx.arc(px, py, 2, 0, Math.PI * 2);
        cCtx.fillStyle = color;
        cCtx.fill();

        cCtx.beginPath();
        cCtx.moveTo(px - 7, py); cCtx.lineTo(px - 3, py);
        cCtx.moveTo(px + 3, py); cCtx.lineTo(px + 7, py);
        cCtx.moveTo(px, py - 7); cCtx.lineTo(px, py - 3);
        cCtx.moveTo(px, py + 3); cCtx.lineTo(px, py + 7);
        cCtx.stroke();
        cCtx.restore();

        // Player label tag
        const tagText = name.toUpperCase();
        cCtx.font = "800 10px 'Barlow Condensed', sans-serif";
        const tagW = cCtx.measureText(tagText).width + 10;
        const tagH = 15;
        const tagX = Math.max(2, Math.min(px + 9, CANVAS_W - tagW - 2));
        const tagY = Math.max(2, Math.min(py + 7, CANVAS_H - tagH - 2));

        cCtx.fillStyle = '#060608';
        cCtx.fillRect(tagX, tagY, tagW, tagH);

        cCtx.strokeStyle = color;
        cCtx.lineWidth = 1;
        cCtx.strokeRect(tagX, tagY, tagW, tagH);

        cCtx.fillStyle = color;
        cCtx.fillRect(tagX, tagY, 2, tagH);

        cCtx.fillStyle = '#ffffff';
        cCtx.textAlign = 'left';
        cCtx.textBaseline = 'middle';
        cCtx.fillText(tagText, tagX + 5, tagY + tagH / 2);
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
