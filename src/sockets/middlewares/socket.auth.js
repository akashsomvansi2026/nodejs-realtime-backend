import {
    verifyAccessToken
} from "../../utils/token.js";

import {

    findUserById,

    findActiveSession

} from "../../repositories/auth.repository.js";


const UUID_PATTERN =

    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


export const socketAuth = async (

    socket,

    next

) => {

    try {

        const token =
            socket.handshake.auth?.token;


        if (

            !token ||

            typeof token !== "string"

        ) {

            return next(

                new Error("Authentication required")
            );
        }


        const decoded = verifyAccessToken(token);


        const userId = Number(
            decoded.sub
        );


        const sessionId = decoded.sid;


        if (

            !Number.isInteger(userId) ||

            userId <= 0 ||

            userId > 2147483647 ||

            typeof sessionId !== "string" ||

            !UUID_PATTERN.test(sessionId) ||

            !Number.isFinite(decoded.exp)

        ) {

            return next(

                new Error("Invalid socket identity")
            );
        }


        // Verify user account
        const user = await findUserById(

            userId
        );


        if (!user?.is_active) {

            return next(

                new Error("Account unavailable")
            );
        }


        // Verify authentication session family
        const session = await findActiveSession(

            userId,

            sessionId
        );


        if (!session) {

            return next(

                new Error("Session expired")
            );
        }


        // Verify JWT again after database operations
        verifyAccessToken(token);


        socket.data.user = user;

        socket.data.sessionId = sessionId;

        socket.data.accessToken = token;

        socket.data.tokenExpiry = decoded.exp;


        next();

    } catch {

        next(

            new Error(
                "Invalid or expired access token"
            )
        );
    }
};