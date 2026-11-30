const sql = require('mssql');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const MAX_WAIT_SECONDS = parseInt(process.argv[2], 10) || 45;

const baseConfig = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'SafeStay@2026',
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  connectionTimeout: 4000,
  requestTimeout: 4000,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const deadline = Date.now() + MAX_WAIT_SECONDS * 1000;
  let masterPool = null;

  while (Date.now() < deadline) {
    try {
      masterPool = await new sql.ConnectionPool({ ...baseConfig, database: 'master' }).connect();
      const dbRes = await masterPool
        .request()
        .query("SELECT state_desc FROM sys.databases WHERE name = 'SafeStay'");

      if (dbRes.recordset.length === 0) {
        console.log('[DB CHECK] SQL Server da san sang. Chua co database SafeStay -> can chay init-db.');
        await masterPool.close();
        process.exit(2);
      }

      if (dbRes.recordset[0].state_desc !== 'ONLINE') {
        await masterPool.close();
        await sleep(2000);
        continue;
      }

      await masterPool.close();
      masterPool = null;

      // Verify SafeStay database has tables & seeded data
      const appPool = await new sql.ConnectionPool({ ...baseConfig, database: 'SafeStay' }).connect();
      try {
        const cnt = await appPool.request().query('SELECT COUNT(*) AS total FROM [dbo].[TINDANG]');
        const total = cnt.recordset[0]?.total || 0;
        await appPool.close();
        if (total > 0) {
          console.log(`[DB CHECK] SQL Server & Database SafeStay da san sang (${total} tin phong).`);
          process.exit(0);
        }
        console.log('[DB CHECK] Database SafeStay chua co du lieu mau -> can chay init-db.');
        process.exit(2);
      } catch {
        await appPool.close();
        console.log('[DB CHECK] Database SafeStay chua co du bang -> can chay init-db.');
        process.exit(2);
      }
    } catch {
      if (masterPool) {
        await masterPool.close().catch(() => {});
        masterPool = null;
      }
      await sleep(2000);
    }
  }

  console.error(`[DB CHECK] Qua ${MAX_WAIT_SECONDS}s van chua ket noi duoc SQL Server ${baseConfig.server}:${baseConfig.port}.`);
  process.exit(1);
}

main();
