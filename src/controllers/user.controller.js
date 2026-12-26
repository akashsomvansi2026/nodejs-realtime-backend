import * as service
    from "../services/user.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

import { AppError } from "../utils/AppError.js";
import {
    getIO
} from "../sockets/index.js";

import {
    emitAccountDeactivated
} from "../sockets/emitters/session.emitter.js";


export const createUser = asyncHandler(

    async (req, res) => {

        const user = await service.createUser(
            req.validated.body
        );

        res.status(201).json({

            success: true,

            message: "User created successfully",

            data: user
        });
    }
);

export const getAllUsers = asyncHandler(

    async (req, res) => {

        const users = await service.getAllUsers();

        res.status(200).json({

            success: true,

            data: users
        });
    }
);

export const getUserById = asyncHandler(

    async (req, res) => {

        const user = await service.getUserById(
            req.validated.params.id
        );

        if (!user) {

            throw new AppError(
                "User not found",
                404
            );
        }

        res.status(200).json({

            success: true,

            data: user
        });
    }
);

export const updateUser = asyncHandler(

    async (req, res) => {

        const user = await service.updateUser(
            req.validated.params.id,
            req.validated.body
        );

        if (!user) {

            throw new AppError(
                "User not found",
                404
            );
        }

        res.status(200).json({

            success: true,

            message: "User updated successfully",

            data: user
        });
    }
);

export const deleteUser = asyncHandler(

    async (req, res) => {

        const user = await service.deleteUser(
            req.validated.params.id
        );

        if (!user) {

            throw new AppError(
                "User not found",
                404
            );
        }

        res.status(200).json({

            success: true,

            message: "User deleted successfully",

            data: user
        });
    }
);
// Activate or deactivate user
export const updateUserStatus = asyncHandler(

    async (req, res) => {

        const id = req.validated.params.id;

        const { isActive } = req.validated.body;


        const result = await service.changeUserStatus(

            id,

            isActive,

            req.user.id
        );


        // Publish socket events after database commit
        if (!isActive) {

            try {

                emitAccountDeactivated(

                    getIO(),

                    result
                );

            } catch {

                console.error(
                    "Account deactivation notification failed"
                );
            }
        }


        res.set("Cache-Control", "no-store");

        res.status(200).json({

            success: true,

            message: isActive
                ? "User activated successfully"
                : "User deactivated successfully",

            data: result.user
        });
    }
);