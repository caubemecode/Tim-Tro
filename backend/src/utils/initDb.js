const sql = require('mssql');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Khởi tạo cơ sở dữ liệu và chạy các bản cập nhật bảng
async function initDatabase() {
  const includeSampleData =
    process.argv.includes('--with-sample-data') || process.env.SEED_SAMPLE_DATA === 'true';

  console.log('====================================================');
  console.log('      SAFESTAY DATABASE INITIALIZATION (MSSQL)       ');
  console.log('====================================================');

  const masterConfig = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'SafeStay@2026',
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 1433,
    database: 'master',
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    },
  };

  let masterPool;
  try {
    console.log(`Connecting to SQL Server master on ${masterConfig.server}:${masterConfig.port}...`);
    masterPool = await sql.connect(masterConfig);
    const dbName = process.env.DB_NAME || 'SafeStay';
    const checkDb = await masterPool
      .request()
      .input('dbName', sql.NVarChar, dbName)
      .query('SELECT name FROM sys.databases WHERE name = @dbName');
    if (checkDb.recordset.length === 0) {
      console.log(`Database '${dbName}' not found. Creating with Vietnamese_CI_AS collation...`);
      await masterPool.request().query(`CREATE DATABASE [${dbName}] COLLATE Vietnamese_CI_AS`);
    } else {
      console.log(`Database '${dbName}' already exists.`);
    }
  } catch (err) {
    console.error('Failed to connect or create database in master:', err.message);
    process.exit(1);
  } finally {
    if (masterPool) await masterPool.close();
  }

  const safestayConfig = {
    ...masterConfig,
    database: process.env.DB_NAME || 'SafeStay',
  };

  let pool;
  try {
    pool = await sql.connect(safestayConfig);

    async function runSqlFile(relativeFilePath, label) {
      const fullPath = path.join(__dirname, '../../../', relativeFilePath);
      if (!fs.existsSync(fullPath)) {
        console.warn(`[WARNING] File not found: ${fullPath}`);
        return;
      }
      console.log(`\nExecuting ${label} (${relativeFilePath})...`);
      const fileContent = fs.readFileSync(fullPath, 'utf8');
      const batches = fileContent
        .split(/^\s*GO\s*$/gim)
        .map((b) => b.trim())
        .filter((b) => b.length > 0);

      for (let i = 0; i < batches.length; i++) {
        await pool.request().query(batches[i]);
      }
      console.log(`✓ Completed ${label}`);
    }

    await runSqlFile('database/schema.sql', 'Database Schema');
    await runSqlFile('database/indexes.sql', 'Performance Indexes');
    await runSqlFile('database/seed_categories.sql', 'Reference Seed Data (no shared demo accounts)');

    if (includeSampleData) {
      console.log('\n[NOTICE] --with-sample-data / SEED_SAMPLE_DATA=true detected. Loading dev sample dataset...');
      await runSqlFile('database/seed.sql', 'Dev Sample Seed Data');
    } else {
      console.log('\n[INFO] Production-safe mode: shared demo accounts were NOT seeded.');
      console.log('       To create an admin account, run: node src/utils/createAdmin.js');
      console.log('       For local dev fixtures, run: npm run seed-test (with NODE_ENV=test or ALLOW_TEST_FIXTURES=true).');
    }

    const migrationsDir = path.join(__dirname, '../../../database/migrations');
    if (fs.existsSync(migrationsDir)) {
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql') && !f.includes('rollback'))
        .sort();
      for (const file of files) {
        await runSqlFile(`database/migrations/${file}`, `Migration ${file}`);
      }
    }

    console.log('\n>>> SafeStay Database initialization & migrations completed cleanly! <<<');
  } catch (err) {
    console.error('Initialization error on SafeStay DB:', err.message);
    process.exit(1);
  } finally {
    if (pool) await pool.close();
  }
}

initDatabase();
