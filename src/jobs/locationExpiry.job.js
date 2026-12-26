import {
    expireLiveLocations
} from "../services/location.service.js";

import {
    emitEndedLocations
} from "../sockets/emitters/location.emitter.js";


// Background job configuration
const BATCH_SIZE = 200;

const MAX_BATCHES_PER_RUN = 10;

const DEFAULT_INTERVAL_MS = 60000;


// Start automatic live location expiry worker
export const startLocationExpiryJob = (
    io,
    {
        intervalMs = DEFAULT_INTERVAL_MS
    } = {}
) => {

    let timer = null;

    let currentRun = null;

    let stopped = false;


    // Execute one cleanup cycle
    const sweep = async () => {

        try {

            let totalEnded = 0;


            for (
                let batch = 0;
                batch < MAX_BATCHES_PER_RUN && !stopped;
                batch++
            ) {

                const endedSessions =
                    await expireLiveLocations(
                        BATCH_SIZE
                    );


                if (!endedSessions.length) {

                    break;
                }


                totalEnded += endedSessions.length;


                // Emit events only after transaction commit
                try {

                    await emitEndedLocations(

                        io,

                        endedSessions
                    );

                } catch {

                    console.error(
                        "Location expiry socket notification failed"
                    );
                }


                if (endedSessions.length < BATCH_SIZE) {

                    break;
                }
            }


            if (totalEnded > 0) {

                console.log(
                    `[LocationExpiry] Terminated ${totalEnded} session(s)`
                );
            }

        } catch (error) {

            console.error(

                "[LocationExpiry] Cleanup failed",

                {
                    name: error.name,
                    code: error.code
                }
            );
        }
    };


    // Schedule next execution
    const tick = () => {

        if (stopped) {

            return;
        }


        currentRun = sweep().finally(() => {

            currentRun = null;


            if (!stopped) {

                timer = setTimeout(

                    tick,

                    intervalMs
                );
            }
        });
    };


    console.log(

        `[LocationExpiry] Worker started (${intervalMs / 1000}s interval)`
    );


    // Immediately process expired sessions on startup
    tick();


    // Return graceful shutdown function
    return async () => {

        stopped = true;


        if (timer) {

            clearTimeout(timer);

            timer = null;
        }


        if (currentRun) {

            await currentRun;
        }


        console.log(

            "[LocationExpiry] Worker stopped"
        );
    };
};