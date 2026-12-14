import { Pool } from 'pg';
const pool = new Pool({
  connectionString: 'postgresql://postgres.karhimartsxoowmigusg:lSxHFIT8c6NAh0KJ@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=false&schema=public&sslmode=verify-full&sslrootcert=./prod-ca-2021.crt'
});

async function run() {
  try {
    const result = await pool.query('SELECT enum_range(NULL::"AuditSeverity")');
    console.log('AuditSeverity enum values:', result.rows[0].enum_range);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

run();