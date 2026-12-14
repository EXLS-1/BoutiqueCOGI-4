@echo off
cd C:\boutiquecogi4
node -e "
const { Pool } = require('pg');
const pool = new Pool({ connection: 'postgres://postgres:postgres@localhost:5432/boutiquecogi' });
pool.query('ALTER TYPE \"public\".\"AuditSeverity\" ADD VALUE \\'LOW\\'', (err) => {
  console.log('LOW add error:', err);
  pool.query('ALTER TYPE \"public\".\"AuditSeverity\" ADD VALUE \\'ERROR\\'', (err2) => {
    console.log('ERROR add error:', err2);
    pool.end(() => {
      console.log('Done');
      process.exit(0);
    });
  });
});
"