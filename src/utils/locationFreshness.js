import {

    LOCATION_CONFIG,

    LOCATION_STATUS,

    LOCATION_FRESHNESS

} from "../constants/location.constants.js";


// Convert timestamp to milliseconds safely
const getTimestamp = (value) => {

    if (value == null) {

        return null;
    }

    const timestamp = new Date(value).getTime();

    return Number.isFinite(timestamp)

        ? timestamp

        : null;
};


// Calculate current location freshness
export const getLocationFreshness = (

    session,

    nowMs = Date.now()

) => {

    const serverTime =
        new Date(nowMs).toISOString();


    // Session has already ended
    if (

        session.status !== LOCATION_STATUS.ACTIVE

    ) {

        return {

            freshness: LOCATION_FRESHNESS.ENDED,

            staleAt: null,

            serverTime
        };
    }


    // No GPS coordinates received yet
    if (!session.position) {

        return {

            freshness:
                LOCATION_FRESHNESS.WAITING_FOR_LOCATION,

            staleAt: null,

            serverTime
        };
    }


    // Actual GPS recording time
    const recordedAt = getTimestamp(

        session.position.recordedAt
    );


    // Server-side update time
    const lastUpdatedAt = getTimestamp(

        session.lastUpdatedAt
    );


    // Invalid timestamp: do not mark location as live
    if (

        recordedAt === null ||

        lastUpdatedAt === null

    ) {

        return {

            freshness: LOCATION_FRESHNESS.STALE,

            staleAt: null,

            serverTime
        };
    }


    // Prevent delayed GPS uploads from appearing fresh
    const referenceTime = Math.min(

        recordedAt,

        lastUpdatedAt
    );


    const staleAtMs =

        referenceTime +

        LOCATION_CONFIG.STALE_LOCATION_TIMEOUT_MS;


    const freshness =

        nowMs >= staleAtMs

            ? LOCATION_FRESHNESS.STALE

            : LOCATION_FRESHNESS.LIVE;


    return {

        freshness,

        staleAt: new Date(staleAtMs).toISOString(),

        serverTime
    };
};