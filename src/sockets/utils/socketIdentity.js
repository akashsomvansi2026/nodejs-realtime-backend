import {
    verifyAccessToken
} from "../../utils/token.js";

import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";


const UUID_PATTERN =

    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


// Disconnect invalid authentication session
export const disconnectUnauthorizedSocket = (

    socket

) => {

    if (!socket.connected) {

        return;
    }


    socket.emit(

        SOCKET_EVENTS.SESSION.EXPIRED
    );


    socket.disconnect(true);
};


// Validate connected socket identity
export const getSocketActor = (socket) => {

    if (!socket?.connected) {

        return null;
    }


    try {

        const accessToken =
            socket.data.accessToken;


        if (

            typeof accessToken !== "string" ||

            !accessToken

        ) {

            throw new Error(
                "Authentication required"
            );
        }


        // Verify JWT signature and expiry
        const decoded = verifyAccessToken(

            accessToken
        );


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

            !Number.isFinite(decoded.exp) ||

            decoded.exp * 1000 <= Date.now()

        ) {

            throw new Error(
                "Invalid socket identity"
            );
        }


        // Confirm token belongs to connected socket
        if (

            Number(socket.data.user?.id) !== userId ||

            String(socket.data.sessionId).toLowerCase() !==
                sessionId.toLowerCase()

        ) {

            throw new Error(
                "Socket identity mismatch"
            );
        }


        return {

            userId,

            sessionId
        };

    } catch {

        disconnectUnauthorizedSocket(socket);

        return null;
    }
};