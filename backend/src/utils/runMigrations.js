const sql = require('mssql');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Chạy lần lượt các file cập nhật SQL trong thư mục migrations
async function runMigrations() {
  const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'SafeStay@2026',
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 1433,
    database: process.env.DB_NAME || 'SafeStay',
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    },
  };

  const migrationsDir = path.join(__dirname, '../../../database/migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.log('No migrations directory found.');
    return;
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql') && !f.includes('rollback'))
    .sort();

  let pool;
  try {
    pool = await sql.connect(config);
    console.log(`Connected to ${config.database} on ${config.server}:${config.port}`);

    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      console.log(`\nRunning migration: ${file}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      const batches = content
        .split(/^\s*GO\s*$/gim)
        .map((b) => b.trim())
        .filter((b) => b.length > 0);

      for (let i = 0; i < batches.length; i++) {
        await pool.request().query(batches[i]);
      }
      console.log(`✓ Migration ${file} applied cleanly (${batches.length} batches).`);
    }
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    if (pool) await pool.close();
  }
}

runMigrations();
