import "dotenv/config";

const secret = process.env.JWT_ACCESS_SECRET;

const refreshDays = Number(
    process.env.REFRESH_TOKEN_DAYS || 7
);

const accessExpiry =
    process.env.JWT_ACCESS_EXPIRY || "15m";

if (!secret || !/^[a-f0-9]{128}$/i.test(secret)) {
    throw new Error(
        "JWT_ACCESS_SECRET must be a generated 64-byte hex secret"
    );
}

if (!Number.isInteger(refreshDays) || refreshDays < 1) {
    throw new Error("Invalid REFRESH_TOKEN_DAYS");
}

if (!/^[1-9]\d*[smh]$/.test(accessExpiry)) {
    throw new Error("Invalid JWT_ACCESS_EXPIRY");
}

export const authConfig = Object.freeze({
    accessSecret: secret,
    accessExpiry,

    issuer:
        process.env.JWT_ISSUER || "node-backend",

    audience:
        process.env.JWT_AUDIENCE || "node-backend-api",

    refreshDays
});