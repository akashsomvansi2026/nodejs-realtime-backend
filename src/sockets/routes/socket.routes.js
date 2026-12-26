import {

    SOCKET_EVENTS

} from "../../constants/socket.events.js";

import {

    registerChatEvents

} from "./chat.events.js";

import {

    registerLocationEvents

} from "./location.events.js";


// ===========================================
// REGISTER ALL SOCKET ROUTES
// ===========================================

export const registerSocketRoutes = (

    io,

    socket

) => {


    // =======================================
    // SERVER PING / PONG
    // =======================================

    socket.on(

        SOCKET_EVENTS.APP.PING,

        () => {

            socket.emit(

                SOCKET_EVENTS.APP.PONG,

                {

                    message: "Server is active",

                    timestamp:

                        new Date().toISOString()

                }

            );
        }
    );


    // =======================================
    // CHAT EVENTS
    // =======================================

    registerChatEvents(

        io,

        socket

    );


    // =======================================
    // LIVE LOCATION EVENTS
    // =======================================

    registerLocationEvents(

        io,

        socket

    );

};