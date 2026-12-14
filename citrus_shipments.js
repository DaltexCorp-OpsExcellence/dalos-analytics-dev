/* ============================================================
   Citrus Shipments — shared dashboard engine (DalOS Analytics)
   One engine drives every citrus tab. Each page sets
   window.CITRUS_PAGE = {active, type, title, dim, col, label, accent, icon}
   and includes this file + citrus_dash.css. All data-driven.
   ============================================================ */
(function(){
'use strict';
var CFG = window.CITRUS_PAGE || {active:'overview',type:'overview',title:'Overview'};

var SB_URL='https://sfyjvgjwvtwkrnqrvqyc.supabase.co';
var SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmeWp2Z2p3dnR3a3JucXJ2cXljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4NzIxNjYsImV4cCI6MjA5MDQ0ODE2Nn0.FjA75XZsp0Kx5Xam_rrnYoAHX4JHKey6vEFCH_zlMuQ';
var PRODUCT='citrus';

var CAT_COLORS={'Valencia':'#DC6428','Soft Citrus':'#e08e1e','White Orange':'#c9a227','Navel':'#2563EB','Lemon':'#eab308','GrapeFruit':'#e0466b','Grapefruit':'#e0466b'};
var PAL=['#142850','#DC6428','#2563EB','#16a34a','#6d28d9','#0891b2','#e0466b','#d97706','#5a7cc2','#c9a227','#0e7490','#9333ea'];
var GRADE_COL={'1':'#16a34a','1.5':'#84cc16','2':'#d97706','Juicing':'#8a95b0'};
function palColor(name,i){return CAT_COLORS[name]||PAL[i%PAL.length];}

var TABS=[
  {id:'overview',label:'Overview',icon:'ti-layout-dashboard',href:'citrus_overview.html'},
  {id:'containers',label:'Containers',icon:'ti-package',href:'citrus_containers.html'},
  {id:'category',label:'By Category',icon:'ti-category-2',href:'citrus_bycategory.html'},
  {id:'markets',label:'Markets',icon:'ti-map-pin',href:'citrus_markets.html'},
  {id:'farms',label:'Farms',icon:'ti-building',href:'citrus_farms.html'},
  {id:'varieties',label:'Varieties',icon:'ti-palette',href:'citrus_varieties.html'},
  {id:'clients',label:'Sub Clients',icon:'ti-users',href:'citrus_clients.html'},
  {id:'cartons',label:'Cartons',icon:'ti-box',href:'citrus_cartons.html'},
  {id:'extract',label:'Data Explorer',icon:'ti-database',href:'citrus_extract.html'}
];

var DIM_COL={category:'citrus_type',market:'receiving_country',farm:'farm_source',variety:'variety',source:'source_type',status:'shipping_status',grade:'daltex_class',client:'client',subclient:'subclient',clientclass:'client_class',carton:'carton_type'};
var DIM_LABEL={category:'Category',market:'Market',farm:'Farm',variety:'Variety',source:'Source',status:'Status',grade:'Grade',client:'Client',subclient:'Sub Client',clientclass:'Client Class',carton:'Carton Type'};

/* filter fields shown in the bar */
var FILTERS=[
  {f:'category',col:'citrus_type',label:'Category',accent:'cat'},
  {f:'week',col:'shipping_week',label:'Week',special:'wk'},
  {f:'status',col:'shipping_status',label:'Status'},
  {f:'source',col:'source_type',label:'Source'},
  {f:'farm',col:'farm_source',label:'Farm'},
  {f:'market',col:'receiving_country',label:'Market'},
  {f:'variety',col:'variety',label:'Variety'},
  {f:'clientclass',col:'client_class',label:'Client Class'}
];
var FIELD_COL={category:'citrus_type',week:'shipping_week',status:'shipping_status',source:'source_type',farm:'farm_source',market:'receiving_country',variety:'variety',clientclass:'client_class'};
var FIELDS=FILTERS.map(function(x){return x.f;});

/* ---- state ---- */
var ROWS=[], FULL_CT=0, FULL_NW=0, FULL_RET=0, DEF_FROM='', DEF_TO='', SEASON='';
var ALL_ROWS=[], SEASONS=[], CUR_SEASON='', PRIOR_SEASON='', COMPARE=true;
var F={from:'',to:''}; FIELDS.forEach(function(f){F[f]=[];});

/* ---- helpers ---- */
function esc(v){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function ctWS(s){return (s||'').replace(/\s+/g,' ').trim();}
function num(v){return parseFloat(v)||0;}
function fmtT(v){return (Math.round(v*10)/10).toLocaleString('en-GB',{minimumFractionDigits:1,maximumFractionDigits:1});}
function fmtN(v){return Math.round(v).toLocaleString('en-GB');}
function fmtCartons(v){if(v>=1e6)return (v/1e6).toFixed(2)+'M';if(v>=1e3)return (v/1e3).toFixed(0)+'K';return fmtN(v);}
function nw(r){return num(r.net_weight);}
function ctn(r){return parseInt(r.carton_count)||0;}
function ctCount(rows){
  var g={};(rows||[]).forEach(function(r){var cn=ctWS(r.container_number);if(!cn)return;(g[cn]=g[cn]||[]).push(r.loading_date);});
  var t=0;for(var cn in g){var ds=g[cn].filter(Boolean).map(function(d){return +new Date(d+'T00:00:00');}).sort(function(a,b){return a-b;});if(!ds.length){t++;continue;}var c=1,prev=ds[0];for(var i=1;i<ds.length;i++){if((ds[i]-prev)/86400000>7)c++;prev=ds[i];}t+=c;}
  return t;
}
function isReturned(r){return ctWS(r.shipping_status)==='Returned';}
function shippedCt(rows){return ctCount((rows||[]).filter(function(r){return !isReturned(r);}));}   // containers shipped/arrived — excludes Returned
function returnedCt(rows){return ctCount((rows||[]).filter(isReturned));}
function aggNW(rows,col){var o={};rows.forEach(function(r){var v=ctWS(r[col]);if(v)o[v]=(o[v]||0)+nw(r);});return o;}
function top1(o){var t=Object.entries(o).sort(function(a,b){return b[1]-a[1];})[0];return t?t[0]:'—';}
var MON3=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// Saturday-anchored week: returns the date (YYYY-MM-DD) of the Saturday that starts the week containing ds.
function weekStartSat(ds){if(!ds)return '';var d=new Date(ds+'T00:00:00');var off=(d.getDay()+1)%7;/* Sat=0..Fri=6 */ d.setDate(d.getDate()-off);var y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),da=String(d.getDate()).padStart(2,'0');return y+'-'+m+'-'+da;}
function weekLabel(sat){if(!sat)return '—';var d=new Date(sat+'T00:00:00');return d.getDate()+' '+MON3[d.getMonth()];}
function weekLabelFull(sat){if(!sat)return '—';var d=new Date(sat+'T00:00:00');return 'Wk '+d.getDate()+' '+MON3[d.getMonth()]+" '"+String(d.getFullYear()).slice(2);}
// Weekly net-weight series, grouped by Saturday week, ordered chronologically.
function weeklySeries(rows){var by={};rows.forEach(function(r){var s=weekStartSat(r.loading_date);if(!s)return;by[s]=(by[s]||0)+nw(r);});return Object.keys(by).sort().map(function(s){return {start:s,label:weekLabel(s),val:by[s]};});}

/* ---- chrome (topbar / tabs / filter bar / content / drill) ---- */
function buildChrome(){
  var tabsHTML=TABS.map(function(t){return '<div class="tab'+(t.id===CFG.active?' on':'')+'"'+(t.id===CFG.active?'':' onclick="location.href=\''+t.href+'\'"')+'><i class="ti '+t.icon+'"></i>'+t.label+'</div>';}).join('');
  var msHTML=FILTERS.map(function(x){return '<div class="ms" data-f="'+x.f+'" data-col="'+x.col+'" data-label="'+x.label+'"'+(x.special?' data-special="'+x.special+'"':'')+(x.accent?' data-accent="'+x.accent+'"':'')+'></div>';}).join('');
  var app=document.getElementById('app');
  app.innerHTML=
  '<div class="shell">'
  +'<div class="topbar">'
    +'<div style="display:flex;align-items:center;gap:0">'
      +'<a href="index.html" style="display:flex;align-items:center;gap:8px;text-decoration:none"><div class="logo-icon">🍊</div><span style="font-size:16px;font-weight:700;letter-spacing:-.3px;margin-left:8px;white-space:nowrap;color:#fff">Dal<span style="color:#DC6428">OS</span> <span style="color:#fff">Analytics</span></span></a>'
      +'<div class="logo-divider"></div>'
      +'<a class="tb-link" href="citrus_hub.html"><i class="ti ti-arrow-left" style="font-size:12px"></i>Citrus</a>'
      +'<span style="color:rgba(255,255,255,.2);margin:0 8px;font-size:14px">/</span>'
      +'<span style="font-size:12px;font-weight:600;color:rgba(255,255,255,.9)">Citrus Shipments</span>'
    +'</div>'
    +'<div style="display:flex;align-items:center;gap:8px">'
      +'<div class="tbadge tbadge-warn" id="season-badge"><i class="ti ti-clock" style="font-size:11px"></i> <span>Season</span></div>'
      +'<div class="tbadge tbadge-live"><i class="ti ti-table" style="font-size:11px"></i> Excel Data</div>'
    +'</div>'
  +'</div>'
  +'<div class="tabs">'+tabsHTML+'</div>'
  +'<div class="main"><div class="page">'
    +'<div class="page-header"><div><div class="page-title">Citrus Shipments <span>— '+esc(CFG.title||'')+'</span></div><div class="page-subtitle" id="page-sub">Loading season data…</div></div><div class="season-toggle" id="season-toggle"></div></div>'
    +'<div class="fbar"><div class="fbar-top">'
      +'<span class="fbar-label"><i class="ti ti-sliders-horizontal"></i> Filters</span><div class="fbar-sep"></div>'
      +'<div class="date-grp"><span class="date-lbl">From</span><input type="date" class="finput" id="f-from" onchange="CIT.applyFilters()"></div>'
      +'<div class="date-grp"><span class="date-lbl">To</span><input type="date" class="finput" id="f-to" onchange="CIT.applyFilters()"></div>'
      +'<div class="fbar-sep"></div>'+msHTML
      +'<div class="factions"><button class="fbtn fbtn-reset" onclick="CIT.resetFilters()"><i class="ti ti-refresh" style="font-size:11px"></i> Reset</button></div>'
    +'</div><div class="fctx" id="fctx"></div></div>'
    +'<div id="content"></div>'
  +'</div></div>'
  +'</div>'
  +drillModalHTML()+compareModalHTML()+containerModalHTML();
  document.getElementById('content').innerHTML=contentSkeleton();
  showSkeletons();
}
function drillModalHTML(){
  return '<div class="drill-ov" id="drill-ov" onclick="if(event.target===this)CIT.closeDrill()">'
    +'<div class="drill-modal">'
      +'<div class="drill-head"><div><div class="drill-title" id="drill-title"></div><div class="drill-sub" id="drill-sub"></div></div><button class="drill-x" onclick="CIT.closeDrill()">&times;</button></div>'
      +'<div class="drill-body" id="drill-body"></div>'
    +'</div></div>';
}
function contentSkeleton(){
  if(CFG.type==='overview') return ''
    +'<div class="kgrid" id="kpi-grid"></div><div class="wide-stats" id="wide-stats"></div>'
    +'<div class="grid2" style="margin-top:14px"><div class="chart-card"><div class="cc-title">Weekly net weight (tonnes)</div><div class="cc-sub" id="chart-period">By shipping week</div><div id="weekly-chart"></div></div>'
    +'<div class="chart-card"><div class="cc-title">Volume split</div><div class="cc-sub">Category mix, source & status</div>'
    +'<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--text3);margin-bottom:10px">Category mix</div><div id="category-donut"></div>'
    +'<div class="section-divider"></div><div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--text3);margin-bottom:8px">Source type</div><div class="src-grid" id="src-split"></div>'
    +'<div class="section-divider"></div><div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--text3);margin-bottom:8px">Shipping status</div><div class="status-bar" id="status-bar"></div><div class="status-legend" id="status-legend"></div></div></div>'
    +'<div class="grid3"><div class="chart-card"><div class="cc-title">Top markets</div><div class="cc-sub">Net weight by receiving country</div><div class="bar-list" id="chart-markets"></div></div>'
    +'<div class="chart-card"><div class="cc-title">Farm contribution</div><div class="cc-sub">Net weight by farm source</div><div class="bar-list" id="chart-farms"></div></div>'
    +'<div class="chart-card"><div class="cc-title">Variety</div><div class="cc-sub">Net weight by variety</div><div class="bar-list" id="chart-varieties"></div></div></div>'
    +'<div id="cmp-panel"></div>'
    +insightsHTML()+aiHTML();
  if(CFG.type==='category') return ''
    +'<div class="wide-stats" id="cat-stats"></div>'
    +'<div class="panel"><div class="p-title">Category ranking</div><div class="p-sub">Net weight by citrus category · click a row for the full deep-dive</div><div id="cat-leader"></div></div>'
    +'<div style="margin-bottom:14px"><div class="p-title" style="margin-bottom:12px">All categories <span style="font-weight:500;color:var(--text3);font-size:11px">— click any card for its analysis</span></div><div class="cat-grid" id="cat-cards"></div></div>'
    +'<div class="panel"><div class="p-title">Category comparison</div><div class="p-sub">All metrics side by side · click a row to drill</div><div class="dtbl-wrap"><table class="dtbl"><thead><tr><th>Category</th><th class="num">Net (T)</th><th class="num">Cartons</th><th class="num">Share</th><th class="num">Containers</th><th class="num">Class 1</th><th>Top market</th><th>Top variety</th></tr></thead><tbody id="cat-tbody"></tbody></table></div></div>'
    +insightsHTML();
  if(CFG.type==='dimension') return ''
    +'<div class="kgrid k4" id="kpi-grid"></div>'
    +'<div class="panel"><div class="p-title">'+esc(CFG.label)+' ranking</div><div class="p-sub">Net weight by '+esc(CFG.label.toLowerCase())+' · click a row for the full deep-dive</div><div id="dim-leader"></div></div>'
    +'<div class="panel"><div class="p-title">Weekly net weight (tonnes)</div><div class="p-sub" id="dim-weeksub">Net weight by week (Saturday start)</div><div id="dim-weekly"></div><div class="chart-legend" id="dim-weekly-legend"></div></div>'
    +'<div class="panel"><div class="p-title">'+esc(CFG.label)+' comparison</div><div class="p-sub">All metrics side by side · click a row to drill</div><div class="dtbl-wrap"><table class="dtbl"><thead><tr><th>'+esc(CFG.label)+'</th><th class="num">Net (T)</th><th class="num">Cartons</th><th class="num">Share</th><th class="num">Containers</th><th class="num">Class 1</th><th>Top category</th><th>Top market</th></tr></thead><tbody id="dim-tbody"></tbody></table></div></div>'
    +insightsHTML()+aiHTML();
  if(CFG.type==='extract') return ''
    +'<div class="panel"><div class="ex-toolbar">'
    +'<input class="ex-search" id="ex-search" placeholder="Search across all columns…" oninput="CIT.exFilter(this.value)">'
    +'<span class="ex-count" id="ex-count"></span>'
    +'<button class="fbtn btn-ghost" onclick="CIT.exToggleCols()"><i class="ti ti-columns-3" style="font-size:12px"></i> Columns</button>'
    +'<button class="fbtn btn-ghost" onclick="CIT.exCopy(event)"><i class="ti ti-copy" style="font-size:12px"></i> Copy</button>'
    +'<button class="fbtn fbtn-nv" onclick="CIT.exCSV()"><i class="ti ti-download" style="font-size:12px"></i> CSV</button>'
    +'<button class="fbtn fbtn-nv" onclick="CIT.exXLSX()"><i class="ti ti-file-spreadsheet" style="font-size:12px"></i> Excel</button>'
    +'</div>'
    +'<div class="ex-cols" id="ex-cols" hidden></div>'
    +'<div class="dtbl-wrap" style="max-height:68vh;overflow:auto"><table class="dtbl" id="ex-tbl"><thead id="ex-thead"></thead><tbody id="ex-tbody"></tbody></table></div>'
    +'<div class="ex-pager" id="ex-pager"></div>'
    +'<div class="drill-note" id="ex-note"></div></div>';
  if(CFG.type==='containers') return ''
    +'<div class="kgrid k4" id="kpi-grid"></div>'
    +'<div class="panel"><div class="p-title">All containers</div><div class="p-sub">One row per container shipment (a reused container number appears once per shipment) · click a row for its timeline and every field</div>'
    +'<div class="ex-toolbar"><input class="ex-search" id="cnt-search" placeholder="Search containers — number, invoice, market, client, variety, status…" oninput="CIT.cntFilter(this.value)"><span class="ex-count" id="cnt-count"></span>'
    +'<button class="fbtn fbtn-nv" onclick="CIT.cntCSV()"><i class="ti ti-download" style="font-size:12px"></i> CSV</button></div>'
    +'<div class="dtbl-wrap" style="max-height:70vh;overflow:auto"><table class="dtbl cnt-tbl"><thead id="cnt-thead"></thead><tbody id="cnt-tbody"></tbody></table></div>'
    +'<div class="ex-pager" id="cnt-pager"></div></div>';
  return '';
}
function insightsHTML(){return '<div class="insights-card"><div class="ins-header"><div class="ins-title"><i class="ti ti-bulb"></i>Auto Insights</div><span class="ins-badge" id="ins-count">insights</span></div><div id="ins-body"></div></div>';}
function aiHTML(){
  return '<div class="ai-card"><div class="ai-header"><div class="ai-title"><i class="ti ti-sparkles"></i>AI Insight Search</div><span class="ai-badge">Claude · '+esc(CFG.title||'')+' context</span></div>'
    +'<div class="ai-sugs">'
      +'<div class="ai-sug" onclick="CIT.aiQ(\'What are the biggest risks in this view?\')">Key risks</div>'
      +'<div class="ai-sug" onclick="CIT.aiQ(\'Where is our volume most concentrated and why is that a risk?\')">Concentration</div>'
      +'<div class="ai-sug" onclick="CIT.aiQ(\'What stands out in the category mix?\')">Category mix</div>'
      +'<div class="ai-sug" onclick="CIT.aiQ(\'Compare Daltex farms vs outsourced supply\')">Daltex vs outsource</div>'
      +'<div class="ai-sug" onclick="CIT.aiQ(\'What is driving the grade and juicing split?\')">Grade split</div>'
    +'</div>'
    +'<div class="ai-row"><input class="ai-input" id="ai-in" placeholder="Ask anything about this citrus view..."><button class="ai-btn" id="ai-btn" onclick="CIT.runAI()"><i class="ti ti-sparkles"></i> Generate</button></div>'
    +'<div class="ai-loading" id="ai-load"><div class="ai-spinner"></div>Analysing season data...</div>'
    +'<div class="ai-result" id="ai-res"><div class="ai-res-label"><i class="ti ti-sparkles"></i><span id="ai-q-label"></span></div><div id="ai-res-text"></div></div></div>';
}

/* ---- skeleton loaders ---- */
function skRep(h,n){var o='';for(var i=0;i<n;i++)o+=h;return o;}
function skKcard(){return '<div class="sk-kcard"><div class="sk" style="width:55%;height:11px;margin-bottom:14px"></div><div class="sk" style="width:72%;height:26px;margin-bottom:10px"></div><div class="sk" style="width:90%;height:9px"></div></div>';}
function skBarList(n){var o='';for(var i=0;i<n;i++){o+='<div style="margin-bottom:11px"><div class="sk" style="width:'+(40+Math.floor(Math.random()*40))+'%;height:10px;margin-bottom:6px"></div><div class="sk" style="width:100%;height:8px"></div></div>';}return o;}
function skChart(){var b='';for(var i=0;i<12;i++)b+='<div class="sk" style="height:'+(30+Math.floor(Math.random()*60))+'%"></div>';return '<div class="sk-chart">'+b+'</div>';}
function skTable(rows,cols){var o='';for(var i=0;i<rows;i++)o+='<tr><td colspan="'+cols+'" style="padding:9px 10px;border-bottom:1px solid #f1f4f9"><div class="sk" style="width:'+(70+Math.floor(Math.random()*25))+'%;height:12px"></div></td></tr>';return o;}
function skStrip(){return skRep('<div class="sk" style="height:54px;margin:12px 16px"></div>',4);}
function fillSk(id,html){var el=document.getElementById(id);if(el)el.innerHTML=html;}
function showSkeletons(){
  if(CFG.type==='overview'){
    fillSk('kpi-grid',skRep(skKcard(),6));
    fillSk('wide-stats',skStrip());
    fillSk('weekly-chart',skChart());
    fillSk('category-donut','<div style="display:flex;justify-content:center;padding:12px"><div class="sk" style="width:120px;height:120px;border-radius:50%"></div></div>');
    fillSk('chart-markets',skBarList(5));fillSk('chart-farms',skBarList(5));fillSk('chart-varieties',skBarList(5));
  } else if(CFG.type==='category'){
    fillSk('cat-stats',skStrip());
    fillSk('cat-leader',skBarList(6));
    fillSk('cat-cards',skRep('<div class="sk" style="height:150px"></div>',6));
    fillSk('cat-tbody',skTable(6,8));
  } else if(CFG.type==='dimension'){
    fillSk('kpi-grid',skRep(skKcard(),4));
    fillSk('dim-leader',skBarList(8));
    fillSk('dim-weekly',skChart());
    fillSk('dim-tbody',skTable(8,8));
  } else if(CFG.type==='extract'){
    fillSk('ex-tbody',skTable(12,20));
  } else if(CFG.type==='containers'){
    fillSk('kpi-grid',skRep(skKcard(),4));
    fillSk('cnt-tbody',skTable(14,9));
  }
}

/* ---- data load ---- */
function fetchAllRows(){
  // Supabase REST caps each response at 1000 rows. To stay fast we grab the
  // exact row count with the first page, then fetch every remaining page IN
  // PARALLEL (≈2 round-trips instead of one-at-a-time). Rows are de-duped by
  // id so an offset-ignoring backend can never explode.
  var PAGE=1000, base=SB_URL+'/rest/v1/grapes_shipments_view?product_id=eq.'+PRODUCT+'&select=*&order=id.asc';
  var H={apikey:SB_KEY,Authorization:'Bearer '+SB_KEY};
  function page(offset){return fetch(base+'&limit='+PAGE+'&offset='+offset,{headers:H}).then(function(r){if(!r.ok)throw new Error('SB '+r.status);return r.json();});}
  function dedupe(list){var seen=Object.create(null),out=[];list.forEach(function(r){var k=r.id!=null?('#'+r.id):JSON.stringify(r);if(!seen[k]){seen[k]=1;out.push(r);}});return out;}
  return fetch(base+'&limit='+PAGE+'&offset=0',{headers:Object.assign({},H,{'Prefer':'count=exact','Range-Unit':'items','Range':'0-'+(PAGE-1)})})
    .then(function(r){if(!r.ok)throw new Error('SB '+r.status);
      var total=0,cr=r.headers.get('content-range');if(cr){var p=cr.split('/');total=parseInt(p[1])||0;}
      return r.json().then(function(first){
        if(!total||total<=first.length||first.length<PAGE) return dedupe(first);
        var reqs=[];for(var off=PAGE; off<total && off<500000; off+=PAGE) reqs.push(page(off));
        return Promise.all(reqs).then(function(rest){var all=first.slice();rest.forEach(function(c){all=all.concat(c);});return dedupe(all);});
      });
    });
}
function load(){
  fetchAllRows()
  .then(function(rows){
    ALL_ROWS=rows;
    SEASONS=Array.from(new Set(rows.map(function(r){return r.season_year;}).filter(Boolean))).sort();
    CUR_SEASON=SEASONS.length?SEASONS[SEASONS.length-1]:'';
    applySeason(CUR_SEASON);
    document.querySelectorAll('.tbadge-live').forEach(function(b){b.innerHTML='<span class="live-dot"></span> Live · '+ALL_ROWS.length+' shipments';b.style.background='rgba(22,163,74,.2)';b.style.color='#6ee7a0';b.style.border='1px solid rgba(22,163,74,.3)';});
    buildSeasonToggle();
    buildMS(); refreshFilterOptions(); renderAll();
  })
  .catch(function(e){console.warn('Citrus engine: data unavailable:',e.message);var s=document.getElementById('page-sub');if(s)s.textContent='Could not load season data — sign in and retry.';var c=document.getElementById('content');if(c)c.innerHTML='<div style="padding:48px 20px;text-align:center"><div style="color:var(--red);font-weight:700;font-size:14px;margin-bottom:6px">Could not load shipment data</div><div style="font-size:12px;color:var(--text3)">'+esc(e&&e.message||'Unknown error')+' — make sure you are signed in, then reload.</div></div>';document.querySelectorAll('.tbadge-live').forEach(function(b){b.innerHTML='⚠ Offline';b.style.background='rgba(220,100,40,.2)';b.style.color='#ffb380';});});
}

/* ---- seasons ---- */
function applySeason(s){
  CUR_SEASON=s;
  var i=SEASONS.indexOf(s); PRIOR_SEASON=i>0?SEASONS[i-1]:'';
  ROWS=ALL_ROWS.filter(function(r){return r.season_year===s;});
  SEASON=s; FULL_CT=shippedCt(ROWS); FULL_RET=returnedCt(ROWS); FULL_NW=ROWS.reduce(function(a,r){return a+nw(r);},0);
  FIELDS.forEach(function(f){F[f]=[];});
  var lds=ROWS.map(function(x){return x.loading_date;}).filter(Boolean).sort();
  DEF_FROM=lds.length?lds[0]:''; DEF_TO=lds.length?lds[lds.length-1]:'';
  F.from=DEF_FROM; F.to=DEF_TO;
  var ff=document.getElementById('f-from'),ft=document.getElementById('f-to');
  if(ff){ff.value=DEF_FROM;ff.min=DEF_FROM;ff.max=DEF_TO;}
  if(ft){ft.value=DEF_TO;ft.min=DEF_FROM;ft.max=DEF_TO;}
  var sb=document.getElementById('season-badge'); if(sb) sb.querySelector('span').textContent='Season '+s;
}
function buildSeasonToggle(){
  var el=document.getElementById('season-toggle'); if(!el)return;
  var html='';
  if(SEASONS.length>=2){ html+='<span class="st-lbl">Season</span><div class="st-group">'+SEASONS.map(function(s){return '<button class="s-btn'+(s===CUR_SEASON?' on':'')+'" onclick="CIT.setSeason(\''+s+'\')">'+esc(s)+'</button>';}).join('')+'</div>'; }
  if(PRIOR_SEASON){ html+='<button class="cmp-btn'+(COMPARE?' on':'')+'" onclick="CIT.toggleCompare()" title="Show the comparison on the Overview"><i class="ti ti-arrows-left-right" style="font-size:12px"></i> Compare'+(COMPARE?' · on':' · off')+'</button>'
    +'<button class="cexp-btn" onclick="CIT.openCompare()" title="Open the full comparison window"><i class="ti ti-arrows-diagonal" style="font-size:12px"></i> Comparing pop up</button>'; }
  el.innerHTML=html;
}
function shiftYr(ds,delta){if(!ds)return ds;var d=new Date(ds+'T00:00:00');d.setFullYear(d.getFullYear()+delta);var y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),da=String(d.getDate()).padStart(2,'0');return y+'-'+m+'-'+da;}
// Prior season aligned to the current filter window shifted back one year (like-for-like).
function priorScope(){
  if(!PRIOR_SEASON||!F.from||!F.to)return null;
  var pf=shiftYr(F.from,-1), pt=shiftYr(F.to,-1);
  var pr=ALL_ROWS.filter(function(r){return r.season_year===PRIOR_SEASON && r.loading_date && r.loading_date>=pf && r.loading_date<=pt;});
  return {season:PRIOR_SEASON,rows:pr,from:pf,to:pt,nw:pr.reduce(function(a,r){return a+nw(r);},0),cartons:pr.reduce(function(a,r){return a+ctn(r);},0),ct:shippedCt(pr)};
}

/* ---- filters ---- */
function inSel(a,v){return !a||a.length===0||a.indexOf(v)>-1;}
function passField(r,f){if(f==='week')return inSel(F.week,weekStartSat(r.loading_date));return inSel(F[f],ctWS(r[FIELD_COL[f]]));}
function filteredRows(){return ROWS.filter(function(r){var d=r.loading_date||'';if(d<F.from||d>F.to)return false;for(var i=0;i<FIELDS.length;i++){if(F[FIELDS[i]].length&&!passField(r,FIELDS[i]))return false;}return true;});}
function rowsExcept(skip){return ROWS.filter(function(r){var d=r.loading_date||'';if(d<F.from||d>F.to)return false;for(var i=0;i<FIELDS.length;i++){var f=FIELDS[i];if(f!==skip&&F[f].length&&!passField(r,f))return false;}return true;});}
function msVal(r,f){if(f==='week')return weekStartSat(r.loading_date);return ctWS(r[FIELD_COL[f]]);}

function buildMS(){
  document.querySelectorAll('.ms[data-f]').forEach(function(el){
    var fld=el.dataset.f,col=el.dataset.col,special=el.dataset.special,accent=el.dataset.accent;
    var vals=special==='wk'
      ?Array.from(new Set(ROWS.map(function(r){return weekStartSat(r.loading_date);}).filter(Boolean))).sort()
      :Array.from(new Set(ROWS.map(function(r){return ctWS(r[col]);}).filter(function(x){return x!=null&&String(x).trim()!=='';}))).map(function(x){return String(x).trim();}).sort();
    el.innerHTML='<button class="ms-btn'+(accent==='cat'?' ms-cat':'')+'" onclick="CIT.toggleDD(event,this)"><span class="ms-lbl">'+(el.dataset.label||'All')+'</span><span class="cnt" style="display:none"></span><i class="ti ti-chevron-down" style="font-size:10px"></i></button>'
      +'<div class="ms-dd"><div style="padding:4px 6px;border-bottom:1px solid var(--border);position:sticky;top:0;background:#fff;z-index:2"><input type="text" placeholder="Search\u2026" style="width:100%;padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:11px;outline:none;font-family:inherit;box-sizing:border-box" oninput="CIT.filterMS(this,\''+fld+'\')" onclick="event.stopPropagation()"></div>'
      +'<label class="ms-opt ms-all"><input type="checkbox" checked onchange="CIT.msAll(\''+fld+'\',this)"> All</label>'
      +vals.map(function(v){return '<label class="ms-opt" data-val="'+esc((special==='wk'?weekLabelFull(v):v)).toLowerCase()+'"><input type="checkbox" data-v="'+esc(v)+'" onchange="CIT.msPick(\''+fld+'\')"> '+esc(special==='wk'?weekLabelFull(v):v)+'</label>';}).join('')
      +'</div>';
  });
  document.addEventListener('click',function(e){if(!e.target.closest('.ms'))document.querySelectorAll('.ms-dd').forEach(function(d){d.classList.remove('open');});});
}
function syncMS(el,fld){var n=F[fld].length,lbl=el.querySelector('.ms-lbl'),cnt=el.querySelector('.cnt'),special=el.dataset.special,label=el.dataset.label||'All';if(n===0){lbl.textContent=label;cnt.style.display='none';}else if(n===1){lbl.textContent=special==='wk'?weekLabelFull(F[fld][0]):F[fld][0];cnt.style.display='none';}else{lbl.textContent=label;cnt.style.display='';cnt.textContent=n;}}
function refreshFilterOptions(){
  document.querySelectorAll('.ms[data-f]').forEach(function(el){
    var fld=el.dataset.f;var avail=new Set(rowsExcept(fld).map(function(r){return msVal(r,fld);}).filter(Boolean));
    el.querySelectorAll('.ms-opt:not(.ms-all)').forEach(function(opt){var inp=opt.querySelector('input[data-v]');if(!inp)return;var ok=avail.has(inp.dataset.v)||inp.checked;if(ok){opt.classList.remove('ms-unavail');opt.style.display='';}else{opt.classList.add('ms-unavail');opt.style.display='none';}});
  });
}

/* ---- render dispatch ---- */
function renderAll(){
  _ttCtx=null;
  var rows=filteredRows();
  renderContext(rows);
  if(CFG.type==='overview') renderOverview(rows);
  else if(CFG.type==='category') renderCategory(rows);
  else if(CFG.type==='dimension') renderDimension(rows);
  else if(CFG.type==='extract') renderExtract();
  else if(CFG.type==='containers') renderContainers(rows);
}
function renderContext(rows){
  var el=document.getElementById('fctx');if(!el)return;
  var fmt=function(d){return new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'});};
  var labels={category:'Category',week:'Week',status:'Status',source:'Source',farm:'Farm',market:'Market',variety:'Variety',clientclass:'Client Class'};
  var out=[];if(F.from!==DEF_FROM||F.to!==DEF_TO)out.push({label:fmt(F.from)+' – '+fmt(F.to),key:'date',val:''});
  FIELDS.forEach(function(k){(F[k]||[]).forEach(function(v){out.push({label:(k==='week'?weekLabelFull(v):labels[k]+': '+v),key:k,val:v});});});
  var totNw=rows.reduce(function(a,r){return a+nw(r);},0), ct=shippedCt(rows);
  if(!out.length){el.classList.remove('show');el.innerHTML='';return;}
  el.classList.add('show');
  el.innerHTML=out.map(function(c){return '<span class="fctx-chip">'+esc(c.label)+'<button onclick="CIT.removeChip(\''+c.key+'\',\''+String(c.val).replace(/'/g,"\\'")+'\')"><i class="ti ti-x" style="font-size:9px"></i></button></span>';}).join('')
    +'<span class="ctx-note"><b>'+fmtT(totNw)+'T</b> · '+ct+' containers</span>';
}

/* ---- shared sub-renderers ---- */
function barList(elId,entries,accent,dim){
  var sorted=entries.slice().sort(function(a,b){return b[1]-a[1];}).slice(0,6);
  var maxV=sorted[0]?sorted[0][1]:1, tot=entries.reduce(function(a,e){return a+e[1];},0);
  var el=document.getElementById(elId);if(!el)return;
  if(!sorted.length){el.innerHTML='<div class="d-empty">No data</div>';return;}
  el.innerHTML=sorted.map(function(e){var k=e[0],v=e[1];return '<div class="bar-item'+(dim?' clickable':'')+'"'+(dim?' data-dim="'+dim+'" data-val="'+esc(k)+'"'+dimTT(dim,k,accent):'')+'><div class="bar-row"><span class="bar-name">'+esc(k)+'</span><span class="bar-vals">'+fmtT(v)+'T<span class="bar-contrib">'+(tot>0?'('+(v/tot*100).toFixed(1)+'%)':'')+'</span></span></div><div class="bar-track"><div class="bar-fill" style="width:'+(v/maxV*100)+'%;background:'+accent+'"></div></div></div>';}).join('');
}
// Weekly net-weight bars. Responsive: bars spread across the full card width
// (wide when there are few weeks), values printed on every bar, rich hover
// tooltip per week, optional summary strip (opt.summary) under the chart.
function wkEnd(start){var d=new Date(start+'T00:00:00');d.setDate(d.getDate()+6);return d;}
function wkRange(start){if(!start)return '—';var a=new Date(start+'T00:00:00'),b=wkEnd(start);return a.getDate()+(a.getMonth()!==b.getMonth()?' '+MON3[a.getMonth()]:'')+' – '+b.getDate()+' '+MON3[b.getMonth()]+' '+b.getFullYear();}
function niceMax(v){if(v<=0)return 1;var p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;var n=f<=1?1:f<=1.5?1.5:f<=2?2:f<=2.5?2.5:f<=3?3:f<=4?4:f<=5?5:f<=6?6:f<=8?8:10;return n*p;}
function wkVal(v,compact){if(compact){if(v>=1000)return (v/1000).toFixed(v>=10000?0:1)+"k";return v>=10?String(Math.round(v)):v.toFixed(1);}return v>=100?fmtN(v):fmtT(v);}
function wkTip(){var t=document.getElementById('wk-tip');if(!t){t=document.createElement('div');t.id='wk-tip';t.className='wk-tip';document.body.appendChild(t);}return t;}
/* ---- shared chart tooltip: any element with data-tt="<html>" shows it on hover ---- */
var _ttCtx=null;
function ttCtx(){if(_ttCtx)return _ttCtx;var base=filteredRows(),pa=(COMPARE&&PRIOR_SEASON)?priorScope():null;_ttCtx={base:base,baseNw:base.reduce(function(a,r){return a+nw(r);},0),pr:pa?pa.rows:null,agg:{}};return _ttCtx;}
function ttSw(c){return c==='var(--navy)'?'#9fb6e6':c;}
function ttBox(title,rows,foot,hint){return '<div class="tt-h">'+title+'</div>'+rows.map(function(r){return '<div class="tt-r"><span>'+(r[2]?'<i style="background:'+ttSw(r[2])+'"></i>':'')+r[0]+'</span><b>'+r[1]+'</b></div>';}).join('')+(foot?'<div class="tt-d '+(foot[1]||'')+'">'+foot[0]+'</div>':'')+(hint?'<div class="tt-k">'+hint+'</div>':'');}
function ttAttr(html){return ' data-tt="'+esc(html)+'"';}
function ttDelta(c,p){if(!(p>0))return ['No volume last year in this window',''];var d=(c-p)/p*100;return [(d>=0?'▲ +':'▼ ')+d.toFixed(1)+'% vs last year',d>=0?'up':'dn'];}
// Tooltip for one value of a dimension (market, farm, category…) within the current filters.
function dimTT(dim,val,swatch){
  var col=DIM_COL[dim]; if(!col)return '';
  var c=ttCtx(), v=ctWS(val), rs=c.base.filter(function(r){return ctWS(r[col])===v;});
  var net=rs.reduce(function(a,r){return a+nw(r);},0), cartons=rs.reduce(function(a,r){return a+ctn(r);},0);
  var rows=[[esc(CUR_SEASON||'Net weight'),fmtT(net)+' T',swatch||'var(--navy)'],['Share of view',(c.baseNw>0?net/c.baseNw*100:0).toFixed(1)+'%'],['Cartons',fmtN(cartons)],['Containers',fmtN(shippedCt(rs))]], foot=null;
  if(c.pr){var pg=c.agg[col]||(c.agg[col]=aggNW(c.pr,col)), p=pg[v]||0; rows.push([esc(PRIOR_SEASON)+' same window',fmtT(p)+' T','var(--border2)']); foot=ttDelta(net,p);}
  return ttAttr(ttBox(esc(val)+' <span>· '+esc(DIM_LABEL[dim]||'')+'</span>',rows,foot,'Click for the full analysis'));
}
function ttPlace(tip,e){var tw=tip.offsetWidth,th=tip.offsetHeight,x=e.clientX+14,y=e.clientY-th-10;if(x+tw>window.innerWidth-8)x=e.clientX-tw-14;if(y<8)y=e.clientY+16;tip.style.left=x+'px';tip.style.top=y+'px';}
document.addEventListener('mousemove',function(e){
  if(!e.target.closest||e.target.closest('.wk-svg'))return;
  var el=e.target.closest('[data-tt]'), tip=wkTip();
  if(!el){if(tip.__el){tip.style.display='none';tip.__el=null;}return;}
  if(tip.__el!==el){tip.innerHTML=el.getAttribute('data-tt');tip.__el=el;}
  tip.style.display='block'; ttPlace(tip,e);
});
window.addEventListener('scroll',function(){var t=document.getElementById('wk-tip');if(t){t.style.display='none';t.__el=null;}},true);
function weeklyBars(host,series,color,prior,opt){
  if(!host)return; opt=opt||{};
  host.__wk=[series,color,prior,opt]; host.classList.add('wk-host');
  var starts={};
  (series||[]).forEach(function(s){starts[s.start]={start:s.start,label:s.label,cur:s.val,pri:0};});
  var hasPrior=!!(prior&&Object.keys(prior).length>0);
  if(hasPrior){Object.keys(prior).forEach(function(k){if(!starts[k])starts[k]={start:k,label:weekLabel(k),cur:0,pri:prior[k]};else starts[k].pri=prior[k];});}
  var list=Object.keys(starts).sort().map(function(k){return starts[k];});
  if(!list.length){host.innerHTML='<div class="d-empty">No data in range</div>';return;}
  var W=host.clientWidth;
  if(W<160){ if(!opt._retry)requestAnimationFrame(function(){if(host.clientWidth>=160)weeklyBars(host,series,color,prior,Object.assign({},opt,{_retry:1}));}); W=640; }
  var n=list.length, maxV=niceMax(Math.max.apply(null,list.map(function(s){return Math.max(s.cur,s.pri);}).concat([1])));
  var left=46,right=10,top=24,plotH=opt.h||(n<=12?210:190);
  var innerW=Math.max(60,W-left-right), slot=innerW/n;
  var rotate=slot<54, every=rotate?Math.max(1,Math.ceil(16/slot)):1, bottom=rotate?46:(slot>=96?34:22);
  var groupW=Math.min(slot*0.74,hasPrior?120:76), bw=hasPrior?(groupW-4)/2:groupW;
  var showVals=bw>=8, compact=(hasPrior?bw+4:slot)<46, lblFs=(bw>=34?11:10), placed=[], cands=[], barBoxes=[], base=top+plotH, H=base+bottom;
  var y=function(v){return base-(v/maxV)*plotH;};
  var svg='';
  for(var t=0;t<=4;t++){var v=maxV*t/4,yy=y(v);svg+='<line x1="'+left+'" y1="'+yy+'" x2="'+(W-right)+'" y2="'+yy+'" stroke="var(--border)" stroke-width="1"'+(t===0?'':' stroke-dasharray="4,3"')+'/><text x="'+(left-8)+'" y="'+(yy+3.5)+'" font-size="10" fill="var(--text3)" text-anchor="end" font-family="var(--mono)">'+(maxV>=1000?fmtN(v):(v%1?v.toFixed(1):v))+'</text>';}
  list.forEach(function(s,i){
    var cx=left+slot*i+slot/2, gx=cx-groupW/2;
    svg+='<rect class="wk-hit" data-i="'+i+'" x="'+(left+slot*i)+'" y="'+top+'" width="'+slot+'" height="'+(plotH+bottom)+'" fill="transparent"/>';
    var bars=hasPrior?[[s.cur,color,gx],[s.pri,'var(--border2)',gx+bw+4]]:[[s.cur,color,gx]];
    bars.forEach(function(b,j){
      var v=b[0]; if(v<=0&&j>0)return;
      var h=Math.max(v>0?3:0,(v/maxV)*plotH), by=base-h;
      svg+='<rect class="wk-bar" x="'+b[2]+'" y="'+by+'" width="'+bw+'" height="'+h+'" rx="'+Math.min(4,bw/4)+'" fill="'+b[1]+'" pointer-events="none"/>';
      barBoxes.push([b[2],b[2]+bw,by]);
      if(showVals&&v>0)cands.push({v:v,j:j,lx:b[2]+bw/2,ly:by-5,lt:wkVal(v,compact)});
    });
    if(i%every===0){
      var lbl=slot>=96?wkRange(s.start).replace(/ \d{4}$/,''):s.label, ly=base+(rotate?10:16);
      svg+='<text x="'+cx+'" y="'+ly+'" font-size="10" fill="var(--text2)" text-anchor="'+(rotate?'end':'middle')+'"'+(rotate?' transform="rotate(-45 '+cx+' '+ly+')"':'')+' pointer-events="none">'+esc(lbl)+'</text>';
    }
  });
  // Value labels: biggest first (peaks always labelled); skip any label that would
  // overlap another label or sit on top of a neighbouring bar. Hover still shows every value.
  cands.sort(function(a,b){return (a.j-b.j)||(b.v-a.v);}).forEach(function(c){
    var lw=c.lt.length*lblFs*0.62+4, x0=c.lx-lw/2, x1=c.lx+lw/2, yTop=c.ly-lblFs, yBot=c.ly+2;
    if(placed.some(function(p){return x0<p[1]&&x1>p[0]&&yTop<p[3]&&yBot>p[2];}))return;
    if(barBoxes.some(function(r){return x0<r[1]&&x1>r[0]&&yBot>r[2];}))return;
    placed.push([x0,x1,yTop,yBot]);
    svg+='<text x="'+c.lx+'" y="'+c.ly+'" font-size="'+lblFs+'" fill="'+(c.j===0?'var(--navy)':'var(--text3)')+'" text-anchor="middle" font-weight="'+(c.j===0?700:600)+'" font-family="var(--mono)" pointer-events="none">'+c.lt+'</text>';
  });
  var legend=hasPrior?'<div class="chart-legend" style="margin-top:6px"><div class="cl-item"><span class="cl-rect" style="background:'+color+'"></span>'+esc(CUR_SEASON)+'</div><div class="cl-item"><span class="cl-rect" style="background:var(--border2)"></span>'+esc(PRIOR_SEASON)+' · same window</div></div>':(opt.legend?'<div class="chart-legend" style="margin-top:6px"><div class="cl-item"><span class="cl-rect" style="background:'+color+'"></span>'+esc(opt.legend)+'</div></div>':'');
  var sum='';
  if(opt.summary){
    var tc=list.reduce(function(a,s){return a+s.cur;},0), tp=list.reduce(function(a,s){return a+s.pri;},0);
    var pk=list.slice().sort(function(a,b){return b.cur-a.cur;})[0], wks=list.filter(function(s){return s.cur>0;}).length;
    var d=tp>0?(tc-tp)/tp*100:null;
    sum='<div class="wk-sum">'
      +'<div class="ws"><div class="l">'+esc(CUR_SEASON||'Selected')+' in view</div><div class="v">'+fmtT(tc)+' T</div><div class="s">'+wks+' week'+(wks===1?'':'s')+' · avg '+fmtT(wks?tc/wks:0)+' T / week</div></div>'
      +(hasPrior?'<div class="ws"><div class="l">'+esc(PRIOR_SEASON)+' same window</div><div class="v">'+fmtT(tp)+' T</div><div class="s">'+(d==null?'no prior volume':'<span class="'+(d>=0?'up':'dn')+'">'+(d>=0?'▲ +':'▼ ')+d.toFixed(1)+'%</span> vs last year')+'</div></div>':'')
      +'<div class="ws"><div class="l">Peak week</div><div class="v">'+fmtT(pk.cur)+' T</div><div class="s">'+esc(wkRange(pk.start))+'</div></div>'
      +'</div>';
  }
  host.innerHTML='<svg class="wk-svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" style="display:block;overflow:visible">'+svg+'</svg>'+legend+sum;
  var tip=wkTip(), svgEl=host.querySelector('svg');
  svgEl.onmousemove=function(e){
    var hit=e.target.closest&&e.target.closest('.wk-hit'); if(!hit){tip.style.display='none';return;}
    var s=list[+hit.getAttribute('data-i')];
    svgEl.querySelectorAll('.wk-hit').forEach(function(r){r.setAttribute('fill',r===hit?'rgba(20,40,80,.05)':'transparent');});
    var dd=s.pri>0?(s.cur-s.pri)/s.pri*100:null;
    tip.innerHTML='<div class="tt-h">Week '+esc(wkRange(s.start))+'</div>'
      +'<div class="tt-r"><span><i style="background:'+(color==='var(--navy)'?'#9fb6e6':color)+'"></i>'+esc(CUR_SEASON||'Net')+'</span><b>'+fmtT(s.cur)+' T</b></div>'
      +(hasPrior?'<div class="tt-r"><span><i style="background:var(--border2)"></i>'+esc(PRIOR_SEASON)+'</span><b>'+fmtT(s.pri)+' T</b></div>'
        +'<div class="tt-d '+(dd==null?'':(dd>=0?'up':'dn'))+'">'+(dd==null?'No volume last year this week':(dd>=0?'▲ +':'▼ ')+dd.toFixed(1)+'% vs last year')+'</div>':'');
    tip.style.display='block';
    var tw=tip.offsetWidth,th=tip.offsetHeight,x=e.clientX+14,yy=e.clientY-th-10;
    if(x+tw>window.innerWidth-8)x=e.clientX-tw-14; if(yy<8)yy=e.clientY+16;
    tip.style.left=x+'px'; tip.style.top=yy+'px';
  };
  svgEl.onmouseleave=function(){tip.style.display='none';svgEl.querySelectorAll('.wk-hit').forEach(function(r){r.setAttribute('fill','transparent');});};
}
var _wkRT=null;
window.addEventListener('resize',function(){clearTimeout(_wkRT);_wkRT=setTimeout(function(){document.querySelectorAll('.wk-host').forEach(function(h){if(h.__wk&&h.offsetParent)weeklyBars(h,h.__wk[0],h.__wk[1],h.__wk[2],h.__wk[3]);});},150);});
function priorWeeklyAligned(){
  var pa=priorScope(); if(!pa) return null;
  var by={};
  pa.rows.forEach(function(r){if(!r.loading_date)return;var s=weekStartSat(shiftYr(r.loading_date,1));if(!s)return;by[s]=(by[s]||0)+nw(r);});
  return by;
}

/* ---- season comparison (panel + pop-up window) ---- */
function cmpMetrics(rows){
  var net=rows.reduce(function(a,r){return a+nw(r);},0), cartons=rows.reduce(function(a,r){return a+ctn(r);},0);
  var pallets=rows.reduce(function(a,r){return a+(parseInt(r.pallet_count)||0);},0), ct=shippedCt(rows);
  var grades=aggNW(rows,'daltex_class'), srcs=aggNW(rows,'source_type');
  var dal=srcs['Daltex Farms']||0, totSrc=Object.values(srcs).reduce(function(a,v){return a+v;},0);
  var ds=function(k){return new Set(rows.map(function(r){return ctWS(r[k]);}).filter(Boolean)).size;};
  return {net:net,cartons:cartons,containers:ct,pallets:pallets,markets:ds('receiving_country'),farms:ds('farm_source'),varieties:ds('variety'),subclients:ds('subclient'),
    c1pct:net>0?(grades['1']||0)/net*100:0, dalpct:totSrc>0?dal/totSrc*100:0, avgload:ct>0?net/ct:0, avgcarton:cartons>0?net*1000/cartons:0,
    grades:grades, cats:aggNW(rows,'citrus_type'), vars:aggNW(rows,'variety'), mkts:aggNW(rows,'receiving_country')};
}
function cDelta(c,p,kind){
  if(kind==='share'){var d=c-p;return '<span class="cdelta '+(Math.abs(d)<0.05?'nt':(d>=0?'up':'dn'))+'">'+(d>=0?'+':'')+d.toFixed(1)+' pp</span>';}
  if(!p){return '<span class="cdelta nt">new</span>';}
  var pc=(c-p)/p*100;return '<span class="cdelta '+(Math.abs(pc)<0.5?'nt':(pc>=0?'up':'dn'))+'">'+(pc>=0?'▲ +':'▼ ')+Math.abs(pc).toFixed(0)+'%</span>';
}
function cBars(a1,a2,colorFn){
  var keys=Object.keys(a1); Object.keys(a2).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k);});
  keys.sort(function(x,y){return (a1[y]||0)-(a1[x]||0);});
  var mx=Math.max.apply(null,keys.map(function(k){return Math.max(a1[k]||0,a2[k]||0);}).concat([1]));
  if(!keys.length)return '<div class="d-empty">No data</div>';
  return keys.map(function(k,i){var c=a1[k]||0,p=a2[k]||0,col=colorFn?colorFn(k,i):'var(--navy)';
    var tt=ttAttr(ttBox(esc(k),[[esc(CUR_SEASON),fmtT(c)+' T',col],[esc(PRIOR_SEASON)+' same window',fmtT(p)+' T','var(--border2)'],['Difference',(c-p>=0?'+':'')+fmtT(c-p)+' T']],ttDelta(c,p)));
    return '<div class="cbar-row"'+tt+'><div class="cbar-top"><span class="cbar-name">'+(colorFn?'<span class="sw" style="background:'+col+'"></span>':'')+esc(k)+'</span><span class="cbar-vals"><b>'+fmtT(c)+'</b> vs '+fmtT(p)+' '+cDelta(c,p,'vol')+'</span></div><div class="cbars"><div class="cb cur"><i style="width:'+(c/mx*100)+'%"></i></div><div class="cb pri"><i style="width:'+(p/mx*100)+'%"></i></div></div></div>';
  }).join('')+'<div class="cmp-leg"><span><i style="background:var(--navy)"></i>'+esc(CUR_SEASON)+'</span><span><i style="background:var(--border2)"></i>'+esc(PRIOR_SEASON)+'</span></div>';
}
function comparisonInner(){
  var pa=priorScope(); if(!pa) return '<div class="d-empty">No prior season to compare.</div>';
  var C=cmpMetrics(filteredRows()), P=cmpMetrics(pa.rows);
  var GCOL=function(k){return GRADE_COL[k]||'#8a95b0';};
  var kf=function(v,kind){return kind==='dec'?fmtT(v):(kind==='share'?v.toFixed(1):fmtCartons(v));};
  var KP=[['Net weight',C.net,P.net,'T','dec'],['Cartons',C.cartons,P.cartons,'','vol'],['Containers',C.containers,P.containers,'','vol'],['Pallets',C.pallets,P.pallets,'','vol'],
    ['Class 1 share',C.c1pct,P.c1pct,'%','share'],['Daltex share',C.dalpct,P.dalpct,'%','share'],['Avg load / container',C.avgload,P.avgload,'T','dec'],['Avg carton weight',C.avgcarton,P.avgcarton,'kg','dec'],
    ['Markets',C.markets,P.markets,'','vol'],['Farms',C.farms,P.farms,'','vol'],['Varieties',C.varieties,P.varieties,'','vol'],['Sub-clients',C.subclients,P.subclients,'','vol']];
  var kg='<div class="cmp-kg">'+KP.map(function(r,i){return '<div class="cmpk'+(i<4?' o':'')+'"><div class="l">'+r[0]+'</div><div class="v">'+kf(r[1],r[4])+(r[3]?' <small>'+r[3]+'</small>':'')+'</div><div class="p">'+esc(PRIOR_SEASON)+': '+kf(r[2],r[4])+(r[3]?' '+r[3]:'')+'</div>'+cDelta(r[1],r[2],r[4])+'</div>';}).join('')+'</div>';
  var secs='<div class="cmp-secs"><div><div class="cmp-st">Grade mix · net (T)</div>'+cBars(C.grades,P.grades,GCOL)+'</div>'
    +'<div><div class="cmp-st">By category · net (T)</div>'+cBars(C.cats,P.cats,palColor)+'</div>'
    +'<div><div class="cmp-st">By variety · net (T)</div>'+cBars(C.vars,P.vars,palColor)+'</div></div>';
  var mkMax=Math.max.apply(null,Object.values(C.mkts).concat(Object.values(P.mkts)).concat([1]));
  var mc=function(title,agg,isCur){var rows=Object.entries(agg).sort(function(a,b){return b[1]-a[1];}).slice(0,5);return '<div><div class="cmp-st">'+title+'</div>'+(rows.length?rows.map(function(m){
      var c=C.mkts[m[0]]||0,p=P.mkts[m[0]]||0,tt=ttAttr(ttBox(esc(m[0])+' <span>· Market</span>',[[esc(CUR_SEASON),fmtT(c)+' T','var(--navy)'],[esc(PRIOR_SEASON)+' same window',fmtT(p)+' T','var(--border2)']],ttDelta(c,p)));
      return '<div class="cbar-row"'+tt+'><div class="cbar-top"><span class="cbar-name">'+esc(m[0])+'</span><span class="cbar-vals"><b>'+fmtT(m[1])+'</b> T</span></div><div class="cbars"><div class="cb '+(isCur?'cur':'pri')+'"><i style="width:'+(m[1]/mkMax*100)+'%"></i></div></div></div>';}).join(''):'<div class="d-empty">—</div>')+'</div>';};
  var mk='<div class="cmp-secs" style="grid-template-columns:1fr 1fr">'+mc('Top markets · '+esc(CUR_SEASON),C.mkts,true)+mc('Top markets · '+esc(PRIOR_SEASON),P.mkts,false)+'</div>';
  var tbl='<div class="cmp-st">Full comparison</div><table class="cmp-tbl"><thead><tr><th class="l">Metric</th><th>'+esc(CUR_SEASON)+'</th><th>'+esc(PRIOR_SEASON)+'</th><th>Change</th></tr></thead><tbody>'+KP.map(function(r){return '<tr><td class="l">'+r[0]+(r[3]?' ('+r[3]+')':'')+'</td><td>'+kf(r[1],r[4])+'</td><td>'+kf(r[2],r[4])+'</td><td>'+cDelta(r[1],r[2],r[4])+'</td></tr>';}).join('')+'</tbody></table>';
  return kg+secs+mk+tbl;
}
function compareModalHTML(){
  return '<div class="cmp-ov" id="cmp-ov" onclick="if(event.target===this)CIT.closeCompare()"><div class="cmp-modal">'
    +'<div class="cmp-mhead"><div><div class="cmp-ptitle" style="font-size:16px"><i class="ti ti-arrows-left-right"></i> Season comparison</div><div class="cmp-win" id="cmp-mwin" style="margin-top:4px"></div></div><button class="drill-x" onclick="CIT.closeCompare()">&times;</button></div>'
    +'<div class="cmp-mbody" id="cmp-mbody"></div></div></div>';
}
function donut(host,entries,colorFn,centerTop,centerBot,dim){
  var data=entries.filter(function(e){return e[1]>0;}).sort(function(a,b){return b[1]-a[1];});
  var tot=data.reduce(function(t,e){return t+e[1];},0);
  if(!tot){host.innerHTML='<div class="d-empty">No data</div>';return;}
  var r=34,ri=20,cx=40,cy=40,angle=-Math.PI/2,paths='';
  data.forEach(function(e,i){var slice=e[1]/tot*2*Math.PI,a1=angle,a2=angle+slice;angle=a2;var large=slice>Math.PI?1:0;
    var ox1=cx+r*Math.cos(a1),oy1=cy+r*Math.sin(a1),ox2=cx+r*Math.cos(a2),oy2=cy+r*Math.sin(a2),ix2=cx+ri*Math.cos(a2),iy2=cy+ri*Math.sin(a2),ix1=cx+ri*Math.cos(a1),iy1=cy+ri*Math.sin(a1);
    var tt=dim?dimTT(dim,e[0],colorFn(e[0],i)):ttAttr(ttBox(esc(e[0]),[['Net weight',fmtT(e[1])+' T',colorFn(e[0],i)],['Share',(e[1]/tot*100).toFixed(1)+'%']]));
    paths+='<path class="dn-slice'+(dim?' clickable':'')+'"'+(dim?' data-dim="'+dim+'" data-val="'+esc(e[0])+'"':'')+tt+' d="M'+ox1+','+oy1+' A'+r+','+r+' 0 '+large+' 1 '+ox2+','+oy2+' L'+ix2+','+iy2+' A'+ri+','+ri+' 0 '+large+' 0 '+ix1+','+iy1+' Z" fill="'+colorFn(e[0],i)+'" stroke="white" stroke-width="1.5"/>';});
  paths+='<text x="'+cx+'" y="'+(cy-1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="var(--navy)" font-family="var(--mono)">'+centerTop+'</text><text x="'+cx+'" y="'+(cy+9)+'" text-anchor="middle" font-size="7" fill="var(--text3)" font-family="var(--mono)">'+centerBot+'</text>';
  var rows=data.map(function(e,i){return '<div class="donut-row'+(dim?' clickable':'')+'"'+(dim?' data-dim="'+dim+'" data-val="'+esc(e[0])+'"'+dimTT(dim,e[0],colorFn(e[0],i)):'')+'><div class="donut-name"><div class="donut-swatch" style="background:'+colorFn(e[0],i)+'"></div>'+esc(e[0])+'</div><div class="donut-val">'+fmtT(e[1])+'T · '+(e[1]/tot*100).toFixed(1)+'%</div></div>';}).join('');
  host.innerHTML='<div class="donut-wrap"><svg class="dn-svg" width="128" height="128" viewBox="0 0 80 80">'+paths+'</svg><div class="donut-legend">'+rows+'</div></div>';
}

/* ---- OVERVIEW ---- */
function renderOverview(rows){
  var wkSeries=weeklySeries(rows);
  var totNw=rows.reduce(function(a,r){return a+nw(r);},0), cartons=rows.reduce(function(a,r){return a+ctn(r);},0), ct=shippedCt(rows), ret=returnedCt(rows);
  var cats=aggNW(rows,'citrus_type'), mkts=aggNW(rows,'receiving_country'), farms=aggNW(rows,'farm_source'), vars_=aggNW(rows,'variety'), srcs=aggNW(rows,'source_type'), stats=aggNW(rows,'shipping_status'), grades=aggNW(rows,'daltex_class');
  var c1=grades['1']||0, juic=grades['Juicing']||0;
  var dal=srcs['Daltex Farms']||0, totSrc=Object.values(srcs).reduce(function(a,v){return a+v;},0), dalPct=totSrc>0?dal/totSrc*100:0;
  var cov=FULL_NW>0?totNw/FULL_NW*100:0;
  var pa=priorScope();
  var yoyPill='';
  if(COMPARE&&pa&&pa.nw>0){var yy=(totNw-pa.nw)/pa.nw*100;yoyPill=pill((yy>=0?'▲ +':'▼ ')+Math.abs(yy).toFixed(1)+'% vs '+pa.season,yy>=0?'kp-up':'kp-dn');}
  var topMkt=Object.entries(mkts).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var topCat=Object.entries(cats).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var lds=ROWS.map(function(x){return x.loading_date;}).filter(Boolean).sort();
  var sub=document.getElementById('page-sub');
  if(sub&&lds.length){var d0=new Date(lds[0]+'T00:00:00'),d1=new Date(lds[lds.length-1]+'T00:00:00');sub.textContent='Season '+SEASON+' · '+d0.getDate()+' '+MON[d0.getMonth()]+' – '+d1.getDate()+' '+MON[d1.getMonth()]+' '+d1.getFullYear()+' · '+FULL_CT+' containers'+(FULL_RET>0?' ('+FULL_RET+' returned, excl.)':'')+' · '+Object.keys(mkts).length+' markets';}
  document.getElementById('kpi-grid').innerHTML=[
    kcard('Total net weight',fmtT(totNw),'T',pill(fmtCartons(cartons)+' cartons','kp-nv'),(yoyPill||pill(cov.toFixed(1)+'% of season','kp-nt')),ct+' containers'+(COMPARE&&pa&&pa.nw>0?' · '+pa.season+' same window: '+fmtT(pa.nw)+'T':' · '+Object.keys(mkts).length+' markets'),'var(--navy)',cov,'var(--navy)'),
    kcard('Class 1 share',(totNw>0?c1/totNw*100:0).toFixed(1),'%',pill(fmtT(c1)+'T Class 1','kp-nt'),juic>0?pill((totNw>0?juic/totNw*100:0).toFixed(1)+'% Juicing','kp-or'):'','Grades: '+gradeStr(grades),'var(--navy)',totNw>0?c1/totNw*100:0,'var(--navy)'),
    kcard('Containers shipped',ct,'',pill(Object.keys(mkts).length+' markets','kp-nv'),(ret>0?pill(ret+' returned','kp-dn'):pill(Object.keys(farms).length+' farms','kp-nt')),(ret>0?ret+' returned container'+(ret!==1?'s':'')+' excluded · ':'')+fmtCartons(cartons)+' cartons','var(--blue)',FULL_CT?ct/FULL_CT*100:0,'var(--blue)'),
    kcard('Daltex farms share',dalPct.toFixed(1),'%',pill(fmtT(dal)+'T insource','kp-nv'),pill(fmtT(totSrc-dal)+'T outsource','kp-nt'),(100-dalPct).toFixed(1)+'% external grower farms','var(--navy)',dalPct,'var(--navy)'),
    kcard('Top market share',(totNw>0?topMkt[1]/totNw*100:0).toFixed(1),'%',pill(topMkt[0],'kp-or'),pill(fmtT(topMkt[1])+'T','kp-nt'),Object.keys(mkts).length+' receiving markets','var(--orange)',totNw>0?topMkt[1]/totNw*100:0,'var(--orange)',topMkt[0]!=='—'?{dim:'market',val:topMkt[0]}:null),
    kcard('Leading category',topCat[0],'',pill((totNw>0?topCat[1]/totNw*100:0).toFixed(1)+'% share','kp-or'),pill(fmtT(topCat[1])+'T','kp-nt'),Object.keys(cats).length+' categories in scope','var(--orange)',totNw>0?topCat[1]/totNw*100:0,'var(--orange)',topCat[0]!=='—'?{dim:'category',val:topCat[0]}:null)
  ].join('');
  // wide stats
  var byDate={};rows.forEach(function(r){if(r.loading_date)byDate[r.loading_date]=(byDate[r.loading_date]||0)+nw(r);});
  var days=Object.keys(byDate);
  var peakDay=Object.entries(byDate).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var peakWk=wkSeries.slice().sort(function(a,b){return b.val-a.val;})[0]||{label:'—',val:0};
  document.getElementById('wide-stats').innerHTML=[
    ws('Avg daily volume',fmtT(days.length?totNw/days.length:0),'T/day',days.length+' active loading days'),
    ws('Avg weekly volume',fmtT(wkSeries.length?totNw/wkSeries.length:0),'T/wk',wkSeries.length+' active weeks'),
    ws('Peak loading day',fmtT(peakDay[1]),'T',peakDay[0]!=='—'?new Date(peakDay[0]).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—',true),
    ws('Peak week',fmtT(peakWk.val),'T','Wk '+peakWk.label+' · '+(totNw>0?(peakWk.val/totNw*100).toFixed(1):0)+'% of volume',true)
  ].join('');
  weeklyBars(document.getElementById('weekly-chart'),wkSeries,'var(--navy)',(COMPARE&&PRIOR_SEASON)?priorWeeklyAligned():null,{summary:true});
  var fmt=function(d){return new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'});};
  document.getElementById('chart-period').textContent=fmt(F.from)+' – '+fmt(F.to)+' · net weight by week (Sat–Fri)';
  donut(document.getElementById('category-donut'),Object.entries(cats),palColor,fmtCartons(cartons),'cartons','category');
  renderSrc(srcs); renderStatus(stats);
  barList('chart-markets',Object.entries(mkts),'var(--navy)','market');
  barList('chart-farms',Object.entries(farms),'var(--orange)','farm');
  barList('chart-varieties',Object.entries(vars_),'#5a7cc2','variety');
  renderInsights(rows,{totNw:totNw,cartons:cartons,ct:ct,cats:cats,mkts:mkts,farms:farms,grades:grades,c1:c1,juic:juic,dalPct:dalPct,dal:dal,outsrc:totSrc-dal,cov:cov});
  var cp=document.getElementById('cmp-panel');
  if(cp){
    if(COMPARE&&PRIOR_SEASON){
      cp.innerHTML='<div class="cmp-panel"><div class="cmp-phead"><div><div class="cmp-ptitle"><i class="ti ti-arrows-left-right"></i>Season comparison</div><div class="cmp-win">'+esc(CUR_SEASON)+' vs '+esc(PRIOR_SEASON)+' <span class="cmp-chip">same window</span></div></div><button class="cexp-btn" onclick="CIT.openCompare()"><i class="ti ti-arrows-diagonal" style="font-size:12px"></i> Full window</button></div><div class="cmp-inner">'+comparisonInner()+'</div></div>';
    } else { cp.innerHTML=''; }
  }
}
function ws(label,val,unit,sub,hi){return '<div class="ws-item"><div class="ws-label">'+label+'</div><div class="ws-val'+(hi?' ws-highlight':'')+'">'+val+'<span class="ws-unit"> '+unit+'</span></div><div class="ws-sub">'+sub+'</div></div>';}
function gradeStr(grades){var e=Object.entries(grades).sort(function(a,b){return b[1]-a[1];});return e.length?e.map(function(g){return g[0]+' '+fmtT(g[1])+'T';}).join(' · '):'—';}
function kcard(label,val,unit,p1,p2,sub,stripe,barPct,barCol,drill){
  var da=drill?' clickable" data-dim="'+drill.dim+'" data-val="'+esc(drill.val)+'" title="Click for analysis':'';
  return '<div class="kcard'+da+'"><div class="kcard-stripe" style="background:'+stripe+'"></div><div class="kcard-label">'+label+'</div><div class="kcard-val">'+val+(unit?'<span class="kcard-unit"> '+unit+'</span>':'')+'</div><div class="kcard-meta">'+(p1||'')+(p2||'')+'</div><div class="kcard-sub">'+sub+'</div><div class="kcard-bar"><div class="kcard-bar-fill" style="width:'+Math.max(0,Math.min(barPct,100))+'%;background:'+barCol+'"></div></div></div>';
}
function pill(t,c){return '<span class="kpill '+c+'">'+t+'</span>';}
function renderSrc(srcs){
  var d=srcs['Daltex Farms']||0, o=Object.entries(srcs).filter(function(e){return e[0]!=='Daltex Farms';}).reduce(function(a,e){return a+e[1];},0), tot=d+o;
  var el=document.getElementById('src-split');if(!el)return;
  el.innerHTML='<div class="src-box clickable" data-dim="source" data-val="Daltex Farms"'+dimTT('source','Daltex Farms','var(--navy)')+' style="background:#eff3fb;border-color:#cdd3e3"><div class="src-val" style="color:var(--navy)">'+(tot>0?(d/tot*100).toFixed(1):0)+'%</div><div class="src-lbl" style="color:var(--navy)">Daltex Farms</div><div class="src-sub">'+fmtT(d)+' T</div></div>'
    +'<div class="src-box clickable" data-dim="source" data-val="Out Source"'+dimTT('source','Out Source','var(--orange)')+' style="background:var(--orange-lt);border-color:#f4c9af"><div class="src-val" style="color:var(--orange)">'+(tot>0?(o/tot*100).toFixed(1):0)+'%</div><div class="src-lbl" style="color:var(--orange)">Out Source</div><div class="src-sub">'+fmtT(o)+' T</div></div>';
}
function renderStatus(stats){
  var STCOL={'Delivered':{bg:'var(--green-bg)',fg:'var(--green)',dot:'var(--green)'},'Shipped':{bg:'var(--blue-bg)',fg:'var(--blue)',dot:'var(--blue)'},'Returned':{bg:'var(--red-bg)',fg:'var(--red)',dot:'var(--red)'}};
  var data=Object.entries(stats).filter(function(e){return e[1]>0;}).sort(function(a,b){return b[1]-a[1];}), tot=data.reduce(function(t,e){return t+e[1];},0);
  var bar=document.getElementById('status-bar'),leg=document.getElementById('status-legend');if(!bar)return;
  if(!tot){bar.innerHTML='';leg.innerHTML='<div class="d-empty">No data</div>';return;}
  bar.innerHTML=data.map(function(e){var p=e[1]/tot*100,c=STCOL[e[0]]||{bg:'var(--bg2)',fg:'var(--text2)'};return '<div class="status-seg clickable" data-dim="status" data-val="'+esc(e[0])+'"'+dimTT('status',e[0],c.fg)+' style="flex:'+p+';background:'+c.bg+';color:'+c.fg+'">'+(p>=6?p.toFixed(0)+'%':'')+'</div>';}).join('');
  leg.innerHTML=data.map(function(e){var c=STCOL[e[0]]||{dot:'var(--text3)'};return '<div class="sl-item clickable" data-dim="status" data-val="'+esc(e[0])+'"'+dimTT('status',e[0],c.dot)+'><div class="sl-dot" style="background:'+(c.dot||'var(--text3)')+'"></div>'+esc(e[0])+' · '+fmtT(e[1])+'T</div>';}).join('');
}
function renderInsights(rows,s){
  var body=document.getElementById('ins-body');if(!body)return;
  var ins=[];
  var topCat=Object.entries(s.cats).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var topMkt=Object.entries(s.mkts).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var topFarm=Object.entries(s.farms).sort(function(a,b){return b[1]-a[1];})[0]||['—',0];
  var topMktPct=s.totNw>0?topMkt[1]/s.totNw*100:0;
  if(topCat[0]!=='—')ins.push({t:'or',i:'ti-lemon-2',lbl:'Leading category',txt:'<b>'+esc(topCat[0])+' leads at '+(s.totNw>0?(topCat[1]/s.totNw*100).toFixed(1):0)+'% ('+fmtT(topCat[1])+'T).</b> '+Object.keys(s.cats).length+' citrus categories shipped in scope.'});
  if(topMkt[0]!=='—')ins.push({t:topMktPct>50?'wn':'nt',i:topMktPct>50?'ti-alert-triangle':'ti-map-pin',lbl:'Market concentration',txt:'<b>'+esc(topMkt[0])+' is the top market at '+topMktPct.toFixed(1)+'% ('+fmtT(topMkt[1])+'T).</b> '+(topMktPct>50?'Single-market dependency — a shock here has no ready replacement.':'Spread across '+Object.keys(s.mkts).length+' markets.')});
  ins.push({t:'nt',i:'ti-award',lbl:'Grade mix',txt:'<b>Class 1 at '+(s.totNw>0?s.c1/s.totNw*100:0).toFixed(1)+'% ('+fmtT(s.c1)+'T)'+(s.juic>0?', Juicing at '+(s.totNw>0?s.juic/s.totNw*100:0).toFixed(1)+'%':'')+'.</b> '+gradeStr(s.grades)+'.'});
  ins.push({t:'nt',i:'ti-plant-2',lbl:'Supply source',txt:'<b>'+s.dalPct.toFixed(1)+'% from Daltex-owned farms ('+fmtT(s.dal)+'T).</b> Outsource '+(100-s.dalPct).toFixed(1)+'% ('+fmtT(s.outsrc)+'T)'+(topFarm[0]!=='—'?'. Largest farm: '+esc(topFarm[0])+' '+(s.totNw>0?(topFarm[1]/s.totNw*100).toFixed(1):0)+'%':'')+'.'});
  ins.push({t:'up',i:'ti-package',lbl:'Volume',txt:'<b>'+fmtT(s.totNw)+'T across '+s.ct+' containers ('+fmtCartons(s.cartons)+' cartons).</b> '+s.cov.toFixed(1)+'% of the full citrus season in scope.'});
  document.getElementById('ins-count').textContent=ins.length+' insights';
  body.innerHTML=ins.map(function(x){return '<div class="ir"><div class="ir-icon '+x.t+'"><i class="ti '+x.i+'"></i></div><div class="ir-body"><div class="ir-label '+x.t+'">'+x.lbl+'</div><div class="ir-text">'+x.txt+'</div></div></div>';}).join('');
}

/* ---- CATEGORY page ---- */
function catAgg(rows){
  var map={};rows.forEach(function(r){var c=ctWS(r.citrus_type);if(!c)return;if(!map[c])map[c]={cat:c,nw:0,cartons:0,rows:[],markets:{},varieties:{},grades:{}};var m=map[c];m.nw+=nw(r);m.cartons+=ctn(r);m.rows.push(r);var mk=ctWS(r.receiving_country);if(mk)m.markets[mk]=(m.markets[mk]||0)+nw(r);var vv=ctWS(r.variety);if(vv)m.varieties[vv]=(m.varieties[vv]||0)+nw(r);var g=ctWS(r.daltex_class);if(g)m.grades[g]=(m.grades[g]||0)+nw(r);});
  return Object.values(map).sort(function(a,b){return b.nw-a.nw;});
}
function renderCategory(rows){
  var cats=catAgg(rows), totNw=rows.reduce(function(a,r){return a+nw(r);},0), totCt=rows.reduce(function(a,r){return a+ctn(r);},0), containers=shippedCt(rows);
  var sub=document.getElementById('page-sub');if(sub)sub.textContent='Season '+SEASON+' · '+cats.length+' citrus categories · '+fmtN(rows.length)+' shipment lines · '+containers+' containers';
  var lead=cats[0];
  document.getElementById('cat-stats').innerHTML=[
    ws('Categories',cats.length,'','citrus categories in scope'),
    ws('Total net weight',fmtT(totNw),'T',fmtCartons(totCt)+' cartons'),
    ws('Containers',containers,'','distinct shipping containers'),
    '<div class="ws-item"><div class="ws-label">Leading category</div><div class="ws-val ws-highlight" style="font-size:18px">'+(lead?esc(lead.cat):'—')+'</div><div class="ws-sub">'+(lead&&totNw>0?(lead.nw/totNw*100).toFixed(1)+'% of volume':'—')+'</div></div>'
  ].join('');
  var max=cats[0]?cats[0].nw:1;
  document.getElementById('cat-leader').innerHTML=cats.map(function(c,i){return '<div class="lead-row" data-dim="category" data-val="'+esc(c.cat)+'"'+dimTT('category',c.cat,palColor(c.cat,i))+'><div class="lead-rank">'+(i+1)+'</div><div class="lead-name"><span class="sw" style="background:'+palColor(c.cat,i)+'"></span>'+esc(c.cat)+'</div><div class="lead-track"><div class="lead-fill" style="width:'+(c.nw/max*100)+'%;background:'+palColor(c.cat,i)+'"></div></div><div class="lead-val">'+fmtT(c.nw)+'T <span>· '+(totNw>0?(c.nw/totNw*100).toFixed(1):0)+'%</span></div></div>';}).join('')||'<div class="d-empty">No data in range</div>';
  document.getElementById('cat-cards').innerHTML=cats.map(function(c,i){
    var col=palColor(c.cat,i),nVar=Object.keys(c.varieties).length,cc=ctCount(c.rows),gtot=Object.values(c.grades).reduce(function(a,v){return a+v;},0)||1;
    var gkeys=['1','1.5','2','Juicing'].filter(function(g){return c.grades[g];}).concat(Object.keys(c.grades).filter(function(g){return ['1','1.5','2','Juicing'].indexOf(g)<0;}));
    var gbar=gkeys.map(function(g){return '<i style="width:'+(c.grades[g]/gtot*100)+'%;background:'+(GRADE_COL[g]||'#b0b8ca')+'"'+ttAttr(ttBox(esc(c.cat)+' <span>· Grade '+esc(g)+'</span>',[['Net weight',fmtT(c.grades[g])+' T',GRADE_COL[g]||'#b0b8ca'],['Share of '+esc(c.cat),(c.grades[g]/gtot*100).toFixed(1)+'%']]))+'></i>';}).join('');
    return '<div class="cat-card" data-dim="category" data-val="'+esc(c.cat)+'"'+dimTT('category',c.cat,col)+'><div class="stripe" style="background:'+col+'"></div><div class="cat-body"><div class="cat-top"><div class="cat-name">'+esc(c.cat)+'</div><div class="cat-share">'+(totNw>0?(c.nw/totNw*100).toFixed(1):0)+'%</div></div><div class="cat-vars">'+nVar+' varieties · '+cc+' containers</div><div class="cat-metrics"><div class="cat-m"><div class="mv">'+fmtT(c.nw)+'<span style="font-size:11px;color:var(--text3)"> T</span></div><div class="ml">Net weight</div></div><div class="cat-m"><div class="mv">'+fmtCartons(c.cartons)+'</div><div class="ml">Cartons</div></div></div><div class="cat-grades">'+gbar+'</div><div class="cat-foot"><span>Top mkt: <b>'+esc(top1(c.markets))+'</b></span><span class="cat-open">Analysis <i class="ti ti-arrow-right"></i></span></div></div></div>';
  }).join('')||'<div class="d-empty">No data in range</div>';
  document.getElementById('cat-tbody').innerHTML=cats.map(function(c,i){var cc=ctCount(c.rows),c1=c.grades['1']||0;return '<tr data-dim="category" data-val="'+esc(c.cat)+'" title="Click for analysis"><td class="name"><span class="sw" style="background:'+palColor(c.cat,i)+'"></span>'+esc(c.cat)+'</td><td class="num">'+fmtT(c.nw)+'</td><td class="num">'+fmtN(c.cartons)+'</td><td class="num">'+(totNw>0?(c.nw/totNw*100).toFixed(1):0)+'%</td><td class="num">'+cc+'</td><td class="num">'+(c.nw>0?(c1/c.nw*100).toFixed(1):0)+'%</td><td>'+esc(top1(c.markets))+'</td><td>'+esc(top1(c.varieties))+'</td></tr>';}).join('')||'<tr><td colspan="8" class="d-empty">No data in range</td></tr>';
  // reuse overview insights on the filtered rows
  var catsNW=aggNW(rows,'citrus_type'),mkts=aggNW(rows,'receiving_country'),farms=aggNW(rows,'farm_source'),grades=aggNW(rows,'daltex_class'),srcs=aggNW(rows,'source_type');
  var dal=srcs['Daltex Farms']||0,totSrc=Object.values(srcs).reduce(function(a,v){return a+v;},0);
  renderInsights(rows,{totNw:totNw,cartons:totCt,ct:containers,cats:catsNW,mkts:mkts,farms:farms,grades:grades,c1:grades['1']||0,juic:grades['Juicing']||0,dalPct:totSrc>0?dal/totSrc*100:0,dal:dal,outsrc:totSrc-dal,cov:FULL_NW>0?totNw/FULL_NW*100:0});
}

/* ---- DIMENSION page (markets/farms/varieties/clients/cartons) ---- */
function renderDimension(rows){
  var col=CFG.col, dim=CFG.dim, accent=CFG.accent||'var(--navy)';
  var map={};rows.forEach(function(r){var k=ctWS(r[col]);if(!k)return;if(!map[k])map[k]={k:k,nw:0,cartons:0,rows:[]};map[k].nw+=nw(r);map[k].cartons+=ctn(r);map[k].rows.push(r);});
  var items=Object.values(map).sort(function(a,b){return b.nw-a.nw;});
  var totNw=rows.reduce(function(a,r){return a+nw(r);},0), totCt=rows.reduce(function(a,r){return a+ctn(r);},0), containers=shippedCt(rows);
  var sub=document.getElementById('page-sub');if(sub)sub.textContent='Season '+SEASON+' · '+items.length+' '+CFG.label.toLowerCase()+' · '+fmtT(totNw)+'T · '+containers+' containers';
  var top=items[0]||{k:'—',nw:0,cartons:0,rows:[]};
  var avg=items.length?totNw/items.length:0;
  document.getElementById('kpi-grid').innerHTML=[
    kcard('Total net weight',fmtT(totNw),'T',pill(fmtCartons(totCt)+' cartons','kp-nv'),pill(items.length+' '+CFG.label.toLowerCase(),'kp-nt'),containers+' containers in scope','var(--navy)',FULL_NW>0?totNw/FULL_NW*100:0,'var(--navy)'),
    kcard('Top '+CFG.label.toLowerCase(),top.k,'',pill((totNw>0?top.nw/totNw*100:0).toFixed(1)+'% share','kp-or'),pill(fmtT(top.nw)+'T','kp-nt'),fmtCartons(top.cartons)+' cartons','var(--orange)',totNw>0?top.nw/totNw*100:0,'var(--orange)',top.k!=='—'?{dim:dim,val:top.k}:null),
    kcard('Distinct '+CFG.label.toLowerCase(),items.length,'',pill('avg '+fmtT(avg)+'T each','kp-nt'),'','across the current filter scope','var(--blue)',100,'var(--blue)'),
    kcard('Containers',containers,'',pill(fmtCartons(totCt)+' cartons','kp-nv'),'','distinct shipping containers','var(--navy)',FULL_CT?containers/FULL_CT*100:0,'var(--navy)')
  ].join('');
  var max=items[0]?items[0].nw:1;
  document.getElementById('dim-leader').innerHTML=items.slice(0,25).map(function(it,i){return '<div class="lead-row" data-dim="'+dim+'" data-val="'+esc(it.k)+'"'+dimTT(dim,it.k,accent)+'><div class="lead-rank">'+(i+1)+'</div><div class="lead-name"><span class="sw" style="background:'+palColor(it.k,i)+'"></span>'+esc(it.k)+'</div><div class="lead-track"><div class="lead-fill" style="width:'+(it.nw/max*100)+'%;background:'+accent+'"></div></div><div class="lead-val">'+fmtT(it.nw)+'T <span>· '+(totNw>0?(it.nw/totNw*100).toFixed(1):0)+'%</span></div></div>';}).join('')||'<div class="d-empty">No data in range</div>'
    +(items.length>25?'<div class="d-empty" style="text-align:center">+ '+(items.length-25)+' more '+esc(CFG.label.toLowerCase())+' — narrow with filters</div>':'');
  // weekly stacked (top 5 items) — simple grouped totals
  weeklyBars(document.getElementById('dim-weekly'),weeklySeries(rows),accent,null,{summary:true,legend:'All '+CFG.label.toLowerCase()+' · net weight per week'});
  document.getElementById('dim-weekly-legend').innerHTML='';
  document.getElementById('dim-tbody').innerHTML=items.slice(0,60).map(function(it,i){
    var cc=ctCount(it.rows),c1=it.rows.reduce(function(a,r){return a+(ctWS(r.daltex_class)==='1'?nw(r):0);},0);
    var cats=aggNW(it.rows,'citrus_type'),mkts=aggNW(it.rows,'receiving_country');
    return '<tr data-dim="'+dim+'" data-val="'+esc(it.k)+'" title="Click for analysis"><td class="name"><span class="sw" style="background:'+palColor(it.k,i)+'"></span>'+esc(it.k)+'</td><td class="num">'+fmtT(it.nw)+'</td><td class="num">'+fmtN(it.cartons)+'</td><td class="num">'+(totNw>0?(it.nw/totNw*100).toFixed(1):0)+'%</td><td class="num">'+cc+'</td><td class="num">'+(it.nw>0?(c1/it.nw*100).toFixed(1):0)+'%</td><td>'+esc(top1(cats))+'</td><td>'+esc(top1(mkts))+'</td></tr>';
  }).join('')||'<tr><td colspan="8" class="d-empty">No data in range</td></tr>';
  var cats=aggNW(rows,'citrus_type'),mkts=aggNW(rows,'receiving_country'),farms=aggNW(rows,'farm_source'),grades=aggNW(rows,'daltex_class'),srcs=aggNW(rows,'source_type');
  var dal=srcs['Daltex Farms']||0,totSrc=Object.values(srcs).reduce(function(a,v){return a+v;},0);
  renderInsights(rows,{totNw:totNw,cartons:totCt,ct:containers,cats:cats,mkts:mkts,farms:farms,grades:grades,c1:grades['1']||0,juic:grades['Juicing']||0,dalPct:totSrc>0?dal/totSrc*100:0,dal:dal,outsrc:totSrc-dal,cov:FULL_NW>0?totNw/FULL_NW*100:0});
}

/* ---- EXTRACT page ---- */
var EX_COLS=[
  {k:'loading_date',l:'Loading date'},{k:'week_sat',l:'Week (Sat start)',get:function(r){return weekStartSat(r.loading_date);}},{k:'container_number',l:'Container'},{k:'invoice_no',l:'Invoice no.'},
  {k:'citrus_type',l:'Category'},{k:'variety',l:'Variety'},{k:'daltex_class',l:'Grade'},
  {k:'client',l:'Client'},{k:'subclient',l:'Sub client'},{k:'client_class',l:'Client class'},
  {k:'receiving_country',l:'Market'},{k:'receiving_port',l:'Port'},{k:'farm_source',l:'Farm'},{k:'pack_house',l:'Pack house'},
  {k:'source_type',l:'Source'},{k:'carton_type',l:'Carton type'},{k:'carton_count',l:'Cartons',num:true},
  {k:'carton_net_weight',l:'Carton net (T)',num:true},{k:'net_weight',l:'Net (T)',num:true},{k:'gross_weight',l:'Gross (T)',num:true},
  {k:'pallet_count',l:'Pallets',num:true},{k:'shipping_line',l:'Shipping line'},{k:'agent',l:'Agent'},
  {k:'departure_port',l:'Departure port'},{k:'etd',l:'ETD'},{k:'eta',l:'ETA'},{k:'arrival_date',l:'Arrival'},{k:'packed_at',l:'Packed at'},{k:'departure_packhouse',l:'Departure packhouse'},{k:'shipping_status',l:'Status'},
  {k:'brand',l:'Brand'},{k:'size',l:'Size'},{k:'carta',l:'Carta'},{k:'season_year',l:'Season'},
  {k:'shipping_week',l:'Shipping week'},{k:'carton_specs',l:'Carton JDE'},{k:'color',l:'Colour'},{k:'mix_single',l:'Mix / single'},
  {k:'punnet_type',l:'Punnet type'},{k:'punnet_count',l:'Punnets',num:true},{k:'pallet_qty',l:'Pallet qty',num:true},
  {k:'has_claim',l:'Has claim',get:function(r){return (r.has_claim===true||r.has_claim==='true')?'Yes':'No';}},
  {k:'transit_days',l:'Transit days (ETD→ETA)',get:function(r){var d=daysBtw(r.etd,r.eta);return d==null?'':d;}}
];
var EX_DEFAULT=['loading_date','container_number','invoice_no','invoice_no','citrus_type','variety','daltex_class','client','subclient','receiving_country','farm_source','source_type','carton_count','net_weight','shipping_status'];
var exSort={k:'loading_date',dir:-1}, exQuery='', exVisible=null, exPage=1, exPer=100;
function exColMeta(k){return EX_COLS.filter(function(c){return c.k===k;})[0];}
function exVisibleCols(){if(!exVisible)exVisible=new Set(EX_DEFAULT);return EX_COLS.filter(function(c){return exVisible.has(c.k);});}
function exRaw(r,c){return c.get?c.get(r):r[c.k];}
function exRows(){
  var rows=filteredRows();
  if(exQuery){var q=exQuery.toLowerCase();rows=rows.filter(function(r){return EX_COLS.some(function(c){var v=exRaw(r,c);return String(v==null?'':v).toLowerCase().indexOf(q)>-1;});});}
  var meta=exColMeta(exSort.k)||{};
  rows=rows.slice().sort(function(a,b){var A=exRaw(a,meta),B=exRaw(b,meta);if(meta.num){A=num(A);B=num(B);}else{A=String(A==null?'':A).toLowerCase();B=String(B==null?'':B).toLowerCase();}return A<B?-1*exSort.dir:A>B?1*exSort.dir:0;});
  return rows;
}
function exVal(r,c){if(c.num){if(c.k==='net_weight'||c.k==='gross_weight'||c.k==='carton_net_weight')return Math.round(num(r[c.k])*1000)/1000;return parseInt(r[c.k])||0;}var v=exRaw(r,c);return v==null?'':String(v);}
function exCell(r,c){
  if(c.k==='net_weight'||c.k==='gross_weight'||c.k==='carton_net_weight')return '<td class="num">'+fmtT(num(r[c.k]))+'</td>';
  if(c.k==='carton_count'||c.k==='pallet_count')return '<td class="num">'+fmtN(num(r[c.k]))+'</td>';
  var v=exRaw(r,c);return '<td class="'+(c.num?'num':'')+'">'+(v==null||v===''?'—':esc(String(v)))+'</td>';
}
function dl(content,type,name){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);}
function renderExtract(){
  var sub=document.getElementById('page-sub');if(sub)sub.textContent='Season '+SEASON+' · raw shipment lines · pick columns, search, sort, download';
  var cols=exVisibleCols();
  document.getElementById('ex-cols').innerHTML='<span class="hint">Show / hide columns</span>'+EX_COLS.map(function(c){return '<span class="col-chip'+(exVisible.has(c.k)?' on':'')+'" onclick="CIT.exToggleCol(\''+c.k+'\')">'+c.l+'</span>';}).join('');
  document.getElementById('ex-thead').innerHTML='<tr>'+cols.map(function(c){return '<th class="'+(c.num?'num':'')+'" onclick="CIT.sortExtract(\''+c.k+'\')">'+c.l+(exSort.k===c.k?(exSort.dir<0?' ▾':' ▴'):'')+'</th>';}).join('')+'</tr>';
  var data=exRows();
  var per=(exPer==='all')?(data.length||1):exPer;
  var totalPages=Math.max(1,Math.ceil(data.length/per));
  if(exPage>totalPages)exPage=totalPages; if(exPage<1)exPage=1;
  var start=(exPage-1)*per, shown=data.slice(start,start+per);
  document.getElementById('ex-tbody').innerHTML=shown.map(function(r){return '<tr>'+cols.map(function(c){return exCell(r,c);}).join('')+'</tr>';}).join('')||'<tr><td class="d-empty" colspan="'+cols.length+'">No rows match the filters.</td></tr>';
  document.getElementById('ex-count').textContent=fmtN(data.length)+' rows';
  document.getElementById('ex-note').textContent='CSV / Excel export ALL '+fmtN(data.length)+' matching rows with the columns shown above.';
  renderExPager(data.length,totalPages,per,start,shown.length);
}
function renderExPager(total,totalPages,per,start,shownN){
  var el=document.getElementById('ex-pager');if(!el)return;
  var info=total?('Showing '+fmtN(start+1)+'–'+fmtN(start+shownN)+' of '+fmtN(total)+' rows'):'0 rows';
  var opts=[['100','100'],['250','250'],['1000','1000'],['all','All']].map(function(o){return '<option value="'+o[0]+'"'+(String(exPer)===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('');
  var btns='';
  if(exPer!=='all'&&totalPages>1){
    btns+='<button class="pg-btn" '+(exPage<=1?'disabled':'')+' onclick="CIT.exGoPage('+(exPage-1)+')">‹</button>';
    for(var i=1;i<=totalPages;i++){
      if(totalPages<=7||i===1||i===totalPages||Math.abs(i-exPage)<=2)btns+='<button class="pg-btn'+(i===exPage?' on':'')+'" onclick="CIT.exGoPage('+i+')">'+i+'</button>';
      else if(Math.abs(i-exPage)===3)btns+='<span class="pg-ellipsis">…</span>';
    }
    btns+='<button class="pg-btn" '+(exPage>=totalPages?'disabled':'')+' onclick="CIT.exGoPage('+(exPage+1)+')">›</button>';
  }
  el.innerHTML='<div class="pg-info">'+info+'</div><div class="ex-pg-right"><div class="ex-pg-btns">'+btns+'</div><div style="display:flex;align-items:center;gap:6px"><span style="font-size:11px;color:var(--text3)">Rows per page</span><select class="pg-sel" onchange="CIT.exPerPage(this.value)">'+opts+'</select></div></div>';
}

/* ---- CONTAINERS (one entry per container shipment; same 7-day clustering as ctCount) ---- */
var CNT=[], cntQuery='', cntSort={k:'ld',dir:-1}, cntPage=1, CNT_PER=100;
function todayS(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmtDate(ds){if(!ds)return '—';var d=new Date(String(ds).slice(0,10)+'T00:00:00');if(isNaN(d))return esc(ds);return d.getDate()+' '+MON3[d.getMonth()]+' '+d.getFullYear();}
function daysBtw(a,b){if(!a||!b)return null;return Math.round((new Date(String(b).slice(0,10)+'T00:00:00')-new Date(String(a).slice(0,10)+'T00:00:00'))/86400000);}
function uniqVals(rows,k){var s=[],seen={};rows.forEach(function(r){var v=ctWS(r[k]==null?'':String(r[k]));if(v&&!seen[v]){seen[v]=1;s.push(v);}});return s;}
function topCount(rows,k){var o={};rows.forEach(function(r){var v=ctWS(r[k]);if(v)o[v]=(o[v]||0)+1;});return top1(o);}
function minD(rows,k){var a=rows.map(function(r){return r[k]?String(r[k]).slice(0,10):'';}).filter(Boolean).sort();return a[0]||'';}
function maxD(rows,k){var a=rows.map(function(r){return r[k]?String(r[k]).slice(0,10):'';}).filter(Boolean).sort();return a.length?a[a.length-1]:'';}
function buildContainers(rows){
  var g={};rows.forEach(function(r){var cn=ctWS(r.container_number);if(!cn)return;(g[cn]=g[cn]||[]).push(r);});
  var out=[];
  Object.keys(g).forEach(function(cn){
    var ls=g[cn].slice().sort(function(a,b){return String(a.loading_date||'').localeCompare(String(b.loading_date||''));});
    var cl=[],cur=null,prev=null;
    ls.forEach(function(r){var t=r.loading_date?+new Date(r.loading_date+'T00:00:00'):null;if(!cur||(t!=null&&prev!=null&&(t-prev)/86400000>7)){cur=[];cl.push(cur);}cur.push(r);if(t!=null)prev=t;});
    cl.forEach(function(lines,i){
      var allRet=lines.every(isReturned), st=allRet?'Returned':(topCount(lines.filter(function(r){return !isReturned(r);}),'shipping_status')||'—');
      out.push({key:cn+'|'+(minD(lines,'loading_date')||i),cn:cn,legs:cl.length,leg:i+1,lines:lines,
        ld:minD(lines,'loading_date'),etd:minD(lines,'etd'),eta:maxD(lines,'eta'),arr:maxD(lines,'arrival_date'),
        market:uniqVals(lines,'receiving_country').join(', '),cat:uniqVals(lines,'citrus_type').join(', '),vr:uniqVals(lines,'variety').join(', '),
        client:uniqVals(lines,'client').join(', '),status:st,returned:allRet,
        net:lines.reduce(function(a,r){return a+nw(r);},0),gross:lines.reduce(function(a,r){return a+num(r.gross_weight);},0),
        ctn:lines.reduce(function(a,r){return a+ctn(r);},0),pal:lines.reduce(function(a,r){return a+(parseInt(r.pallet_count)||0);},0)});
    });
  });
  return out;
}
function cntArrived(c){var t=todayS();return c.status==='Delivered'||c.status==='Returned'||(!!c.arr&&c.arr<=t);}
function stChip(s){var m={Delivered:'kp-up',Shipped:'kp-nv',Returned:'kp-dn'};return '<span class="kpill '+(m[s]||'kp-nt')+'">'+esc(s||'—')+'</span>';}
var CNT_COLS=[
  {k:'cn',l:'Container',v:function(c){return c.cn;}},{k:'ld',l:'Loaded',v:function(c){return c.ld;},f:fmtDate},
  {k:'market',l:'Market',v:function(c){return c.market;}},{k:'cat',l:'Category',v:function(c){return c.cat;}},
  {k:'vr',l:'Variety',v:function(c){return c.vr;}},{k:'client',l:'Client',v:function(c){return c.client;}},
  {k:'n',l:'Lines',num:1,v:function(c){return c.lines.length;},f:fmtN},{k:'ctn',l:'Cartons',num:1,v:function(c){return c.ctn;},f:fmtN},
  {k:'net',l:'Net (T)',num:1,v:function(c){return c.net;},f:fmtT},{k:'eta',l:'ETA',v:function(c){return c.eta;},f:fmtDate},
  {k:'status',l:'Status',v:function(c){return c.status;},f:stChip}
];
function cntRowsView(){
  var list=CNT;
  if(cntQuery){var q=cntQuery.toLowerCase();list=list.filter(function(c){return (c.cn+' '+c.market+' '+c.cat+' '+c.vr+' '+c.client+' '+c.status+' '+uniqVals(c.lines,'invoice_no').join(' ')+' '+uniqVals(c.lines,'subclient').join(' ')).toLowerCase().indexOf(q)>-1;});}
  var col=CNT_COLS.filter(function(x){return x.k===cntSort.k;})[0]||CNT_COLS[1];
  return list.slice().sort(function(a,b){var A=col.v(a),B=col.v(b);if(!col.num){A=String(A||'').toLowerCase();B=String(B||'').toLowerCase();}return A<B?-cntSort.dir:A>B?cntSort.dir:0;});
}
function renderContainers(rows){
  var sub=document.getElementById('page-sub');if(sub)sub.textContent='Season '+SEASON+' · every container shipment · click a container for its timeline and every field';
  CNT=buildContainers(rows);
  var live=CNT.filter(function(c){return !c.returned;}), ret=CNT.length-live.length;
  var deliv=live.filter(cntArrived), water=live.filter(function(c){return !cntArrived(c)&&c.etd&&c.etd<=todayS();});
  var tr=live.map(function(c){return daysBtw(c.etd,c.eta);}).filter(function(x){return x!=null&&x>=0&&x<120;});
  var avgTr=tr.length?tr.reduce(function(a,b){return a+b;},0)/tr.length:0;
  var net=live.reduce(function(a,c){return a+c.net;},0), reused=Object.keys(CNT.reduce(function(o,c){if(c.legs>1)o[c.cn]=1;return o;},{})).length;
  document.getElementById('kpi-grid').innerHTML=
    kcard('Containers',live.length,'',pill(deliv.length+' arrived','kp-up'),(water.length?pill(water.length+' on the water','kp-nv'):''),(ret?ret+' returned excluded · ':'')+(reused?reused+' reused numbers split per shipment':'one entry per shipment'),'var(--navy)',100,'var(--navy)')
    +kcard('Avg net / container',fmtT(live.length?net/live.length:0),'T',pill(fmtT(net)+'T total','kp-nt'),'','Across '+live.length+' containers','var(--orange)',Math.min(100,(live.length?net/live.length:0)/30*100),'var(--orange)')
    +kcard('Avg transit',avgTr.toFixed(1),'days',(tr.length?pill('min '+Math.min.apply(null,tr)+' d','kp-nt')+pill('max '+Math.max.apply(null,tr)+' d','kp-nt'):''),'','ETD → ETA across '+tr.length+' containers','var(--blue)',Math.min(100,avgTr/30*100),'var(--blue)')
    +kcard('Returned',ret,'',ret?pill('excluded from counts','kp-dn'):pill('none','kp-up'),'','Fully returned container shipments','var(--red)',live.length+ret?ret/(live.length+ret)*100:0,'var(--red)');
  cntPage=1; renderCntTable();
}
function renderCntTable(){
  var data=cntRowsView(), pages=Math.max(1,Math.ceil(data.length/CNT_PER));if(cntPage>pages)cntPage=pages;
  var start=(cntPage-1)*CNT_PER, shown=data.slice(start,start+CNT_PER);
  document.getElementById('cnt-thead').innerHTML='<tr>'+CNT_COLS.map(function(c){return '<th class="'+(c.num?'num':'')+'" style="cursor:pointer" onclick="CIT.cntSortBy(\''+c.k+'\')">'+c.l+(cntSort.k===c.k?(cntSort.dir<0?' ▾':' ▴'):'')+'</th>';}).join('')+'</tr>';
  document.getElementById('cnt-tbody').innerHTML=shown.map(function(c){
    return '<tr class="cnt-row" data-ck="'+esc(c.key)+'" title="Click for full detail">'+CNT_COLS.map(function(col){var v=col.v(c);
      if(col.k==='cn')return '<td class="name mono">'+esc(c.cn)+(c.legs>1?' <span class="cnt-leg">shipment '+c.leg+'/'+c.legs+'</span>':'')+'</td>';
      return '<td class="'+(col.num?'num':'')+'">'+(col.f?col.f(v):esc(v||'—'))+'</td>';}).join('')+'</tr>';
  }).join('')||'<tr><td class="d-empty" colspan="'+CNT_COLS.length+'">No containers match.</td></tr>';
  document.getElementById('cnt-count').textContent=fmtN(data.length)+' containers';
  var pg=document.getElementById('cnt-pager');
  if(pg)pg.innerHTML='<div class="pg-info">'+(data.length?'Showing '+fmtN(start+1)+'–'+fmtN(start+shown.length)+' of '+fmtN(data.length):'0 containers')+'</div>'
    +(pages>1?'<div class="ex-pg-btns"><button class="pg-btn" '+(cntPage<=1?'disabled':'')+' onclick="CIT.cntGo('+(cntPage-1)+')">‹</button><span class="pg-info" style="padding:0 8px">Page '+cntPage+' / '+pages+'</span><button class="pg-btn" '+(cntPage>=pages?'disabled':'')+' onclick="CIT.cntGo('+(cntPage+1)+')">›</button></div>':'');
}
function containerModalHTML(){
  return '<div class="drill-ov" id="cnt-ov" onclick="if(event.target===this)CIT.closeContainer()">'
    +'<div class="drill-modal">'
      +'<div class="drill-head"><div><div class="drill-title" id="cnt-title"></div><div class="drill-sub" id="cnt-sub"></div></div><button class="drill-x" onclick="CIT.closeContainer()">&times;</button></div>'
      +'<div class="drill-body" id="cnt-body"></div>'
    +'</div></div>';
}
function openContainer(key){
  var c=CNT.filter(function(x){return x.key===key;})[0];if(!c)return;
  var L=c.lines,t=todayS(),arrived=cntArrived(c),loaded=!!c.ld&&c.ld<=t,sailed=!!c.etd&&c.etd<=t;
  var dj=function(k){var v=uniqVals(L,k);return v.length?v.join(', '):null;};
  var dwell=daysBtw(c.ld,c.etd), transit=daysBtw(c.etd,c.eta), toGo=c.eta?daysBtw(t,c.eta):null;
  var packed=dj('packed_at')||dj('pack_house'), dep=dj('departure_packhouse');
  function step(title,d,s,cls,loc){return '<div class="cd-step '+cls+(loc?' loc':'')+'"><div class="cd-dot"></div><div class="t">'+title+'</div><div class="d">'+(loc?esc(d||'—'):fmtDate(d))+'</div><div class="s">'+(s||'')+'</div></div>';}
  var arrSub=arrived?esc(dj('receiving_port')||'')+(c.arr?'':' · date not recorded'):(c.arr?'expected':(toGo!=null?(toGo>=0?'in '+toGo+' day'+(toGo===1?'':'s'):'past ETA'):''));
  var tl='<div class="cd-time">'
    +step('Packed at',packed,'Pack house',loaded||packed?'done':'',1)
    +step('Departure packhouse',dep,'Dispatched from',loaded||dep?'done':'',1)
    +step('Loaded',c.ld,esc(dj('departure_port')||''),loaded?'done':'cur')
    +step('ETD',c.etd,esc(dj('shipping_line')||'')+(dwell!=null&&dwell>0?' · '+dwell+'d after loading':''),sailed?'done':(loaded?'cur':''))
    +step('ETA',c.eta,transit!=null&&transit>=0?transit+' days transit':'',arrived?'done':(sailed?'cur':''))
    +step(c.returned?'Returned':'Arrival',c.arr,arrSub,arrived?'done':'')
    +'</div>';
  var tiles='<div class="dk-grid">'
    +'<div class="dk"><div class="v">'+fmtT(c.net)+'</div><div class="l">Net weight (T)</div><div class="s">Gross '+fmtT(c.gross)+' T</div></div>'
    +'<div class="dk" style="border-left-color:var(--orange)"><div class="v">'+fmtN(c.ctn)+'</div><div class="l">Cartons</div><div class="s">'+(c.ctn>0?(c.net*1000/c.ctn).toFixed(1)+' kg / carton':'—')+'</div></div>'
    +'<div class="dk" style="border-left-color:var(--blue)"><div class="v">'+fmtN(c.pal)+'</div><div class="l">Pallets</div><div class="s">'+L.length+' shipment line'+(L.length===1?'':'s')+'</div></div>'
    +'<div class="dk" style="border-left-color:var(--green)"><div class="v">'+(transit!=null&&transit>=0?transit:'—')+'</div><div class="l">Transit days</div><div class="s">ETD → ETA</div></div>'
    +'</div>';
  var claim=L.some(function(r){return r.has_claim===true||r.has_claim==='true';});
  var F=[['Status',c.status],['Invoice no.',dj('invoice_no')],['Season',dj('season_year')],['Shipping week',dj('shipping_week')],
    ['Packed at',packed],['Departure packhouse',dep],['Loaded',fmtDate(c.ld)],['ETD',fmtDate(c.etd)],['ETA',fmtDate(c.eta)],['Arrival',c.arr?fmtDate(c.arr)+(arrived?'':' (expected)'):null],
    ['Market',dj('receiving_country')],['Receiving port',dj('receiving_port')],['Departure port',dj('departure_port')],['Shipping line',dj('shipping_line')],['Agent',dj('agent')],
    ['Farm',dj('farm_source')],['Source',dj('source_type')],['Client',dj('client')],['Sub client',dj('subclient')],['Client class',dj('client_class')],
    ['Carton type',dj('carton_type')],['Carton JDE',dj('carton_specs')],['Brand',dj('brand')],['Carta',dj('carta')],['Mix / single',dj('mix_single')],['Punnet type',dj('punnet_type')],['Has claim',claim?'Yes':'No']];
  var grid='<div class="cf-grid">'+F.map(function(f){var v=f[1];return '<div class="cf"><div class="l">'+f[0]+'</div><div class="v" title="'+esc(v||'')+'">'+(v==null||v===''?'—':esc(v))+'</div></div>';}).join('')+'</div>';
  var cols=[['Invoice no.','invoice_no'],['Category','citrus_type'],['Variety','variety'],['Grade','daltex_class'],['Size','size'],['Colour','color'],['Farm','farm_source'],['Carton type','carton_type'],
    ['Cartons','carton_count','n'],['kg / carton','carton_net_weight','k'],['Pallets','pallet_count','n'],['Punnets','punnet_count','n'],['Net (T)','net_weight','t'],['Gross (T)','gross_weight','t'],['Status','shipping_status']];
  var lines=L.slice().sort(function(a,b){return nw(b)-nw(a);}).map(function(r){return '<tr>'+cols.map(function(cc){var v=r[cc[1]];
    if(cc[2]==='n')return '<td class="num">'+(v==null||v===''?'—':fmtN(num(v)))+'</td>';
    if(cc[2]==='t')return '<td class="num">'+(v==null||v===''?'—':num(v).toFixed(2))+'</td>';
    if(cc[2]==='k')return '<td class="num">'+(v==null||v===''?'—':(num(v)<1?num(v)*1000:num(v)).toFixed(1))+'</td>';
    return '<td'+(cc[1]==='citrus_type'?' class="name"':'')+'>'+(v==null||ctWS(String(v))===''?'—':esc(v))+'</td>';}).join('')+'</tr>';}).join('');
  var body=tl+tiles
    +'<div class="d-sec-title"><i class="ti ti-ship"></i>Shipment details</div>'+grid
    +'<div class="d-sec-title"><i class="ti ti-list-details"></i>Shipment lines ('+L.length+')</div><div class="dtbl-wrap"><table class="dtbl" style="min-width:1100px"><thead><tr>'+cols.map(function(cc){return '<th class="'+(cc[2]?'num':'')+'">'+cc[0]+'</th>';}).join('')+'</tr></thead><tbody>'+lines+'</tbody></table></div>';
  document.getElementById('cnt-title').innerHTML='<i class="ti ti-package" style="color:var(--orange)"></i> <span class="mono">'+esc(c.cn)+'</span> '+stChip(c.status);
  document.getElementById('cnt-sub').textContent=(c.legs>1?'Shipment '+c.leg+' of '+c.legs+' for this container number · ':'')+(c.market||'—')+' · loaded '+fmtDate(c.ld)+' · '+L.length+' line'+(L.length===1?'':'s');
  document.getElementById('cnt-body').innerHTML=body;
  document.getElementById('cnt-ov').classList.add('show');
}
function closeContainer(){var ov=document.getElementById('cnt-ov');if(ov)ov.classList.remove('show');}

/* ---- ANALYSIS DRILL (no raw table) ---- */
function openDrill(dim,val){
  var col=DIM_COL[dim];if(!col)return;
  var base=filteredRows(), rows=base.filter(function(r){return ctWS(r[col])===ctWS(val);});
  if(!rows.length)return;
  var totNw=rows.reduce(function(a,r){return a+nw(r);},0), cartons=rows.reduce(function(a,r){return a+ctn(r);},0), ct=shippedCt(rows);
  var baseNw=base.reduce(function(a,r){return a+nw(r);},0), share=baseNw>0?totNw/baseNw*100:0;
  var c1=rows.reduce(function(a,r){return a+(ctWS(r.daltex_class)==='1'?nw(r):0);},0);
  var avgKg=cartons>0?totNw*1000/cartons:0;
  document.getElementById('drill-title').innerHTML=esc(val)+' <span class="pill">'+DIM_LABEL[dim]+'</span>';
  document.getElementById('drill-sub').textContent=fmtN(rows.length)+' shipment lines · deep-dive within the current filters';
  var kpis=[
    ['Net weight',fmtT(totNw)+' T',ct+' containers'],
    ['Cartons',fmtCartons(cartons),'~'+(avgKg?avgKg.toFixed(1):'—')+' kg/carton'],
    ['Share of scope',share.toFixed(1)+'%','of '+fmtT(baseNw)+'T shown'],
    ['Class 1 share',(totNw>0?c1/totNw*100:0).toFixed(1)+'%',fmtT(c1)+'T Class 1']
  ];
  // weekly
  var drillSeries=weeklySeries(rows);
  // breakdown panels: all dims except drilled
  var panelDims=[['category','Category','ti-category-2'],['market','Market','ti-map-pin'],['variety','Variety','ti-palette'],['farm','Farm','ti-building'],['subclient','Sub Client','ti-users'],['grade','Grade','ti-award'],['source','Source','ti-plant-2']].filter(function(p){return p[0]!==dim;});
  var panelsHTML=panelDims.map(function(p){
    var agg=aggNW(rows,DIM_COL[p[0]]);var entries=Object.entries(agg).sort(function(a,b){return b[1]-a[1];}).slice(0,6);
    var mx=entries[0]?entries[0][1]:1, tot=Object.values(agg).reduce(function(a,v){return a+v;},0);
    if(!entries.length)return '';
    var col=(p[0]==='grade')?function(k){return GRADE_COL[k]||'#8a95b0';}:palColor;
    var bars=entries.map(function(e,i){
      var sub=rows.filter(function(r){return ctWS(r[DIM_COL[p[0]]])===ctWS(e[0]);});
      var tt=ttAttr(ttBox(esc(e[0])+' <span>· within '+esc(val)+'</span>',[['Net weight',fmtT(e[1])+' T',col(e[0],i)],['Share of '+esc(val),(tot>0?e[1]/tot*100:0).toFixed(1)+'%'],['Cartons',fmtN(sub.reduce(function(a,r){return a+ctn(r);},0))],['Containers',fmtN(shippedCt(sub))]]));
      return '<div class="bar-item"'+tt+'><div class="bar-row"><span class="bar-name">'+esc(e[0])+'</span><span class="bar-vals">'+fmtT(e[1])+'T<span class="bar-contrib">'+(tot>0?'('+(e[1]/tot*100).toFixed(0)+'%)':'')+'</span></span></div><div class="bar-track"><div class="bar-fill" style="width:'+(e[1]/mx*100)+'%;background:'+col(e[0],i)+'"></div></div></div>';}).join('');
    return '<div class="d-panel"><div class="dp-h"><i class="ti '+p[2]+'"></i>'+p[1]+' breakdown</div><div class="bar-list">'+bars+'</div></div>';
  }).filter(Boolean).join('');
  var body='<div class="dk-grid">'+kpis.map(function(k){return '<div class="dk"><div class="v">'+k[1]+'</div><div class="l">'+k[0]+'</div><div class="s">'+k[2]+'</div></div>';}).join('')+'</div>'
    +'<div class="d-weekly"><div class="d-sec-title"><i class="ti ti-chart-bar"></i>Weekly net weight (tonnes)</div><div id="drill-weekly"></div></div>'
    +'<div class="d-sec-title"><i class="ti ti-layout-grid"></i>Breakdowns within '+esc(val)+'</div><div class="d-cols">'+(panelsHTML||'<div class="d-empty">No sub-breakdowns.</div>')+'</div>';
  document.getElementById('drill-body').innerHTML=body;
  weeklyBars(document.getElementById('drill-weekly'),drillSeries,dim==='grade'?'#16a34a':'var(--navy)',null,{summary:true});
  document.getElementById('drill-ov').classList.add('show');
}
function closeDrill(){document.getElementById('drill-ov').classList.remove('show');}

/* ---- AI ---- */
function buildCtx(rows){
  var totNw=rows.reduce(function(a,r){return a+nw(r);},0),cartons=rows.reduce(function(a,r){return a+ctn(r);},0),ct=shippedCt(rows);
  var cats=aggNW(rows,'citrus_type'),mkts=aggNW(rows,'receiving_country'),farms=aggNW(rows,'farm_source'),vars_=aggNW(rows,'variety'),grades=aggNW(rows,'daltex_class'),srcs=aggNW(rows,'source_type');
  var dal=srcs['Daltex Farms']||0,totSrc=Object.values(srcs).reduce(function(a,v){return a+v;},0);
  var line=function(o,n){return Object.entries(o).sort(function(a,b){return b[1]-a[1];}).slice(0,n||8).map(function(e){return e[0]+' '+fmtT(e[1])+'T';}).join(', ')||'—';};
  return 'You are an analytical assistant for Daltex, an Egyptian citrus exporter. Answer concisely with specific numbers. Max 6 bullet points. Volumes are metric tonnes (T) net weight; cartons also given. Focus on actionable insights for directors.\n\n'
    +'VIEW: '+(CFG.title||'')+'\nFILTER: '+F.from+' to '+F.to+FIELDS.map(function(f){return F[f].length?' · '+f+' '+F[f].join('/'):'';}).join('')+'\n\n'
    +'SCOPE: '+fmtT(totNw)+'T · '+ct+' containers · '+fmtN(cartons)+' cartons\n'
    +'Categories: '+line(cats)+'\nMarkets: '+line(mkts)+'\nFarms: '+line(farms)+'\nVarieties: '+line(vars_)+'\nGrades: '+line(grades)+'\nSource: Daltex '+(totSrc>0?(dal/totSrc*100).toFixed(1):0)+'% / Out '+(totSrc>0?((totSrc-dal)/totSrc*100).toFixed(1):0)+'%\n'
    +'FULL SEASON ('+SEASON+'): '+fmtT(FULL_NW)+'T · '+FULL_CT+' containers';
}
function runAI(){
  var inp=document.getElementById('ai-in'),q=inp.value.trim();if(!q){inp.focus();return;}
  var btn=document.getElementById('ai-btn'),load=document.getElementById('ai-load'),res=document.getElementById('ai-res'),txt=document.getElementById('ai-res-text');
  btn.disabled=true;load.classList.add('show');res.classList.remove('show');document.getElementById('ai-q-label').textContent='"'+q+'"';
  var rows=filteredRows();
  fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:1000,system:buildCtx(rows),messages:[{role:'user',content:q}]})})
  .then(function(r){return r.json();}).then(function(d){
    var response=(d.content&&d.content[0]&&d.content[0].text)||'No response.';
    txt.innerHTML=response.replace(/\*\*(.*?)\*\*/g,'<b>$1</b>').replace(/\n-\s/g,'<br><br>• ').replace(/\n\n/g,'<br><br>').replace(/\n/g,'<br>')+'<div class="ai-src"><i class="ti ti-database"></i> Based on live Daltex citrus shipments · '+fmtT(rows.reduce(function(a,r){return a+nw(r);},0))+'T selected</div>';
    res.classList.add('show');
  }).catch(function(){txt.innerHTML='<span style="color:var(--red)">Connection error. Please try again.</span>';res.classList.add('show');}).then(function(){btn.disabled=false;load.classList.remove('show');});
}

/* ---- public handlers ---- */
window.CIT={
  toggleDD:function(e,btn){e.stopPropagation();var dd=btn.parentElement.querySelector('.ms-dd');var was=dd.classList.contains('open');document.querySelectorAll('.ms-dd').forEach(function(d){d.classList.remove('open');});if(!was)dd.classList.add('open');},
  filterMS:function(input,fld){var q=input.value.toLowerCase().trim();input.closest('.ms-dd').querySelectorAll('.ms-opt:not(.ms-all)').forEach(function(opt){var val=opt.dataset.val||'';opt.style.display=((!q||val.indexOf(q)>-1)&&!opt.classList.contains('ms-unavail'))?'':'none';});},
  msPick:function(fld){var el=document.querySelector('.ms[data-f="'+fld+'"]');F[fld]=Array.prototype.slice.call(el.querySelectorAll('input[data-v]:checked')).map(function(i){return i.dataset.v;});el.querySelector('.ms-all input').checked=F[fld].length===0;syncMS(el,fld);this.applyFilters();},
  msAll:function(fld,cb){var el=document.querySelector('.ms[data-f="'+fld+'"]');el.querySelectorAll('input[data-v]').forEach(function(i){i.checked=false;});cb.checked=true;F[fld]=[];syncMS(el,fld);this.applyFilters();},
  setSeason:function(s){if(s===CUR_SEASON||SEASONS.indexOf(s)<0)return;applySeason(s);buildSeasonToggle();buildMS();document.querySelectorAll('.ms[data-f]').forEach(function(el){syncMS(el,el.dataset.f);});refreshFilterOptions();renderAll();},
  toggleCompare:function(){COMPARE=!COMPARE;buildSeasonToggle();renderAll();},
  openCompare:function(){if(!PRIOR_SEASON)return;var mw=document.getElementById('cmp-mwin');if(mw)mw.innerHTML=esc(CUR_SEASON)+' vs '+esc(PRIOR_SEASON)+' <span class="cmp-chip">same window</span>';var mb=document.getElementById('cmp-mbody');if(mb)mb.innerHTML=comparisonInner();var ov=document.getElementById('cmp-ov');if(ov)ov.classList.add('show');},
  closeCompare:function(){var ov=document.getElementById('cmp-ov');if(ov)ov.classList.remove('show');},
  applyFilters:function(){F.from=document.getElementById('f-from').value;F.to=document.getElementById('f-to').value;refreshFilterOptions();renderAll();},
  resetFilters:function(){F.from=DEF_FROM;F.to=DEF_TO;FIELDS.forEach(function(f){F[f]=[];});document.getElementById('f-from').value=DEF_FROM;document.getElementById('f-to').value=DEF_TO;document.querySelectorAll('.ms[data-f]').forEach(function(el){el.querySelectorAll('input[data-v]').forEach(function(i){i.checked=false;});var all=el.querySelector('.ms-all input');if(all)all.checked=true;syncMS(el,el.dataset.f);});refreshFilterOptions();renderAll();},
  removeChip:function(key,val){if(key==='date'){F.from=DEF_FROM;F.to=DEF_TO;document.getElementById('f-from').value=DEF_FROM;document.getElementById('f-to').value=DEF_TO;refreshFilterOptions();renderAll();return;}F[key]=(F[key]||[]).filter(function(v){return v!==val;});var el=document.querySelector('.ms[data-f="'+key+'"]');if(el){var inp=Array.prototype.slice.call(el.querySelectorAll('input[data-v]')).find(function(i){return i.dataset.v===val;});if(inp)inp.checked=false;if(F[key].length===0){var all=el.querySelector('.ms-all input');if(all)all.checked=true;}syncMS(el,key);}refreshFilterOptions();renderAll();},
  openDrill:openDrill, closeDrill:closeDrill, runAI:runAI,
  openContainer:openContainer, closeContainer:closeContainer,
  cntFilter:function(v){cntQuery=v;cntPage=1;renderCntTable();},
  cntSortBy:function(k){if(cntSort.k===k)cntSort.dir*=-1;else{cntSort.k=k;cntSort.dir=(k==='cn'||k==='market'||k==='cat'||k==='vr'||k==='client'||k==='status')?1:-1;}renderCntTable();},
  cntGo:function(p){cntPage=p;renderCntTable();},
  cntCSV:function(){var q=function(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
    var H=['Container','Invoice no.','Shipment','Status','Packed at','Departure packhouse','Loaded','ETD','ETA','Arrival','Market','Receiving port','Departure port','Shipping line','Agent','Client','Sub client','Category','Variety','Lines','Cartons','Pallets','Net T','Gross T'];
    var body=cntRowsView().map(function(c){var dj=function(k){return uniqVals(c.lines,k).join(' / ');};return [c.cn,dj('invoice_no'),c.leg+'/'+c.legs,c.status,dj('packed_at'),dj('departure_packhouse'),c.ld,c.etd,c.eta,c.arr,c.market,dj('receiving_port'),dj('departure_port'),dj('shipping_line'),dj('agent'),c.client,dj('subclient'),c.cat,c.vr,c.lines.length,c.ctn,c.pal,Math.round(c.net*1000)/1000,Math.round(c.gross*1000)/1000].map(q).join(',');}).join('\n');
    dl('﻿'+H.map(q).join(',')+'\n'+body,'text/csv;charset=utf-8','citrus_containers_'+(SEASON||'').replace('/','-')+'.csv');},
  aiQ:function(q){document.getElementById('ai-in').value=q;runAI();},
  sortExtract:function(k){var m=exColMeta(k)||{};if(exSort.k===k)exSort.dir*=-1;else{exSort.k=k;exSort.dir=m.num?-1:1;}renderExtract();},
  exFilter:function(v){exQuery=v;exPage=1;renderExtract();},
  exPerPage:function(v){exPer=(v==='all')?'all':parseInt(v);exPage=1;renderExtract();},
  exGoPage:function(p){exPage=p;renderExtract();},
  exToggleCols:function(){var el=document.getElementById('ex-cols');if(el)el.hidden=!el.hidden;},
  exToggleCol:function(k){if(!exVisible)exVisible=new Set(EX_DEFAULT);if(exVisible.has(k)){if(exVisible.size>1)exVisible.delete(k);}else{exVisible.add(k);}renderExtract();},
  exCopy:function(ev){var cols=exVisibleCols(),data=exRows();var head=cols.map(function(c){return c.l;}).join('\t');var body=data.map(function(r){return cols.map(function(c){return exVal(r,c);}).join('\t');}).join('\n');var txt=head+'\n'+body;var b=ev&&ev.target&&ev.target.closest?ev.target.closest('button'):null;function done(){if(b){var o=b.innerHTML;b.innerHTML='<i class="ti ti-check" style="font-size:12px"></i> Copied '+fmtN(data.length);setTimeout(function(){b.innerHTML=o;},1800);}}if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(done).catch(function(){});}else{done();}},
  exCSV:function(){var cols=exVisibleCols(),data=exRows();var q=function(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};var head=cols.map(function(c){return q(c.l);}).join(',');var body=data.map(function(r){return cols.map(function(c){return q(exVal(r,c));}).join(',');}).join('\n');dl('﻿'+head+'\n'+body,'text/csv;charset=utf-8','citrus_shipments_'+(SEASON||'').replace('/','-')+'.csv');},
  exXLSX:function(){if(!window.XLSX){alert('The Excel export library is still loading — please try again in a moment.');return;}var cols=exVisibleCols(),data=exRows();var aoa=[cols.map(function(c){return c.l;})].concat(data.map(function(r){return cols.map(function(c){return exVal(r,c);});}));var ws=XLSX.utils.aoa_to_sheet(aoa);ws['!cols']=cols.map(function(c){return {wch:Math.max(c.l.length+2,12)};});var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Citrus Shipments');XLSX.writeFile(wb,'citrus_shipments_'+(SEASON||'').replace('/','-')+'.xlsx');}
};

/* ---- avatar + init ---- */
document.addEventListener('click',function(e){var el=e.target.closest('[data-dim][data-val]');if(el){openDrill(el.dataset.dim,el.dataset.val);return;}var ck=e.target.closest('[data-ck]');if(ck){openContainer(ck.getAttribute('data-ck'));}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeDrill();closeContainer();var ov=document.getElementById('cmp-ov');if(ov)ov.classList.remove('show');}});
var _inited=false;
function init(){ if(_inited)return; _inited=true; buildChrome(); load(); }
if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',init); }
else { init(); }
})();
