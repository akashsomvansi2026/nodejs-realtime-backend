import {
    sendMessageSchema
} from "../../validators/chat.validator.js";

import * as chatService
    from "../../services/chat.service.js";

import {
    emitMessage
} from "../emitters/chat.emitter.js";

import {
    socketSuccess,
    socketFailure
} from "../utils/socketResponse.js";

import {
    AppError
} from "../../utils/AppError.js";

export const sendMessage = async (
    io,
    socket,
    payload,
    callback
) => {

    const result =
        sendMessageSchema.safeParse(payload);

    if (!result.success) {

        return callback(
            socketFailure(
                "Invalid message payload",
                "VALIDATION_ERROR"
            )
        );
    }

    const {
        receiverId,
        message,
        clientMessageId
    } = result.data;

    const senderId = socket.data.user.id;

    try {

        const data = await chatService.sendMessage(
            senderId,
            receiverId,
            message,
            clientMessageId
        );

        if (!data.isDuplicate) {

            emitMessage(io, data.message);
        }

        callback(

            socketSuccess(

                data.isDuplicate
                    ? "Message already saved"
                    : "Message saved successfully",

                data.message
            )
        );

    } catch (error) {

        if (error instanceof AppError) {

            return callback(

                socketFailure(

                    error.message,

                    error.code === "CONTACT_REQUIRED"
                        ? "CONTACT_REQUIRED"
                        : "MESSAGE_REJECTED"
                )
            );
        }

        throw error;
    }
};