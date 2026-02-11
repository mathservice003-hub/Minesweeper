/* =========================================================
   TIMER — Game Timer Manager
   ========================================================= */

const Timer = (() => {
    let intervalId = null;
    let seconds = 0;
    let callback = null;

    function tick() {
        if (seconds < 999) {
            seconds++;
            if (callback) callback(seconds);
        } else {
            // Stop at 999
            clearInterval(intervalId);
            intervalId = null;
        }
    }

    return {
        /**
         * Start the timer.
         * @param {function} onTick - called with current seconds each tick
         */
        start(onTick) {
            if (intervalId) return; // already running
            callback = onTick;
            intervalId = setInterval(tick, 1000);
        },

        /** Stop the timer */
        stop() {
            if (intervalId) {
                clearInterval(intervalId);
                intervalId = null;
            }
        },

        /** Reset the timer to 0 */
        reset(onTick) {
            this.stop();
            seconds = 0;
            callback = onTick || callback;
            if (callback) callback(0);
        },

        /** Get current seconds */
        getSeconds() {
            return seconds;
        },

        /** Format seconds to 3-digit display string */
        format(s) {
            return String(Math.min(s, 999)).padStart(3, '0');
        }
    };
})();
