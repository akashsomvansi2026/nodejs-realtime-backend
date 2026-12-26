import {
    SOCKET_EVENTS
} from "../../constants/socket.events.js";

import {
    emitEndedLocations
} from "./location.emitter.js";


const disconnectRevokedSessions = (

    io,

    userId,

    familyIds

) => {

    const revokedFamilies = new Set(

        familyIds.map(

            id => String(id).toLowerCase()
        )
    );


    for (const socket of io.sockets.sockets.values()) {

        const sameUser =

            Number(socket.data.user?.id) ===
                Number(userId);


        const revokedSession =

            revokedFamilies.has(

                String(
                    socket.data.sessionId
                ).toLowerCase()
            );


        if (!sameUser || !revokedSession) {

            continue;
        }


        socket.emit(

            SOCKET_EVENTS.SESSION.EXPIRED
        );


        socket.disconnect(true);
    }
};


// Single session revocation
export const emitSessionRevoked = async (

    io,

    revocation

) => {

    if (!revocation) {

        return;
    }


    disconnectRevokedSessions(

        io,

        revocation.userId,

        [revocation.revokedSessionId]
    );


    await emitEndedLocations(

        io,

        revocation.endedSessions
    );
};


// Account deactivation
export const emitAccountDeactivated = async (

    io,

    result

) => {

    disconnectRevokedSessions(

        io,

        result.user.id,

        result.revokedFamilyIds
    );


    await emitEndedLocations(

        io,

        result.endedSessions
    );
};