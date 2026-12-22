import jwt from "jsonwebtoken";

import {
    randomBytes,
    createHash
} from "node:crypto";

import {
    authConfig
} from "../config/auth.config.js";

export const generateAccessToken = (
    userId,
    familyId
) => {

    return jwt.sign(
        {
            sid: familyId
        },
        authConfig.accessSecret,
        {
            subject: String(userId),
            algorithm: "HS256",
            expiresIn: authConfig.accessExpiry,
            issuer: authConfig.issuer,
            audience: authConfig.audience
        }
    );
};

export const verifyAccessToken = (token) => {

    return jwt.verify(
        token,
        authConfig.accessSecret,
        {
            algorithms: ["HS256"],
            issuer: authConfig.issuer,
            audience: authConfig.audience
        }
    );
};

export const generateRefreshToken = () => {

    return randomBytes(48).toString("hex");
};

export const hashRefreshToken = (token) => {

    return createHash("sha256")
        .update(token)
        .digest("hex");
};

export const getRefreshExpiry = () => {

    return new Date(
        Date.now() +
        authConfig.refreshDays * 24 * 60 * 60 * 1000
    );
};