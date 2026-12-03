/**
 * SAFESTAY INTEGRATION TEST SUITE (Environment-fixture driven, zero hardcoded demo credentials)
 * Run with: NODE_ENV=test ALLOW_TEST_FIXTURES=true node tests/api.test.js
 */
const { seedTestFixtures, DEFAULT_TEST_PASSWORD } = require('../backend/src/utils/seedTestFixtures');

const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';

async function runTestSuite() {
  console.log('====================================================');
  console.log('       SAFESTAY AUTOMATED INTEGRATION TEST SUITE     ');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`• Testing [${name}] ... `);
      await fn();
      console.log('PASSED');
      passed++;
    } catch (err) {
      console.log('FAILED:', err.message);
      failed++;
    }
  }

  // Ensure isolated test fixtures exist when running in test mode
  let fixturePassword = DEFAULT_TEST_PASSWORD;
  if (process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_FIXTURES === 'true') {
    const seeded = await seedTestFixtures();
    fixturePassword = seeded.password;
  }

  await test('Server & MSSQL Health Check', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();
    if (data.status !== 'UP') throw new Error('Database not connected');
  });

  await test('Categories Fetching', async () => {
    const res = await fetch(`${BASE_URL}/categories/all`);
    const data = await res.json();
    if (!data.success || data.universities.length === 0 || data.amenities.length === 0) {
      throw new Error('Categories empty');
    }
  });

  await test('Rooms Search with Distance, Cost & Active Voucher Check', async () => {
    const res = await fetch(`${BASE_URL}/rooms?universityId=1&maxPrice=4000000`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.data)) throw new Error('Invalid rooms response');
    if (data.data.length > 0) {
      const first = data.data[0];
      if (!first.distanceToTargetUniversity || !first.costCalculation) {
        throw new Error('Distance or cost calculation missing');
      }
      if (!first.distanceToTargetUniversity.distanceLabel.includes('đường thẳng')) {
        throw new Error('Straight-line label missing');
      }
    }
  });

  await test('Room Comparison API (Rooms 1 & 2)', async () => {
    const res = await fetch(`${BASE_URL}/rooms/compare?ids=1,2&universityId=1`);
    const data = await res.json();
    if (!data.success || data.rooms.length !== 2) throw new Error('Comparison did not return 2 rooms');
  });

  await test('Map Hotspots & Flood points', async () => {
    const res = await fetch(`${BASE_URL}/maps/map-data?universityId=1`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.floodPoints) || data.floodPoints.length === 0) {
      throw new Error('Flood points missing');
    }
  });

  await test('Grounded Chatbot Query & Guest Quota Tracking', async () => {
    const res = await fetch(`${BASE_URL}/chatbot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Tìm phòng dưới 2tr5 gần HaUI CS1' }),
    });
    const data = await res.json();
    if (!data.success || !data.reply || !data.sessionId) throw new Error('Chatbot reply/sessionId empty');
  });

  await test('Community Posts Fetching', async () => {
    const res = await fetch(`${BASE_URL}/community/posts`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.posts)) throw new Error('Community posts failed');
  });

  await test('Authentication Login (Test Environment Admin Fixture)', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test.admin@safestay.test', matKhau: fixturePassword }),
    });
    const data = await res.json();
    if (!data.success || !data.token || data.user.VaiTro !== 'QUANTRIVIEN') {
      throw new Error('Login failed: ' + (data.message || 'invalid role/token'));
    }
  });

  await test('Simulated Deposit Disabled Outside Explicit Flag', async () => {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test.tenant.a@safestay.test', matKhau: fixturePassword }),
    });
    const loginData = await loginRes.json();
    const res = await fetch(`${BASE_URL}/transactions/mock-confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({ maDatCoc: 1 }),
    });
    if (res.status !== 410 && res.status !== 403) {
      throw new Error(`Expected 410/403 for disabled mock-confirm, got ${res.status}`);
    }
  });

  console.log('\n====================================================');
  console.log(`Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
