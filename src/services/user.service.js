import * as repository
    from "../repositories/user.repository.js";

import {
    hashPassword
} from "../utils/password.js";

// Create user
export const createUser = async (data) => {

    const passwordHash = await hashPassword(
        data.password
    );

    return repository.createUser(

        data.name,

        data.email,

        data.phone ?? null,

        passwordHash
    );
};

// Get all users
export const getAllUsers = async () => {

    return repository.getAllUsers();
};

// Get user by ID
export const getUserById = async (id) => {

    return repository.getUserById(id);
};

// Update user
export const updateUser = async (id, data) => {

    return repository.updateUser(

        id,

        data.name,

        data.email,

        data.phone ?? null
    );
};

// Delete user
export const deleteUser = async (id) => {

    return repository.deleteUser(id);
};