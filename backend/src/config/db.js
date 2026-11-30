const sql = require('mssql');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'SafeStay@2026',
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_NAME || 'SafeStay',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: true,
  },
  pool: {
    max: 20,
    min: 2,
    idleTimeoutMillis: 30000,
  },
};

let pool;

async function getPool() {
  if (!pool || !pool.connected) {
    try {
      pool = await sql.connect(config);
      console.log(`[SafeStay DB] Connected to Microsoft SQL Server 2022 on ${config.server}:${config.port}/${config.database}`);
    } catch (err) {
      pool = null;
      console.error('[SafeStay DB] Connection error:', err.message);
      throw err;
    }
  }
  return pool;
}

/**
 * Execute parameterized query safely (anti SQL Injection)
 * @param {string} queryText 
 * @param {Object} params Object with key-value or { value, type }
 */
async function query(queryText, params = {}) {
  const p = await getPool();
  const request = p.request();

  for (const [key, val] of Object.entries(params)) {
    if (val && typeof val === 'object' && 'type' in val && 'value' in val) {
      request.input(key, val.type, val.value);
    } else {
      request.input(key, val);
    }
  }

  return await request.query(queryText);
}

module.exports = {
  sql,
  getPool,
  query,
  config
};
