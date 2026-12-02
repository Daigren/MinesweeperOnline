/**
 * host.js — Host player logic
 *
 * The host:
 *  - Creates a PeerJS peer (room code = peer ID prefix)
 *  - Accepts up to 3 incoming connections (MAX_PLAYERS - 1)
 *  - Runs all game logic and broadcasts state to clients
 *  - Player index 0 = host, 1-3 = clients
 */

/* ==================================================
   STATE
   ================================================== */

/** @type {Map<string, {conn: DataConnection, idx: number}>} */
const clientConns = new Map();  // peerId → {conn, idx}
const pendingConns = new Map(); // peerId → reserved playerIdx before open
let myPeer = null;
let roomCode = null;
let waitingForPlayers = true;
let hostGameOver = false;
let hostGameWon  = false;
let canvasListenersAttached = false;
let lastCursorBroadcast = 0;

// Assigned player indices (host = 0)
const allPlayers  = [{ name: PLAYER_NAMES[0], idx: 0 }]; // host always first

function generateRoomCode(len = 6) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < len; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

function getNextAvailablePlayerIdx() {
    const used = new Set(allPlayers.map(p => p.idx));
    pendingConns.forEach(idx => used.add(idx));
    for (let i = 1; i < MAX_PLAYERS; i++) {
        if (!used.has(i)) return i;
    }
    return undefined;
}

/* ==================================================
   UI HELPERS
   ================================================== */

function setStatus(text, icon = null) {
    const el = document.getElementById('overlay-status');
    if (el) el.textContent = text;
    if (icon) {
        const ic = document.getElementById('overlay-icon');
        if (ic) ic.textContent = icon;
    }
}

function updateLobbyPlayers() {
    const el = document.getElementById('players-list');
    if (!el) return;
    el.innerHTML = '';
    allPlayers.forEach(p => {
        const chip = document.createElement('div');
        chip.className = 'player-chip';
        chip.dataset.player = p.idx;
        chip.innerHTML = `<div class="player-chip-dot" data-player="${p.idx}"></div>${p.name}`;
        el.appendChild(chip);
    });

    // Show start button when ≥2 players
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        startBtn.style.display = allPlayers.length >= 2 ? 'inline-flex' : 'none';
    }

    updatePlayerIndicators(allPlayers);
}

function copyRoomCode() {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode).catch(() => {
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = roomCode;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    });
    const btn = document.getElementById('copy-btn');
    if (btn) {
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = 'Copy code'; }, 2000);
    }
}

/* ==================================================
   PEER INIT
   ================================================== */

