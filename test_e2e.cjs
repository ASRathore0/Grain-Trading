// test_e2e.cjs - Full End-to-End Verification Suite
const http = require('http');

function request(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, 'http://127.0.0.1:8000');
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('========================================================');
  console.log('🌾 RUNNING FULL-STACK VERIFICATION FOR GRAIN TRADER 🌾');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // TEST 1: Dashboard API
    console.log('--- Test 1: Dashboard API & Real-time Stats ---');
    const dash = await request('/api/dashboard.php?filter=today');
    assert(dash.status === 200, 'Dashboard returns HTTP 200');
    assert(dash.data.success === true, 'Dashboard returns success: true');
    assert(typeof dash.data.stats.total_purchases_amount === 'number', 'Total purchases amount is a number');
    assert(dash.data.purchases.length >= 0, 'Purchases list returned');
    console.log(`  Current Date: ${dash.data.current_date}`);
    console.log(`  Today Procured: ${dash.data.stats.total_net_weight_kg} kg (${dash.data.stats.total_quintals} Qtl)`);
    console.log(`  Today Value: ₹${dash.data.stats.total_purchases_amount}`);

    // TEST 2: Seller Search / Autocomplete
    console.log('\n--- Test 2: Seller Autocomplete & Search ---');
    const searchRes = await request('/api/sellers.php?q=रामेश्वर');
    assert(searchRes.status === 200, 'Search sellers returns HTTP 200');
    assert(searchRes.data.sellers.length > 0, 'Found existing seller "रामेश्वर प्रसाद"');
    const foundSeller = searchRes.data.sellers[0];
    assert(foundSeller.name.includes('रामेश्वर'), 'Matched seller name accurately');
    console.log(`  Matched Seller: ${foundSeller.name} (Mobile: ${foundSeller.mobile})`);

    // TEST 3: New Purchase - Exact Prompt Case
    console.log('\n--- Test 3: New Purchase Transaction with Exact Weights ---');
    // Sample from prompt:
    // S.No 1: 56.500, 2: 58.500, 3: 61.500, 4: 57.500, 5: 66.000, 6: 61.500
    // Total: 361.500 kg, Rate: ₹24.75/kg, Total: ₹8,947.13, Paid: ₹5,000, Balance: ₹3,947.13
    const newPurchaseData = {
      seller_name: 'दिनेश कुमार (Dinesh Kumar)',
      seller_mobile: '9837567890',
      seller_village: 'चंदपा (Chandpa)',
      grain_type: 'Wheat (गेहूं)',
      deal_rate: 24.75,
      packets: [56.5, 58.5, 61.5, 57.5, 66.0, 61.5],
      deduction_weight: 0,
      paid_amount: 5000,
      payment_mode: 'Cash',
      notes: 'घर पर तौल की गई (Weighed at farmer residence)',
    };

    const createRes = await request('/api/purchases.php', 'POST', newPurchaseData);
    assert(createRes.status === 201 || createRes.status === 200, 'Create purchase returns HTTP 201/200');
    assert(createRes.data.success === true, 'Purchase created successfully');
    assert(createRes.data.summary.total_packets === 6, 'Total packets is exactly 6');
    assert(Math.abs(createRes.data.summary.gross_weight - 361.5) < 0.001, 'Gross weight is exactly 361.500 kg');
    assert(Math.abs(createRes.data.summary.net_weight - 361.5) < 0.001, 'Net weight is exactly 361.500 kg');
    assert(Math.abs(createRes.data.summary.total_amount - 8947.13) < 0.01, 'Total amount is exactly ₹8,947.13');
    assert(createRes.data.summary.paid_amount === 5000, 'Paid amount is ₹5,000.00');
    assert(Math.abs(createRes.data.summary.balance_amount - 3947.13) < 0.01, 'Remaining balance is ₹3,947.13');
    assert(createRes.data.summary.payment_status === 'Partially Paid', 'Payment status is "Partially Paid"');

    const createdPurchaseId = createRes.data.purchase_id;
    const createdReceiptNo = createRes.data.receipt_no;
    console.log(`  Generated Receipt No: ${createdReceiptNo} (ID: ${createdPurchaseId})`);

    // TEST 4: Fetch Digital Receipt
    console.log('\n--- Test 4: Digital Receipt Details & Packet Verification ---');
    const receiptRes = await request(`/api/purchases.php?id=${createdPurchaseId}`);
    assert(receiptRes.status === 200, 'Fetch receipt returns HTTP 200');
    assert(receiptRes.data.purchase.receipt_no === createdReceiptNo, 'Receipt number matches');
    assert(receiptRes.data.packets.length === 6, 'All 6 packet weights stored and retrieved');
    assert(receiptRes.data.settings.business_name.toLowerCase() === 'sujit tel mill', 'Business name is Sujit Tel Mill');
    assert(receiptRes.data.settings.proprietor_name === 'Sujit Kumar', 'Proprietor name is Sujit Kumar');

    // Verify packet 1 calculation: 56.5 kg * 24.75 = 1398.38
    const p1 = receiptRes.data.packets[0];
    assert(parseFloat(p1.packet_weight) === 56.5, 'Packet 1 weight is 56.500 kg');
    assert(Math.abs(parseFloat(p1.packet_amount) - 1398.38) < 0.02, 'Packet 1 value is ₹1,398.38');

    // TEST 5: Record Additional Payment Later
    console.log('\n--- Test 5: Record Additional Installment Payment ---');
    const payRes = await request('/api/payments.php', 'POST', {
      purchase_id: createdPurchaseId,
      amount: 3947.13,
      payment_mode: 'UPI',
      notes: 'गूगल पे द्वारा शेष राशि चुकता की (PhonePe settlement)',
    });
    assert(payRes.status === 200, 'Additional payment returns HTTP 200');
    assert(payRes.data.success === true, 'Payment recorded successfully');
    assert(Math.abs(payRes.data.new_paid_amount - 8947.13) < 0.01, 'New total paid is ₹8,947.13');
    assert(payRes.data.new_balance_amount === 0, 'New balance is ₹0.00');
    assert(payRes.data.new_payment_status === 'Paid', 'Status updated to "Paid"');

    // TEST 6: Seller Ledger & Balance Recalculation
    console.log('\n--- Test 6: Seller Database & Ledger Verification ---');
    const sellerLedger = await request(`/api/sellers.php?id=${createRes.data.seller_id}`);
    assert(sellerLedger.status === 200, 'Fetch seller ledger returns HTTP 200');
    assert(sellerLedger.data.purchases.length >= 1, 'Seller has purchase transactions in ledger');
    assert(parseFloat(sellerLedger.data.seller.balance_due) === 0, 'Seller balance due is 0 after full payment');

    // TEST 7: Offline Batch Synchronization
    console.log('\n--- Test 7: Offline Sync Queue with Idempotency ---');
    const offlineItem = {
      offline_id: 'OFFLINE-TEST-' + Date.now(),
      seller_name: 'हरिओम यादव (Hariom Yadav)',
      seller_mobile: '9837456789',
      seller_village: 'मुरसान (Mursan)',
      grain_type: 'Mustard (सरसों)',
      deal_rate: 55.0,
      packets: [50.0, 52.0],
      deduction_weight: 0,
      paid_amount: 5610,
      payment_mode: 'Cash',
      notes: 'ऑफ़लाइन दर्ज खरीद',
    };

    const syncRes = await request('/api/sync.php', 'POST', { queue: [offlineItem] });
    assert(syncRes.status === 200, 'Sync API returns HTTP 200');
    assert(syncRes.data.success === true, 'Sync batch processed');
    assert(syncRes.data.synced === 1, '1 offline purchase synced successfully');

    // Replay same offline item to test idempotency
    const replayRes = await request('/api/sync.php', 'POST', { queue: [offlineItem] });
    assert(replayRes.data.results[0].status === 'already_synced', 'Idempotency prevented duplicate sync!');

    // TEST 8: Reports & CSV Export
    console.log('\n--- Test 8: Reports & Analytics ---');
    const reportRes = await request('/api/reports.php?range=this_month');
    assert(reportRes.status === 200, 'Reports API returns HTTP 200');
    assert(reportRes.data.grain_breakdown.length > 0, 'Grain breakdown returned');
    assert(reportRes.data.top_sellers.length > 0, 'Top sellers list returned');

    // TEST 9: Business Settings & Backup
    console.log('\n--- Test 9: Settings & Database Backup ---');
    const settingsRes = await request('/api/settings.php');
    assert(settingsRes.status === 200, 'Settings returns HTTP 200');
    assert(settingsRes.data.settings.business_name.toLowerCase() === 'sujit tel mill', 'Business name configured');
    assert(Array.isArray(settingsRes.data.settings.grains_list_array), 'Grain types list is an array');

    const backupRes = await request('/api/settings.php?action=backup');
    assert(backupRes.status === 200, 'Backup API returns HTTP 200');
    assert(backupRes.data.version === '1.0.0', 'Backup JSON valid with version 1.0.0');

    console.log('\n========================================================');
    console.log(`RESULT: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================\n');
  } catch (err) {
    console.error('Test execution error:', err);
  }
}

runTests();
