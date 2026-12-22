export const SOCKET_ROOMS = Object.freeze({

    user: (userId) => `user:${userId}`,

    conversation: (conversationId) =>
        `conversation:${conversationId}`,

    ride: (rideId) => `ride:${rideId}`,

    device: (deviceId) => `device:${deviceId}`

});