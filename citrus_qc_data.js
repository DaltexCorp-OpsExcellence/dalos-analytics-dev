/* citrus_qc_data.js — data layer of the Citrus Client QC dashboard: defect catalogue, fruit categories, loading, averages.
   Rates are container-level, like the other QC dashboards: samples are averaged inside each container, then containers are averaged. */
(function(){
  const SB='https://sfyjvgjwvtwkrnqrvqyc.supabase.co';
  const AK='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmeWp2Z2p3dnR3a3JucXJ2cXljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4NzIxNjYsImV4cCI6MjA5MDQ0ODE2Nn0.FjA75XZsp0Kx5Xam_rrnYoAHX4JHKey6vEFCH_zlMuQ';
  /* cqc_defects for citrus: [column in cqc_samples_export_citrus, short name, severity, full name in the app] */
  const SECTIONS=[
    {key:'rot',total:'rot_total',label:'Rot & Decay',color:'#dc2626',defs:[
      ['major_rot','Major rot / mould','critical','Major Rot / Mould / Decay'],['storage_mould','Storage mould','major','Storage Mould']]},
    {key:'external',total:'external_total',label:'External',color:'#142850',defs:[
      ['blemish_scarring','Blemish / scarring','minor','Blemish / Scarring / Mech Damage / Sunburn'],['bruising_oil','Bruising / oil','major','Bruising / Oil / Rind Breakdown'],
      ['coloration','Poor colour','minor','Poor External Coloration'],['splitting','Splitting / creasing','major','Splitting / Creasing']]},
    {key:'internal',total:'internal_total',label:'Internal',color:'#6d28d9',defs:[
      ['softness','Softness / puffiness','major','Softness / Puffiness / Over Maturity'],['granulation','Granulation / dryness','major','Granulation / Internal Dryness'],['internal_disc','Internal discoloration','major','Internal Discoloration']]},
    {key:'foreign',total:'foreign_total',label:'Foreign & Pests',color:'#d97706',defs:[
      ['foreign_pests','Foreign bodies / pests','critical','Foreign Bodies / Soil / Pests']]},
    {key:'pack',total:'pack_total',label:'Pack & Weight',color:'#2563eb',defs:[
      ['stalk','Stalk / stem','minor','Stalk / Stem Issues'],['sizing','Over / under size','minor','Over / Under Size'],['injuries','Injuries','major','Injuries'],['underweight','Underweight cartons','minor','Underweight Cartons']]}
  ];
  const CATS=['Navel','Valencia','White Orange','Blood Orange','Soft Citrus','Lemon','Grape Fruit'];
  const NOCAT='No category';
  const num=v=>{const n=parseFloat(v);return isNaN(n)?0:n};
  const norm=v=>v==null?'':String(v).trim();
  const words=s=>norm(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const PH={kz:'Kafr El Zayat',stn_kafr_elzayat:'Kafr El Zayat',abdelwahab:'Abdelwahab'};
  const packhouse=v=>{const n=norm(v).replace(/\s*packhouse$/i,'');return PH[n.toLowerCase()]||n};   // "KZ" and "KZ Packhouse" are the same place

  async function getAll(q){
    let out=[];
    for(;;){
      const r=await fetch(SB+'/rest/v1/'+q,{headers:{apikey:AK,Authorization:'Bearer '+AK,'Range-Unit':'items',Range:out.length+'-'+(out.length+999)}});
      if(!r.ok&&r.status!==206)throw new Error('HTTP '+r.status);
      const a=await r.json();out=out.concat(a);if(a.length<1000)return out;
    }
  }
  /* variety -> fruit category. Old spellings ("Eureka Lemon", "Nova Mandarin") are matched by their words. */
  function categoryOf(vars,cats){
    const cn={};cats.forEach(c=>cn[c.id]=c.name);
    const exact={},sorted={},act=[];
    vars.forEach(v=>{const c=cn[v.category_id];if(!c)return;
      [v.name,v.canonical_name].concat(v.raw_names||[]).filter(Boolean).forEach(n=>{exact[norm(n).toLowerCase()]=c;sorted[words(n).sort().join(' ')]=c});
      act.push([words(v.name),c])});
    act.sort((a,b)=>b[0].length-a[0].length);
    return name=>{const k=norm(name).toLowerCase(),w=words(name);if(!k)return NOCAT;
      const hit=exact[k]||sorted[w.slice().sort().join(' ')];if(hit)return hit;
      const a=act.find(x=>x[0].every(t=>w.includes(t)));if(a)return a[1];
      return CATS.find(c=>words(c).every(t=>w.includes(t)))||NOCAT};
  }
  const isTest=r=>/test|sample|dummy/i.test(norm(r.qc_report_number)+' '+norm(r.container_number));
  function enrich(r,cat){
    r.category=r.category||cat(r.sample_variety||r.variety);
    r.packhouse=packhouse(r.packhouse||r.packhouse_id);
    r.mix_single=r.is_mix?'Mix':'Single';   // a mixed sample holds two varieties, farms or plots (two rows, one sample_uid)
    let g=0;SECTIONS.forEach(s=>{let t=0;s.defs.forEach(d=>t+=num(r[d[0]]));r[s.total]=t;g+=t});
    ['critical','major','minor'].forEach(sv=>{let t=0;SECTIONS.forEach(s=>s.defs.forEach(d=>{if(d[2]===sv)t+=num(r[d[0]])}));r['sev_'+sv]=t});
    r.grand_total=g;return r;
  }
  /* ---- net weight (tonnes) from shipments ----
     A report and its shipment meet on the container number. Numbers are reused, so the loading closest to the report's load date is taken.
     Each shipment line's weight goes to the samples of the same variety and farm (else same variety, else same category, else all samples of the container),
     so a container's weight is never counted twice, whatever the page groups or filters by. r.nw stays undefined when the container is not in shipments. */
  const key=v=>norm(v).toUpperCase().replace(/[^A-Z0-9]/g,''),flat=v=>norm(v).toLowerCase().replace(/[^a-z0-9]/g,''),days=(a,b)=>Math.abs(new Date(a)-new Date(b))/864e5;
  const sameName=(a,b)=>{a=words(a);b=words(b);return a.length>0&&b.length>0&&(a.every(w=>b.includes(w))||b.every(w=>a.includes(w)))};
  function addWeight(rows,lines){
    const trips=new Map();   // container -> loadings, each a list of lines within 7 days of each other
    lines.filter(l=>key(l.container_number)&&l.loading_date).sort((a,b)=>a.loading_date<b.loading_date?-1:1).forEach(l=>{const k=key(l.container_number),t=trips.get(k)||trips.set(k,[]).get(k),z=t[t.length-1];
      if(z&&days(z[z.length-1].loading_date,l.loading_date)<=7)z.push(l);else t.push([l])});
    const use=new Map();
    rows.forEach(r=>{delete r.nw;const ref=r.load_date||r.created_date,lim=r.load_date?30:90;let best=null,d=lim+1;
      (ref&&trips.get(key(r.container_number))||[]).forEach(t=>{const x=days(t[0].loading_date,ref);if(x<d){d=x;best=t}});
      if(best){r.nw=0;(use.get(best)||use.set(best,[]).get(best)).push(r)}});
    use.forEach((rs,t)=>t.forEach(l=>{
      const sc=rs.map(r=>{const v=sameName(r.sample_variety,l.variety)?4:flat(r.category)===flat(l.citrus_type)?2:0;return v?v+(sameName(r.sample_farm,l.farm_source)?1:0):0}),mx=Math.max(...sc);
      const to=rs.filter((r,i)=>sc[i]===mx),part=r=>r.is_mix?.5:1,sum=to.reduce((s,r)=>s+part(r),0);   // a mixed sample is two rows
      to.forEach(r=>r.nw+=num(l.net_weight)*part(r)/sum)}));
    return rows}
  async function withWeight(rows){
    try{const d=rows.map(r=>r.load_date||r.created_date).filter(Boolean).sort()[0];if(!d)return rows;
      const from=new Date(new Date(d)-120*864e5).toISOString().slice(0,10);
      return addWeight(rows,window.__QC_SHIP||await getAll('grapes_shipments_view?product_id=eq.citrus&loading_date=gte.'+from+'&select=container_number,loading_date,variety,citrus_type,farm_source,net_weight&order=id.asc'))
    }catch(e){console.warn('net weight not loaded:',e.message);return rows}   // the page still works without weights
  }
  /* tonnes of these rows, or null when none of their containers is in shipments */
  const weight=rows=>{const x=rows.filter(r=>r.nw!==undefined);return x.length?x.reduce((s,r)=>s+r.nw,0):null};
  async function load(){
    if(window.__QC_SAMPLE)return withWeight(window.__QC_SAMPLE.map(r=>enrich(r)));   // only the local preview server sets this
    const [rows,vars,cats]=await Promise.all([getAll('cqc_samples_export_citrus?select=*'),
      getAll('varieties?select=name,canonical_name,raw_names,category_id&product_id=eq.citrus'),getAll('categories?select=id,name&product_id=eq.citrus')]);
    const cat=categoryOf(vars,cats);
    return withWeight(rows.filter(r=>!isTest(r)).map(r=>enrich(r,cat)));
  }
  /* container-level average; a mixed sample (two varieties) counts once inside its container */
  function cavg(rows,f){
    if(!rows.length)return 0;const by=new Map();
    rows.forEach((r,i)=>{const c=norm(r.container_number)||'__'+i;let m=by.get(c);if(!m)by.set(c,m=new Map());const k=r.sample_uid||'__'+i;if(!m.has(k))m.set(k,num(r[f]))});
    let s=0;by.forEach(m=>{let t=0;m.forEach(v=>t+=v);s+=t/m.size});return s/by.size;
  }
  /* client scores use mixed words and scales: fold them into red / amber / green */
  const grade=s=>{s=norm(s).toUpperCase();return !s?'none':/(RED|FAIL|POOR|UNACC|LOSS|DUMP|OUT OF SPEC|REPACK|BELOW)/.test(s)?'red':/(AMBER|ORANGE|YELLOW|PROBLEM)/.test(s)?'amber':/(GREEN|EXCEL|GOOD|NORMAL|ACCEPT|PASS|NFA)/.test(s)?'green':'other'};
  const GRADES={red:['Red / fail','#dc2626'],amber:['Amber','#d97706'],green:['Green / pass','#16a34a'],other:['Other','#2563eb'],none:['No score','#8a95b0']};
  /* a container's samples: 'Single', 'Mix', or how many of them are mixed */
  const mixOf=rows=>{const m=new Map();rows.forEach((r,i)=>m.set(r.sample_uid||i,r.mix_single==='Mix'));const n=[...m.values()].filter(Boolean).length;return !n?'Single':n===m.size?'Mix':'Mix '+n+' of '+m.size};
  window.CitrusQC={mixOf,addWeight,weight,SECTIONS,CATS,NOCAT,load,cavg,num,norm,categoryOf,grade,GRADES};
})();
