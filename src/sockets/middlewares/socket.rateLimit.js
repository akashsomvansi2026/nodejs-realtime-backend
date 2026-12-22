export const registerSocketRateLimit = (socket) => {

    const WINDOW_MS = 10000;
    const MAX_EVENTS = 30;

    let eventCount = 0;
    let windowStart = Date.now();

    socket.use((packet, next) => {

        const now = Date.now();

        if (now - windowStart >= WINDOW_MS) {

            eventCount = 0;
            windowStart = now;
        }

        eventCount++;

        if (eventCount > MAX_EVENTS) {

            return next(
                new Error("Too many socket events")
            );
        }

        next();
    });
};