import "dotenv/config";
import pg from "pg";

const { Pool } = pg;


// 1. Identify application environment

const environment =
    process.env.NODE_ENV || "development";

const allowedEnvironments = [
    "development",
    "production",
    "test"
];

if (!allowedEnvironments.includes(environment)) {

    throw new Error(
        `Invalid NODE_ENV: ${environment}`
    );
}


// 2. Local database configuration

const getLocalDatabaseConfig = (
    databaseName = process.env.DB_NAME || "node_backend"
) => {

    const host =
        process.env.DB_HOST || "localhost";

    const localHosts = [
        "localhost",
        "127.0.0.1",
        "::1"
    ];

    if (!localHosts.includes(host)) {

        throw new Error(
            "Development database must be local"
        );
    }

    return {

        host,

        port: Number(
            process.env.DB_PORT || 5432
        ),

        user: process.env.DB_USER || "postgres",

        password: process.env.DB_PASSWORD,

        database: databaseName,

        ssl: false
    };
};


// 3. Production Neon configuration

const getProductionDatabaseConfig = () => {

    const connectionString =
        process.env.DATABASE_URL?.trim();

    if (!connectionString) {

        throw new Error(
            "DATABASE_URL is required in production"
        );
    }

    let url;

    try {

        url = new URL(connectionString);

    } catch {

        throw new Error(
            "Invalid production DATABASE_URL"
        );
    }

    if (
        !["postgres:", "postgresql:"]
            .includes(url.protocol)
    ) {

        throw new Error(
            "Invalid PostgreSQL connection protocol"
        );
    }

    // Require encrypted connection
    // with server certificate verification.

    url.searchParams.set(
        "sslmode",
        "verify-full"
    );

    return {

        connectionString: url.toString()
    };
};


// 4. Separate integration test database

const getTestDatabaseConfig = () => {

    const testUrl =
        process.env.TEST_DATABASE_URL?.trim();

    if (!testUrl) {

        return getLocalDatabaseConfig(
            "node_backend_test"
        );
    }

    const url = new URL(testUrl);

    const databaseName =
        decodeURIComponent(
            url.pathname.slice(1)
        );

    if (!databaseName.endsWith("_test")) {

        throw new Error(
            "Test database name must end with _test"
        );
    }

    return {

        connectionString: testUrl

    };
};


// 5. Select database configuration

let databaseConfig;

switch (environment) {

    case "production":

        databaseConfig =
            getProductionDatabaseConfig();

        break;


    case "test":

        databaseConfig =
            getTestDatabaseConfig();

        break;


    case "development":

        databaseConfig =
            getLocalDatabaseConfig();

        break;
}


// 6. Create PostgreSQL connection pool

export const pool = new Pool({

    ...databaseConfig,

    max: 5,

    min: 0,

    idleTimeoutMillis: 30000,

    connectionTimeoutMillis: 30000
});


// 7. Handle unexpected connection errors

pool.on("error", (error) => {

    console.error(
        "Database pool error:",
        error.message
    );
});


// 8. Verify database connection

export const connectDB = async () => {

    const result = await pool.query(`
        SELECT
            current_database() AS database,
            current_user AS username
    `);

    const databaseSource = {

        development: "Local PostgreSQL",

        production: "Neon PostgreSQL",

        test: "Test PostgreSQL"

    }[environment];

    console.log(
        `Environment: ${environment}`
    );

    console.log(
        `${databaseSource} connected successfully`
    );

    console.table(result.rows);
};