import { Pool } from 'pg';
const pool = new Pool({
  connectionString: 'postgresql://postgres.karhimartsxoowmigusg:lSxHFIT8c6NAh0KJ@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=false&schema=public&sslmode=verify-full&sslrootcert=./prod-ca-2021.crt'
});

async function run() {
  try {
    await pool.query('ALTER TYPE "public"."AuditSeverity" ADD VALUE \'LOW\'');
    console.log('Added LOW successfully');
    await pool.query('ALTER TYPE "public"."AuditSeverity" ADD VALUE \'ERROR\'');
    console.log('Added ERROR successfully');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

run();