import * as service
    from "../services/auth.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

export const register = asyncHandler(

    async (req, res) => {

        const user = await service.register(
            req.validated.body
        );

        res.status(201).json({

            success: true,

            message: "Registration successful",

            data: user
        });
    }
);

export const login = asyncHandler(

    async (req, res) => {

        const data = await service.login(
            req.validated.body
        );

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message: "Login successful",

            data
        });
    }
);

export const refresh = asyncHandler(

    async (req, res) => {

        const tokens = await service.refresh(
            req.validated.body.refreshToken
        );

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message: "Token refreshed successfully",

            data: tokens
        });
    }
);

export const logout = asyncHandler(

    async (req, res) => {

        await service.logout(
            req.validated.body.refreshToken
        );

        res.status(200).json({

            success: true,

            message: "Logout successful"
        });
    }
);

export const getProfile = asyncHandler(

    async (req, res) => {

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            data: req.user
        });
    }
);