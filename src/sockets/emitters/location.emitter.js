import {

    LOCATION_STATUS,

    LOCATION_SOCKET_EVENTS

} from "../../constants/location.constants.js";

import {

    withAuthorizedLocationDelivery

} from "../../services/location.service.js";

import {

    getSocketActor,

    disconnectUnauthorizedSocket

} from "../utils/socketIdentity.js";


// ============================================
// FIND CONNECTED PARTICIPANT DEVICES
// ============================================

const getParticipantSockets = (

    io,

    session

) => {

    const participants = new Set([

        Number(session.ownerUserId),

        Number(session.recipientUserId)
    ]);


    return Array.from(

        io.sockets.sockets.values()

    ).filter(socket => {

        return (

            socket.connected &&

            participants.has(
                Number(socket.data.user?.id)
            )
        );
    });
};


// ============================================
// DELIVER LOCATION TO AUTHORIZED SOCKETS
// ============================================

const emitAuthorizedLocation = async (

    io,

    session,

    eventName,

    terminal = false

) => {

    if (!io || !session?.id) {

        return;
    }


    try {

        const sockets = getParticipantSockets(

            io,

            session
        );


        // Sequential checks avoid unnecessary
        // PostgreSQL connection pool pressure.
        for (const socket of sockets) {

            const actor = getSocketActor(socket);


            if (!actor) {

                continue;
            }


            try {

                await withAuthorizedLocationDelivery(

                    actor,

                    session.id,

                    terminal,

                    payload => {


                        // Authentication may have expired
                        // while waiting for database locks.
                        const currentActor =
                            getSocketActor(socket);


                        if (

                            !currentActor ||

                            currentActor.userId !== actor.userId ||

                            currentActor.sessionId.toLowerCase() !==
                                actor.sessionId.toLowerCase()

                        ) {

                            return false;
                        }


                        if (!terminal) {

                            const expiresAt = new Date(

                                payload.expiresAt

                            ).getTime();


                            if (

                                !Number.isFinite(expiresAt) ||

                                expiresAt <= Date.now() ||

                                payload.status !== LOCATION_STATUS.ACTIVE

                            ) {

                                return false;
                            }
                        }


                        // Select event from authoritative
                        // database lifecycle state.
                        const deliveryEvent = terminal

                            ? payload.status === LOCATION_STATUS.EXPIRED

                                ? LOCATION_SOCKET_EVENTS.EXPIRED

                                : LOCATION_SOCKET_EVENTS.STOPPED

                            : eventName;


                        // Direct delivery to one
                        // authenticated device.
                        socket.emit(

                            deliveryEvent,

                            payload
                        );


                        return true;
                    }
                );

            } catch (error) {


                // Authentication revoked or expired
                if (error.statusCode === 401) {

                    disconnectUnauthorizedSocket(

                        socket
                    );

                    continue;
                }


                // Device is not authorized for this
                // location session.
                if (

                    error.statusCode === 403 ||

                    error.statusCode === 404

                ) {

                    continue;
                }


                // Fail closed on database errors.
                // Never broadcast coordinates as fallback.
                console.error(

                    "Authorized location delivery failed",

                    {

                        name: error.name,

                        code: error.code
                    }
                );
            }
        }

    } catch (error) {

        console.error(

            "Location notification failed",

            {

                name: error.name,

                code: error.code
            }
        );
    }
};


// ============================================
// LOCATION STARTED
// ============================================

export const emitLocationStarted = async (

    io,

    session

) => {

    await emitAuthorizedLocation(

        io,

        session,

        LOCATION_SOCKET_EVENTS.STARTED
    );
};


// ============================================
// LOCATION UPDATED
// ============================================

export const emitLocationUpdated = async (

    io,

    session

) => {

    await emitAuthorizedLocation(

        io,

        session,

        LOCATION_SOCKET_EVENTS.UPDATED
    );
};


// ============================================
// LOCATION ENDED
// ============================================

export const emitLocationEnded = async (

    io,

    session

) => {

    await emitAuthorizedLocation(

        io,

        session,

        null,

        true
    );
};


// ============================================
// MULTIPLE LOCATION SESSIONS ENDED
// ============================================

export const emitEndedLocations = async (

    io,

    sessions = []

) => {

    for (const session of sessions ?? []) {

        await emitLocationEnded(

            io,

            session
        );
    }
};