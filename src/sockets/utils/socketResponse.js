export const socketSuccess = (
    message,
    data = null
) => ({

    success: true,
    message,
    data

});

export const socketFailure = (
    message,
    code = "SOCKET_ERROR"
) => ({

    success: false,
    message,
    code

});