/**
 * client.js — Client player logic
 *
 * The client:
 *  - Connects to host via room code
 *  - Receives game state updates from host
 *  - Sends clicks/flags/cursor to host
 *  - Player index is assigned by host
 */

/* ==================================================
   STATE
   ================================================== */

let myPeer = null;
let hostConn = null;
let myPlayerIdx = -1;
let clientConnected = false;
let clientGameOver = false;
let clientGameWon  = false;
let connectTimeout = null;
let canvasListenersAttached = false;
let lastCursorSent = 0;

/* ==================================================
   UI HELPERS
   ================================================== */

function setStatus(text) {
    const el = document.getElementById('overlay-status');
    if (el) el.textContent = text;
}

function setJoinControlsEnabled(enabled) {
    const btn = document.getElementById('connect-btn');
    const input = document.getElementById('room-code-input');
    if (btn) btn.disabled = !enabled;
    if (input) input.disabled = !enabled;
}

function clearConnectTimeout() {
    if (connectTimeout) {
        clearTimeout(connectTimeout);
        connectTimeout = null;
    }
}

function cleanupPeer() {
    clearConnectTimeout();
    if (hostConn) {
        try { hostConn.close(); } catch (e) {}
        hostConn = null;
    }
    if (myPeer) {
        try { myPeer.destroy(); } catch (e) {}
        myPeer = null;
    }
}

/* ==================================================
   CONNECT TO HOST
   ================================================== */

function connectToHost() {
    const input = document.getElementById('room-code-input');
    const code = input ? input.value.trim().toUpperCase() : '';

    if (code.length < 4) {
        setStatus('Please enter a valid room code.');
        return;
    }

    cleanupPeer();
    clientConnected = false;
    setJoinControlsEnabled(false);
    setStatus('Connecting...');

    // Create a random peer ID for ourselves
    const myId = 'msw-client-' + Math.random().toString(36).substring(2, 8);
    myPeer = new Peer(myId, PEER_CONFIG);

    connectTimeout = setTimeout(() => {
        if (!clientConnected) {
            cleanupPeer();
            setStatus('Connection timed out. Check the code and try again.');
            setJoinControlsEnabled(true);
        }
    }, 15000);

    myPeer.on('open', () => {
        setStatus('Looking for room...');
        hostConn = myPeer.connect('msw-' + code, { reliable: true });

        hostConn.on('open', () => {
            setStatus('Connected. Waiting for host to start...');
            hostConn.on('data', handleHostMessage);
            if (hostConn.peerConnection) {
                hostConn.peerConnection.addEventListener('iceconnectionstatechange', () => {
                    const st = hostConn?.peerConnection?.iceConnectionState;
                    if (st === 'failed' || st === 'closed') {
                        handleHostDisconnect();
                    }
                });
            }
        });

        hostConn.on('close', () => {
            if (!clientConnected) {
                cleanupPeer();
                setStatus('Connection closed. Check the code and try again.');
                setJoinControlsEnabled(true);
            } else {
                handleHostDisconnect();
            }
        });

        hostConn.on('error', () => {
            if (!clientConnected) {
                cleanupPeer();
                setStatus('Could not connect. Check the code and try again.');
                setJoinControlsEnabled(true);
            } else {
                handleHostDisconnect();
            }
        });
    });

    myPeer.on('error', err => {
        cleanupPeer();
        if (err.type === 'peer-unavailable') {
            setStatus('Room not found. Check the code and try again.');
        } else {
            setStatus('Connection error: ' + err.type);
        }
        setJoinControlsEnabled(true);
    });
}

/* ==================================================
   HANDLE HOST MESSAGES
   ================================================== */

