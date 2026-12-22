import * as service
    from "../services/user.service.js";

import {
    asyncHandler
} from "../utils/asyncHandler.js";

import { AppError } from "../utils/AppError.js";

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