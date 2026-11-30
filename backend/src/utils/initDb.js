const sql = require('mssql');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function initDatabase() {
  console.log('====================================================');
  console.log('      SAFESTAY DATABASE INITIALIZATION (MSSQL)       ');
  console.log('====================================================');

  // Step 1: Connect to master to check / create SafeStay database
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
    console.log('Connected to master successfully.');

    // Check if SafeStay exists
    const checkDb = await masterPool.request().query("SELECT name FROM sys.databases WHERE name = 'SafeStay'");
    if (checkDb.recordset.length === 0) {
      console.log("Database 'SafeStay' not found. Creating database with Vietnamese_CI_AS collation...");
      await masterPool.request().query("CREATE DATABASE [SafeStay] COLLATE Vietnamese_CI_AS");
      console.log("Database 'SafeStay' created.");
    } else {
      console.log("Database 'SafeStay' already exists.");
    }
  } catch (err) {
    console.error('Failed to connect or create database in master:', err.message);
    process.exit(1);
  } finally {
    if (masterPool) await masterPool.close();
  }

  // Step 2: Connect to SafeStay database
  const safestayConfig = {
    ...masterConfig,
    database: 'SafeStay',
  };

  let pool;
  try {
    pool = await sql.connect(safestayConfig);
    console.log("Connected to 'SafeStay' database successfully.");

    // Helper to run batches from SQL files
    async function runSqlFile(relativeFilePath, label) {
      const fullPath = path.join(__dirname, '../../../', relativeFilePath);
      if (!fs.existsSync(fullPath)) {
        console.warn(`[WARNING] File not found: ${fullPath}`);
        return;
      }
      console.log(`\nExecuting ${label} (${relativeFilePath})...`);
      const fileContent = fs.readFileSync(fullPath, 'utf8');

      // Split by GO command on its own line
      const batches = fileContent
        .split(/^\s*GO\s*$/gim)
        .map(b => b.trim())
        .filter(b => b.length > 0);

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        try {
          await pool.request().query(batch);
        } catch (batchErr) {
          console.error(`Error in ${label} batch #${i + 1}:`, batchErr.message);
        }
      }
      console.log(`✓ Completed ${label}`);
    }

    // Run schema, indexes, and seed
    await runSqlFile('database/schema.sql', 'Database Schema');
    await runSqlFile('database/indexes.sql', 'Performance Indexes');
    await runSqlFile('database/seed.sql', 'Seed Data');

    // Step 3: Verification summary
    console.log('\n====================================================');
    console.log('             VERIFICATION & STATUS SUMMARY          ');
    console.log('====================================================');

    const tableCounts = [
      { name: 'NGUOIDUNG', desc: 'Tài khoản người dùng' },
      { name: 'TRUONGDAIHOC', desc: 'Trường Đại học (HaUI)' },
      { name: 'KHUVUC', desc: 'Khu vực / Quận Huyện' },
      { name: 'LOAIPHONG', desc: 'Loại phòng trọ' },
      { name: 'TIENICH', desc: 'Tiện ích phòng' },
      { name: 'TINDANG', desc: 'Tin đăng phòng trọ' },
      { name: 'HOSOOGHEP', desc: 'Hồ sơ tìm ở ghép' },
      { name: 'KHUYENVUNGNGAP', desc: 'Điểm cảnh báo ngập lụt' },
      { name: 'PHANANHCONGDONG', desc: 'Phản ánh cộng đồng' },
      { name: 'KHOTRITHUC', desc: 'Kho tri thức AI SafeStay' }
    ];

    for (const item of tableCounts) {
      try {
        const res = await pool.request().query(`SELECT COUNT(*) AS total FROM [dbo].[${item.name}]`);
        const total = res.recordset[0].total;
        console.log(`[TABLE] ${item.name.padEnd(20)}: ${total.toString().padStart(4)} bản ghi (${item.desc})`);
      } catch (e) {
        console.log(`[TABLE] ${item.name.padEnd(20)}: Lỗi kiểm tra (${e.message})`);
      }
    }

    console.log('\n>>> SafeStay Database initialization completed successfully! <<<');
  } catch (err) {
    console.error('Initialization error on SafeStay DB:', err.message);
    process.exit(1);
  } finally {
    if (pool) await pool.close();
  }
}

initDatabase();
