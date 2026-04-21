import { readFileSync } from 'fs';
import { join } from 'path';
import { query, closePool } from '../index';

async function runMigrations() {
    console.log('DEBUG: runMigrations started');
    try {
        console.log('Starting database migrations...\n');

        // List of migration files in order
        const migrations = [
            '001_create_users_table.sql',
            '002_create_mcp_servers_table.sql',
            '003_create_tools_table.sql',
            '004_create_tool_executions_table.sql',
            '005_make_api_key_hash_nullable.sql',
            '006_add_http_method_to_tools.sql',
            '007_create_external_api_configs.sql',
            '008_add_config_id_to_tools.sql',
            '009_add_timezone_to_users.sql',
            '010_create_user_sessions_table.sql',
            '011_add_password_authentication.sql',
            '012_create_feedback_table.sql',
            '013_add_encrypted_api_key_to_servers.sql',
        ];

        // Run each migration
        for (const migrationFile of migrations) {
            const migrationPath = join(__dirname, migrationFile);
            const migrationSQL = readFileSync(migrationPath, 'utf-8');

            console.log(`Running migration: ${migrationFile}`);
            await query(migrationSQL);
            console.log(`✅ ${migrationFile} completed\n`);
        }

        console.log('✅ All migrations completed successfully!\n');

        // Verify tables creation
        const tablesCheck = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'mcp_servers', 'tools', 'tool_executions', 'external_api_configs')
      ORDER BY table_name
    `);

        console.log('Created tables:');
        tablesCheck.rows.forEach(row => console.log(`  - ${row.table_name}`));

    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    } finally {
        await closePool();
    }
}

runMigrations();
