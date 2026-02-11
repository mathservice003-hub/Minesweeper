/* =========================================================
   MAIN — App Entry Point & Event Binding
   ========================================================= */

; (function () {
    'use strict';

    // --- DOM References ---
    const mineDisplay = document.getElementById('mineDisplay');
    const timerDisplay = document.getElementById('timerDisplay');
    const faceBtn = document.getElementById('faceBtn');
    const faceEmoji = document.getElementById('faceEmoji');
    const boardEl = document.getElementById('board');
    const overlay = document.getElementById('overlay');
    const overlayEmoji = document.getElementById('overlayEmoji');
    const overlayTitle = document.getElementById('overlayTitle');
    const overlayMsg = document.getElementById('overlayMessage');
    const overlayTime = document.getElementById('overlayTime');
    const overlayRecord = document.getElementById('overlayRecord');
    const overlayBtn = document.getElementById('overlayBtn');
    const bestTimeEl = document.getElementById('bestTime');
    const soundToggle = document.getElementById('soundToggle');
    const soundIcon = document.getElementById('soundIcon');
    const customPanel = document.getElementById('customPanel');
    const customRows = document.getElementById('customRows');
    const customCols = document.getElementById('customCols');
    const customMines = document.getElementById('customMines');
    const customApply = document.getElementById('customApply');
    const confettiCanvas = document.getElementById('confettiCanvas');
    const ariaLive = document.getElementById('ariaLive');

    let currentDifficulty = 'beginner';
    let longPressTimer = null;
    let longPressTriggered = false;

    // --- Initialize ---
    function initApp() {
        // Load sound preference
        SoundEngine.enabled = Storage.getSoundEnabled();
        updateSoundIcon();

        // Start default game
        startNewGame(currentDifficulty);

        // Bind events
        bindEvents();
    }

    // --- Start New Game ---
    function startNewGame(difficulty, customConfig) {
        currentDifficulty = difficulty;
        overlay.hidden = true;
        overlay.classList.remove('overlay--win');

        const state = Game.init(difficulty, customConfig);

        Timer.reset(updateTimerDisplay);
        updateMineDisplay(state.totalMines);
        setFace('idle');

        Board.animateResize(() => {
            Board.render(state.rows, state.cols);
        });

        updateBestTime();
    }

    // --- Display Updates ---
    function updateTimerDisplay(seconds) {
        timerDisplay.textContent = Timer.format(seconds);
    }

    function updateMineDisplay(remaining) {
        const val = Math.max(-99, Math.min(999, remaining));
        mineDisplay.textContent = String(val).padStart(3, '0');
    }

    function setFace(status) {
        const faces = { idle: '😀', pressing: '😮', won: '😎', lost: '💀' };
        faceEmoji.textContent = faces[status] || '😀';
    }

    function updateSoundIcon() {
        soundIcon.textContent = SoundEngine.enabled ? '🔊' : '🔇';
    }

    function updateBestTime() {
        const best = Storage.getBestTime(currentDifficulty);
        bestTimeEl.textContent = best !== null ? `${best}s` : '--';
    }

    // --- Event Binding ---
    function bindEvents() {
        // Board click events (event delegation)
        boardEl.addEventListener('mousedown', onBoardMouseDown);
        boardEl.addEventListener('mouseup', onBoardMouseUp);
        boardEl.addEventListener('contextmenu', e => e.preventDefault());

        // Touch events for mobile
        boardEl.addEventListener('touchstart', onTouchStart, { passive: false });
        boardEl.addEventListener('touchend', onTouchEnd, { passive: false });
        boardEl.addEventListener('touchmove', onTouchMove, { passive: false });

        // Face button
        faceBtn.addEventListener('click', () => startNewGame(currentDifficulty, getCustomConfig()));

        // Difficulty buttons
        document.querySelectorAll('.difficulty__btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const diff = btn.dataset.difficulty;

                // Update active state
                document.querySelectorAll('.difficulty__btn').forEach(b => b.classList.remove('difficulty__btn--active'));
                btn.classList.add('difficulty__btn--active');

                // Toggle custom panel
                if (diff === 'custom') {
                    customPanel.hidden = false;
                    return;
                } else {
                    customPanel.hidden = true;
                }

                startNewGame(diff);
            });
        });

        // Custom apply
        customApply.addEventListener('click', () => {
            const rows = clamp(parseInt(customRows.value) || 10, 5, 50);
            const cols = clamp(parseInt(customCols.value) || 10, 5, 50);
            const maxMines = rows * cols - 9;
            const mines = clamp(parseInt(customMines.value) || 15, 1, maxMines);

            customRows.value = rows;
            customCols.value = cols;
            customMines.value = mines;

            startNewGame('custom', { rows, cols, mines });
        });

        // Update max mines when custom dimensions change
        customRows.addEventListener('input', updateCustomMinesMax);
        customCols.addEventListener('input', updateCustomMinesMax);

        // Overlay replay button
        overlayBtn.addEventListener('click', () => startNewGame(currentDifficulty, getCustomConfig()));

        // Sound toggle
        soundToggle.addEventListener('click', () => {
            const enabled = SoundEngine.toggle();
            Storage.setSoundEnabled(enabled);
            updateSoundIcon();
        });

        // Keyboard support
        document.addEventListener('keydown', onKeyDown);
    }

    function updateCustomMinesMax() {
        const rows = parseInt(customRows.value) || 5;
        const cols = parseInt(customCols.value) || 5;
        const maxMines = rows * cols - 9;
        customMines.max = maxMines;
        if (parseInt(customMines.value) > maxMines) {
            customMines.value = maxMines;
        }
    }

    function getCustomConfig() {
        if (currentDifficulty !== 'custom') return undefined;
        return {
            rows: clamp(parseInt(customRows.value) || 10, 5, 50),
            cols: clamp(parseInt(customCols.value) || 10, 5, 50),
            mines: clamp(parseInt(customMines.value) || 15, 1, 2500),
        };
    }

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    // --- Board Mouse Events ---
    let mouseDownButton = -1;
    let bothButtonsDown = false;

    function getCellFromEvent(e) {
        const target = e.target.closest('.cell');
        if (!target) return null;
        return {
            row: parseInt(target.dataset.row),
            col: parseInt(target.dataset.col),
        };
    }

    function onBoardMouseDown(e) {
        const cell = getCellFromEvent(e);
        if (!cell) return;

        const state = Game.getState();
        if (state.status === 'won' || state.status === 'lost') return;

        if (e.button === 0) {
            mouseDownButton = 0;
            setFace('pressing');
        }
        if (e.button === 2) {
            mouseDownButton = 2;
        }

        // Check for both buttons (chord)
        if (e.buttons === 3) {
            bothButtonsDown = true;
            Board.highlightChordTargets(cell.row, cell.col, state.rows, state.cols, state.board);
        }
    }

    function onBoardMouseUp(e) {
        const cell = getCellFromEvent(e);
        const state = Game.getState();

        if (state.status === 'won' || state.status === 'lost') {
            mouseDownButton = -1;
            bothButtonsDown = false;
            return;
        }

        if (cell) {
            if (bothButtonsDown) {
                // Chord
                Board.clearHighlight(state.rows, state.cols);
                const result = Game.chord(cell.row, cell.col);
                handleResult(result);
            } else if (e.button === 0 && mouseDownButton === 0) {
                // Left click — open
                handleLeftClick(cell.row, cell.col);
            } else if (e.button === 2 && mouseDownButton === 2) {
                // Right click — flag
                handleRightClick(cell.row, cell.col);
            }
        }

        if (state.status === 'playing' || state.status === 'idle') {
            setFace('idle');
        }

        mouseDownButton = -1;
        bothButtonsDown = false;
    }

    function handleLeftClick(row, col) {
        const state = Game.getState();

        // Start timer on first click
        if (state.firstClick) {
            Timer.start(updateTimerDisplay);
        }

        const result = Game.openCell(row, col);
        handleResult(result);
    }

    function handleRightClick(row, col) {
        const result = Game.toggleFlag(row, col);
        if (result) {
            const state = Game.getState();
            Board.updateFlag(row, col, state.board[row][col]);
            updateMineDisplay(state.totalMines - state.flagCount);
        }
    }

    function handleResult(result) {
        if (!result) return;

        const state = Game.getState();

        if (result.type === 'open' || result.type === 'won') {
            if (result.opened) {
                Board.animateOpenCells(result.opened, state.board);
            }
        }

        if (result.type === 'won') {
            Timer.stop();
            setFace('won');
            const time = Timer.getSeconds();

            // Check record
            const isRecord = Storage.saveBestTime(currentDifficulty, time);
            updateBestTime();

            // Show overlay after short delay
            setTimeout(() => {
                showOverlay('won', time, isRecord);
                launchConfetti();
            }, 600);

            announceAria('축하합니다! 지뢰찾기에 성공했습니다!');
        }

        if (result.type === 'lost') {
            Timer.stop();
            setFace('lost');

            // Animate exploded cell first, then reveal remaining mines
            if (result.mines) {
                Board.revealMines(result.mines, state.board);
            }

            SoundEngine.gameOver();

            // Show overlay after mine reveal
            const delay = (result.mines?.length || 0) * 50 + 500;
            setTimeout(() => {
                showOverlay('lost', Timer.getSeconds(), false);
            }, delay);

            announceAria('게임 오버! 지뢰를 밟았습니다.');
        }
    }

    // --- Touch Events (Mobile) ---
    let touchStartPos = null;

    function onTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const cell = getCellFromEvent(touch);
        if (!cell) return;

        touchStartPos = { row: cell.row, col: cell.col };
        longPressTriggered = false;

        // Long press for flag
        longPressTimer = setTimeout(() => {
            longPressTriggered = true;
            handleRightClick(cell.row, cell.col);
        }, 500);

        setFace('pressing');
    }

    function onTouchEnd(e) {
        e.preventDefault();
        clearTimeout(longPressTimer);

        if (!touchStartPos) return;

        const state = Game.getState();
        if (state.status === 'playing' || state.status === 'idle') {
            setFace('idle');
        }

        if (!longPressTriggered) {
            // Determine the cell from changedTouches
            const touch = e.changedTouches[0];
            const el = document.elementFromPoint(touch.clientX, touch.clientY);
            const cellEl = el?.closest('.cell');
            if (cellEl) {
                const row = parseInt(cellEl.dataset.row);
                const col = parseInt(cellEl.dataset.col);
                // Check if same cell
                if (row === touchStartPos.row && col === touchStartPos.col) {
                    // Check if it's an opened numbered cell → chord
                    const cellData = state.board[row][col];
                    if (cellData.isOpened && cellData.adjacentMines > 0) {
                        const result = Game.chord(row, col);
                        handleResult(result);
                    } else {
                        handleLeftClick(row, col);
                    }
                }
            }
        }

        touchStartPos = null;
        longPressTriggered = false;
    }

    function onTouchMove(e) {
        // Cancel long press on move
        clearTimeout(longPressTimer);
        longPressTriggered = false;
    }

    // --- Keyboard Support ---
    function onKeyDown(e) {
        if (e.key === 'r' || e.key === 'R') {
            if (!e.ctrlKey && !e.metaKey) {
                startNewGame(currentDifficulty, getCustomConfig());
            }
        }
    }

    // --- Overlay ---
    function showOverlay(type, time, isRecord) {
        overlay.hidden = false;

        if (type === 'won') {
            overlay.classList.add('overlay--win');
            overlayEmoji.textContent = '🎉';
            overlayTitle.textContent = '승리!';
            overlayMsg.textContent = '모든 지뢰를 찾았습니다!';
            overlayTime.textContent = `⏱️ ${time}초`;

            if (isRecord) {
                overlayRecord.hidden = false;
                overlayRecord.textContent = '🏆 새로운 기록!';
            } else {
                overlayRecord.hidden = true;
            }
        } else {
            overlay.classList.remove('overlay--win');
            overlayEmoji.textContent = '💀';
            overlayTitle.textContent = '게임 오버';
            overlayMsg.textContent = '지뢰를 밟았습니다!';
            overlayTime.textContent = `⏱️ ${time}초`;
            overlayRecord.hidden = true;
        }
    }

    // --- Confetti ---
    function launchConfetti() {
        const canvas = confettiCanvas;
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const particles = [];
        const colors = ['#6c5ce7', '#00cec9', '#ff6b6b', '#ffd43b', '#51cf66', '#a29bfe', '#fd79a8', '#74b9ff'];
        const PARTICLE_COUNT = 150;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height * -1,
                vx: (Math.random() - 0.5) * 4,
                vy: Math.random() * 3 + 2,
                w: Math.random() * 8 + 4,
                h: Math.random() * 6 + 3,
                color: colors[Math.floor(Math.random() * colors.length)],
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 10,
                opacity: 1,
            });
        }

        let frame = 0;
        const maxFrames = 180;

        function animate() {
            if (frame >= maxFrames) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                return;
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            particles.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.05; // gravity
                p.rotation += p.rotationSpeed;
                p.opacity = Math.max(0, 1 - frame / maxFrames);

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate((p.rotation * Math.PI) / 180);
                ctx.globalAlpha = p.opacity;
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                ctx.restore();
            });

            frame++;
            requestAnimationFrame(animate);
        }

        animate();
    }

    // --- Aria Announcements ---
    function announceAria(message) {
        ariaLive.textContent = '';
        setTimeout(() => { ariaLive.textContent = message; }, 100);
    }

    // --- Boot ---
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
})();
