/* dal_ui.js — shared DalOS Analytics UI helpers, loaded by every dashboard.
   1. Filters look the same everywhere (Raw Inspection style: rounded pills, small uppercase labels, orange Reset).
   2. Filter position switch in the top bar: Top / Right / Hide. Remembered for all dashboards (localStorage dalFiltPos).
      Top: the filter bar sticks under the top bar and folds to one line of active filters (each with ✕) when you scroll.
      Right (1000px+): the page box becomes 2 columns and the bar is a sticky 220px column, like Raw Inspection.
   Pages load it as dal_ui.js?v=YYYYMMDD: change that query in every page when this file changes, so browsers fetch the new copy.
   3. Hover box: anything with a title (buttons, chips, SVG shapes) shows the navy hover box instead of the browser's grey one.
   4. A one-time "what's new" tour that points at the switch, the filter bar and the charts.
   Pages that already have their own switch (#fltPos, Citrus Raw/Export Inspection) keep it; this file only adds 3 and 4 there. */
(function(){
  if(window.__dalUI)return;window.__dalUI=1;
  const D=document,R=D.documentElement,KEY='dalFiltPos',NEWKEY='dalNew-filters-1';
  const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
  const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* ---------- styles ---------- */
  const css=`
.dal-tt{position:fixed;z-index:10060;pointer-events:none;display:none;background:#142850;color:#fff;border-radius:9px;padding:9px 11px;min-width:120px;max-width:320px;box-shadow:0 10px 28px rgba(20,40,80,.28);font:500 12px/1.45 'Plus Jakarta Sans',system-ui,sans-serif;white-space:pre-line}
.dal-tt .h{font-size:11px;font-weight:700;letter-spacing:.03em;color:#c7d3ea;margin-bottom:5px;white-space:normal}
.dal-tt .r{display:flex;justify-content:space-between;gap:14px;margin:2px 0;white-space:nowrap}.dal-tt .r span{color:#dbe4f3}.dal-tt .r b{font:600 12.5px 'IBM Plex Mono',monospace}
/* Raw Inspection filter look */
html.dal-ui .fbar,html.dal-ui #rail{border-radius:12px}
html.dal-ui .dalui-bar{background:#fff!important;border:1px solid #e2e6f0!important;border-radius:12px!important;box-shadow:0 1px 3px rgba(20,40,80,.06),0 4px 16px rgba(20,40,80,.07)!important}
html.dal-ui .fbar .ms-btn,html.dal-ui .fbar select,html.dal-ui .fbar .fsel,html.dal-ui .fbar .finput,html.dal-ui .fbar .fdate,html.dal-ui .fbar input[type=date],
html.dal-ui .fl .ms-btn,html.dal-ui .fl select,html.dal-ui .fl input[type=date],html.dal-ui #rail .ms-btn,html.dal-ui #rail select{font:600 11px 'Plus Jakarta Sans',system-ui,sans-serif!important;color:#142850!important;background-color:#f4f6fb!important;border:1px solid #e2e6f0!important;border-radius:20px!important;padding:4px 10px!important;min-height:26px!important;cursor:pointer}
html.dal-ui .fbar .fsel,html.dal-ui .fl select,html.dal-ui .fbar select{padding-right:26px!important}
html.dal-ui .fbar .ms-btn:hover,html.dal-ui .fl .ms-btn:hover,html.dal-ui .fbar select:hover,html.dal-ui .fbar .fsel:hover{border-color:#142850!important}
html.dal-ui .fbar .ms-btn .cnt,html.dal-ui .fl .ms-btn .cnt{background:#DC6428!important}
html.dal-ui .fbar .ms-dd,html.dal-ui .fl .ms-dd{border-radius:12px}
/* labels: 11px and dark enough to read (#4a5778 on white is about 7:1) */
html.dal-ui .fbar label:not(.ms-opt),html.dal-ui .fbar .flab,html.dal-ui .fbar .date-lbl,html.dal-ui .fbar .fbar-label,html.dal-ui .fl>label,html.dal-ui #rail .fl>label,html.dal-ui .dalui-bar .fl>label,html.dal-own .bar label{font-size:11px!important;font-weight:700!important;text-transform:uppercase!important;letter-spacing:.5px!important;color:#4a5778!important}
/* Reset: Raw's orange outline pill, on every dashboard */
html.dal-ui .fbtn-reset,html.dal-ui .f-reset,html.dal-ui .fbar .rst,html.dal-ui .dalui-bar .reset-btn,html.dal-ui .dalui-bar #f-reset{display:inline-flex!important;align-items:center;justify-content:center;gap:5px;font:600 11px 'Plus Jakarta Sans',system-ui,sans-serif!important;color:#DC6428!important;background:#fff!important;border:1.5px solid #DC6428!important;border-radius:20px!important;padding:4px 11px!important;min-height:26px!important;cursor:pointer;white-space:nowrap}
html.dal-ui .fbtn-reset:hover,html.dal-ui .f-reset:hover,html.dal-ui .dalui-bar .reset-btn:hover,html.dal-ui .dalui-bar #f-reset:hover{background:#fff7ed!important}
/* Apply (pages that wait for Apply: Data Explorers, Inventory): one navy pill everywhere */
html.dal-ui .fbtn-apply,html.dal-ui #applyBtn,html.dal-ui #abcApply,html.dal-ui #roApply{display:inline-flex!important;align-items:center;justify-content:center;gap:5px;font:600 11px 'Plus Jakarta Sans',system-ui,sans-serif!important;color:#fff!important;background:#142850!important;border:1.5px solid #142850!important;border-radius:20px!important;padding:4px 12px!important;min-height:26px!important;cursor:pointer;white-space:nowrap}
html.dal-ui .fbtn-reset,html.dal-ui .f-reset,html.dal-ui .dalui-bar .reset-btn,html.dal-ui .dalui-bar #f-reset,html.dal-ui .fbtn-apply,html.dal-ui #applyBtn,html.dal-ui #abcApply,html.dal-ui #roApply{line-height:1.2!important}
html.dal-ui .fbtn-reset i,html.dal-ui .f-reset i,html.dal-ui .reset-btn i,html.dal-ui #f-reset i,html.dal-ui .fbtn-apply i,html.dal-ui #applyBtn i,html.dal-ui #abcApply i,html.dal-ui #roApply i{font-size:12px!important;line-height:1!important}
html.dal-ui .fbtn-apply:hover,html.dal-ui #applyBtn:hover,html.dal-ui #abcApply:hover,html.dal-ui #roApply:hover{background:#1e3a6e!important}
html.dal-ui .fbar .ms-btn:focus-visible,html.dal-ui .fbar select:focus-visible,html.dal-ui .fbtn-reset:focus-visible,html.dal-ui .dalui-bar button:focus-visible,html.dal-ui #applyBtn:focus-visible{outline:2px solid #DC6428;outline-offset:2px}
/* QC / Harvest Funnel hid the filters behind their own "Filters" button on small screens: show them directly, like Raw (the top-bar switch is the only toggle) */
@media(max-width:900px){html.dal-ui .mob-ftog{display:none!important}html.dal-ui:not(.dal-off) .fbar.dalui-bar{display:flex!important}}
/* phones: a crowded top bar (breadcrumbs, sync and live badges) wraps onto a 2nd line instead of making the page scroll sideways */
@media(max-width:600px){html.dal-ui .topbar,html.dal-ui header.top{flex-wrap:wrap!important;height:auto!important;min-height:54px;row-gap:6px;padding-top:6px!important;padding-bottom:6px!important}
html.dal-ui .topbar>*,html.dal-ui header.top>*{flex-wrap:wrap;min-width:0;max-width:100%}}
/* a dropdown list never runs off the screen */
html.dal-ui .ms-dd{max-width:calc(100vw - 16px)}
/* Raw/Export keep their own switch: the Right option does nothing below 1000px there either */
@media(max-width:999px){#fltPos [data-m="right"]{display:none}}
/* touch screens (below 1024px): every filter control, option and switch button at least 44px tall */
@media(max-width:1023px){
html.dal-ui .dalui-bar .ms-btn,html.dal-ui .dalui-bar select,html.dal-ui .dalui-bar input[type=date],html.dal-ui .dalui-bar input[type=text],html.dal-ui .dalui-bar input[type=search],html.dal-ui .dalui-bar .fsel,html.dal-ui .dalui-bar .finput,html.dal-ui .dalui-bar .fdate,html.dal-ui .dalui-bar button,
html.dal-ui .fbtn-apply,html.dal-ui #applyBtn,html.dal-ui #abcApply,html.dal-ui #roApply,html.dal-ui .dalui-bar .ms-opt,html.dal-ui .dalui-bar .ms-dd input[type=text],
html.dal-ui .dal-flt button,html.dal-ui #fltPos button,html.dal-ui .dal-fsum button,
html.dal-own .bar select,html.dal-own .bar .rst,html.dal-own .bar button,html.dal-own .pf select,html.dal-own .pf input,html.dal-own .pfx,
/* plain selectors that out-rank the desktop Reset/Apply rules (no :is, whose weight differs between browsers) */
html.dal-ui .dalui-bar .fbtn-reset,html.dal-ui .dalui-bar .f-reset,html.dal-ui .dalui-bar .reset-btn,html.dal-ui .dalui-bar #f-reset,html.dal-ui .dalui-bar .rst,html.dal-ui .fbtn-reset.fbtn-reset,html.dal-ui .f-reset.f-reset,html.dal-ui .fbtn-apply.fbtn-apply,html.dal-ui #applyBtn#applyBtn,html.dal-ui #abcApply#abcApply,html.dal-ui #roApply#roApply{min-height:44px!important}
html.dal-ui .dal-flt button,html.dal-ui #fltPos button{min-width:44px}
html.dal-ui .dalui-bar .ms-opt{align-items:center}
}
/* position switch */
/* always the last item on the right of the top bar, even when other scripts add pills later */
.dal-flt,#fltPos{order:99}
.dal-flt{display:flex;align-items:center;gap:2px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:2px;position:relative}
.dal-flt span{font:500 11px 'IBM Plex Mono',monospace;color:rgba(255,255,255,.6);padding:0 6px 0 8px;white-space:nowrap}
.dal-flt button{font:600 11.5px 'Plus Jakarta Sans',system-ui,sans-serif;color:rgba(255,255,255,.78);background:none;border:0;border-radius:16px;padding:4px 10px;cursor:pointer}
.dal-flt button:hover{color:#fff}.dal-flt button[aria-pressed="true"]{background:#DC6428;color:#fff}
.dal-flt button:focus-visible{outline:2px solid #fff;outline-offset:1px}
.dal-flt.t1 span,#fltPos.t1 span{display:none}.dal-flt.t2 button,#fltPos.t2 button{padding:4px 7px}
#fltPos.inrow{margin-left:auto;align-self:center;flex-shrink:0;background:#f4f6fb;border-color:#e2e6f0}#fltPos.inrow button:not([aria-pressed="true"]){color:#142850}
.dal-tb3 .dal-search-pill .pill-lbl,.dal-tb3 .dal-search-pill .dal-kbd2{display:none}.dal-tb3 .dal-search-pill{padding:0;width:34px;justify-content:center}
.dal-fltline{display:flex;justify-content:flex-end;margin:0 0 8px;grid-column:1/-1}.dal-fltline>*{margin-left:auto}
.dal-flt.inrow{margin-left:auto;align-self:center;flex-shrink:0;background:#f4f6fb;border-color:#e2e6f0}.dal-flt.inrow button:not([aria-pressed="true"]){color:#142850}
@media(max-width:1199px){.dal-flt span{display:none}}
@media(max-width:999px){.dal-flt [data-m="right"]{display:none}}
html.dal-off .dalui-bar{display:none!important}
html.dal-top .dalui-bar{position:sticky!important;top:var(--dalTop,54px)!important;z-index:90}
.dal-fsum{display:none;align-items:center;gap:8px;flex-wrap:wrap;width:100%}
.dal-fsum .fl2{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#4a5778;margin-right:2px}
.dal-fsum .fc{font:600 12.5px 'Plus Jakarta Sans',system-ui,sans-serif;color:#142850;background:#fff7ed;border:1px solid #DC6428;border-radius:20px;padding:4px 10px;cursor:pointer}
.dal-fsum .fc:hover{background:#ffedd5}.dal-fsum button:focus-visible{outline:2px solid #DC6428;outline-offset:2px}
.dal-fsum .fn{font-size:13px;color:#4a5778}
.dal-fsum .fo{margin-left:auto;font:600 12.5px 'Plus Jakarta Sans',system-ui,sans-serif;color:#DC6428;background:#fff;border:1px solid #DC6428;border-radius:20px;padding:5px 13px;cursor:pointer}
@media(min-width:761px){html.dal-top.dal-fz .dal-fsum{display:flex}html.dal-top.dal-fz:not(.dal-fopen) .dalui-bar>:not(.dal-fsum){display:none!important}html.dal-top.dal-fz:not(.dal-fopen) .dalui-bar{padding-top:8px!important;padding-bottom:8px!important}html.dal-top.dal-fz.dal-fopen .dal-fsum{padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid #e2e6f0}}
@media(min-width:1000px){
/* Right: like Raw Inspection, the page body becomes 2 columns (charts | 220px filters). The panel is a sticky column in the page flow,
   so it starts below the navy hero and page title and never covers them; it scrolls inside itself when taller than the screen */
html.dal-right .dal-fhost.dal-rgrid{display:grid!important;grid-template-columns:minmax(0,1fr) 220px;column-gap:20px;row-gap:0!important;align-items:start}
html.dal-right .dal-rgrid>*{grid-column:1;min-width:0}
html.dal-right .dal-rgrid>.dal-rfull{grid-column:1/-1}
html.dal-right .dal-rgrid>.dalui-bar{grid-column:2!important;grid-row:var(--dalRow,1/span 1)}
html.dal-right .dalui-bar{position:sticky!important;left:auto!important;right:auto!important;top:calc(var(--dalTop,54px) + 12px)!important;width:auto!important;max-height:calc(100vh - var(--dalTopV,54px) - 24px)!important;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;z-index:20;margin:0!important;display:flex!important;flex-direction:column;flex-wrap:nowrap!important;align-items:stretch;gap:8px;padding:14px 12px!important}
/* page CSS often wraps the bar: in a column that makes a hidden 2nd column instead of a scrollbar. Keep every filter at full height so the panel scrolls */
html.dal-right .dalui-bar>*{flex-shrink:0!important}
html.dal-right .dal-fhost .page-header>*{min-width:0;max-width:100%}
html.dal-right .dal-fhost .cc,html.dal-right .dal-fhost .card,html.dal-right .dal-fhost .panel,html.dal-right .dal-fhost .chart-card{min-width:0}
html.dal-right .dalui-bar::before{content:"Filters";font:800 15px 'Plus Jakarta Sans',system-ui,sans-serif;color:#142850}
/* buttons keep icon and text on one line (only boxes stack) */
html.dal-right .dalui-bar>button,html.dal-right .dalui-bar>a{display:inline-flex!important;flex-direction:row!important;align-items:center;justify-content:center;gap:6px;width:100%!important;margin:4px 0 0!important}
html.dal-right .dalui-bar>*:not(button):not(a),html.dal-right .dalui-bar .fbar-top,html.dal-right .dalui-bar .factions,html.dal-right .dalui-bar .date-grp,html.dal-right .dalui-bar .fgrp,html.dal-right .dalui-bar .f{display:flex;flex-direction:column;align-items:stretch;gap:4px;flex-wrap:nowrap;width:100%;margin:0}
html.dal-right .dalui-bar .fbar-sep,html.dal-right .dalui-bar .fbar-label,html.dal-right .dalui-bar .dal-fsum{display:none!important}
html.dal-right .dalui-bar .ms,html.dal-right .dalui-bar .ms-btn,html.dal-right .dalui-bar select,html.dal-right .dalui-bar input,html.dal-right .dalui-bar .fsel,html.dal-right .dalui-bar .finput,html.dal-right .dalui-bar button{width:100%!important;max-width:none!important;min-width:0!important}
html.dal-right .dalui-bar .ms{position:relative}
html.dal-right .dalui-bar .gsearch{flex-direction:row!important;align-items:center;min-width:0!important;max-width:none!important;box-sizing:border-box}
html.dal-right .dalui-bar .gsearch input{min-width:0;flex:1 1 auto;text-overflow:ellipsis}
html.dal-right .dalui-bar .ms-dd{position:static!important;min-width:0!important;width:100%;max-height:240px;overflow:auto;margin-top:6px;box-shadow:none!important;text-align:left!important}
/* the full-width rule above must not stretch the checkboxes: that pushed every option's text to the right */
html.dal-right .dalui-bar input[type=checkbox],html.dal-right .dalui-bar input[type=radio]{width:auto!important;flex:0 0 auto!important;margin:0!important}
html.dal-right .dalui-bar .ms-opt,html.dal-right .dalui-bar .ms-dd label{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;text-align:left!important}
}
/* frozen headline numbers strip, Raw Inspection look */
.dal-kband{position:fixed;z-index:96;display:none;justify-content:center;align-items:baseline;flex-wrap:wrap;gap:4px 26px;padding:7px 18px;background:#142850;color:#fff;border-top:1px solid rgba(255,255,255,.08);box-shadow:0 6px 16px rgba(20,40,80,.18);box-sizing:border-box}
html.dal-kon .dal-kband{display:flex}
.dal-kband div{display:flex;align-items:baseline;gap:7px;white-space:nowrap;min-width:0}
.dal-kband b{font:600 16px 'IBM Plex Mono',monospace;color:#fff}
.dal-kband span{font:500 10.5px 'Plus Jakarta Sans',system-ui,sans-serif;text-transform:uppercase;letter-spacing:.6px;color:rgba(255,255,255,.55);overflow:hidden;text-overflow:ellipsis;max-width:180px}
@media(max-width:600px){.dal-kband{gap:2px 16px;padding:6px 12px}.dal-kband b{font-size:13px}.dal-kband span{font-size:9.5px;max-width:110px}}
@media print{.dal-kband{display:none!important}}
/* what's new tour */
.dal-new{position:absolute;top:-6px;right:-6px;background:#DC6428;color:#fff;font:700 9px 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.5px;border-radius:8px;padding:2px 5px;box-shadow:0 0 0 2px #142850;animation:dalPulse 1.6s ease-in-out infinite;pointer-events:none}
@keyframes dalPulse{50%{transform:scale(1.12)}}
@media(prefers-reduced-motion:reduce){.dal-new{animation:none}}
.dal-tour{position:fixed;z-index:10070;width:300px;max-width:calc(100vw - 24px);background:#fff;color:#0e1f3d;border-radius:14px;box-shadow:0 18px 48px rgba(20,40,80,.32);padding:16px 16px 12px;font:14px/1.5 'Plus Jakarta Sans',system-ui,sans-serif}
.dal-tour::before{content:"";position:absolute;width:12px;height:12px;background:#fff;transform:rotate(45deg);top:-6px;left:var(--ax,40px)}
.dal-tour.up::before{top:auto;bottom:-6px}
.dal-tour .tg{font-size:10.5px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#DC6428}
.dal-tour h4{margin:2px 0 4px;font-size:15.5px;font-weight:800;color:#142850}
.dal-tour p{margin:0;font-size:13px;color:#4a5778}
.dal-tour .ft{display:flex;align-items:center;gap:8px;margin-top:12px}
.dal-tour .dots{display:flex;gap:4px;flex:1}.dal-tour .dots i{width:6px;height:6px;border-radius:50%;background:#e2e6f0}.dal-tour .dots i.on{background:#DC6428}
.dal-tour button{font:600 12.5px 'Plus Jakarta Sans',system-ui,sans-serif;border-radius:20px;padding:6px 13px;cursor:pointer}
.dal-tour .sk{background:none;border:0;color:#8a95b0}.dal-tour .nx{background:#DC6428;border:1px solid #DC6428;color:#fff}
.dal-tour button:focus-visible{outline:2px solid #142850;outline-offset:2px}
.dal-hl{outline:3px solid rgba(220,100,40,.55)!important;outline-offset:3px;border-radius:12px;transition:outline-color .2s}
`;
  const st=D.createElement('style');st.textContent=css;(D.head||R).appendChild(st);
  R.classList.add('dal-ui');

  /* ---------- hover box for titles ---------- */
  const tip=D.createElement('div');tip.className='dal-tt';tip.setAttribute('role','tooltip');
  let cur=null;
  const moveTip=e=>{const w=tip.offsetWidth,ht=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+16;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+ht>innerHeight-8)y=e.clientY-ht-14;tip.style.left=Math.max(8,x)+'px';tip.style.top=Math.max(8,y)+'px'};
  const textOf=el=>{
    if(el.hasAttribute('title')){const t=el.getAttribute('title');el.setAttribute('data-dal-tt',t);el.removeAttribute('title');return t}
    if(el.hasAttribute('data-dal-tt'))return el.getAttribute('data-dal-tt');
    const t=el.querySelector&&el.querySelector(':scope>title');if(t){el.setAttribute('data-dal-tt',t.textContent);t.remove();return el.getAttribute('data-dal-tt')}
    return null};
  D.addEventListener('mouseover',e=>{
    const t=e.target;if(!(t instanceof Element)){return}
    if(t.closest('[data-tt]'))return; /* pages with their own hover engine */
    let el=t,txt=null;
    while(el&&el!==D.body){
      if(el.hasAttribute&&(el.hasAttribute('title')||el.hasAttribute('data-dal-tt')||(el.namespaceURI==='http://www.w3.org/2000/svg'&&el.querySelector&&el.querySelector(':scope>title')))){txt=textOf(el);break}
      el=el.parentNode}
    if(!txt||!txt.trim()){if(cur){tip.style.display='none';cur=null}return}
    if(!tip.parentNode)D.body.appendChild(tip);
    cur=el;const ls2=txt.split('\n').map(s=>s.trim()).filter(Boolean);if(ls2.length>1){tip.innerHTML='<div class="h">'+h(ls2[0])+'</div>'+ls2.slice(1).map(l=>{const k=l.indexOf(': ');return k>0?'<div class="r"><span>'+h(l.slice(0,k))+'</span><b>'+h(l.slice(k+2))+'</b></div>':'<div>'+h(l)+'</div>'}).join('')}else tip.textContent=txt;tip.style.display='block';moveTip(e)},true);
  D.addEventListener('mousemove',e=>{if(cur)moveTip(e)},true);
  D.addEventListener('mouseout',e=>{if(cur&&(!e.relatedTarget||!cur.contains(e.relatedTarget))){tip.style.display='none';cur=null}},true);
  addEventListener('scroll',()=>{if(cur){tip.style.display='none';cur=null}},true);
  D.addEventListener('mousedown',()=>{if(cur){tip.style.display='none';cur=null}},true);

  /* ---------- filter position ---------- */
  const own=()=>D.getElementById('fltPos');
  let fb=null,sw=null,host=null,scroller=null,sentinel=null,io=null;
  const topbar=()=>D.querySelector('.topbar')||D.querySelector('header.top')||D.querySelector('.top');
  const mode=()=>R.classList.contains('dal-right')?'right':R.classList.contains('dal-off')?'off':'top';
  const findScroller=el=>{let p=el.parentElement;while(p&&p!==D.body&&p!==R){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+2)return p;p=p.parentElement}return null};
  const pinnedBase=()=>{let b=0;D.querySelectorAll('.topbar,.tabs,.tabwrap,header.top,.top').forEach(e=>{if(fb&&(e.contains(fb)||fb.contains(e)))return;const s=getComputedStyle(e);if(s.display==='none')return;if(s.position==='sticky')b=Math.max(b,(parseFloat(s.top)||0)+e.offsetHeight);else if(s.position==='fixed'){const r=e.getBoundingClientRect();if(r.top<=1)b=Math.max(b,r.bottom)}});return Math.floor(b)};
  /* the frozen headline numbers strip (below) sits under the top bar too, so sticky filters go below it */
  let kband=null,kOn=false,onPinned=null,kShift=0;
  /* when sticky tab rows were moved below the strip, pinnedBase() already counts it */
  const pinned=()=>{const b=pinnedBase();return kOn&&kband&&!kShift?b+kband.offsetHeight:b};
  const place=()=>{const tb=topbar();const th=pinned();
    /* sticky top is measured inside the scrolling box: only count the top bar if it scrolls in the same box */
    const inBox=!scroller||(tb&&scroller.contains(tb));R.style.setProperty('--dalTop',(inBox?th:0)+'px');
    R.style.setProperty('--dalTopV',th+'px')};
  /* each active filter: its text and how to clear it (the same way a person would, so the page's own handlers run) */
  const fire=(el,...types)=>types.forEach(t=>el.dispatchEvent(new Event(t,{bubbles:true})));
  const activeList=()=>{if(!fb)return[];const out=[];
    fb.querySelectorAll('.ms').forEach(m=>{const picked=[...m.querySelectorAll('input[data-v]:checked')],n=picked.length;if(!n)return;
      const lab=m.dataset.label||(m.closest('.fl')&&m.closest('.fl').querySelector('label')||{}).textContent||'Filter';
      out.push({t:lab.trim()+': '+(n===1?picked[0].dataset.v:n+' picked'),rm:()=>{const all=m.querySelector('.ms-all input');
        if(all){all.checked=true;fire(all,'change')}else{picked.forEach(i=>{i.checked=false});fire(picked[picked.length-1],'change')}}})});
    fb.querySelectorAll('select').forEach(s=>{if(s.closest('.ms')||s.selectedIndex<=0)return;
      const l=(s.id&&fb.querySelector('label[for="'+s.id+'"]'))||(s.parentElement&&s.parentElement.querySelector('label,.flab'));
      out.push({t:((l&&l.textContent.trim())||'Filter')+': '+s.options[s.selectedIndex].text.trim(),rm:()=>{s.selectedIndex=0;fire(s,'input','change')}})});
    fb.querySelectorAll('input[type=date]').forEach(i=>{if(i.value&&i.defaultValue&&i.value!==i.defaultValue){const l=i.parentElement&&i.parentElement.querySelector('.date-lbl,label');
      out.push({t:((l&&l.textContent.trim())||'Date')+': '+i.value,rm:()=>{i.value=i.defaultValue;fire(i,'input','change')}})}});
    fb.querySelectorAll('input[type=text],input[type=search],input:not([type])').forEach(i=>{if(i.closest('.ms-dd'))return;if(i.value.trim())out.push({t:'Search: '+i.value.trim(),rm:()=>{i.value='';fire(i,'input','change','keyup')}})});
    return out};
  let act=[];
  const sum=()=>{if(!fb)return;let s=fb.querySelector(':scope>.dal-fsum');if(!s){s=D.createElement('div');s.className='dal-fsum';fb.insertBefore(s,fb.firstChild);
      s.addEventListener('click',e=>{const c=e.target.closest('.fc');if(c){const a=act[+c.dataset.i];if(a)a.rm();setTimeout(()=>{sum();place()},0);return}
        if(e.target.closest('.fo')){R.classList.toggle('dal-fopen');sum();place()}})}
    const a=act=activeList(),op=R.classList.contains('dal-fopen');
    s.innerHTML='<span class="fl2">Filters</span>'+(a.length?a.map((x,i)=>'<button type="button" class="fc" data-i="'+i+'" data-dal-tt="Remove this filter">'+h(x.t)+' ✕</button>').join(''):'<span class="fn">none, showing everything</span>')
      +'<button type="button" class="fo" aria-expanded="'+op+'">'+(op?'Hide filters ▴':'Change filters ▾')+'</button>';
    if(sw){const n=a.length;sw.querySelector('span').textContent='Filters'+(n?' · '+n+' on':'')}};
  /* Right mode layout: the filter bar becomes the 2nd column of its page box, spanning from where it sits to the end,
     so position:sticky keeps it in view all the way down. A bar inside a smaller box (Extract: the title block) moves up to the page box while Right is on. */
  let mark=null,hostMax='';
  const layout=()=>{if(!fb||!host)return;const on=mode()==='right'&&innerWidth>=1000;
    /* long search hints don't fit the 220px panel: show "Search…" there, the full hint stays as the hover text */
    fb.querySelectorAll('input[placeholder]:not(.ms-dd input)').forEach(i=>{if(on){if(!i.dataset.dalPh&&i.placeholder.length>20){i.dataset.dalPh=i.placeholder;i.placeholder='Search…';if(!i.title)i.title=i.dataset.dalPh}}
      else if(i.dataset.dalPh){i.placeholder=i.dataset.dalPh;delete i.dataset.dalPh}});
    if(on){
      if(fb.parentElement!==host){if(!mark){mark=D.createComment('dal filter bar');fb.parentElement.insertBefore(mark,fb)}
        let a=mark;while(a.parentNode&&a.parentNode!==host)a=a.parentNode;if(a.parentNode===host&&a.nextSibling!==fb)host.insertBefore(fb,a.nextSibling)}
      const kids=[...host.children];const i=kids.indexOf(fb);
      kids.forEach((c,k)=>c.classList.toggle('dal-rfull',k<i));
      /* span only, no start row: the grid places it after the full-width items itself, so hidden items before it (banners) don't push it down */
      host.style.setProperty('--dalRow','span '+Math.max(1,kids.length-i+1));
      if(!host.classList.contains('dal-rgrid')){const mw=parseFloat(getComputedStyle(host).maxWidth);hostMax=host.style.maxWidth;if(mw)host.style.maxWidth=(mw+240)+'px';host.classList.add('dal-rgrid')}
    }else{
      if(mark){mark.parentNode.insertBefore(fb,mark);mark.remove();mark=null}
      if(host.classList.contains('dal-rgrid')){host.classList.remove('dal-rgrid');host.style.maxWidth=hostMax;[...host.children].forEach(c=>c.classList.remove('dal-rfull'))}
    }};
  const setMode=m=>{R.classList.toggle('dal-right',m==='right');R.classList.toggle('dal-off',m==='off');R.classList.toggle('dal-top',m==='top'||(m==='right'&&innerWidth<1000));
    if(m!=='top')R.classList.remove('dal-fopen');
    if(sw)sw.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===m)));ls.set(KEY,m);layout();sum();place()};
  /* crowded top bar: drop the "Filters" word, tighten the buttons, shrink the search pill;
     if it still does not fit on one line, sit at the right end of the tab row instead of wrapping */
  const fitSwitch=(s,tb,anchor)=>{if(!s||!tb)return;const home=s.parentElement,row=D.querySelector('.tabs,.tabwrap');let busy=false,line=null;
    const H=()=>tb.getBoundingClientRect().height;
    const fit=()=>{if(busy)return;busy=true;const h0=H();if(s.parentElement!==home)home.appendChild(s);if(line)line.style.display='none';
      /* how tall the top bar is with everything compact: the full-size switch must not make it taller (e.g. push the frozen KPIs to a 2nd line) */
      s.classList.remove('inrow');s.classList.add('t1','t2');tb.classList.add('dal-tb3');const hc=H();
      s.classList.remove('t1','t2');tb.classList.remove('dal-tb3');const f=tb.firstElementChild;
      const bad=()=>{const a=s.getBoundingClientRect(),b=tb.getBoundingClientRect(),c=f.getBoundingClientRect();return a.right>Math.min(b.right,R.clientWidth)+1||Math.abs((a.top+a.bottom)/2-(c.top+c.bottom)/2)>10||b.height>hc+1};
      const off=()=>{const a=s.getBoundingClientRect();return a.right>R.clientWidth+1||a.left<0};
      if(bad())s.classList.add('t1');if(bad())s.classList.add('t2');if(bad())tb.classList.add('dal-tb3');
      if(bad()){s.classList.remove('t2');tb.classList.remove('dal-tb3');s.classList.add('inrow');
        if(row)row.appendChild(s);
        /* phone-size screens: the tab row is wider than the screen too, so give the switch its own line just above the filters */
        if((!row||off())&&anchor&&anchor.parentElement){if(!line){line=D.createElement('div');line.className='dal-fltline'}
          if(line.nextElementSibling!==anchor)anchor.parentElement.insertBefore(line,anchor);line.style.display='';line.appendChild(s)}
        /* the rest of the top bar may still not fit on one line: keep the search pill as an icon then */
        const mid=e=>{const r=e.getBoundingClientRect();return(r.top+r.bottom)/2};const fm=mid(f);
        if([...tb.children].some(c=>c.offsetParent&&(Math.abs(mid(c)-fm)>10||c.getBoundingClientRect().right>Math.min(tb.getBoundingClientRect().right,R.clientWidth)+1)))tb.classList.add('dal-tb3')}
      /* the page measures its own header for sticky offsets: tell it the height changed */
      if(Math.abs(H()-h0)>1)dispatchEvent(new Event('resize'));
      requestAnimationFrame(()=>{busy=false})};
    fit();setTimeout(fit,1500);setTimeout(fit,5000);addEventListener('resize',fit);
    /* top bar contents that load later (record counts, badges) can push it out again */
    if(window.ResizeObserver){let t=0;const ro=new ResizeObserver(()=>{clearTimeout(t);t=setTimeout(fit,150)});[...tb.children].forEach(c=>{if(c!==s)ro.observe(c)})}};
  const initFilters=()=>{
    if(own()||fb)return!!fb||!!own();
    fb=D.querySelector('.fbar,[data-dal-filters],.rail#rail,.rail#globalFilter');if(!fb)return false;
    /* the box that makes room for the right panel: the whole page body, not just the title block the bar may sit in (Extract pages) */
    /* the box that becomes 2 columns in Right mode: the bar's parent if page content follows the bar there (Extract pages keep everything inside .page-header), otherwise the page box */
    fb.classList.add('dalui-bar');host=fb.nextElementSibling?fb.parentElement:(fb.closest('.page')||fb.parentElement);if(host)host.classList.add('dal-fhost');
    scroller=findScroller(fb);
    /* a wrapper with overflow:auto that does not itself scroll stops position:sticky from working.
       Once we see which box really scrolls, clip the wrappers between it and the filter bar sideways instead. */
    let fixed=false;
    const unblock=e=>{if(fixed)return;const t=e.target,box=(t===D||t===R||t===D.body)?null:t;if(box&&!(box.contains&&box.contains(fb)))return;
      /* a wrapper that fires a scroll event but cannot scroll (.main on shell pages) is not the scroller: wait for the real one */
      if(box&&box.scrollHeight<=box.clientHeight+1)return;fixed=true;scroller=box;
      for(let p=fb.parentElement;p&&p!==D.body&&p!==R&&p!==box;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(s.overflowY+' '+s.overflowX)){p.style.overflowX='clip';p.style.overflowY='visible'}}
      place()};
    addEventListener('scroll',unblock,true);
    /* the switch goes in the group that ends furthest right in the top bar, so it sits in the same corner on every page */
    const tb=topbar();let right=null;
    if(tb){const l=tb.lastElementChild;right=(l&&l!==tb.firstElementChild&&/^(DIV|NAV)$/.test(l.tagName)&&getComputedStyle(l).display!=='none'?l:null)||tb.querySelector(':scope>.topbar-right,:scope>.tb-right')||tb}
    if(right){sw=D.createElement('div');sw.className='dal-flt';sw.id='dalFlt';sw.setAttribute('role','group');sw.setAttribute('aria-label','Where to show the filters');
      sw.innerHTML='<span>Filters</span><button type="button" data-m="top" data-dal-tt="Filters above the charts">Top</button><button type="button" data-m="right" data-dal-tt="Filters in a panel on the right">Right</button><button type="button" data-m="off" data-dal-tt="Hide the filters (the ones you picked stay applied)">Hide</button>';
      if(right===tb)tb.appendChild(sw);else{right.appendChild(sw);right.style.display=right.style.display||'flex';right.style.alignItems='center';if(!right.style.gap)right.style.gap='10px'}
      sw.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setMode(b.dataset.m)});
      fitSwitch(sw,tb,fb)}
    sentinel=D.createElement('div');sentinel.style.cssText='height:1px;margin-bottom:-1px';fb.parentElement.insertBefore(sentinel,fb);
    const watch=()=>{if(io)io.disconnect();const th=pinned();
      io=new IntersectionObserver(es=>{const e=es[0],on=!e.isIntersecting&&e.boundingClientRect.top<th+2;R.classList.toggle('dal-fz',on);if(!on)R.classList.remove('dal-fopen');sum();place()},{root:null,rootMargin:'-'+th+'px 0px 0px 0px'});io.observe(sentinel)};
    watch();onPinned=()=>{watch();place()};
    const later=()=>setTimeout(sum,0);fb.addEventListener('change',later);fb.addEventListener('click',e=>{if(!e.target.closest('.dal-fsum'))later()});fb.addEventListener('input',later);
    addEventListener('resize',()=>{setMode(mode());watch()});
    /* pages add sections (tabs, tables) after data loads: keep the panel spanning all of them */
    let lt=0;new MutationObserver(()=>{if(mode()!=='right')return;clearTimeout(lt);lt=setTimeout(layout,60)}).observe(host,{childList:true});
    setMode(ls.get(KEY)||'top');return true};

  /* ---------- frozen headline numbers (like Raw Inspection) ----------
     When the page's KPI cards scroll out of view, their numbers show in a slim navy strip under the top bar.
     Card patterns: .kcard (shipments, QC, funnels; labor uses .k-val/.k-lbl), .ws-item (citrus by category), .kpi (inventory), .hstat (cooling room). */
  const KP=[['.kcard','.kcard-val','.kcard-label'],['.kcard','.k-val','.k-lbl'],['.ws-item','.ws-val','.ws-label'],['.kpi','.kpi-val','.kpi-lbl'],['.hstat','.v','.l']];
  const kCards=()=>{for(const [c,v,l] of KP){const els=[...D.querySelectorAll(c)].filter(e=>e.offsetParent&&!e.closest('.dal-kband')&&e.querySelector(v)&&e.querySelector(l));
      if(els.length>=2)return els.map(e=>({e,v:e.querySelector(v),l:e.querySelector(l)}))}return[]};
  const txt=e=>(e.innerText||e.textContent||'').replace(/\s+/g,' ').trim();
  let kHtml='',kTick=0;
  /* the strip sits right under the top bar; sticky tab rows slide down below it while it shows */
  const topOnly=()=>{let b=0;D.querySelectorAll('.topbar,header.top,.top').forEach(e=>{if(fb&&(e.contains(fb)||fb.contains(e)))return;const s=getComputedStyle(e);if(s.display==='none')return;if(s.position==='sticky')b=Math.max(b,(parseFloat(s.top)||0)+e.offsetHeight);else if(s.position==='fixed'){const r=e.getBoundingClientRect();if(r.top<=1)b=Math.max(b,r.bottom)}});return Math.floor(b)};
  const shiftTabs=by=>{if(by===kShift)return;let n=0;D.querySelectorAll('.tabs,.tabwrap').forEach(e=>{if(fb&&(e.contains(fb)||fb.contains(e)))return;
      if(e.dataset.dalTop==null){if(getComputedStyle(e).position!=='sticky')return;e.dataset.dalTop=e.style.top||'';e.dataset.dalTop0=parseFloat(getComputedStyle(e).top)||0}
      e.style.top=by?(+e.dataset.dalTop0+by)+'px':e.dataset.dalTop;n++});kShift=n?by:0};
  const kUpdate=()=>{if(own())return;const tb=topbar();const list=kCards();
    /* show as soon as the first row of numbers has gone under the top bar (not the whole card grid:
       on wide screens short pages could never scroll that far, so the strip never came) */
    const top0=pinnedBase()-kShift;
    const show=!!list[0]&&list[0].v.getBoundingClientRect().bottom<top0+4;
    if(show){if(!kband){kband=D.createElement('div');kband.className='dal-kband';kband.setAttribute('aria-hidden','true');D.body.appendChild(kband)}
      const n=innerWidth<600?4:6;const html=list.slice(0,n).map(k=>'<div><b>'+h(txt(k.v))+'</b><span>'+h(txt(k.l))+'</span></div>').join('');
      if(html!==kHtml){kband.innerHTML=html;kHtml=html}
      const r=tb?tb.getBoundingClientRect():{left:0,width:R.clientWidth};kband.style.top=topOnly()+'px';kband.style.left=Math.max(0,r.left)+'px';kband.style.width=Math.min(r.width,R.clientWidth)+'px';
      /* match a dark top bar's colour; light or see-through bars keep the navy */
      if(tb){const m=(getComputedStyle(tb).backgroundColor.match(/[\d.]+/g)||[]).map(Number);if(m.length>=3&&(m[3]==null||m[3]>.9)&&(.299*m[0]+.587*m[1]+.114*m[2])<90)kband.style.background='rgb('+m[0]+','+m[1]+','+m[2]+')'}}
    if(show!==kOn){kOn=show;R.classList.toggle('dal-kon',show);shiftTabs(show&&kband?kband.offsetHeight:0);if(onPinned)onPinned();else place()}
    else if(show&&kband&&kShift&&kShift!==kband.offsetHeight)shiftTabs(kband.offsetHeight)};
  const kLater=()=>{if(kTick)return;kTick=requestAnimationFrame(()=>{kTick=0;kUpdate()})};
  addEventListener('scroll',kLater,true);addEventListener('resize',kLater);D.addEventListener('click',()=>setTimeout(kLater,300));

  /* ---------- what's new tour ---------- */
  const tour=()=>{
    if(ls.get(NEWKEY))return;const swEl=own()||sw;if(!swEl)return;
    const badge=D.createElement('span');badge.className='dal-new';badge.textContent='NEW';swEl.style.position='relative';swEl.appendChild(badge);
    const fbar=own()?D.querySelector('.bar'):fb;
    const chart=D.querySelector('[data-dal-tt]:not(.dal-flt *), canvas, [data-tt], .panel svg, .card svg, .grid svg');
    const steps=[
      {el:swEl,t:'Choose where filters sit',p:'Top keeps them above the charts, Right puts them in a side panel, Hide tucks them away. The filters you picked stay applied, and every dashboard remembers your choice.'},
      {el:fbar,t:'Filters fold when you scroll',p:'Scroll down and the filter bar shrinks to one line showing only what you picked. Click “Change filters” to open them again.'},
      {el:chart,t:'Point at anything for details',p:'Hover over a chart, bar, dot or row to see its numbers in a hover box.'}
    ].filter(s=>s.el);
    if(!steps.length)return;
    let i=0;const box=D.createElement('div');box.className='dal-tour';box.setAttribute('role','dialog');box.setAttribute('aria-label','What is new');D.body.appendChild(box);
    let hl=null;
    const done=()=>{ls.set(NEWKEY,'1');box.remove();badge.remove();if(hl)hl.classList.remove('dal-hl');removeEventListener('resize',show);removeEventListener('scroll',pos,true)};
    function pos(){const s=steps[i];if(!s)return;const r=s.el.getBoundingClientRect(),w=box.offsetWidth,ht=box.offsetHeight;
      let x=Math.min(Math.max(12,r.left+r.width/2-w/2),innerWidth-w-12),y=r.bottom+12,up=false;
      if(y+ht>innerHeight-12&&r.top-ht-12>12){y=r.top-ht-12;up=true}if(y+ht>innerHeight-12)y=Math.max(12,innerHeight-ht-12);
      box.classList.toggle('up',up);box.style.left=x+'px';box.style.top=y+'px';box.style.setProperty('--ax',Math.min(w-20,Math.max(14,r.left+r.width/2-x-6))+'px')}
    function show(){const s=steps[i];if(hl)hl.classList.remove('dal-hl');hl=s.el;if(i>0)hl.classList.add('dal-hl');
      const r=s.el.getBoundingClientRect();if(i>0&&(r.top<60||r.bottom>innerHeight))s.el.scrollIntoView({block:'center',behavior:'smooth'});
      box.innerHTML='<div class="tg">New · '+(i+1)+' of '+steps.length+'</div><h4>'+h(s.t)+'</h4><p>'+h(s.p)+'</p><div class="ft"><div class="dots">'+steps.map((_,k)=>'<i class="'+(k===i?'on':'')+'"></i>').join('')+'</div><button type="button" class="sk">Skip</button><button type="button" class="nx">'+(i===steps.length-1?'Got it':'Next')+'</button></div>';
      pos();setTimeout(pos,420);box.querySelector('.nx').focus({preventScroll:true})}
    box.addEventListener('click',e=>{if(e.target.closest('.sk'))done();else if(e.target.closest('.nx')){if(i<steps.length-1){i++;show()}else done()}});
    box.addEventListener('keydown',e=>{if(e.key==='Escape')done()});
    addEventListener('resize',show);addEventListener('scroll',pos,true);
    setTimeout(show,1500)};

  /* ---------- start: filter bars on some pages are built after data loads ---------- */
  /* an open dropdown list that would run off the right edge (phones, filters near the edge) shifts left to fit */
  D.addEventListener('click',()=>setTimeout(()=>{D.querySelectorAll('.ms-dd').forEach(d=>{
    if(d.dataset.dalShift){d.style.left='';d.style.right='';delete d.dataset.dalShift}
    if(getComputedStyle(d).display==='none'||getComputedStyle(d).position==='static')return;
    const r=d.getBoundingClientRect(),W=R.clientWidth;if(r.right<=W-8)return;
    d.dataset.dalShift='1';d.style.right='auto';d.style.left=(parseFloat(getComputedStyle(d).left)||0)-(r.right-(W-8))+'px';
    const r2=d.getBoundingClientRect();if(r2.left<8)d.style.left=(parseFloat(d.style.left)+(8-r2.left))+'px'})},0),true); /* capture: dropdown buttons stop the click from bubbling */
  const start=()=>{
    if(own()){R.classList.add('dal-own');fitSwitch(own(),topbar(),D.querySelector('.bar'));tour();return}
    if(initFilters()){tour();return}
    const mo=new MutationObserver(()=>{if(initFilters()){mo.disconnect();tour()}});mo.observe(D.body,{childList:true,subtree:true});
    setTimeout(()=>mo.disconnect(),20000)};
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',start);else start();
  window.DalUI={setMode,resetTour:()=>ls.set(NEWKEY,'')};
})();
