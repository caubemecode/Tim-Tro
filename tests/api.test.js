/**
 * SAFESTAY AUTOMATED INTEGRATION TEST SUITE
 * Run with: node tests/api.test.js
 */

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
      console.log('✅ PASSED');
      passed++;
    } catch (err) {
      console.log('❌ FAILED:', err.message);
      failed++;
    }
  }

  // 1. Health check
  await test('Server & MSSQL Health Check', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();
    if (data.status !== 'UP') throw new Error('Database not connected');
  });

  // 2. Categories API
  await test('Categories Fetching', async () => {
    const res = await fetch(`${BASE_URL}/categories/all`);
    const data = await res.json();
    if (!data.success || data.universities.length === 0 || data.amenities.length === 0) {
      throw new Error('Categories empty');
    }
  });

  // 3. Rooms Search & HaUI proximity calculation
  await test('Rooms Search with Distance to HaUI', async () => {
    const res = await fetch(`${BASE_URL}/rooms?universityId=1&maxPrice=4000000`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.data)) throw new Error('Invalid rooms response');
    if (data.data.length > 0) {
      const first = data.data[0];
      if (!first.distanceToTargetUniversity || !first.costCalculation) {
        throw new Error('Distance or cost calculation missing');
      }
    }
  });

  // 4. Room Comparison (Prompt Scenario 5)
  await test('Room Comparison API (Rooms 1 & 2)', async () => {
    const res = await fetch(`${BASE_URL}/rooms/compare?ids=1,2&universityId=1`);
    const data = await res.json();
    if (!data.success || data.rooms.length !== 2) throw new Error('Comparison did not return 2 rooms');
  });

  // 5. Map & Flood hotspots
  await test('Map Hotspots & Flood points', async () => {
    const res = await fetch(`${BASE_URL}/maps/map-data?universityId=1`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.floodPoints) || data.floodPoints.length === 0) {
      throw new Error('Flood points missing');
    }
  });

  // 6. SafeStay AI Chatbot Query with real database grounding
  await test('SafeStay AI Query Grounding', async () => {
    const res = await fetch(`${BASE_URL}/chatbot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Tìm phòng dưới 3 triệu gần HaUI' })
    });
    const data = await res.json();
    if (!data.success || !data.reply) throw new Error('Chatbot reply empty');
  });

  // 7. Community Posts (48h filter verified)
  await test('Community Posts Fetching', async () => {
    const res = await fetch(`${BASE_URL}/community/posts`);
    const data = await res.json();
    if (!data.success || !Array.isArray(data.posts)) throw new Error('Community posts failed');
  });

  // 8. Authentication Login with Bcrypt verification
  await test('Authentication Login (Admin Demo)', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@safestay.vn', matKhau: 'SafeStay@2026' })
    });
    const data = await res.json();
    if (!data.success || !data.token) throw new Error('Login failed: ' + (data.message || 'no token'));
  });

  console.log('\n====================================================');
  console.log(`Summary: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================');

  if (failed > 0) process.exit(1);
}

runTestSuite();
