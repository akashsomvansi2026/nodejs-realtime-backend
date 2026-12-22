import {
    verifyAccessToken
} from "../../utils/token.js";

import {
    findUserById,
    findActiveSession
} from "../../repositories/auth.repository.js";

export const socketAuth = async (socket, next) => {

    try {

        const token = socket.handshake.auth?.token;

        if (!token || typeof token !== "string") {
            return next(
                new Error("Authentication required")
            );
        }

        const decoded = verifyAccessToken(token);

        const userId = Number(decoded.sub);

        if (
            !Number.isInteger(userId) ||
            userId <= 0 ||
            userId > 2147483647
        ) {
            return next(new Error("Invalid user"));
        }

        const user = await findUserById(userId);

        if (!user?.is_active) {
            return next(new Error("Unauthorized"));
        }

        const session = await findActiveSession(
            userId,
            decoded.sid
        );

        if (!session) {
            return next(new Error("Session expired"));
        }

        socket.data.user = user;
        socket.data.sessionId = decoded.sid;
        socket.data.accessToken = token;
        socket.data.tokenExpiry = decoded.exp;

        next();

    } catch {

        next(
            new Error("Invalid or expired access token")
        );
    }
};