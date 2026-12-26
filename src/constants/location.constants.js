// ================================
// MESSAGE TYPES
// ================================

export const MESSAGE_TYPES = Object.freeze({

    TEXT: "TEXT",

    LOCATION: "LOCATION",

    LIVE_LOCATION: "LIVE_LOCATION"

});


// ================================
// LIVE LOCATION DURATIONS
// ================================

export const LOCATION_DURATIONS = Object.freeze({

    FIFTEEN_MINUTES: 900,

    ONE_HOUR: 3600,

    EIGHT_HOURS: 28800

});


// ================================
// ALLOWED DURATIONS
// ================================

export const ALLOWED_LOCATION_DURATIONS =
    Object.freeze(
        Object.values(LOCATION_DURATIONS)
    );


// ================================
// LIVE LOCATION SESSION STATUS
// ================================

export const LOCATION_STATUS = Object.freeze({

    ACTIVE: "ACTIVE",

    STOPPED: "STOPPED",

    EXPIRED: "EXPIRED",

    BLOCKED: "BLOCKED",

    CONTACT_REVOKED: "CONTACT_REVOKED",

    SESSION_REVOKED: "SESSION_REVOKED",

    ACCOUNT_UNAVAILABLE: "ACCOUNT_UNAVAILABLE"

});


// ================================
// ALLOWED SESSION END REASONS
// ================================

export const LOCATION_END_REASONS =
    Object.freeze(
        Object.values(LOCATION_STATUS)
            .filter(status =>
                status !== LOCATION_STATUS.ACTIVE
            )
    );


// ================================
// GPS VALIDATION LIMITS
// ================================

export const LOCATION_LIMITS = Object.freeze({

    MIN_LATITUDE: -90,

    MAX_LATITUDE: 90,

    MIN_LONGITUDE: -180,

    MAX_LONGITUDE: 180,

    MIN_ACCURACY: 0,

    MAX_ACCURACY: 100000,

    MIN_SPEED: 0,

    MAX_SPEED: 1000,

    MIN_HEADING: 0,

    MAX_HEADING: 360,

    MAX_SEQUENCE: "9223372036854775807"

});


// ================================
// LOCATION UPDATE CONFIGURATION
// ================================

export const LOCATION_CONFIG = Object.freeze({

    DEFAULT_DURATION_SECONDS:
        LOCATION_DURATIONS.ONE_HOUR,

    MIN_UPDATE_INTERVAL_MS: 2000,

    RECOMMENDED_UPDATE_INTERVAL_MS: 5000,

    STATIONARY_UPDATE_INTERVAL_MS: 30000,

    MIN_DISTANCE_METERS: 5,

    STALE_LOCATION_TIMEOUT_MS: 60000,

    MAX_RECORDED_AGE_MS: 120000,

    MAX_FUTURE_CLOCK_SKEW_MS: 30000

});


// ================================
// SOCKET.IO LOCATION EVENTS
// ================================

export const LOCATION_SOCKET_EVENTS = Object.freeze({

    UPDATE: "location:update",

    STARTED: "location:started",

    UPDATED: "location:updated",

    STOPPED: "location:stopped",

    EXPIRED: "location:expired"

});


// ================================
// LOCATION MESSAGE PREVIEWS
// ================================

export const LOCATION_MESSAGE_PREVIEWS = Object.freeze({

    LOCATION: "Location",

    LIVE_LOCATION: "Live location"

});
// Live location freshness states
export const LOCATION_FRESHNESS = Object.freeze({

    LIVE: "LIVE",

    STALE: "STALE",

    WAITING_FOR_LOCATION: "WAITING_FOR_LOCATION",

    ENDED: "ENDED"
});