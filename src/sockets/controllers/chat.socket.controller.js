import { sendMessageSchema, receiptSchema } from "../../validators/chat.validator.js";
import * as chatService from "../../services/chat.service.js";
import { emitMessage, emitConversationUpdates, emitReceipts } from "../emitters/chat.emitter.js";
import { socketSuccess, socketFailure } from "../utils/socketResponse.js";
import { AppError } from "../../utils/AppError.js";

export const sendMessage = async (io, socket, payload, callback) => {
    const result = sendMessageSchema.safeParse(payload);
    if (!result.success) {
        return callback(socketFailure("Invalid message payload", "VALIDATION_ERROR"));
    }

    const { receiverId, message, clientMessageId } = result.data;
    try {
        const data = await chatService.sendMessage(socket.data.user.id, receiverId, message, clientMessageId);
        if (!data.isDuplicate) {
            emitMessage(io, data.message);
            emitConversationUpdates(io, data.snapshots);
        }
        callback(socketSuccess(data.isDuplicate ? "Message already saved" : "Message saved successfully", data.message));
    } catch (error) {
        if (error instanceof AppError) {
            return callback(socketFailure(error.message, error.code || "MESSAGE_REJECTED"));
        }
        throw error;
    }
};

export const acknowledgeReceipt = async (io, socket, payload, callback, mode) => {
    const result = receiptSchema.safeParse(payload);
    if (!result.success) {
        return callback(socketFailure("Invalid receipt payload", "VALIDATION_ERROR"));
    }
    try {
        const data = await chatService.acknowledgeReceipt(socket.data.user.id, result.data, mode);
        emitReceipts(io, data);
        callback(socketSuccess("Receipt saved", {
            message: data.message,
            conversation: data.conversation
        }));
    } catch (error) {
        if (error instanceof AppError) {
            return callback(socketFailure(error.message, "RECEIPT_REJECTED"));
        }
        throw error;
    }
};
