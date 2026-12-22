import { socketFailure } from "./socketResponse.js";

export const socketHandler = (handler) => {

    return async (...args) => {

        const lastArgument = args.at(-1);

        const callback =
            typeof lastArgument === "function"
                ? args.pop()
                : () => {};

        try {

            await handler(args[0], callback);

        } catch (error) {

            console.error(
                "Socket event failed:",
                error.message
            );

            callback(
                socketFailure(
                    "Unable to process event",
                    "INTERNAL_ERROR"
                )
            );
        }
    };
};