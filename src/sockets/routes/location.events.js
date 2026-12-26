import {

    LOCATION_SOCKET_EVENTS

} from "../../constants/location.constants.js";

import * as locationController
    from "../controllers/location.socket.controller.js";

import {

    socketHandler

} from "../utils/socketHandler.js";


// ===========================================
// REGISTER LIVE LOCATION EVENTS
// ===========================================

export const registerLocationEvents = (

    io,

    socket

) => {

    socket.on(

        LOCATION_SOCKET_EVENTS.UPDATE,

        socketHandler(

            (payload, callback) =>

                locationController.updateLiveLocation(

                    io,

                    socket,

                    payload,

                    callback

                )

        )

    );
};