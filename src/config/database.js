import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const isCloudDatabase = Boolean(
    process.env.DATABASE_URL?.trim()
);

const databaseConfig = isCloudDatabase
    ? {
        connectionString: process.env.DATABASE_URL
    }
    : {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    };

export const pool = new Pool({

    ...databaseConfig,

    max: 5,

    min: 0,

    idleTimeoutMillis: 30000,

    connectionTimeoutMillis: 30000
});

pool.on("error", (error) => {

    console.error(
        "Database pool error:",
        error.message
    );
});

export const connectDB = async () => {

    const result = await pool.query(`
        SELECT current_database() AS database,
               current_user AS username
    `);

    console.log(
        isCloudDatabase
            ? "Neon PostgreSQL connected successfully"
            : "Local PostgreSQL connected successfully"
    );

    console.table(result.rows);
};