import { Pool, QueryResult, QueryResultRow } from 'pg';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Create a single connection pool instance
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// Log pool connection
pool.on('connect', () => {
    console.log('Database pool connection established');
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

/**
 * Execute a SQL query with optional parameters
 * @param sql - SQL query string
 * @param params - Query parameters
 * @returns Query result
 */
export async function query<T extends QueryResultRow = any>(
    sql: string,
    params?: any[]
): Promise<QueryResult<T>> {
    return pool.query<T>(sql, params);
}

/**
 * Get the pool instance for advanced use cases
 * @returns The pg Pool instance
 */
export function getPool(): Pool {
    return pool;
}

/**
 * Close all pool connections
 */
export async function closePool(): Promise<void> {
    await pool.end();
}

export const db = {
    query,
    getPool,
    closePool
};