function initHost(retryCount = 0) {
    const code = generateRoomCode(6);
    roomCode = code;

    setStatus('Connecting to network...');

    myPeer = new Peer('msw-' + code, PEER_CONFIG);

    myPeer.on('open', id => {
        // Show room section
        document.getElementById('room-section').style.display = 'block';
        document.getElementById('room-code-display').textContent = code;
        setStatus('Share this code with friends. Start when everyone is ready.');
        const titleEl = document.getElementById('overlay-title');
        if (titleEl) {
            titleEl.textContent = 'Waiting for players';
        }
        updateLobbyPlayers();
    });

    myPeer.on('connection', conn => {
        const playerIdx = getNextAvailablePlayerIdx();
        if (!waitingForPlayers || playerIdx === undefined) {
            // Reject: too many players or game already running
            conn.on('open', () => {
                try {
                    conn.send({ type: 'reject', reason: !waitingForPlayers ? 'started' : 'full' });
                } catch (e) {}
                setTimeout(() => { try { conn.close(); } catch (e) {} }, 250);
            });
            return;
        }

        const playerName = PLAYER_NAMES[playerIdx];
        pendingConns.set(conn.peer, playerIdx);

        conn.on('open', () => {
            pendingConns.delete(conn.peer);
            if (!waitingForPlayers || allPlayers.length >= MAX_PLAYERS) {
                try {
                    conn.send({ type: 'reject', reason: !waitingForPlayers ? 'started' : 'full' });
                } catch (e) {}
                setTimeout(() => { try { conn.close(); } catch (e) {} }, 250);
                return;
            }

            // Store connection
            clientConns.set(conn.peer, { conn, idx: playerIdx });
            allPlayers.push({ name: playerName, idx: playerIdx });

            // Welcome message
            conn.send({ type: 'welcome', idx: playerIdx, players: allPlayers });

            // Tell all existing clients about new player
            broadcast({ type: ServerEvent.Players, players: allPlayers }, conn.peer);

            updateLobbyPlayers();

            conn.on('data', data => handleClientMessage(conn.peer, data));
            if (conn.peerConnection) {
                conn.peerConnection.addEventListener('iceconnectionstatechange', () => {
                    const st = conn.peerConnection?.iceConnectionState;
                    if (st === 'failed' || st === 'closed') {
                        handleClientDisconnect(conn.peer, playerIdx);
                    }
                });
            }
        });

        conn.on('close', () => handleClientDisconnect(conn.peer, playerIdx));
        conn.on('error', () => handleClientDisconnect(conn.peer, playerIdx));
    });

    myPeer.on('error', err => {
        console.error('PeerJS error:', err);
        if (err.type === 'unavailable-id' && retryCount < 3) {
            try { myPeer.destroy(); } catch (e) {}
            initHost(retryCount + 1);
            return;
        }
        if (err.type === 'unavailable-id') {
            setStatus('Room code conflict — please refresh to try again.');
        } else {
            setStatus('Connection error: ' + err.type);
        }
    });
}

function broadcast(data, excludePeer = null) {
    clientConns.forEach(({ conn }, peerId) => {
        if (peerId !== excludePeer && conn && conn.open) {
            try { conn.send(data); } catch(e) {}
        }
    });
}

/* ==================================================
   GAME CONTROL (HOST)
   ================================================== */

function startGame() {
    waitingForPlayers = false;

    // Close overlay
    showGameUI();

    resetGameState();
    redrawAll();
    updateFlagsDisplay(BOMB_COUNT);
    updateTimerDisplay(0);
    updatePlayerIndicators(allPlayers);

    // Tell clients game is starting
    broadcast({ type: ServerEvent.NewGame, players: allPlayers });

    // Canvas interactions are now live
    attachCanvasListeners();
}

function hostNewGame() {
    hostGameOver = false;
    hostGameWon  = false;

    showGameUI();
    resetGameState();
    redrawAll();
    updateFlagsDisplay(BOMB_COUNT);
    updateTimerDisplay(0);

    broadcast({ type: ServerEvent.NewGame, players: allPlayers });
}

/* ==================================================
   GAME LOGIC (HOST RUNS THIS)
   ================================================== */

function handleClick(px, py) {
    if (hostGameOver || hostGameWon) return;
    const field = getField(px, py);
    if (field.revealed || field.flag) return;

    if (!gameStarted) {
        gameStarted = true;
        markSafe(field);
        placeBombs();
        assignNumbers();
        startTimer(s => {
            elapsedTime = s;
            updateTimerDisplay(s);
            broadcast({ type: 'tick', t: s });
        });
    }

    let affectedFields;
    if (field.type === FieldType.Bomb) {
        // Game over
        hostGameOver = true;
        stopTimer();
        const bombs = getAllBombs();
        affectedFields = [...revealField(field), ...bombs];
        drawFields(affectedFields);
        broadcast({ type: ServerEvent.GameOver, fields: serializeFields(affectedFields), t: elapsedTime });
        showResultScreen(false, elapsedTime);
    } else {
        affectedFields = revealField(field);
        // Only count non-bomb reveals toward win condition
        revealedCount += affectedFields.filter(f => f.type !== FieldType.Bomb).length;
        drawFields(affectedFields);

        if (revealedCount >= SAFE_CELLS) {
            hostGameWon = true;
            stopTimer();
            broadcast({ type: ServerEvent.GameWon, fields: serializeFields(affectedFields), t: elapsedTime });
            showResultScreen(true, elapsedTime);
        } else {
            broadcast({ type: ServerEvent.GameState, fields: serializeFields(affectedFields), flags: flagsLeft });
        }
    }
}