function handleHostMessage(data) {
    switch (data.type) {
        case 'welcome':
            clearConnectTimeout();
            myPlayerIdx = data.idx;
            clientConnected = true;
            updatePlayerIndicators(data.players || []);
            setStatus(`Connected as ${PLAYER_NAMES[myPlayerIdx]}. Waiting for host to start...`);
            break;

        case 'reject':
            clientConnected = false;
            cleanupPeer();
            setStatus(data.reason === 'full' ? 'Room is full (max 4 players).' : 'Game is already in progress.');
            setJoinControlsEnabled(true);
            break;

        case ServerEvent.Players:
            updatePlayerIndicators(data.players || []);
            break;

        case ServerEvent.NewGame:
            // Game is starting or restarting
            clientGameOver = false;
            clientGameWon  = false;

            showGameUI();
            resetGameState();
            redrawAll();
            updateFlagsDisplay(BOMB_COUNT);
            updateTimerDisplay(0);
            if (data.players) updatePlayerIndicators(data.players);
            attachCanvasListeners();
            break;

        case 'tick':
            updateTimerDisplay(data.t);
            break;

        case ServerEvent.GameState: {
            const fields = applyFields(data.fields);
            drawFields(fields);
            if (data.flags !== undefined) updateFlagsDisplay(data.flags);
            break;
        }

        case ServerEvent.GameWon: {
            clientGameWon = true;
            const fields = applyFields(data.fields);
            drawFields(fields);
            updateTimerDisplay(data.t);
            showResultScreen(true, data.t);
            // Hide new-game button for clients (only host can restart)
            const nb = document.getElementById('new-game-btn');
            if (nb) nb.style.display = 'none';
            break;
        }

        case ServerEvent.GameOver: {
            clientGameOver = true;
            const fields = applyFields(data.fields);
            drawFields(fields);
            updateTimerDisplay(data.t);
            showResultScreen(false, data.t);
            const nb2 = document.getElementById('new-game-btn');
            if (nb2) nb2.style.display = 'none';
            break;
        }

        case ServerEvent.Cursor: {
            const { idx, px, py } = data;
            if (idx === myPlayerIdx) break;  // our own cursor reflected back (shouldn't happen)
            if (px < 0 || py < 0) {
                removeCursor(idx);
            } else {
                setCursor(idx, px, py);
            }
            break;
        }

        case 'bye':
            handleHostDisconnect();
            break;
    }
}

function handleHostDisconnect() {
    if (!clientConnected) return;
    clientConnected = false;
    cleanupPeer();
    setStatus('Host disconnected. The game has ended.');
    // Show overlay
    const ov = document.getElementById('overlay');
    if (ov) ov.style.display = 'flex';
    const sp = document.getElementById('join-panel');
    if (sp) sp.style.display = 'none';
    const rp = document.getElementById('result-panel');
    if (rp) {
        rp.style.display = 'block';
        const icon = document.getElementById('result-icon');
        if (icon) icon.style.display = 'none';
        const title = document.getElementById('result-title');
        if (title) {
            title.textContent = 'Disconnected';
            title.style.color = '#dc2626';
        }
        const sub = document.getElementById('result-subtitle');
        if (sub) sub.textContent = 'The host left the game.';
    }
}

/* ==================================================
   CANVAS EVENT LISTENERS (CLIENT)
   ================================================== */

function sendToHost(payload) {
    if (hostConn && hostConn.open) {
        try { hostConn.send(payload); } catch (e) {}
    }
}

function attachCanvasListeners() {
    if (canvasListenersAttached) return;
    canvasListenersAttached = true;

    cursorCanvas.addEventListener('mousemove', e => {
        if (!clientConnected || clientGameOver || clientGameWon) return;
        const { px, py } = getCanvasPos(e);
        // Show own cursor
        setCursor(myPlayerIdx, px, py);
        // Send to host (throttled)
        const now = Date.now();
        if (now - lastCursorSent >= 25) {
            lastCursorSent = now;
            sendToHost({ type: ClientEvent.Cursor, px, py });
        }
    });

    cursorCanvas.addEventListener('mouseleave', () => {
        removeCursor(myPlayerIdx);
        sendToHost({ type: ClientEvent.Cursor, px: -1, py: -1 });
    });

    cursorCanvas.addEventListener('click', e => {
        if (!clientConnected || clientGameOver || clientGameWon) return;
        const { px, py } = getCanvasPos(e);
        sendToHost({ type: ClientEvent.Click, px, py });
    });

    cursorCanvas.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (!clientConnected || clientGameOver || clientGameWon) return;
        const { px, py } = getCanvasPos(e);
        sendToHost({ type: ClientEvent.Flag, px, py });
    });

    // Touch support
    cursorCanvas.addEventListener('touchstart', e => {
        e.preventDefault();
        if (!clientConnected || clientGameOver || clientGameWon) return;
        const touch = e.touches[0];
        const { px, py } = getCanvasPos(touch);
        sendToHost({ type: ClientEvent.Click, px, py });
    }, { passive: false });
}

/* ==================================================
   KEYBOARD: ENTER to connect
   ================================================== */

document.getElementById('room-code-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') connectToHost();
});

function shutdownClient() {
    sendToHost({ type: 'bye' });
    clientConnected = false;
    cleanupPeer();
}

window.addEventListener('pagehide', shutdownClient);
window.addEventListener('beforeunload', shutdownClient);
