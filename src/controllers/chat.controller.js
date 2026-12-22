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