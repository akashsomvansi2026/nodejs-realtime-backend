import * as service
    from "../services/auth.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

import {
    getIO
} from "../sockets/index.js";

import {
    emitSessionRevoked
} from "../sockets/emitters/session.emitter.js";


// Publish session revocation after database commit
const publishRevocation = (revocation) => {

    if (!revocation) {

        return;
    }

    try {

        const io = getIO();

        emitSessionRevoked(
            io,
            revocation
        );

    } catch {

        console.error(
            "Session revocation notification failed"
        );
    }
};


// Register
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


// Login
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


// Refresh
export const refresh = asyncHandler(

    async (req, res) => {

        try {

            const tokens = await service.refresh(
                req.validated.body.refreshToken
            );

            res.set("Cache-Control", "no-store");

            res.status(200).json({

                success: true,

                message: "Token refreshed successfully",

                data: tokens
            });

        } catch (error) {


            // Reused refresh token can revoke a session
            if (error.revocation) {

                publishRevocation(
                    error.revocation
                );
            }

            throw error;
        }
    }
);


// Logout
export const logout = asyncHandler(

    async (req, res) => {

        const revocation = await service.logout(
            req.validated.body.refreshToken
        );


        // PostgreSQL transaction already committed
        publishRevocation(revocation);

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message: "Logout successful"
        });
    }
);


// Get profile
export const getProfile = asyncHandler(

    async (req, res) => {

        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            data: req.user
        });
    }
);