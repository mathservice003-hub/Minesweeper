/* =========================================================
   GAME — Core Minesweeper Logic
   ========================================================= */

const Game = (() => {
    // Difficulty presets
    const PRESETS = {
        beginner: { rows: 9, cols: 9, mines: 10 },
        intermediate: { rows: 16, cols: 16, mines: 40 },
        expert: { rows: 16, cols: 30, mines: 99 },
    };

    // Direction offsets (8 neighbors)
    const DIRS = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1], [0, 1],
        [1, -1], [1, 0], [1, 1],
    ];

    // State
    let state = {
        status: 'idle', // idle | playing | won | lost
        difficulty: 'beginner',
        rows: 9,
        cols: 9,
        totalMines: 10,
        flagCount: 0,
        openedCount: 0,
        firstClick: true,
        board: [],       // 2D array of Cell objects
    };

    // Callbacks
    let onCellUpdate = null;
    let onGameEnd = null;
    let onFlagChange = null;

    /** Create empty board */
    function createBoard(rows, cols) {
        const board = [];
        for (let r = 0; r < rows; r++) {
            const row = [];
            for (let c = 0; c < cols; c++) {
                row.push({
                    row: r,
                    col: c,
                    isMine: false,
                    isOpened: false,
                    isFlagged: false,
                    adjacentMines: 0,
                    isExploded: false,
                });
            }
            board.push(row);
        }
        return board;
    }

    /** Place mines avoiding safeRow, safeCol and its neighbors */
    function placeMines(board, rows, cols, totalMines, safeRow, safeCol) {
        // Collect candidate positions
        const candidates = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                // Exclude safe zone (clicked cell + 8 neighbors)
                if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) continue;
                candidates.push([r, c]);
            }
        }

        // If not enough candidates, relax constraint to only the clicked cell
        if (candidates.length < totalMines) {
            candidates.length = 0;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (r === safeRow && c === safeCol) continue;
                    candidates.push([r, c]);
                }
            }
        }

        // Fisher-Yates shuffle and pick first N
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        const minePositions = candidates.slice(0, totalMines);
        for (const [r, c] of minePositions) {
            board[r][c].isMine = true;
        }

        // Calculate adjacent mine counts
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (board[r][c].isMine) continue;
                let count = 0;
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc].isMine) {
                        count++;
                    }
                }
                board[r][c].adjacentMines = count;
            }
        }
    }

    /** Flood fill open (BFS) — returns array of opened cells with delay info */
    function floodFill(board, rows, cols, startRow, startCol) {
        const opened = [];
        const queue = [[startRow, startCol, 0]]; // [row, col, depth]
        const visited = new Set();
        visited.add(`${startRow},${startCol}`);

        while (queue.length > 0) {
            const [r, c, depth] = queue.shift();
            const cell = board[r][c];

            if (cell.isOpened || cell.isFlagged || cell.isMine) continue;

            cell.isOpened = true;
            opened.push({ row: r, col: c, depth });

            // If adjacent mines is 0, expand neighbors
            if (cell.adjacentMines === 0) {
                for (const [dr, dc] of DIRS) {
                    const nr = r + dr, nc = c + dc;
                    const key = `${nr},${nc}`;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited.has(key)) {
                        visited.add(key);
                        queue.push([nr, nc, depth + 1]);
                    }
                }
            }
        }

        return opened;
    }

    /** Check win condition */
    function checkWin() {
        return state.openedCount === (state.rows * state.cols - state.totalMines);
    }

    // Public API
    return {
        PRESETS,

        getState() { return state; },

        /** Register callbacks */
        on(event, cb) {
            if (event === 'cellUpdate') onCellUpdate = cb;
            if (event === 'gameEnd') onGameEnd = cb;
            if (event === 'flagChange') onFlagChange = cb;
        },

        /** Initialize / reset game */
        init(difficulty, customConfig) {
            let config;
            if (difficulty === 'custom' && customConfig) {
                config = customConfig;
            } else {
                config = PRESETS[difficulty] || PRESETS.beginner;
            }

            state = {
                status: 'idle',
                difficulty,
                rows: config.rows,
                cols: config.cols,
                totalMines: config.mines,
                flagCount: 0,
                openedCount: 0,
                firstClick: true,
                board: createBoard(config.rows, config.cols),
            };

            return state;
        },

        /** Handle left click on a cell */
        openCell(row, col) {
            if (state.status === 'won' || state.status === 'lost') return null;

            const cell = state.board[row][col];
            if (cell.isOpened || cell.isFlagged) return null;

            // First click — place mines
            if (state.firstClick) {
                state.firstClick = false;
                state.status = 'playing';
                placeMines(state.board, state.rows, state.cols, state.totalMines, row, col);
            }

            // Hit a mine
            if (cell.isMine) {
                cell.isExploded = true;
                cell.isOpened = true;
                state.status = 'lost';

                // Reveal all mines
                const revealedMines = [];
                for (let r = 0; r < state.rows; r++) {
                    for (let c = 0; c < state.cols; c++) {
                        const cc = state.board[r][c];
                        if (cc.isMine && !cc.isExploded) {
                            revealedMines.push({ row: r, col: c, depth: Math.abs(r - row) + Math.abs(c - col) });
                        }
                        // Mark wrong flags
                        if (cc.isFlagged && !cc.isMine) {
                            revealedMines.push({ row: r, col: c, depth: Math.abs(r - row) + Math.abs(c - col), wrongFlag: true });
                        }
                    }
                }

                // Sort by distance for radial reveal
                revealedMines.sort((a, b) => a.depth - b.depth);

                if (onCellUpdate) onCellUpdate([{ row, col, depth: 0, exploded: true }]);
                if (onGameEnd) onGameEnd('lost', revealedMines);

                SoundEngine.explode();
                return { type: 'lost', exploded: { row, col }, mines: revealedMines };
            }

            // Normal open — flood fill
            const opened = floodFill(state.board, state.rows, state.cols, row, col);
            state.openedCount += opened.length;

            if (opened.length > 1) {
                SoundEngine.floodOpen();
            } else {
                SoundEngine.cellOpen();
            }

            if (onCellUpdate) onCellUpdate(opened);

            // Check win
            if (checkWin()) {
                state.status = 'won';
                if (onGameEnd) onGameEnd('won');
                SoundEngine.victory();
                return { type: 'won', opened };
            }

            return { type: 'open', opened };
        },

        /** Handle right click — toggle flag */
        toggleFlag(row, col) {
            if (state.status === 'won' || state.status === 'lost') return null;

            const cell = state.board[row][col];
            if (cell.isOpened) return null;

            cell.isFlagged = !cell.isFlagged;
            state.flagCount += cell.isFlagged ? 1 : -1;

            if (cell.isFlagged) {
                SoundEngine.flagPlace();
            } else {
                SoundEngine.flagRemove();
            }

            if (onFlagChange) onFlagChange(state.totalMines - state.flagCount);
            return { row, col, flagged: cell.isFlagged };
        },

        /** Chord click — open neighbors if flag count matches */
        chord(row, col) {
            if (state.status !== 'playing') return null;

            const cell = state.board[row][col];
            if (!cell.isOpened || cell.adjacentMines === 0) return null;

            // Count adjacent flags
            let flagCount = 0;
            for (const [dr, dc] of DIRS) {
                const nr = row + dr, nc = col + dc;
                if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
                    if (state.board[nr][nc].isFlagged) flagCount++;
                }
            }

            if (flagCount !== cell.adjacentMines) return null;

            // Open all unflagged, unopened neighbors
            const results = [];
            for (const [dr, dc] of DIRS) {
                const nr = row + dr, nc = col + dc;
                if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
                    const neighbor = state.board[nr][nc];
                    if (!neighbor.isOpened && !neighbor.isFlagged) {
                        const result = this.openCell(nr, nc);
                        if (result) results.push(result);
                        // If we hit a mine, stop
                        if (result && result.type === 'lost') return result;
                    }
                }
            }

            // Check for win after chording
            if (checkWin() && state.status !== 'won') {
                state.status = 'won';
                if (onGameEnd) onGameEnd('won');
                SoundEngine.victory();
                return { type: 'won' };
            }

            return { type: 'chord', results };
        },
    };
})();