function handleFlag(px, py) {
    if (hostGameOver || hostGameWon) return;
    const field = getField(px, py);
    if (field.revealed) return;

    field.flag = !field.flag;
    flagsLeft += field.flag ? -1 : 1;
    updateFlagsDisplay(flagsLeft);
    drawField(field);

    broadcast({ type: ServerEvent.GameState, fields: serializeFields([field]), flags: flagsLeft });
}

/* ==================================================
   INCOMING CLIENT MESSAGES
   ================================================== */

function handleClientMessage(peerId, data) {
    const { conn, idx } = clientConns.get(peerId) || {};
    if (!conn) return;

    switch (data.type) {
        case ClientEvent.Click:
            handleClick(data.px, data.py);
            break;
        case ClientEvent.Flag:
            handleFlag(data.px, data.py);
            break;
        case ClientEvent.NewGame:
            if (!waitingForPlayers) hostNewGame();
            break;
        case ClientEvent.Cursor:
            // Relay cursor to all other clients (with player idx)
            broadcast({ type: ServerEvent.Cursor, idx, px: data.px, py: data.py }, peerId);
            // Also show on host canvas
            setCursor(idx, data.px, data.py);
            break;
        case 'bye':
            handleClientDisconnect(peerId, idx);
            break;
    }
}

function handleClientDisconnect(peerId, playerIdx) {
    pendingConns.delete(peerId);
    if (!clientConns.has(peerId)) return;

    clientConns.delete(peerId);
    const i = allPlayers.findIndex(p => p.idx === playerIdx);
    if (i !== -1) allPlayers.splice(i, 1);
    removeCursor(playerIdx);
    if (waitingForPlayers) {
        updateLobbyPlayers();
    } else {
        updatePlayerIndicators(allPlayers);
    }
    broadcast({ type: ServerEvent.Players, players: allPlayers });
}

/* ==================================================
   CANVAS EVENT LISTENERS
   ================================================== */

function attachCanvasListeners() {
    if (canvasListenersAttached) return;
    canvasListenersAttached = true;

    cursorCanvas.addEventListener('mousemove', e => {
        const { px, py } = getCanvasPos(e);
        setCursor(0, px, py);  // host is player 0
        const now = Date.now();
        if (now - lastCursorBroadcast >= 25) {
            lastCursorBroadcast = now;
            broadcast({ type: ServerEvent.Cursor, idx: 0, px, py });
        }
    });

    cursorCanvas.addEventListener('mouseleave', () => {
        removeCursor(0);
        broadcast({ type: ServerEvent.Cursor, idx: 0, px: -1, py: -1 });
    });

    cursorCanvas.addEventListener('click', e => {
        const { px, py } = getCanvasPos(e);
        handleClick(px, py);
    });

    cursorCanvas.addEventListener('contextmenu', e => {
        e.preventDefault();
        const { px, py } = getCanvasPos(e);
        handleFlag(px, py);
    });

    // Touch support
    cursorCanvas.addEventListener('touchstart', e => {
        e.preventDefault();
        const touch = e.touches[0];
        const { px, py } = getCanvasPos(touch);
        handleClick(px, py);
    }, { passive: false });
}

/* ==================================================
   GRACEFUL TEARDOWN
   ================================================== */

function shutdownHost() {
    broadcast({ type: 'bye' });
    clientConns.forEach(({ conn }) => {
        try { conn.close(); } catch (e) {}
    });
    clientConns.clear();
    if (myPeer) {
        try { myPeer.destroy(); } catch (e) {}
        myPeer = null;
    }
}

window.addEventListener('pagehide', shutdownHost);
window.addEventListener('beforeunload', shutdownHost);

/* ==================================================
   BOOT
   ================================================== */

initHost();
