
import fs from 'fs';
import path from 'path';
import { query } from './index';

export async function runMigrations() {
    console.log('--- Database Migrations ---');
    const migrationsDir = path.join(__dirname, 'migrations');

    if (!fs.existsSync(migrationsDir)) {
        console.log('No migrations directory found.');
        return;
    }

    const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();

    // Simple way: Run all scripts using CREATE TABLE IF NOT EXISTS
    // This is safe to run multiple times
    for (const file of files) {
        try {
            console.log(`Applying migration: ${file}`);
            const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
            await query(sql);
        } catch (error) {
            console.error(`Failed to apply migration ${file}:`, error);
            // We continue with other migrations even if one fails
        }
    }
    console.log('Migrations completed.');
    console.log('---------------------------');
}
