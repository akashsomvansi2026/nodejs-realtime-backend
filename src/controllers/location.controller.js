import * as locationService
    from "../services/location.service.js";

import {

    asyncHandler

} from "../utils/asyncHandler.js";

import {

    getIO

} from "../sockets/index.js";

import {

    emitMessage,

    emitConversationUpdates

} from "../sockets/emitters/chat.emitter.js";

import {

    emitLocationStarted,

    emitLocationUpdated,

    emitLocationEnded

} from "../sockets/emitters/location.emitter.js";


// ===========================================
// GET AUTHENTICATED USER
// ===========================================

const getActor = (req) => ({

    userId: req.user.id,

    sessionId: req.sessionId

});


// ===========================================
// PROTECT LOCATION RESPONSES FROM CACHING
// ===========================================

const disableCache = (res) => {

    res.set(
        "Cache-Control",
        "no-store"
    );
};


// ===========================================
// SAFE SOCKET BROADCAST
// ===========================================

const publish = (callback) => {

    try {

        const io = getIO();

        callback(io);

    } catch {

        console.error(
            "Location event broadcast failed"
        );
    }
};


// ===========================================
// SHARE CURRENT LOCATION
// ===========================================

export const shareCurrentLocation = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const result =

            await locationService.shareCurrentLocation(

                actor,

                req.validated.body

            );


        // Broadcast only newly created messages

        if (!result.isDuplicate) {

            publish(io => {

                emitMessage(

                    io,

                    result.message

                );

                emitConversationUpdates(

                    io,

                    result.snapshots

                );
            });
        }


        res.status(

            result.isDuplicate ? 200 : 201

        ).json({

            success: true,

            message: result.isDuplicate

                ? "Location message already exists"

                : "Current location shared successfully",

            data: {

                message: result.message,

                isDuplicate: result.isDuplicate

            }

        });
    }
);


// ===========================================
// START LIVE LOCATION SHARING
// ===========================================

export const startLiveLocation = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const result =

            await locationService.startLiveLocation(

                actor,

                req.validated.body

            );


        if (!result.isDuplicate) {

            publish(io => {

                emitMessage(

                    io,

                    result.message

                );

                emitConversationUpdates(

                    io,

                    result.snapshots

                );

                emitLocationStarted(

                    io,

                    result.session

                );
            });

        } else if (result.stateChanged) {

            // A duplicate request may discover
            // that the previous session has ended.

            publish(io => {

                emitLocationEnded(

                    io,

                    result.session

                );
            });
        }


        res.status(

            result.isDuplicate ? 200 : 201

        ).json({

            success: true,

            message: result.isDuplicate

                ? "Existing location session returned"

                : "Live location sharing started",

            data: {

                message: result.message,

                session: result.session,

                isDuplicate: result.isDuplicate

            }

        });
    }
);


// ===========================================
// UPDATE LIVE LOCATION THROUGH REST
// ===========================================

export const updateLiveLocation = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const { sessionId } =

            req.validated.params;


        const result =

            await locationService.updateLiveLocation(

                actor,

                {

                    ...req.validated.body,

                    sessionId

                }

            );


        // Session ended during update

        if (result.stateChanged) {

            publish(io => {

                emitLocationEnded(

                    io,

                    result.session

                );
            });
        }


        // Location update rejected

        if (!result.accepted) {

            const errorMessages = {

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

            };

            const statusCode =

                result.code === "RATE_LIMITED"

                    ? 429

                    : 409;


            return res.status(statusCode).json({

                success: false,

                code: result.code,

                message:

                    errorMessages[result.code] ||

                    "Unable to update live location",

                data: {

                    session: result.session

                }

            });
        }


        // Broadcast only new GPS updates

        if (!result.isDuplicate) {

            publish(io => {

                emitLocationUpdated(

                    io,

                    result.session

                );
            });
        }


        return res.status(200).json({

            success: true,

            message: result.isDuplicate

                ? "Location update already processed"

                : "Live location updated successfully",

            data: {

                session: result.session,

                isDuplicate: result.isDuplicate

            }

        });
    }
);


// ===========================================
// GET LIVE LOCATION SESSION
// ===========================================

export const getLiveLocation = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const { sessionId } =

            req.validated.params;


        const result =

            await locationService.getLiveLocation(

                actor,

                sessionId

            );


        if (result.stateChanged) {

            publish(io => {

                emitLocationEnded(

                    io,

                    result.session

                );
            });
        }


        res.status(200).json({

            success: true,

            message: "Location session fetched",

            data: {

                session: result.session

            }

        });
    }
);


// ===========================================
// GET ACTIVE LOCATION SESSIONS
// ===========================================

export const getActiveLocations = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const {

            page,

            limit

        } = req.validated.query;


        const sessions =

            await locationService.getActiveLocations(

                actor,

                page,

                limit

            );


        res.status(200).json({

            success: true,

            message: "Active location sessions fetched",

            data: sessions,

            pagination: {

                page,

                limit

            }

        });
    }
);


// ===========================================
// STOP LIVE LOCATION SHARING
// ===========================================

export const stopLiveLocation = asyncHandler(

    async (req, res) => {

        disableCache(res);

        const actor = getActor(req);

        const { sessionId } =

            req.validated.params;


        const result =

            await locationService.stopLiveLocation(

                actor,

                sessionId

            );


        if (result.stateChanged) {

            publish(io => {

                emitLocationEnded(

                    io,

                    result.session

                );
            });
        }


        res.status(200).json({

            success: true,

            message: result.isDuplicate

                ? "Location sharing already ended"

                : "Live location sharing ended",

            data: {

                session: result.session,

                isDuplicate: result.isDuplicate

            }

        });
    }
);