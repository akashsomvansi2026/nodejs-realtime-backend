import {

    locationUpdateSchema

} from "../../validators/location.validator.js";

import * as locationService
    from "../../services/location.service.js";

import {

    emitLocationUpdated,

    emitLocationEnded

} from "../emitters/location.emitter.js";

import {

    socketSuccess,

    socketFailure

} from "../utils/socketResponse.js";

import {

    AppError

} from "../../utils/AppError.js";


// ============================================
// LOCATION ERROR MESSAGES
// ============================================

const LOCATION_ERROR_MESSAGES = Object.freeze({

    SESSION_INACTIVE:
        "Live location sharing has ended",

    STALE_SEQUENCE:
        "Location update sequence is outdated",

    SEQUENCE_CONFLICT:
        "Location sequence already used",

    STALE_TIMESTAMP:
        "Location timestamp is invalid or outdated",

    RATE_LIMITED:
        "Location updates are too frequent",

    LOCATION_UPDATE_REJECTED:
        "Location update rejected"

});


// ============================================
// GET AUTHENTICATED SOCKET USER
// ============================================

const getActor = (socket) => ({

    userId: socket.data.user.id,

    sessionId: socket.data.sessionId

});


// ============================================
// MAP APPLICATION ERRORS TO SOCKET CODES
// ============================================

const getSocketErrorCode = (error) => {

    if (error.code) {

        return error.code;
    }

    switch (error.statusCode) {

        case 400:

            return "VALIDATION_ERROR";

        case 401:

            return "SESSION_EXPIRED";

        case 403:

            return "LOCATION_ACCESS_DENIED";

        case 404:

            return "SESSION_NOT_FOUND";

        case 409:

            return "LOCATION_UPDATE_REJECTED";

        case 429:

            return "RATE_LIMITED";

        default:

            return "LOCATION_ERROR";
    }
};


// ============================================
// SAFE SOCKET EMISSION
// ============================================

const publish = (callback) => {

    try {

        callback();

    } catch {

        console.error(

            "Location socket broadcast failed"

        );
    }
};


// ============================================
// HANDLE LIVE GPS LOCATION UPDATE
// ============================================

export const updateLiveLocation = async (

    io,

    socket,

    payload,

    callback

) => {

    try {

        // 1. Validate incoming GPS payload

        const validation =

            locationUpdateSchema.safeParse(

                payload

            );

        if (!validation.success) {

            return callback(

                socketFailure(

                    "Invalid location payload",

                    "VALIDATION_ERROR"

                )

            );
        }


        // 2. Get trusted authenticated identity

        if (

            !socket.data.user ||

            !socket.data.sessionId

        ) {

            return callback(

                socketFailure(

                    "Authentication required",

                    "SESSION_EXPIRED"

                )

            );
        }

        const actor = getActor(socket);


        // 3. Process location through service layer

        const result =

            await locationService.updateLiveLocation(

                actor,

                validation.data

            );


        // 4. Notify participants if sharing ended

        if (result.stateChanged) {

            publish(() => {

                emitLocationEnded(

                    io,

                    result.session

                );
            });
        }


        // 5. Handle rejected updates

        if (!result.accepted) {

            const message =

                LOCATION_ERROR_MESSAGES[result.code] ||

                "Unable to update live location";

            return callback({

                ...socketFailure(

                    message,

                    result.code

                ),

                data: {

                    session: result.session

                }

            });
        }


        // 6. Broadcast newly accepted GPS update

        if (!result.isDuplicate) {

            publish(() => {

                emitLocationUpdated(

                    io,

                    result.session

                );
            });
        }


        // 7. Return acknowledgment to sender

        return callback(

            socketSuccess(

                result.isDuplicate

                    ? "Location update already processed"

                    : "Live location updated successfully",

                {

                    session: result.session,

                    isDuplicate: result.isDuplicate

                }

            )

        );

    } catch (error) {

        // 8. Handle expected application errors

        if (error instanceof AppError) {

            return callback(

                socketFailure(

                    error.message,

                    getSocketErrorCode(error)

                )

            );
        }


        // 9. Handle unexpected errors without
        // exposing sensitive location or auth data

        console.error(
            "Location socket processing failed",
            process.env.NODE_ENV === "development"
                ? { name: error.name, code: error.code, message: error.message, stack: error.stack }
                : { name: error.name, code: error.code }
        );

        return callback(

            socketFailure(

                "Unable to process location update",

                "INTERNAL_ERROR"

            )

        );
    }
};