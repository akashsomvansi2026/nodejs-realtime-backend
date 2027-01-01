import { pool } from "../config/database.js";
import { log, errorFields } from "../utils/logger.js";

let draining = false;
let pendingCheck;

export function markDraining() {
    draining = true;
}

export function liveness(req, res) {
    res.set("Cache-Control", "no-store").status(draining ? 503 : 200).json({ success: !draining });
}

export async function readiness(req, res) {
    res.set("Cache-Control", "no-store");
    if (!draining) {
        // Coalesce probes and limit the response time, including pool acquisition.
        pendingCheck ??= pool.query({ text: "SELECT 1", query_timeout: 3000 })
            .then(() => true, error => {
                log("error", "database_readiness_failed", errorFields(error));
                return false;
            }).finally(() => { pendingCheck = undefined; });
        let timer;
        const available = await Promise.race([
            pendingCheck,
            new Promise(resolve => { timer = setTimeout(() => resolve(false), 4000); })
        ]).finally(() => clearTimeout(timer));
        if (available && !draining) {
            return res.json({ success: true, database: "Connected" });
        }
    }
    return res.status(503).json({ success: false, message: "Database unavailable" });
}
