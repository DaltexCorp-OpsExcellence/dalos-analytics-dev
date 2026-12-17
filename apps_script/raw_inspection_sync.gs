/**
 * DalOS — Raw Inspection sync
 * Sheet: "Raw Inspection for Packhouse" (Combined tab).
 * Sends every truck row (A:AU, 47 columns, data from row 3) to the
 * sync-raw-inspection Edge Function, which replaces public.raw_inspections in one go.
 * Column AU is Grade: a "D" typed there (rejected truck) is kept as the truck's grade;
 * A/B/C are worked out again in the database from the defects.
 * Columns are sent by position, so don't insert/move columns in Combined without
 * updating the database function raw_inspections_replace.
 *
 * Setup (once): Project Settings > Script Properties > add RAW_SYNC_SECRET.
 */
const SB_FUNC_URL = 'https://sfyjvgjwvtwkrnqrvqyc.supabase.co/functions/v1/sync-raw-inspection';
const TAB_NAME    = 'Combined';
const FIRST_ROW   = 3;    // rows 1-2 are the group and column headers
const N_COLS      = 47;   // A:AU (AU = Grade)

function syncRawInspection() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB_NAME);
  if (!sh) { notify_('Tab "'+TAB_NAME+'" not found'); return; }
  const last = sh.getLastRow();
  if (last < FIRST_ROW) { notify_('No rows in '+TAB_NAME+'; nothing sent.'); return; }

  // Display values = exactly what the sheet shows (dates as dd/mm/yyyy, "-" for none).
  const values = sh.getRange(FIRST_ROW, 1, last - FIRST_ROW + 1, N_COLS).getDisplayValues();

  // Don't sync while IMPORTRANGE is still loading or broken — the table would lose rows.
  const bad = values.find(r => r.some(c => /^(Loading|#REF!|#ERROR!|#N\/A)/.test(String(c))));
  if (bad) {
    notify_('Combined is still loading or shows an error (e.g. '+bad.slice(0,3).join(' / ')+'). Nothing sent; try again in a minute.');
    return;
  }
  const rows = values.filter(r => String(r[0]).trim() !== '' && /^\d+$/.test(String(r[2]).trim()));
  if (!rows.length) { notify_('No truck rows found; nothing sent.'); return; }

  const secret = PropertiesService.getScriptProperties().getProperty('RAW_SYNC_SECRET');
  if (!secret) throw new Error('Script property RAW_SYNC_SECRET is not set (Project Settings > Script Properties).');

  const resp = UrlFetchApp.fetch(SB_FUNC_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-sync-secret': secret.trim() },
    payload: JSON.stringify({ rows: rows }),
    muteHttpExceptions: true
  });
  const code = resp.getResponseCode(), txt = resp.getContentText();
  if (code !== 200) {
    const msg = 'Raw inspection sync failed (HTTP '+code+'): '+txt+'\nThe dashboard still shows the previous sync.';
    notify_(msg); throw new Error(msg);
  }
  const j = JSON.parse(txt);
  notify_('Raw inspection synced.\nTrucks sent: '+rows.length+'\nSaved: '+j.inserted);
}

function notify_(msg){ try { SpreadsheetApp.getUi().alert(msg); } catch(e){ Logger.log(msg); } }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('DalOS Sync')
    .addItem('Sync raw inspection now','syncRawInspection')
    .addItem('Schedule every hour','scheduleRawSync')
    .addItem('Remove schedule','removeRawSchedule')
    .addToUi();
}
function scheduleRawSync(){
  removeRawSchedule();
  ScriptApp.newTrigger('syncRawInspection').timeBased().everyHours(1).create();
  SpreadsheetApp.getUi().alert('Auto-sync every hour is active.');
}
function removeRawSchedule(){
  ScriptApp.getProjectTriggers().forEach(t=>{
    if(t.getHandlerFunction()==='syncRawInspection') ScriptApp.deleteTrigger(t);
  });
}
