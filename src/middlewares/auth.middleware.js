import {
    verifyAccessToken
} from "../utils/token.js";

import * as repository
    from "../repositories/auth.repository.js";

import { AppError } from "../utils/AppError.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

export const authenticate = asyncHandler(

    async (req, res, next) => {

        const authorization =
            req.headers.authorization;

        const match = authorization?.match(
            /^Bearer\s+(\S+)$/i
        );

        if (!match) {

            throw new AppError(
                "Authentication required",
                401
            );
        }

        let payload;

        try {

            payload = verifyAccessToken(match[1]);

        } catch {

            throw new AppError(
                "Invalid or expired access token",
                401
            );
        }

        const userId = Number(payload.sub);

        if (
            !Number.isInteger(userId) ||
            userId <= 0 ||
            userId > 2147483647 ||
            typeof payload.sid !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                .test(payload.sid)
        ) {

            throw new AppError(
                "Invalid access token",
                401
            );
        }

        const user =
            await repository.findUserById(userId);

        if (!user || !user.is_active) {

            throw new AppError(
                "Account unavailable",
                401
            );
        }

        const session =
            await repository.findActiveSession(
                user.id,
                payload.sid
            );

        if (!session) {

            throw new AppError(
                "Session expired or revoked",
                401
            );
        }

        req.user = user;

        req.sessionId = payload.sid;

        next();
    }
);

export const authorize = (...allowedRoles) => {

    return (req, res, next) => {

        if (!req.user) {

            return next(
                new AppError(
                    "Authentication required",
                    401
                )
            );
        }

        if (!allowedRoles.includes(req.user.role)) {

            return next(
                new AppError(
                    "Access denied",
                    403
                )
            );
        }

        next();
    };
};