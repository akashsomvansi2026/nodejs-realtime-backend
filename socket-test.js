import { io } from "socket.io-client";
import { randomUUID } from "node:crypto";
import readline from "node:readline";

const token = process.env.TEST_ACCESS_TOKEN;
const receiverId = Number(process.env.TEST_RECEIVER_ID);

if (!token) {
    throw new Error("Access token required");
}

const socket = io("http://localhost:5000", {
    auth: { token },
    transports: ["websocket"],
    reconnection: false
});

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

let ready = false;

socket.on("connection:success", (data) => {
    ready = true;
    console.log("Connected:", data);
    console.log("Type a message and press Enter");
});

socket.on("message:receive", (data) => {
    console.log("\nMessage received:", data);
});

socket.on("connect_error", (error) => {
    console.error("Connection failed:", error.message);
    rl.close();
});

socket.on("session:expired", () => {
    console.log("Session expired. Login again.");
});

socket.on("disconnect", (reason) => {
    ready = false;
    console.log("Disconnected:", reason);
    rl.close();
});

rl.on("line", (message) => {

    if (!ready) {
        return console.log("Socket not connected");
    }

    if (!Number.isInteger(receiverId) || receiverId <= 0) {
        return console.log("Invalid receiver ID");
    }

    if (!message.trim()) return;

    const payload = {
        receiverId,
        clientMessageId: randomUUID(),
        message
    };

    socket.timeout(5000).emit(
        "message:send",
        payload,
        (error, response) => {

            if (error) {
                return console.log("Timeout:", payload);
            }

            console.log("Server response:", response);
        }
    );
});

rl.on("close", () => {
    socket.disconnect();
});