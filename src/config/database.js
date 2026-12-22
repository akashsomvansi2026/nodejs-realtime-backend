import pg from "pg";
import "dotenv/config";

const { Pool } = pg;

export const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on("error", (error) => {
    console.error("Database pool error:", error.message);
});

export const connectDB = async () => {
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected successfully");
};