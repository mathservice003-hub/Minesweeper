/* =========================================================
   BOARD — DOM Rendering & Interaction for the Game Board
   ========================================================= */

const Board = (() => {
    const boardEl = () => document.getElementById('board');
    let cellElements = []; // 2D array of DOM elements

    /** Create the board DOM */
    function render(rows, cols) {
        const board = boardEl();
        board.innerHTML = '';
        board.style.gridTemplateColumns = `repeat(${cols}, var(--cell-size))`;
        board.style.gridTemplateRows = `repeat(${rows}, var(--cell-size))`;

        cellElements = [];
        const fragment = document.createDocumentFragment();

        for (let r = 0; r < rows; r++) {
            const rowArr = [];
            for (let c = 0; c < cols; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell cell--closed';
                cell.dataset.row = r;
                cell.dataset.col = c;
                cell.setAttribute('role', 'gridcell');
                cell.setAttribute('aria-label', `셀 ${r + 1}행 ${c + 1}열, 닫힘`);
                cell.tabIndex = -1;
                fragment.appendChild(cell);
                rowArr.push(cell);
            }
            cellElements.push(rowArr);
        }

        board.appendChild(fragment);
    }

    /** Update a single cell's appearance */
    function updateCell(row, col, cellData, animClass) {
        const el = cellElements[row]?.[col];
        if (!el) return;

        // Reset
        el.className = 'cell';
        el.innerHTML = '';
        el.removeAttribute('data-num');

        if (cellData.isExploded) {
            el.classList.add('cell--opened', 'cell--exploded');
            el.innerHTML = '<span class="cell__mine">💣</span>';
            el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 폭발한 지뢰`);
        } else if (cellData.isOpened) {
            el.classList.add('cell--opened');
            if (animClass) el.classList.add(animClass);
            if (cellData.isMine) {
                el.classList.add('cell--mine');
                el.innerHTML = '<span class="cell__mine">💣</span>';
                el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 지뢰`);
            } else if (cellData.adjacentMines > 0) {
                el.dataset.num = cellData.adjacentMines;
                el.textContent = cellData.adjacentMines;
                el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 인접 지뢰 ${cellData.adjacentMines}개`);
            } else {
                el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 빈 셀`);
            }
        } else if (cellData.isFlagged) {
            el.classList.add('cell--closed', 'cell--flagged');
            el.innerHTML = '<span class="cell__flag">🚩</span>';
            el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 깃발`);
        } else {
            el.classList.add('cell--closed');
            el.setAttribute('aria-label', `셀 ${row + 1}행 ${col + 1}열, 닫힘`);
        }
    }

    /** Animate wave opening of multiple cells */
    function animateOpenCells(openedCells, boardData) {
        const DELAY_PER_DEPTH = 30; // ms per depth level
        openedCells.forEach(({ row, col, depth }) => {
            const delay = depth * DELAY_PER_DEPTH;
            const el = cellElements[row]?.[col];
            if (!el) return;
            if (delay === 0) {
                updateCell(row, col, boardData[row][col], 'cell--wave');
            } else {
                setTimeout(() => {
                    updateCell(row, col, boardData[row][col], 'cell--wave');
                }, delay);
            }
        });
    }

    /** Reveal mines with radial animation on game over */
    function revealMines(mineData, boardData) {
        const DELAY_PER_MINE = 50; // ms per mine
        mineData.forEach((m, i) => {
            setTimeout(() => {
                if (m.wrongFlag) {
                    const el = cellElements[m.row]?.[m.col];
                    if (el) {
                        el.className = 'cell cell--opened cell--wrong';
                        el.innerHTML = '<span class="cell__flag">🚩</span>';
                    }
                } else {
                    boardData[m.row][m.col].isOpened = true;
                    updateCell(m.row, m.col, boardData[m.row][m.col], null);
                }
            }, i * DELAY_PER_MINE);
        });
    }

    /** Update flag visual on a single cell */
    function updateFlag(row, col, cellData) {
        updateCell(row, col, cellData, null);
    }

    /** Add resize animation */
    function animateResize(callback) {
        const board = boardEl();
        board.classList.add('board--resizing');
        setTimeout(() => {
            callback();
            // Force reflow
            void board.offsetHeight;
            board.classList.remove('board--resizing');
        }, 200);
    }

    /** Highlight cells for chord preview */
    function highlightChordTargets(row, col, rows, cols, boardData) {
        const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        for (const [dr, dc] of DIRS) {
            const nr = row + dr, nc = col + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                const neighbor = boardData[nr][nc];
                if (!neighbor.isOpened && !neighbor.isFlagged) {
                    const el = cellElements[nr]?.[nc];
                    if (el) el.style.opacity = '0.6';
                }
            }
        }
    }

    function clearHighlight(rows, cols) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const el = cellElements[r]?.[c];
                if (el) el.style.opacity = '';
            }
        }
    }

    return {
        render,
        updateCell,
        animateOpenCells,
        revealMines,
        updateFlag,
        animateResize,
        highlightChordTargets,
        clearHighlight,
    };
})();
