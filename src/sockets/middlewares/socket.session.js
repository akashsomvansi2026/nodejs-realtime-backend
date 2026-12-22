import {
    verifyAccessToken
} from "../../utils/token.js";

import {
    findUserById,
    findActiveSession
} from "../../repositories/auth.repository.js";

import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

export const registerSocketSession = (socket) => {

    const expireSession = () => {

        socket.emit(SOCKET_EVENTS.SESSION.EXPIRED);

        socket.disconnect(true);
    };

    const expiryTimer = setTimeout(

        expireSession,

        Math.max(
            0,
            socket.data.tokenExpiry * 1000 - Date.now()
        )
    );

    socket.use(async (packet, next) => {

        try {

            verifyAccessToken(socket.data.accessToken);

            const user = await findUserById(
                socket.data.user.id
            );

            const session = await findActiveSession(
                socket.data.user.id,
                socket.data.sessionId
            );

            if (!user?.is_active || !session) {

                expireSession();

                return next(
                    new Error("Session expired")
                );
            }

            next();

        } catch {

            expireSession();

            next(new Error("Unauthorized"));
        }
    });

    socket.once("disconnect", () => {

        clearTimeout(expiryTimer);
    });
};