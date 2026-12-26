import { AppError } from "../utils/AppError.js";

export const errorHandler = (
    err,
    req,
    res,
    next
) => {

    if (res.headersSent) {
        return next(err);
    }

    let statusCode = 500;

    let message = "Internal server error";

    if (err instanceof AppError) {

        statusCode = err.statusCode;
        message = err.message;

    } else if (err.code === "23505") {

        statusCode = 409;
        const conflictField = err.constraint || err.detail || "";

        if (
            conflictField.includes("email") ||
            err.detail?.includes("(email)")
        ) {
            message = "An account already exists with this email";
        } else if (
            conflictField.includes("phone") ||
            err.detail?.includes("(phone)")
        ) {
            message = "An account already exists with this phone number";
        } else {
            message = "An account already exists with this email or phone number";
        }

    } else if (err.code === "23503") {

        statusCode = 409;
        message = "Related record conflict";

    } else if (err.code === "22P02") {

        statusCode = 400;
        message = "Invalid data format";

    } else if (err.type === "entity.parse.failed") {

        statusCode = 400;
        message = "Invalid JSON request";

    } else if (err.type === "entity.too.large") {

        statusCode = 413;
        message = "Request body too large";
    }

    if (statusCode >= 500) {
        if (process.env.NODE_ENV === "development") {
            console.error("Request failed", {
                method: req.method,
                path: req.originalUrl,
                name: err.name,
                code: err.code,
                message: err.message,
                stack: err.stack
            });
        } else {
            console.error("Request failed", {
                name: err.name,
                code: err.code
            });
        }
    }

    return res.status(statusCode).json({
        success: false,
        message
    });
};