const mysql = require('mysql2/promise');

async function traceBin(binNumber) {
  const conn = await mysql.createConnection({
    host: '172.16.10.54', port: 3306, database: 'binmanager',
    user: 'binmanager', password: 'B!nM@nage&336', connectTimeout: 10000
  });

  console.log('===========================================================');
  console.log('LAYER 1: DATABASE RAW DATA');
  console.log('===========================================================');

  // Loading records
  const [loads] = await conn.query(
    'SELECT * FROM loading_record WHERE Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = ?) ORDER BY Loading_ID',
    [binNumber]
  );
  console.log('\n--- loading_record ---');
  for (const r of loads) {
    console.log(JSON.stringify(r, null, 2));
  }

  const [unloads] = await conn.query(
    'SELECT * FROM unloading_record WHERE Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = ?) ORDER BY Unloading_ID',
    [binNumber]
  );
  console.log('\n--- unloading_record ---');
  for (const r of unloads) {
    console.log(JSON.stringify(r, null, 2));
  }

  const [cleans] = await conn.query(
    'SELECT * FROM cleaning_record WHERE Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = ?) ORDER BY Cleaning_ID',
    [binNumber]
  );
  console.log('\n--- cleaning_record ---');
  for (const r of cleans) {
    console.log(JSON.stringify(r, null, 2));
  }

  const [qas] = await conn.query(
    'SELECT * FROM qa_record WHERE Bin_ID = (SELECT Bin_ID FROM bin_master WHERE Bin_Number = ?) ORDER BY QA_ID',
    [binNumber]
  );
  console.log('\n--- qa_record ---');
  for (const r of qas) {
    console.log(JSON.stringify(r, null, 2));
  }

  console.log('\n===========================================================');
  console.log('LAYER 2: STORED PROCEDURE sp_get_bin_lifecycle OUTPUT');
  console.log('===========================================================');

  const [results] = await conn.query('CALL sp_get_bin_lifecycle(?, @s, @ec, @em)', [binNumber]);
  const bin = results[0][0];
  const loadingRows = results[1];
  const unloadingRows = results[2];
  const cleaningRows = results[3];
  const qaRows = results[4];

  console.log('\n--- Loading result set (result[1]) ---');
  for (const l of loadingRows) {
    console.log('  Loading_ID:', l.Loading_ID);
    console.log('    Material_Name:', l.Material_Name, '(type:', typeof l.Material_Name + ')');
    console.log('    Batch_Number:', l.Batch_Number, '(type:', typeof l.Batch_Number + ')');
    console.log('    Bay_Name:', l.Bay_Name, '(type:', typeof l.Bay_Name + ')');
    console.log('    Tank_Name:', l.Tank_Name, '(type:', typeof l.Tank_Name + ')');
  }

  console.log('\n--- Unloading result set (result[2]) ---');
  for (const u of unloadingRows) {
    console.log('  Unloading_ID:', u.Unloading_ID);
    console.log('    Loading_ID:', u.Loading_ID, '(type:', typeof u.Loading_ID + ')');
    // NO material/batch/bay/tank in this result set
  }

  console.log('\n--- Cleaning result set (result[3]) ---');
  for (const c of cleaningRows) {
    console.log('  Cleaning_ID:', c.Cleaning_ID);
    console.log('    Loading_ID:', c.Loading_ID, '(type:', typeof c.Loading_ID + ')');
  }

  console.log('\n--- QA result set (result[4]) ---');
  for (const q of qaRows) {
    console.log('  QA_ID:', q.QA_ID);
    console.log('    Cleaning_ID:', q.Cleaning_ID, '(type:', typeof q.Cleaning_ID + ')');
  }

  console.log('\n===========================================================');
  console.log('LAYER 3: SERVICE (audit.service.js)');
  console.log('===========================================================');

  // Step 1: Build loadingLocationMap (lines 67-75)
  const loadingLocationMap = {};
  for (const l of loadingRows) {
    loadingLocationMap[l.Loading_ID] = {
      bay: l.Bay_Name || null,
      tank: l.Tank_Name || null,
      material: l.Material_Name || null,
      batch: l.Batch_Number || null,
    };
  }
  console.log('\nloadingLocationMap keys:', Object.keys(loadingLocationMap));
  for (const [k, v] of Object.entries(loadingLocationMap)) {
    console.log('  Loading_ID=' + k + ':', JSON.stringify(v));
  }

  // Step 2: Build cleaningToLoadingId (lines 79-82)
  const cleaningToLoadingId = {};
  for (const c of cleaningRows) {
    cleaningToLoadingId[c.Cleaning_ID] = c.Loading_ID;
  }
  console.log('\ncleaningToLoadingId:', JSON.stringify(cleaningToLoadingId));

  // Step 3: Build timeline - check each lookup
  console.log('\n--- Unloading timeline entries ---');
  for (const u of unloadingRows) {
    const loc = loadingLocationMap[u.Loading_ID] || {};
    console.log('  u.Loading_ID=' + u.Loading_ID + ', found in map:', loadingLocationMap[u.Loading_ID] !== undefined);
    console.log('  loc:', JSON.stringify(loc));
    console.log('  material value:', loc.material);
    console.log('  batch value:', loc.batch);
    console.log('  bay value:', loc.bay);
    console.log('  tank value:', loc.tank);
  }

  console.log('\n--- Cleaning timeline entries ---');
  for (const c of cleaningRows) {
    const loc = loadingLocationMap[c.Loading_ID] || {};
    console.log('  c.Loading_ID=' + c.Loading_ID + ', found in map:', loadingLocationMap[c.Loading_ID] !== undefined);
    console.log('  loc:', JSON.stringify(loc));
    console.log('  material value:', loc.material);
    console.log('  batch value:', loc.batch);
    console.log('  bay value:', loc.bay);
    console.log('  tank value:', loc.tank);
  }

  console.log('\n--- QA timeline entries ---');
  for (const q of qaRows) {
    const loadingId = cleaningToLoadingId[q.Cleaning_ID];
    const loc = loadingLocationMap[loadingId] || {};
    console.log('  q.Cleaning_ID=' + q.Cleaning_ID + ', loadingId=' + loadingId + ', found in map:', loadingLocationMap[loadingId] !== undefined);
    console.log('  loc:', JSON.stringify(loc));
    console.log('  material value:', loc.material);
    console.log('  batch value:', loc.batch);
    console.log('  bay value:', loc.bay);
    console.log('  tank value:', loc.tank);
  }

  console.log('\n===========================================================');
  console.log('LAYER 4: TIMELINE BUILDER OUTPUT (full timeline)');
  console.log('===========================================================');

  function computeDuration(start, end) {
    if (!start || !end) return null;
    const diff = new Date(end) - new Date(start);
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    if (hrs > 0) return hrs + 'h ' + mins + 'm';
    return mins + 'm';
  }

  const timeline = [];

  // Registered event
  if (bin.Created_At) {
    timeline.push({ phase: 'Registered', type: 'created', details: { type: bin.Bin_Type_Name, category: bin.Bin_Category_Name, capacity: bin.Capacity ? bin.Capacity + ' ' + (bin.Capacity_Unit || '') : null } });
  }

  // Loading events
  for (const l of loadingRows) {
    timeline.push({
      phase: 'Loading', type: 'loading_start',
      details: {
        material: l.Material_Name,
        batch: l.Batch_Number,
        bay: l.Bay_Name,
        tank: l.Tank_Name,
        recordId: l.Loading_ID,
      }
    });
    if (l.Loading_Completed_At) {
      timeline.push({
        phase: 'Loading', type: 'loading_complete',
        details: {
          material: l.Material_Name,
          batch: l.Batch_Number,
          bay: l.Bay_Name,
          tank: l.Tank_Name,
          recordId: l.Loading_ID,
        }
      });
    }
  }

  // Unloading events
  for (const u of unloadingRows) {
    const loc = loadingLocationMap[u.Loading_ID] || {};
    timeline.push({
      phase: 'Unloading', type: 'unloading_start',
      details: {
        material: loc.material,
        batch: loc.batch,
        bay: loc.bay,
        tank: loc.tank,
        recordId: u.Unloading_ID,
      }
    });
    if (u.Unloading_Completed_At) {
      timeline.push({
        phase: 'Unloading', type: 'unloading_complete',
        details: {
          material: loc.material,
          batch: loc.batch,
          bay: loc.bay,
          tank: loc.tank,
          recordId: u.Unloading_ID,
        }
      });
    }
  }

  // Cleaning events
  for (const c of cleaningRows) {
    const loc = loadingLocationMap[c.Loading_ID] || {};
    timeline.push({
      phase: 'Cleaning', type: 'cleaning_start',
      details: {
        material: loc.material,
        batch: loc.batch,
        bay: loc.bay,
        tank: loc.tank,
        recordId: c.Cleaning_ID,
      }
    });
    if (c.Cleaning_Completed_At) {
      timeline.push({
        phase: 'Cleaning', type: 'cleaning_complete',
        details: {
          material: loc.material,
          batch: loc.batch,
          bay: loc.bay,
          tank: loc.tank,
          recordId: c.Cleaning_ID,
        }
      });
    }
  }

  // QA events
  for (const q of qaRows) {
    const loadingId = cleaningToLoadingId[q.Cleaning_ID];
    const loc = loadingLocationMap[loadingId] || {};
    timeline.push({
      phase: 'QA', type: 'qa_start',
      details: {
        material: loc.material,
        batch: loc.batch,
        bay: loc.bay,
        tank: loc.tank,
        recordId: q.QA_ID,
      }
    });
    if (q.QA_Completed_At) {
      timeline.push({
        phase: 'QA', type: q.Overall_Result === 'PASS' ? 'qa_pass' : 'qa_fail',
        details: {
          material: loc.material,
          batch: loc.batch,
          bay: loc.bay,
          tank: loc.tank,
          result: q.Overall_Result,
          recordId: q.QA_ID,
        }
      });
    }
  }

  // Cycle Complete
  if (qaRows.length > 0) {
    const lastQa = qaRows[qaRows.length - 1];
    if (lastQa && lastQa.QA_Completed_At) {
      timeline.push({
        phase: 'Complete', type: 'cycle_complete',
        details: { cycleNumber: loadingRows.length }
      });
    }
  }

  // Sort by timestamp (use index order)
  console.log('\nFinal timeline entries showing details.material:');
  for (let i = 0; i < timeline.length; i++) {
    const t = timeline[i];
    const d = t.details;
    const materialOk = d.material ? '✓' : '—';
    const batchOk = d.batch ? '✓' : '—';
    const bayOk = d.bay ? '✓' : '—';
    const tankOk = d.tank ? '✓' : '—';
    console.log('  [' + i + '] ' + t.phase + ' (' + t.type + '): material=' + materialOk + ' batch=' + batchOk + ' bay=' + bayOk + ' tank=' + tankOk);
    console.log('       details:', JSON.stringify(d));
  }

  await conn.end();
}

(async () => {
  // Test all bins with complete data to find any that fail
  const testBins = ['BIN-001', 'BIN-016', 'BIN-021', 'BIN-022', 'BIN-025', 'BIN-050', 'BIN-000013', 'BIN-000014', 'BIN-000016', 'BIN-000018', 'BIN-000019', 'BIN-000021', 'BIN-000022', 'BIN-000030', 'BIN-000034'];
  for (const bn of testBins) {
    await traceBin(bn);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
