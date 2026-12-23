import { z } from "zod";

export const sendMessageSchema = z.object({

    receiverId: z.number()
        .int()
        .positive()
        .max(2147483647),

    clientMessageId: z.string()
        .uuid(),

    message: z.string()
        .trim()
        .min(1)
        .max(2000)

}).strict();

export const conversationIdSchema = z.object({

    conversationId: z.string()
        .uuid()

});

export const paginationSchema = z.object({

    page: z.coerce.number()
        .int()
        .min(1)
        .max(10000)
        .default(1),

    limit: z.coerce.number()
        .int()
        .min(1)
        .max(100)
        .default(20)

});
export const receiptSchema = z.object({
    conversationId: z.string().uuid(),
    messageId: z.string().uuid()
}).strict();

export const readBodySchema = receiptSchema.pick({ messageId: true });
