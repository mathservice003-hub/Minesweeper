/* =========================================================
   STORAGE — localStorage Best Times Manager
   ========================================================= */

const Storage = (() => {
    const KEY = 'minesweeper_records';

    function load() {
        try {
            const data = localStorage.getItem(KEY);
            return data ? JSON.parse(data) : {};
        } catch {
            return {};
        }
    }

    function save(records) {
        try {
            localStorage.setItem(KEY, JSON.stringify(records));
        } catch { /* quota exceeded — fail silently */ }
    }

    return {
        /**
         * Get best time for a difficulty.
         * @param {string} difficulty
         * @returns {number|null} best time in seconds, or null
         */
        getBestTime(difficulty) {
            const records = load();
            return records[difficulty] ?? null;
        },

        /**
         * Attempt to save a new time. Returns true if it's a new record.
         * @param {string} difficulty
         * @param {number} time in seconds
         * @returns {boolean}
         */
        saveBestTime(difficulty, time) {
            const records = load();
            const prev = records[difficulty];
            if (prev === undefined || time < prev) {
                records[difficulty] = time;
                save(records);
                return true;
            }
            return false;
        },

        /** Get all records */
        getAll() {
            return load();
        },

        /** Clear all records */
        clearAll() {
            try { localStorage.removeItem(KEY); } catch { }
        },

        /** Get/Set sound preference */
        getSoundEnabled() {
            try {
                const val = localStorage.getItem('minesweeper_sound');
                return val === null ? true : val === 'true';
            } catch { return true; }
        },

        setSoundEnabled(val) {
            try { localStorage.setItem('minesweeper_sound', String(val)); } catch { }
        }
    };
})();
