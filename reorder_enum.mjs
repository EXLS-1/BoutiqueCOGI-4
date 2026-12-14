import { Pool } from 'pg';
const pool = new Pool({
  connectionString: 'postgresql://postgres.karhimartsxoowmigusg:lSxHFIT8c6NAh0KJ@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=false&schema=public&sslmode=verify-full&sslrootcert=./prod-ca-2021.crt'
});

async function run() {
  try {
    // Drop the existing enum and dependent objects, then recreate with correct order
    await pool.query('DROP TYPE IF EXISTS "public"."AuditSeverity" CASCADE');
    await pool.query("CREATE TYPE \"public\".\"AuditSeverity\" AS ENUM ('INFO', 'LOW', 'WARNING', 'ERROR', 'CRITICAL')");
    console.log('Enum type recreated with correct order: INFO, LOW, WARNING, ERROR, CRITICAL');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

run();