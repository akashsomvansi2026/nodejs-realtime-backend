import {
    parsePhoneNumberFromString
} from "libphonenumber-js/max";

import { AppError } from "./AppError.js";

export const normalizePhone = (value) => {

    // Phone number is optional for existing user accounts
    if (value == null) {
        return null;
    }

    if (typeof value !== "string") {
        throw new AppError(
            "Invalid mobile number",
            400
        );
    }

    const input = value.trim();

    if (!input) {
        return null;
    }

    const phone = parsePhoneNumberFromString(
        input,
        {
            defaultCountry: "IN",
            extract: false
        }
    );

    if (
        !phone ||
        !phone.isValid() ||
        phone.ext
    ) {
        throw new AppError(
            "Invalid mobile number",
            400
        );
    }

    return phone.number;
};

export const isValidPhone = (value) => {

    try {
        return normalizePhone(value) !== null;
    } catch {
        return false;
    }
};