import { getIO } from "../sockets/index.js";
import { emitReceipts } from "../sockets/emitters/chat.emitter.js";
import * as chatService
    from "../services/chat.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

export const getConversations = asyncHandler(
    async (req, res) => {

        const userId = req.user.id;

        const { page, limit } =
            req.validated.query;

        const data =
            await chatService.getConversations(
                userId,
                page,
                limit
            );

        res.status(200).json({

            success: true,

            message: "Conversations fetched",

            data,

            pagination: {
                page,
                limit
            }
        });
    }
);

export const getMessages = asyncHandler(
    async (req, res) => {

        const userId = req.user.id;

        const { conversationId } =
            req.validated.params;

        const { page, limit } =
            req.validated.query;

        const data =
            await chatService.getMessages(
                userId,
                conversationId,
                page,
                limit
            );

        res.status(200).json({

            success: true,

            message: "Messages fetched",

            data,

            pagination: {
                page,
                limit
            }
        });
    }
);

export const getUnreadCount = asyncHandler(async (req, res) => {
    const data = await chatService.getUnreadCount(req.user.id);
    res.status(200).json({ success: true, message: "Unread count fetched", data });
});

export const readConversation = asyncHandler(async (req, res) => {
    const result = await chatService.acknowledgeReceipt(req.user.id, {
        ...req.validated.params,
        ...req.validated.body
    }, "conversation");
    emitReceipts(getIO(), result);
    res.status(200).json({
        success: true,
        message: "Receipt saved",
        data: { message: result.message, conversation: result.conversation }
    });
});
