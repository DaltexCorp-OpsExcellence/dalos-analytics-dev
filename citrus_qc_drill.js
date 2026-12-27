/* citrus_qc_drill.js — drill-through pop-up of the Citrus Client QC dashboard (same pattern as Raw Inspection and Labor Budget).
   Every level is a frame on STACK: a list of containers (own filters + a breakdown that goes one level deeper), one container, or one sample.
   Back pops a frame. The pop-up never changes the page filters by itself; a frame can offer one button that does. Needs citrus_qc_data.js. */
(function(){
  const {SECTIONS,cavg,num,norm,grade,GRADES}=CitrusQC;
  const DEF=[];SECTIONS.forEach(s=>s.defs.forEach(d=>DEF.push({k:d[0],n:d[1],sv:d[2],full:d[3],sec:s})));
  const SEV={critical:['Critical','#dc2626'],major:['Major','#d97706'],minor:['Minor','#142850']};
  const esc=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const pc=v=>v.toFixed(2)+'%';
  const dl=d=>d?new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
  const week=d=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10)};
  const con=r=>norm(r.container_number)||norm(r.qc_report_number)||norm(r.report_id);
  const cn=rs=>new Set(rs.map(con)).size;
  const uniq=rs=>{const s=new Set();return rs.filter(r=>!s.has(r.sample_uid)&&s.add(r.sample_uid))};
  const plot=r=>norm(r.sample_plot)?(norm(r.sample_farm)+' '+norm(r.sample_plot)).trim():'';
  const group=(rs,f)=>{const m=new Map();rs.forEach(r=>{const k=f(r);if(k)(m.get(k)||m.set(k,[]).get(k)).push(r)});return m};
  /* metric: grand_total, sev_*, a section total or one defect */
  const mName=m=>{if(m==='grand_total')return 'Total defects';if(m.startsWith('sev_'))return SEV[m.slice(4)][0]+' defects';const s=SECTIONS.find(x=>x.total===m);return s?s.label:DEF.find(d=>d.k===m).n};
  const mDefs=m=>m==='grand_total'?DEF:m.startsWith('sev_')?DEF.filter(d=>d.sv===m.slice(4)):SECTIONS.some(s=>s.total===m)?DEF.filter(d=>d.sec.total===m):DEF.filter(d=>d.k===m);
  const same=v=>v,DIM={
    category:['Category',r=>norm(r.category),same,'Categories'],sample_variety:['Variety',r=>norm(r.sample_variety),same,'Varieties'],sample_farm:['Farm',r=>norm(r.sample_farm),same,'Farms'],plot:['Plot',plot,same,'Plots'],
    packhouse:['Packhouse',r=>norm(r.packhouse),same,'Packhouses'],client:['Client',r=>norm(r.client),same,'Clients'],sub_client:['Sub client',r=>norm(r.sub_client),same,'Sub clients'],country:['Country',r=>norm(r.country),same,'Countries'],
    week:['Week',r=>r.created_date?week(r.created_date):'',k=>'Week of '+dl(k),'Weeks'],mix_single:['Mix or single',r=>norm(r.mix_single),same,'Mix or single'],score:['Score',r=>grade(r.sample_score),k=>GRADES[k][0],'Scores']};
  const FK=['category','sample_variety','sample_farm','plot','packhouse','client','sub_client','country','mix_single','week','score'];
  const css=`
.qd-ov{position:fixed;inset:0;z-index:9000;background:rgba(14,31,61,.5);display:none;place-items:center;padding:16px}.qd-ov.open{display:grid}
.qd{background:#fff;border-radius:12px;box-shadow:0 20px 60px rgba(14,31,61,.35);width:100%;max-width:1040px;max-height:90vh;overflow:auto;overscroll-behavior:contain;padding:22px 24px;color:#0e1f3d;font:13.5px/1.5 'Plus Jakarta Sans',system-ui,sans-serif}
.qd *{box-sizing:border-box}.qd button,.qd select{font-family:inherit}
.qd-h{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:14px}.qd-h h3{margin:2px 0;font-size:20px;font-weight:800;color:#142850;letter-spacing:-.3px}
.qd-k{font-size:12px;font-weight:600;color:#4a5778}.qd-s{font-size:12.5px;color:#4a5778}
.qd-bk{font-weight:600;font-size:12.5px;color:#c2410c;background:none;border:0;padding:0;margin-bottom:6px;cursor:pointer}.qd-bk:hover{text-decoration:underline}
.qd-x{font-size:16px;color:#4a5778;background:#f4f6fb;border:1px solid #e2e6f0;border-radius:50%;width:34px;height:34px;cursor:pointer;flex:none}.qd-x:hover{color:#fff;background:#142850}
.qd-f{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;margin:0 0 14px;padding:0 0 14px;border-bottom:1px solid #e2e6f0}.qd-f label{display:flex;flex-direction:column;gap:3px;font-size:11.5px;font-weight:600;color:#4a5778}
.qd select{font-size:12px;font-weight:600;color:#142850;background:#f4f6fb;border:1px solid #e2e6f0;border-radius:20px;padding:6px 10px;cursor:pointer;max-width:190px}.qd select.on{border-color:#DC6428;background:#fff7ed}
.qd-b{font-size:12.5px;font-weight:600;color:#142850;background:#fff;border:1px solid #cdd3e3;border-radius:8px;padding:7px 13px;cursor:pointer}.qd-b:hover{border-color:#142850}.qd-b.lk{border:0;color:#c2410c;padding:6px 2px}
.qd :focus-visible{outline:2px solid #DC6428;outline-offset:2px}
.qd-t{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}.qd-t div{background:#f4f6fb;border-radius:8px;padding:10px 12px}.qd-t b{display:block;font:600 18px/1.3 'IBM Plex Mono',monospace;color:#142850}.qd-t span{font-size:12px;color:#4a5778}
.qd-c{border:1px solid #e2e6f0;border-radius:12px;padding:14px 16px;margin-bottom:14px}.qd-c h4{margin:0;font-size:14.5px;font-weight:700;color:#142850}.qd-c .top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:8px}
.qd-w{overflow:auto;max-height:46vh}.qd table{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}
.qd th{font-family:'Plus Jakarta Sans',system-ui,sans-serif;position:sticky;top:0;background:#fff;text-align:left;font-size:11.5px;font-weight:600;color:#4a5778;padding:6px 8px;border-bottom:1px solid #e2e6f0;white-space:nowrap;z-index:1}
.qd td{text-align:left;font-family:'Plus Jakarta Sans',system-ui,sans-serif;padding:7px 8px;border-bottom:1px solid #f0f2f7;white-space:nowrap}.qd th.n{text-align:right;font-family:inherit}.qd td.n,.qd span.n{text-align:right;font-family:'IBM Plex Mono',monospace;font-variant-numeric:tabular-nums}.qd tr:last-child td{border-bottom:0}
.qd tr.go{cursor:pointer}.qd tr.go:hover td{background:#fff7ed}
.qd-bar{display:inline-block;width:90px;height:8px;margin-left:10px;vertical-align:middle;text-align:left}.qd-bar i{display:block;height:100%;border-radius:0 4px 4px 0;background:#142850}
.qd-d{width:9px;height:9px;border-radius:50%;display:inline-block;margin-right:7px;flex:none}
.qd-r{display:grid;grid-template-columns:190px minmax(0,1fr) 62px;gap:10px;align-items:center;width:100%;background:none;border:0;border-radius:6px;padding:5px 6px;text-align:left;font-size:13px;color:#0e1f3d;cursor:pointer}.qd-r:hover{background:#fff7ed}.qd-r i.b{display:block;height:12px;border-radius:0 4px 4px 0}.qd-r .n{font-weight:600}
.qd-a{display:flex;gap:8px;flex-wrap:wrap}.qd-e{text-align:center;color:#4a5778;padding:30px 0}
@media(max-width:640px){.qd{padding:16px}.qd-t{grid-template-columns:repeat(2,minmax(0,1fr))}.qd-r{grid-template-columns:130px minmax(0,1fr) 56px}.qd-f label{flex:1 1 40%}.qd select{max-width:none}}`;
  let ov,box,STACK=[],last=null,ALL=()=>[],LINKS=true; // LINKS=false: no buttons at the bottom of the pop-up
  function init(){if(ov)return;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
    ov=document.createElement('div');ov.className='qd-ov';ov.innerHTML='<div class="qd" role="dialog" aria-modal="true" aria-labelledby="qdT"></div>';document.body.appendChild(ov);box=ov.firstChild;
    ov.addEventListener('click',e=>{e.stopPropagation();if(e.target===ov)close()});box.addEventListener('click',click);
    box.addEventListener('change',e=>{const f=STACK[STACK.length-1],a=e.target.dataset.a;if(a==='by')f.by=e.target.value;else if(a==='f')f.f[e.target.dataset.k]=e.target.value;render(e.target.dataset.k||'by')});
    document.addEventListener('keydown',e=>{if(!ov.classList.contains('open'))return;if(e.key==='Escape'){e.stopPropagation();close();return}
      if(e.key==='Enter'&&e.target.matches('.qd tr.go')){e.target.click();return}
      if(e.key==='Tab'){const x=[...box.querySelectorAll('button,select,[tabindex="0"]')];if(!x.length)return;const a=x[0],z=x[x.length-1];if(e.shiftKey&&document.activeElement===a){z.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===z){a.focus();e.preventDefault()}}})}
  function close(){ov.classList.remove('open');STACK=[];if(last&&last.isConnected&&last.focus)last.focus()}
  function push(f,deeper){init();if(!deeper)STACK=[];if(!ov.classList.contains('open')){last=document.activeElement;ov.classList.add('open')}STACK.push(f);render()}
  /* rows = the samples behind what was clicked; o: {m metric, by first breakdown, note, page:{label,fn}} */
  function open(kicker,title,rows,o,deeper){o=o||{};push({kicker,title,rows,m:o.m||'grand_total',by:o.by||'',note:o.note||'',page:o.page,f:{}},deeper)}
  /* containers where the defect(s) of metric m were found, every sample of them kept so the averages stay true */
  function withM(rows,m){const s=new Set(rows.filter(r=>num(r[m])>0).map(con));return rows.filter(r=>s.has(con(r)))}
  function openMetric(m,rows,o,deeper){const x=m==='grand_total'?rows:withM(rows,m),a=cn(x),b=cn(rows);open((o&&o.kicker)||'Defect',mName(m)+((o&&o.at)?' · '+o.at:''),x,Object.assign({m,by:mDefs(m).length>1?'def':'category',note:m==='grand_total'?'':'Found in '+a+' of '+b+' containers. Averages here are over the containers that have it.'},o),deeper)}
  const container=(k,deeper)=>push({con:k},deeper),sample=(u,deeper)=>push({uid:u},deeper);

  const hit=(f,r,skip)=>FK.every(k=>k===skip||!f.f[k]||DIM[k][1](r)===f.f[k]);
  const head=(k,t,s)=>'<div class="qd-h"><div>'+(STACK.length>1?'<button type="button" class="qd-bk" data-a="back">← Back</button>':'')+'<div class="qd-k">'+esc(k)+'</div><h3 id="qdT">'+esc(t)+'</h3>'+(s?'<div class="qd-s">'+esc(s)+'</div>':'')+'</div><button type="button" class="qd-x" data-a="close" aria-label="Close">✕</button></div>';
  const tile=(b,s)=>'<div><b>'+b+'</b><span>'+esc(s)+'</span></div>';
  const tag=g=>'<i class="qd-d" style="background:'+GRADES[g][1]+'"></i>'+GRADES[g][0];
  const worst=rs=>Object.keys(GRADES).find(g=>rs.some(r=>grade(r.sample_score)===g));
  const flagged=rs=>{const u=uniq(rs).filter(r=>grade(r.sample_score)!=='none');return u.length?Math.round(u.filter(r=>['red','amber'].includes(grade(r.sample_score))).length/u.length*100)+'%':'–'};
  const few=a=>{a=[...new Set(a.filter(Boolean))];return a.length>2?a.slice(0,2).join(', ')+' +'+(a.length-2):a.join(', ')||'–'};
  const mainDef=rs=>{const t=DEF.map(d=>[d,cavg(rs,d.k)]).sort((a,b)=>b[1]-a[1])[0];return t[1]>0?t[0].n+' '+pc(t[1]):'–'};

  function render(focus){const f=STACK[STACK.length-1];if(f.con!==undefined)drawContainer(f);else if(f.uid!==undefined)drawSample(f);else drawList(f);
    if(focus){const e=box.querySelector('[data-k="'+focus+'"]')||box.querySelector('[data-a="'+focus+'"]');if(e)e.focus()}else{box.scrollTop=0;box.querySelector('[data-a=close]').focus()}}
  function drawList(f){
    const opts={};FK.forEach(k=>{if(f.f[k]&&!f.rows.some(r=>DIM[k][1](r)===f.f[k]))f.f[k]=''});
    const bar=FK.map(k=>{if(new Set(f.rows.map(DIM[k][1]).filter(Boolean)).size<2)return '';opts[k]=[...new Set(f.rows.filter(r=>hit(f,r,k)).map(DIM[k][1]).filter(Boolean))].sort();
      return '<label>'+DIM[k][0]+'<select data-a="f" data-k="'+k+'"'+(f.f[k]?' class="on"':'')+'><option value="">All</option>'+opts[k].map(v=>'<option value="'+esc(v)+'"'+(v===f.f[k]?' selected':'')+'>'+esc(DIM[k][2](v))+'</option>').join('')+'</select></label>'}).join('');
    const on=FK.some(k=>f.f[k]),L=f.rows.filter(r=>hit(f,r)),v=cavg(L,f.m),defs=mDefs(f.m);
    let h=head(f.kicker,f.title,f.note)+(bar?'<div class="qd-f">'+bar+(on?'<button type="button" class="qd-b lk" data-a="clear">Clear these filters</button>':'')+'</div>':'');
    if(!L.length){box.innerHTML=h+'<p class="qd-e">'+(f.rows.length?'No containers match these filters. Change one above.':'None of these containers has it.')+'</p>';return}
    h+='<div class="qd-t">'+tile(cn(L),cn(L)===1?'Container':'Containers')+tile(uniq(L).length,uniq(L).length===1?'Sample':'Samples')+tile(pc(v),mName(f.m)+', avg per container')+tile(flagged(L),'Samples scored amber or red')+'</div>';
    const dims=(defs.length>1&&v>0?['def']:[]).concat(FK.filter(k=>new Set(L.map(DIM[k][1]).filter(Boolean)).size>1));
    const by=dims.includes(f.by)?f.by:dims[0];f.bk=[];
    if(by){f.cur=by;
      if(by==='def')f.bk=defs.map(d=>({d,t:d.n,x:withM(L,d.k),v:cavg(L,d.k)})).filter(o=>o.v>0).sort((a,b)=>b.v-a.v);
      else{f.bk=[...group(L,DIM[by][1])].map(([k,x])=>({k,t:DIM[by][2](k),x,v:cavg(x,f.m)}));f.bk.sort(by==='week'?(a,b)=>a.k<b.k?-1:1:(a,b)=>b.v-a.v)}
      const mx=Math.max(.0001,...f.bk.map(o=>o.v));
      h+='<div class="qd-c"><div class="top"><div><h4>Breakdown</h4><div class="qd-s">'+(by==='def'?'Average % of each defect over these containers':esc(mName(f.m))+' by '+DIM[by][0].toLowerCase())+'. Click a row to go one level deeper.</div></div><select data-a="by" aria-label="Breakdown by">'+dims.map(k=>'<option value="'+k+'"'+(k===by?' selected':'')+'>By '+(k==='def'?'defect':DIM[k][0].toLowerCase())+'</option>').join('')+'</select></div>'+
        '<div class="qd-w"><table><thead><tr><th>'+(by==='def'?'Defect':DIM[by][0])+'</th><th class="n">'+(by==='def'?'Containers with it':'Containers')+'</th><th class="n">Average</th><th></th><th class="n">Amber or red</th></tr></thead><tbody>'+
        f.bk.map((o,i)=>'<tr class="go" tabindex="0" data-a="bk" data-i="'+i+'"><td>'+(o.d?'<i class="qd-d" style="background:'+SEV[o.d.sv][1]+'" title="'+SEV[o.d.sv][0]+'"></i>':by==='score'?'<i class="qd-d" style="background:'+GRADES[o.k][1]+'"></i>':'')+'<b>'+esc(o.t)+'</b></td><td class="n">'+cn(o.x)+'</td><td class="n">'+pc(o.v)+'</td><td><span class="qd-bar" style="margin-left:0"><i style="width:'+(o.v/mx*100).toFixed(1)+'%'+(o.d?';background:'+SEV[o.d.sv][1]:'')+'"></i></span></td><td class="n">'+flagged(o.x)+'</td></tr>').join('')+'</tbody></table></div></div>'}
    const C=[...group(L,con)].map(([k,x])=>({k,x,v:cavg(x,f.m)})).sort((a,b)=>b.v-a.v);
    h+='<div class="qd-c"><div class="top"><div><h4>Containers</h4><div class="qd-s">Highest '+esc(mName(f.m).toLowerCase())+' first. Click one to see its defects and samples.</div></div></div><div class="qd-w"><table><thead><tr><th>Container</th><th>Report date</th><th>Client</th><th>Category</th><th>Variety</th><th>Farm</th><th>Worst score</th><th class="n">'+esc(mName(f.m))+'</th>'+(f.m==='grand_total'?'':'<th class="n">Total defects</th>')+'<th>Main defect</th></tr></thead><tbody>'+
      C.map(c=>'<tr class="go" tabindex="0" data-a="con" data-v="'+esc(c.k)+'"><td class="n" style="text-align:left;font-weight:600">'+esc(c.k)+'</td><td>'+dl(c.x[0].created_date)+'</td><td>'+esc(c.x[0].client||'–')+'</td><td>'+esc(few(c.x.map(r=>r.category)))+'</td><td>'+esc(few(c.x.map(r=>r.sample_variety)))+'</td><td>'+esc(few(c.x.map(r=>r.sample_farm)))+'</td><td>'+tag(worst(c.x))+'</td><td class="n" style="font-weight:600">'+pc(c.v)+'</td>'+(f.m==='grand_total'?'':'<td class="n">'+pc(cavg(c.x,'grand_total'))+'</td>')+'<td>'+esc(mainDef(c.x))+'</td></tr>').join('')+'</tbody></table></div></div>';
    if(LINKS&&f.page)h+='<div class="qd-a"><button type="button" class="qd-b" data-a="page">'+esc(f.page.label)+'</button></div>';
    box.innerHTML=h}
  const bars=rs=>{const a=DEF.map(d=>({d,v:cavg(rs,d.k)})).filter(x=>x.v>0).sort((x,y)=>y.v-x.v),mx=a.length?a[0].v:1;
    return a.map(x=>'<button type="button" class="qd-r" data-a="def" data-v="'+x.d.k+'" title="'+esc(x.d.full+' · '+SEV[x.d.sv][0])+'"><span><i class="qd-d" style="background:'+SEV[x.d.sv][1]+'"></i>'+esc(x.d.n)+'</span><span><i class="b" style="width:'+(x.v/mx*100).toFixed(1)+'%;background:'+SEV[x.d.sv][1]+'"></i></span><span class="n">'+pc(x.v)+'</span></button>').join('')||'<p class="qd-e">No defects recorded</p>'};
  const legend='<div class="qd-s" style="display:flex;gap:14px">'+Object.keys(SEV).map(k=>'<span><i class="qd-d" style="background:'+SEV[k][1]+'"></i>'+SEV[k][0]+'</span>').join('')+'</div>';
  const all=(k,v,t)=>LINKS&&v?'<button type="button" class="qd-b" data-a="all" data-k="'+k+'" data-v="'+esc(v)+'">All containers '+t+' '+esc(v)+'</button>':'';
  function drawContainer(f){const rs=ALL().filter(r=>con(r)===f.con),a=rs[0];
    box.innerHTML=head('Container · '+[a.client,a.country].filter(Boolean).join(' · '),f.con,['Report '+(a.qc_report_number||'–')+', '+dl(a.created_date),a.load_date?'loaded '+dl(a.load_date):'',a.packhouse,few(rs.map(r=>r.sample_variety))].filter(Boolean).join(' · '))+
      '<div class="qd-t">'+tile(uniq(rs).length,uniq(rs).length===1?'Sample':'Samples')+tile(pc(cavg(rs,'grand_total')),'Total defects, avg per sample')+tile(pc(cavg(rs,'sev_critical')),'Critical defects')+tile('<span style="font:600 14px inherit;color:#142850">'+tag(worst(rs))+'</span>','Worst score')+'</div>'+
      '<div class="qd-c"><div class="top"><div><h4>Defects in this container</h4><div class="qd-s">Click a defect to see every container that has it.</div></div>'+legend+'</div>'+bars(rs)+'</div>'+
      '<div class="qd-c"><div class="top"><div><h4>Samples</h4><div class="qd-s">Click a sample for its own defects.</div></div></div><div class="qd-w"><table><thead><tr><th>Sample</th><th>Category</th><th>Variety</th><th>Farm</th><th>Plot</th><th>Score</th><th class="n">Total defects</th><th class="n">Critical</th><th>Main defect</th></tr></thead><tbody>'+
      rs.slice().sort((x,y)=>x.sample_number-y.sample_number||(x.mix_side||1)-(y.mix_side||1)).map(r=>'<tr class="go" tabindex="0" data-a="smp" data-v="'+esc(r.sample_uid)+'"><td class="n" style="text-align:left">'+esc(r.sample_number)+(r.is_mix?' <span class="qd-s">mixed</span>':'')+'</td><td>'+esc(r.category)+'</td><td>'+esc(r.sample_variety)+'</td><td>'+esc(r.sample_farm||'–')+'</td><td>'+esc(r.sample_plot||'–')+'</td><td>'+tag(grade(r.sample_score))+'</td><td class="n" style="font-weight:600">'+pc(r.grand_total)+'</td><td class="n">'+pc(r.sev_critical)+'</td><td>'+esc(mainDef([r]))+'</td></tr>').join('')+'</tbody></table></div></div>'+
      '<div class="qd-a">'+all('client',norm(a.client),'for')+all('packhouse',norm(a.packhouse),'from')+'</div>'}
  function drawSample(f){const rs=ALL().filter(r=>r.sample_uid===f.uid),a=rs[0];
    box.innerHTML=head('Sample in container '+con(a),'Sample '+a.sample_number,rs.map(r=>[r.sample_variety,r.sample_farm,r.sample_plot].filter(Boolean).join(' · ')).join('  +  '))+
      '<div class="qd-t">'+tile(pc(a.grand_total),'Total defects')+tile(pc(a.sev_critical),'Critical defects')+tile(DEF.filter(d=>num(a[d.k])>0).length,'Kinds of defect found')+tile('<span style="font:600 14px inherit;color:#142850">'+tag(grade(a.sample_score))+'</span>',norm(a.sample_score)?'Client score: '+a.sample_score:'Client score')+'</div>'+
      '<div class="qd-c"><div class="top"><div><h4>Defects in this sample</h4><div class="qd-s">Click a defect to see every container that has it.</div></div>'+legend+'</div>'+bars([a])+'</div><div class="qd-a">'+
      rs.map(r=>all('plot',plot(r),'from plot')+all('sample_farm',norm(r.sample_farm),'from')).join('')+'</div>'}
  function click(e){const t=e.target.closest('[data-a]');if(!t||t.tagName==='SELECT')return;const a=t.dataset.a,v=t.dataset.v,f=STACK[STACK.length-1];
    if(a==='close')close();
    else if(a==='back'){STACK.pop();render()}
    else if(a==='clear'){f.f={};render()}
    else if(a==='page'){const fn=f.page.fn;close();fn()}
    else if(a==='con')container(v,true);
    else if(a==='smp')sample(v,true);
    else if(a==='def')openMetric(v,ALL(),{kicker:'Defect · all containers'},true);
    else if(a==='all')open(DIM[t.dataset.k][0]+' · all containers',v,ALL().filter(r=>DIM[t.dataset.k][1](r)===v),{},true);
    else if(a==='bk'){const o=f.bk[+t.dataset.i],trail=f.title;
      if(o.d)openMetric(o.d.k,f.rows.filter(r=>hit(f,r)),{kicker:trail+' › Defect'},true);
      else open(trail+' › '+DIM[f.cur][0],o.t,o.x,{m:f.m,note:f.note&&f.m!=='grand_total'?'Within the containers where '+mName(f.m).toLowerCase()+' was found.':'',by:mDefs(f.m).length>1?'def':''},true)}}
  window.QCDrill={open,openMetric,container,withM,mName,week,use:(fn,o)=>{ALL=fn;LINKS=!(o&&o.links===false)}};
})();
