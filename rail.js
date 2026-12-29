/* ============================================================================
   DalOS Analytics — Favorites Rail  (Option A)
   Shared, self-injecting left icon rail + Favorites flyout.
   - Injects its own styles + DOM; only needs <script src="rail.js" defer> per page.
   - Favorites are stored per-browser in localStorage ('dalos_favorites').
   - Decorates every live dashboard card (a.dash-card[href]) with a ★ pin.
   - Manage access (admin) reuses the page's existing openPanel(); shown only
     where that panel exists. Sign out reuses dalSignOut()/signOut() if present.
   ========================================================================== */
(function(){
  if(window.__dalRailLoaded) return; window.__dalRailLoaded=true;

  var RAIL_W=60, FAV_KEY='dalos_favorites';
  var SB_URL='https://sfyjvgjwvtwkrnqrvqyc.supabase.co';
  var SB_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmeWp2Z2p3dnR3a3JucXJ2cXljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4NzIxNjYsImV4cCI6MjA5MDQ0ODE2Nn0.FjA75XZsp0Kx5Xam_rrnYoAHX4JHKey6vEFCH_zlMuQ';

  /* ---- inline SVG icons (no icon-font dependency) ---- */
  var P={
    home:'<path d="M4 11l8-6 8 6"/><path d="M6 10v9h12v-9"/>',
    star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    shield:'<path d="M12 3l7 3v5.5c0 4-3 6.6-7 8-4-1.4-7-4-7-8V6z"/><path d="M12 10.5v3"/>',
    logout:'<path d="M14 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2h6a2 2 0 002-2v-2"/><path d="M9 12h11M17 9l3 3-3 3"/>',
    x:'<path d="M6 6l12 12M18 6L6 18"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.2-4.2"/>'
  };
  function ic(n,s,f){s=s||16;return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="'+(f?'currentColor':'none')+'" stroke="'+(f?'none':'currentColor')+'" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:block">'+P[n]+'</svg>';}

  /* ---- styles ---- */
  var css=''
   +'body{padding-left:'+RAIL_W+'px}'
   +'.dal-rail{position:fixed;left:0;top:0;bottom:0;width:'+RAIL_W+'px;background:#142850;z-index:330;display:flex;flex-direction:column;align-items:center;padding:11px 0 13px;gap:4px;font-family:var(--font,\'Plus Jakarta Sans\',system-ui,sans-serif)}'
   +'.dal-rlogo{width:36px;height:36px;border-radius:9px;overflow:hidden;margin-bottom:9px;flex-shrink:0}'
   +'.dal-rlogo svg{width:100%;height:100%;display:block}'
   +'.dal-ric{width:42px;height:42px;border-radius:11px;display:flex;align-items:center;justify-content:center;color:#9fb3d6;cursor:pointer;transition:.15s;position:relative;border:none;background:none}'
   +'.dal-ric:hover{background:rgba(255,255,255,.1);color:#fff}'
   +'.dal-ric.on{background:#2563EB;color:#fff}'
   +'.dal-ric .dal-cnt{position:absolute;top:3px;right:3px;min-width:15px;height:15px;padding:0 3px;border-radius:8px;background:#dc2626;color:#fff;font-size:9px;font-weight:700;line-height:15px;text-align:center;box-shadow:0 0 0 2px #142850}'
   +'.dal-ric .dal-tip{position:absolute;left:52px;top:50%;transform:translateY(-50%);background:#1a3668;color:#fff;font-size:11px;font-weight:600;padding:5px 9px;border-radius:7px;white-space:nowrap;opacity:0;pointer-events:none;transition:.14s;box-shadow:0 6px 20px rgba(20,40,80,.3);z-index:2}'
   +'.dal-ric:hover .dal-tip{opacity:1}'
   +'.dal-rsp{flex:1}'
   +'.dal-fly-ov{position:fixed;inset:0 0 0 '+RAIL_W+'px;background:rgba(14,31,61,.12);z-index:300;opacity:0;pointer-events:none;transition:.2s}'
   +'.dal-fly-ov.on{opacity:1;pointer-events:auto}'
   +'.dal-flyout{position:fixed;left:'+RAIL_W+'px;top:0;bottom:0;width:256px;max-width:80vw;background:#fff;border-right:1px solid #e2e6f0;box-shadow:6px 0 26px rgba(20,40,80,.12);z-index:320;transform:translateX(-112%);transition:transform .28s cubic-bezier(.4,0,.2,1);display:flex;flex-direction:column;font-family:var(--font,\'Plus Jakarta Sans\',system-ui,sans-serif)}'
   +'.dal-flyout.on{transform:none}'
   +'.dal-fh{padding:16px 15px 13px;border-bottom:1px solid #e2e6f0;display:flex;align-items:center;justify-content:space-between}'
   +'.dal-fh b{font-size:14px;font-weight:700;color:#142850;display:flex;align-items:center;gap:7px}'
   +'.dal-fx{width:28px;height:28px;border-radius:7px;border:1px solid #e2e6f0;background:#fff;color:#4a5778;cursor:pointer;display:flex;align-items:center;justify-content:center}'
   +'.dal-fx:hover{border-color:#DC6428;color:#DC6428}'
   +'.dal-fb{flex:1;overflow-y:auto;padding:9px}'
   +'.dal-empty{font-size:12.5px;color:#8a95b0;padding:16px 12px;line-height:1.6;text-align:center}'
   +'.dal-frow{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:8px;color:#4a5778;cursor:pointer;transition:.12s;text-decoration:none}'
   +'.dal-frow:hover{background:#f4f6fb}'
   +'.dal-femo{font-size:15px;width:22px;text-align:center;flex-shrink:0}'
   +'.dal-fnm{font-size:13px;font-weight:600;color:#142850;line-height:1.25}'
   +'.dal-fcx{font-size:10.5px;color:#8a95b0}'
   +'.dal-fun{width:26px;height:26px;border-radius:6px;border:none;background:none;color:#DC6428;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}'
   +'.dal-fun:hover{background:#fff2e8}'
   +'.dal-ffoot{border-top:1px solid #e2e6f0;padding:11px;font-size:11px;color:#8a95b0;text-align:center}'
   /* account button + menu */
   +'.dal-avatar{width:34px;height:34px;border-radius:50%;background:#DC6428;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;letter-spacing:.3px;border:1px solid rgba(255,255,255,.28)}'
   +'.dal-ric.dal-acct{padding:0}'
   +'.dal-acct-pop{position:fixed;left:64px;bottom:12px;width:232px;background:#fff;border:1px solid #e2e6f0;border-radius:12px;box-shadow:0 12px 36px rgba(20,40,80,.24);z-index:340;padding:12px;opacity:0;transform:translateY(8px);pointer-events:none;transition:.16s;font-family:var(--font,\'Plus Jakarta Sans\',system-ui,sans-serif)}'
   +'.dal-acct-pop.on{opacity:1;transform:none;pointer-events:auto}'
   +'.dal-acct-hd{display:flex;align-items:center;gap:10px;padding-bottom:11px;border-bottom:1px solid #e2e6f0;margin-bottom:10px}'
   +'.dal-avatar.lg{width:40px;height:40px;font-size:14px;flex-shrink:0}'
   +'.dal-acct-nm{font-size:13.5px;font-weight:700;color:#142850;line-height:1.2}'
   +'.dal-acct-em{font-size:11px;color:#8a95b0;word-break:break-all;margin-top:1px}'
   +'.dal-acct-out{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;padding:9px;border-radius:8px;border:1px solid #fecaca;background:#fef2f2;color:#dc2626;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;transition:.15s}'
   +'.dal-acct-out:hover{background:#dc2626;color:#fff;border-color:#dc2626}'
   /* top-bar search pill (glass) */
   +'.dal-search-pill{display:inline-flex;align-items:center;gap:9px;height:34px;padding:0 12px;border-radius:9px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);color:#dce6f5;cursor:pointer;font-family:var(--font,\'Plus Jakarta Sans\',system-ui,sans-serif);font-size:12.5px;font-weight:600;transition:.15s;white-space:nowrap;flex-shrink:0}'
   +'.dal-search-pill:hover{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.28)}'
   +'.dal-search-pill .dal-kbd2{font-family:var(--mono,monospace);font-size:10px;color:#9fb3d6;border:1px solid rgba(255,255,255,.2);border-radius:5px;padding:2px 6px;background:rgba(255,255,255,.08)}'
   +'@media(max-width:640px){.dal-search-pill .pill-lbl,.dal-search-pill .dal-kbd2{display:none}.dal-search-pill{padding:0;width:34px;justify-content:center}}'
   /* search command palette */
   +'.dal-sov{position:fixed;inset:0;background:rgba(14,31,61,.42);z-index:360;display:none;align-items:flex-start;justify-content:center;padding:12vh 16px 16px}'
   +'.dal-sov.on{display:flex}'
   +'.dal-spal{width:480px;max-width:100%;background:#fff;border-radius:14px;box-shadow:0 24px 60px rgba(20,40,80,.32);overflow:hidden;font-family:var(--font,\'Plus Jakarta Sans\',system-ui,sans-serif)}'
   +'.dal-sbar{display:flex;align-items:center;gap:11px;padding:15px 16px;border-bottom:1px solid #e2e6f0}'
   +'.dal-sin{flex:1;border:none;outline:none;font-family:inherit;font-size:15px;color:#142850;background:none;min-width:0}'
   +'.dal-kbd{font-family:var(--mono,monospace);font-size:10px;color:#8a95b0;border:1px solid #e2e6f0;border-radius:5px;padding:2px 6px;background:#f4f6fb}'
   +'.dal-slist{max-height:342px;overflow-y:auto;padding:8px}'
   +'.dal-srch-empty{font-size:12.5px;color:#8a95b0;padding:16px;text-align:center;line-height:1.6}'
   /* card star */
   +'.dal-fav-host{position:relative}'
   +'.dal-fav-host .dc-header{padding-right:30px}'
   +'.dal-star{position:absolute;top:14px;right:14px;width:28px;height:28px;border-radius:8px;border:1px solid #e2e6f0;background:#fff;color:#8a95b0;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:4;box-shadow:0 1px 4px rgba(20,40,80,.08);transition:.15s}'
   +'.dal-star:hover{border-color:#DC6428;color:#DC6428}'
   +'.dal-star.on{background:#fff7ed;border-color:#fed7aa;color:#DC6428}'
   +'.dal-star.dal-star-inl{position:static;width:26px;height:26px;flex-shrink:0;margin-left:auto;background:rgba(255,255,255,.7)}'
   +'.dal-star.dal-star-inl.on{background:#fff7ed}'
   +'.dal-star.dal-star-inl+.dt-arrow{margin-left:0}'
   +'@media(max-width:768px){.dal-ric .dal-tip{display:none}}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);

  /* ---- signed-in session (id + token for RLS-scoped calls) ---- */
  function getSession(){
    try{
      var raw=null;
      for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){raw=localStorage.getItem(k);break;}}
      if(!raw)return null;
      var s=JSON.parse(raw);
      var sess=(s&&s.access_token)?s:((s&&s.currentSession)?s.currentSession:s);
      var u=(sess&&sess.user)||s.user||null;
      var token=(sess&&sess.access_token)||s.access_token||null;
      if(!u||!token)return null;
      var meta=u.user_metadata||{};
      var name=meta.full_name||meta.name||meta.display_name||(u.email?u.email.split('@')[0]:'')||'User';
      return {id:u.id, token:token, name:name, email:u.email||''};
    }catch(e){return null;}
  }
  function sbHead(tok){return {apikey:SB_ANON,Authorization:'Bearer '+tok,'Content-Type':'application/json'};}

  /* ---- favorites store: localStorage cache + Supabase (per-user, dal_favorites) ---- */
  function getFavs(){try{return JSON.parse(localStorage.getItem(FAV_KEY)||'[]');}catch(e){return [];}}
  function setFavs(a){localStorage.setItem(FAV_KEY,JSON.stringify(a));}
  function isFav(href){return getFavs().some(function(f){return f.href===href;});}
  function toggleFav(item){
    var a=getFavs(), i=-1;
    for(var k=0;k<a.length;k++){if(a[k].href===item.href){i=k;break;}}
    if(i>=0)a.splice(i,1); else a.push(item);
    setFavs(a); renderFlyout(); decorate(); updateCount();
    pushFavs(); // persist to backend for this user (RLS-scoped)
  }
  // Upsert this user's full favorites list to Supabase.
  function pushFavs(){
    var s=getSession(); if(!s)return;
    fetch(SB_URL+'/rest/v1/dal_favorites?on_conflict=user_id',{
      method:'POST',
      headers:Object.assign({},sbHead(s.token),{'Prefer':'resolution=merge-duplicates,return=minimal'}),
      body:JSON.stringify({user_id:s.id,favorites:getFavs(),updated_at:new Date().toISOString()})
    }).catch(function(){});
  }
  // Pull this user's favorites from Supabase (source of truth); migrate local ones up on first use.
  function pullFavs(){
    var s=getSession(); if(!s)return;
    fetch(SB_URL+'/rest/v1/dal_favorites?user_id=eq.'+s.id+'&select=favorites&limit=1',{headers:sbHead(s.token)})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(rows){
        if(!rows)return;
        if(rows.length && Array.isArray(rows[0].favorites)){
          setFavs(rows[0].favorites); renderFlyout(); updateCount(); decorate();
        } else if(getFavs().length){
          pushFavs(); // no backend row yet — seed it from existing local favorites (one-time)
        }
      }).catch(function(){});
  }

  /* ---- page context (product / department name) for labelling favorites ---- */
  function pageCtx(){
    var t=(document.title||'').split('·')[0].split('—')[0].trim();
    return t||'Dashboard';
  }

  /* ---- build rail + flyout ---- */
  var rail=document.createElement('div'); rail.className='dal-rail';
  rail.innerHTML=''
    +'<div class="dal-rlogo"><svg viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1a3668"/><rect x="14" y="32" width="8.5" height="18" rx="4" fill="#f08a4b"/><rect x="27.75" y="24" width="8.5" height="26" rx="4" fill="#DC6428"/><rect x="41.5" y="15" width="8.5" height="35" rx="4" fill="#DC6428"/><circle cx="45.75" cy="15" r="4.3" fill="#f7c948"/></svg></div>'
    +'<button class="dal-ric" id="dal-home" title="Home">'+ic('home',21)+'<span class="dal-tip">Home</span></button>'
    +'<button class="dal-ric" id="dal-fav">'+ic('star',21)+'<span class="dal-cnt" id="dal-favcnt" style="display:none">0</span><span class="dal-tip">Favorites</span></button>'
    +'<button class="dal-ric" id="dal-access" style="display:none">'+ic('shield',21)+'<span class="dal-tip">Manage access</span></button>'
    +'<div class="dal-rsp"></div>'
    +'<button class="dal-ric dal-acct" id="dal-acct"><span class="dal-avatar" id="dal-avatar">–</span><span class="dal-tip" id="dal-acct-tip">Account</span></button>'
    +'<button class="dal-ric" id="dal-signout" title="Sign out">'+ic('logout',21)+'<span class="dal-tip">Sign out</span></button>';
  document.body.appendChild(rail);

  var acctPop=document.createElement('div'); acctPop.className='dal-acct-pop'; acctPop.id='dal-acct-pop';
  acctPop.innerHTML=''
    +'<div class="dal-acct-hd" style="border-bottom:none;padding-bottom:0;margin-bottom:0"><div class="dal-avatar lg" id="dal-acct-av">–</div><div style="min-width:0"><div class="dal-acct-nm" id="dal-acct-nm">—</div><div class="dal-acct-em" id="dal-acct-em"></div></div></div>';
  document.body.appendChild(acctPop);

  var ov=document.createElement('div'); ov.className='dal-fly-ov'; document.body.appendChild(ov);
  var fly=document.createElement('aside'); fly.className='dal-flyout';
  fly.innerHTML=''
    +'<div class="dal-fh"><b>'+ic('star',15,true).replace('style="display:block"','style="display:block;color:#DC6428"')+' Favorites</b><button class="dal-fx" id="dal-flyx">'+ic('x',15)+'</button></div>'
    +'<div class="dal-fb" id="dal-flybody"></div>'
    +'<div class="dal-ffoot">Pin dashboards with the ★ on any card</div>';
  document.body.appendChild(fly);

  // Search — centered command palette (opened by the top-bar pill or Ctrl/⌘K)
  var sov=document.createElement('div'); sov.className='dal-sov'; sov.id='dal-sov';
  sov.innerHTML=''
    +'<div class="dal-spal">'
    +'<div class="dal-sbar">'+ic('search',18).replace('style="display:block"','style="display:block;color:#8a95b0"')+'<input id="dal-srch-in" class="dal-sin" placeholder="Search dashboards…" autocomplete="off"><span class="dal-kbd">esc</span></div>'
    +'<div class="dal-slist" id="dal-srch-body"></div>'
    +'</div>';
  document.body.appendChild(sov);

  /* ---- flyout render / toggle ---- */
  function renderFlyout(){
    var favs=getFavs(), body=document.getElementById('dal-flybody');
    if(!favs.length){body.innerHTML='<div class="dal-empty">No favorites yet.<br>Tap the ★ on any dashboard card to pin it here.</div>';return;}
    body.innerHTML=favs.map(function(f){
      return '<a class="dal-frow" href="'+f.href+'"><span class="dal-femo">'+(f.emo||'📊')+'</span>'
        +'<div style="flex:1;min-width:0"><div class="dal-fnm">'+f.name+'</div>'+(f.ctx?'<div class="dal-fcx">'+f.ctx+'</div>':'')+'</div>'
        +'<button class="dal-fun" title="Unpin" data-href="'+encodeURIComponent(f.href)+'">'+ic('star',17,true)+'</button></a>';
    }).join('');
    body.querySelectorAll('.dal-fun').forEach(function(btn){
      btn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();toggleFav({href:decodeURIComponent(btn.dataset.href)});});
    });
  }
  function updateCount(){
    var n=getFavs().length, c=document.getElementById('dal-favcnt');
    if(n){c.style.display='';c.textContent=n;} else c.style.display='none';
  }
  var flyOpen=false;
  function toggleFly(v){
    flyOpen=(v===undefined)?!flyOpen:v;
    fly.classList.toggle('on',flyOpen); ov.classList.toggle('on',flyOpen);
    document.getElementById('dal-fav').classList.toggle('on',flyOpen);
  }
  document.getElementById('dal-fav').addEventListener('click',function(){toggleFly();});
  document.getElementById('dal-flyx').addEventListener('click',function(){toggleFly(false);});
  ov.addEventListener('click',function(){toggleFly(false);});

  /* ---- dashboard search ---- */
  // The catalog is discovered, not hardcoded: crawl index.html → every product/department
  // hub tile it links to → each hub's live dashboard cards (a.dash-card with an href or
  // data-href), recursing into sub-hubs. A new dashboard appears in search as soon as its
  // card is on a hub. Permission keys per item (matches config.access = {pk:[dk,...]}):
  //   pk = the top-level hub's p_product
  //   dk = card data-dk || target page's __DALOS_ACCESS_CHECK p_dashboard || card id "dc-<dk>"
  // Result is cached in localStorage for CAT_TTL and refreshed in the background.
  var ROOT=new URL('.',(document.currentScript&&document.currentScript.src)||location.href).href;
  // v2: v1 caches could hold an empty list (crawl found no hubs) for an hour.
  // v3: items carry pk (the page's own access product) and hub (a sub-hub, not a dashboard);
  //     index.html's Access management reads this cache to flag pages missing from its list.
  var CAT_KEY='dalos_search_catalog_v3', CAT_TTL=60*60*1000;
  var CATALOG=null, catFresh=false, catLoading=null, catFailed=false;
  try{
    localStorage.removeItem('dalos_search_catalog_v1'); localStorage.removeItem('dalos_search_catalog_v2');
    var cc=JSON.parse(localStorage.getItem(CAT_KEY)||'null');
    // An empty cached list is never trusted: it means a broken crawl, not "no dashboards".
    if(cc&&Array.isArray(cc.cat)&&cc.cat.length){ CATALOG=cc.cat; catFresh=(Date.now()-cc.t)<CAT_TTL; }
  }catch(e){}

  var pageCache={};
  function fetchPage(url){
    url=url.split('#')[0].split('?')[0];
    if(!pageCache[url]) pageCache[url]=fetch(url,{credentials:'same-origin'})
      .then(function(r){return r.ok?r.text():'';})
      .then(function(t){return {html:t,doc:t?new DOMParser().parseFromString(t,'text/html'):null};})
      .catch(function(){return {html:'',doc:null};});
    return pageCache[url];
  }
  function accessArgs(html){
    var m=/__DALOS_ACCESS_CHECK\s*=\s*\{[^;]*?p_product\s*:\s*['"]([^'"]+)['"](?:\s*,\s*p_dashboard\s*:\s*['"]([^'"]+)['"])?/.exec(html||'');
    return m?{pk:m[1],dk:m[2]||''}:{pk:'',dk:''};
  }
  function txt(el){ return el?el.textContent.replace(/\s+/g,' ').trim():''; }
  function emoOf(el){ var t=txt(el); return (t&&t.length<=4&&!/[A-Za-z0-9]/.test(t))?t:''; }
  function relUrl(u){ return u.indexOf(ROOT)===0?u.slice(ROOT.length):u; }
  function sameOrigin(u){ return u.origin===location.origin; }

  function crawlHub(hubUrl,seen,depth){
    return fetchPage(hubUrl).then(function(p){
      if(!p.doc) return [];
      var cards=[].slice.call(p.doc.querySelectorAll('a.dash-card'));
      return Promise.all(cards.map(function(c){
        var h=c.getAttribute('href')||c.getAttribute('data-href');
        if(!h||h.charAt(0)==='#') return [];
        var u=new URL(h,hubUrl); if(!sameOrigin(u)) return [];
        var key=u.href.split('#')[0];
        if(seen[key]) return []; seen[key]=1;
        var item={n:txt(c.querySelector('.dc-name'))||txt(c),href:relUrl(key),emo:emoOf(c.querySelector('.dc-icon')),dk:c.getAttribute('data-dk')||''};
        if(item.dk) return [item];              // explicit key → no need to open the target
        return fetchPage(key).then(function(t){
          var aa=accessArgs(t.html);
          item.dk=aa.dk||(c.id||'').replace(/^dc-/,'');
          if(aa.pk) item.pk=aa.pk;                // e.g. Labor Budget on a product hub checks finance/budget
          var isHub=t.doc&&t.doc.querySelector('a.dash-card');
          if(isHub) item.hub=true;
          if(isHub&&depth<3) return crawlHub(key,seen,depth+1).then(function(sub){return [item].concat(sub);});
          return [item];
        });
      })).then(function(lists){return [].concat.apply([],lists);});
    });
  }
  function buildCatalog(){
    if(catLoading) return catLoading;
    var indexUrl=ROOT+'index.html';
    catLoading=fetchPage(indexUrl).then(function(p){
      if(!p.doc) throw new Error('index.html unavailable');
      var hubs=[], hubSeen={};
      [].slice.call(p.doc.querySelectorAll('.product-card,.dept-card')).forEach(function(el){
        // data-hub: home-page cards that drill in place (no href) name their hub page here.
        var h=el.getAttribute('data-hub')||el.getAttribute('href'), m=/location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/.exec(el.getAttribute('onclick')||'');
        h=h||(m&&m[1]); if(!h) return;
        var u=new URL(h,indexUrl); if(!sameOrigin(u)||hubSeen[u.href]) return; hubSeen[u.href]=1;
        hubs.push({url:u.href,group:txt(el.querySelector('.pc-name,.dept-name')),emo:emoOf(el.querySelector('.pc-icon,.dept-icon'))});
      });
      var seen={}; seen[indexUrl]=1;
      return Promise.all(hubs.map(function(hb){
        return fetchPage(hb.url).then(function(hp){
          var aa=accessArgs(hp.html), pk=aa.pk;
          var title=((hp.doc&&hp.doc.title)||'').split('·')[0].trim();
          var group=hb.group||title;
          return crawlHub(hb.url,seen,0).then(function(items){
            // A "hub" that is itself a single dashboard (no cards, has p_dashboard) → one item.
            if(!items.length&&aa.dk&&hp.doc&&!hp.doc.querySelector('a.dash-card')){
              items=[{n:title||group,href:relUrl(hb.url.split('#')[0]),emo:hb.emo,dk:aa.dk}];
            }
            if(!pk||!items.length) return null;
            return {group:group,emo:hb.emo||items[0].emo||'📊',pk:pk,items:items};
          });
        });
      }));
    }).then(function(groups){
      groups=groups.filter(Boolean);
      if(!groups.length) throw new Error('crawl found no dashboards');   // never cache/show an empty list
      CATALOG=groups; catFresh=true; catFailed=false;
      try{ localStorage.setItem(CAT_KEY,JSON.stringify({t:Date.now(),cat:CATALOG})); }catch(e){}
    }).catch(function(e){
      console.warn('[rail] dashboard catalog crawl failed',e);
      catFresh=true;                          // don't retry on every render; next page load will
      if(!CATALOG){ CATALOG=[]; catFailed=true; }
    }).then(function(){
      catLoading=null; pageCache={};
      if(searchOpen) renderSearch(document.getElementById('dal-srch-in').value);
    });
    return catLoading;
  }
  // ── access gate for search results ──
  // ACCESS: null = not loaded yet (show all briefly); {admin:bool, set:Set('pk::dk')}
  // ACCESS.err: the check itself failed (no session yet, 401, network) — that is NOT
  // "no access", so search says so and retries instead of telling the user to ask an admin.
  var ACCESS=null, accessLoading=false, accessAt=0, accessRetry=null;
  function accessAllowsAny(pk){
    if(!ACCESS||ACCESS.err||ACCESS.admin) return true;
    var hit=false; ACCESS.set.forEach(function(x){ if(x.indexOf(pk+'::')===0) hit=true; }); return hit;
  }
  function accessAllows(pk,dk){
    if(!ACCESS||ACCESS.err) return true;  // not resolved → don't hide anything
    if(ACCESS.admin) return true;         // admins see everything
    return ACCESS.set.has(pk+'::'+dk);
  }
  function rerender(){ if(searchOpen)renderSearch(document.getElementById('dal-srch-in').value); }
  function accessFailed(){
    if(!ACCESS||ACCESS.err) ACCESS={err:true};   // keep a good earlier result over a failed refresh
    rerender();
    clearTimeout(accessRetry); accessRetry=setTimeout(function(){loadAccess(true);},4000);
  }
  function loadAccess(force){
    if(accessLoading) return;
    if(!force&&ACCESS&&!ACCESS.err&&Date.now()-accessAt<60000) return;   // fresh enough
    var s=getSession();
    if(!s){ accessFailed(); return; }
    accessLoading=true;
    var h=sbHead(window.__DALOS_TOKEN||s.token);  // gate.js's validated token beats the raw stored one
    function get(u){ return fetch(u,{headers:h}).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }); }
    Promise.all([
      get(SB_URL+'/rest/v1/users?id=eq.'+s.id+'&select=role&limit=1'),
      get(SB_URL+'/rest/v1/dal_analytics_permissions?user_id=eq.'+s.id+'&select=role,config,expires_at&limit=1')
    ]).then(function(res){
      accessLoading=false; accessAt=Date.now();
      var wsRole=((res[0][0]&&res[0][0].role)||'').toLowerCase();
      var perm=res[1][0];
      // Same rule as the pages' own gate (has_dashboard_access): only an active workspace
      // admin sees everything. An Analytics "director" role does NOT bypass the per-dashboard list.
      var admin = wsRole==='admin';
      var set=new Set();
      var expired = perm && perm.expires_at && (new Date(perm.expires_at) < new Date());
      if(perm && perm.config && perm.config.access && !expired){
        var acc=perm.config.access;
        Object.keys(acc).forEach(function(pk){ (acc[pk]||[]).forEach(function(dk){ set.add(pk+'::'+dk); }); });
      }
      ACCESS={admin:!!admin,set:set};
      rerender();
    }).catch(function(e){ accessLoading=false; console.warn('[rail] access check failed',e); accessFailed(); });
  }
  function renderSearch(q){
    var body=document.getElementById('dal-srch-body');
    if(ACCESS===null){ body.innerHTML='<div class="dal-srch-empty">Loading your dashboards…</div>'; loadAccess(); return; }
    if(ACCESS.err){ body.innerHTML='<div class="dal-srch-empty">Couldn’t check your dashboard access.<br>Retrying…</div>'; return; }
    if(!catFresh) buildCatalog();
    if(CATALOG===null){ body.innerHTML='<div class="dal-srch-empty">Loading your dashboards…</div>'; return; }
    if(catFailed){ body.innerHTML='<div class="dal-srch-empty">Couldn’t load the dashboard list.<br>Refresh the page to try again.</div>'; return; }
    q=(q||'').trim().toLowerCase();
    var html='', hits=0, anyAccessible=0;
    CATALOG.forEach(function(g){
      var allowed=g.items.filter(function(it){
        var pk=it.pk||g.pk;
        if(it.hub) return accessAllowsAny(pk);   // a sub-hub opens with any dashboard of its product
        return accessAllows(pk,it.dk);
      });
      anyAccessible+=allowed.length;
      var matches=allowed.filter(function(it){return !q || it.n.toLowerCase().indexOf(q)>-1 || g.group.toLowerCase().indexOf(q)>-1;});
      if(!matches.length)return;
      hits+=matches.length;
      html+='<div class="dal-sect">'+g.emo+' '+g.group+'</div>'+matches.map(function(it){
        return '<a class="dal-frow" href="'+it.href+'"><span class="dal-femo">'+(it.emo||g.emo)+'</span>'
          +'<div style="flex:1;min-width:0"><div class="dal-fnm">'+it.n+'</div><div class="dal-fcx">'+g.group+'</div></div></a>';
      }).join('');
    });
    if(hits){ body.innerHTML=html; }
    else if(!anyAccessible){ body.innerHTML='<div class="dal-srch-empty">You don’t have access to any dashboards yet.<br>Ask an admin to grant access.</div>'; }
    else { body.innerHTML='<div class="dal-srch-empty">No dashboards match “'+(q||'')+'”.</div>'; }
  }
  var searchOpen=false;
  function toggleSearch(v){
    searchOpen=(v===undefined)?!searchOpen:v;
    if(searchOpen)toggleFly(false);
    sov.classList.toggle('on',searchOpen);
    if(searchOpen){
      loadAccess();                                                     // refresh if older than a minute or failed
      if(catFailed){ catFailed=false; catFresh=false; CATALOG=null; }   // retry a failed crawl
      renderSearch(''); var inp=document.getElementById('dal-srch-in'); inp.value=''; setTimeout(function(){inp.focus();},60);
    }
  }
  // Type-to-search: a printable key pressed while nothing editable has focus opens search with it.
  function typingTarget(el){
    if(!el||el===document.body) return false;
    var t=(el.tagName||'').toLowerCase();
    return t==='input'||t==='textarea'||t==='select'||el.isContentEditable;
  }
  document.addEventListener('keydown',function(e){
    if(searchOpen||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing) return;
    if(!e.key||e.key.length!==1||e.key===' ') return;
    if(typingTarget(document.activeElement)) return;
    if(document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])')) return;
    e.preventDefault();
    toggleSearch(true);
    var inp=document.getElementById('dal-srch-in'); inp.value=e.key; inp.focus(); renderSearch(e.key);
  });
  sov.addEventListener('click',function(e){ if(e.target===sov)toggleSearch(false); });
  document.getElementById('dal-srch-in').addEventListener('input',function(){renderSearch(this.value);});
  document.addEventListener('keydown',function(e){
    if((e.metaKey||e.ctrlKey)&&String(e.key).toLowerCase()==='k'){e.preventDefault();toggleSearch(true);}
    else if(e.key==='Escape'&&searchOpen){toggleSearch(false);}
  });

  /* ---- top-bar "Search Dashboards" pill (injected into each page's topbar) ---- */
  function injectPill(){
    if(document.getElementById('dal-search-pill'))return;
    var bar=document.querySelector('.topbar'); if(!bar)return;
    var pill=document.createElement('button');
    pill.id='dal-search-pill'; pill.className='dal-search-pill'; pill.type='button';
    pill.innerHTML=ic('search',15)+'<span class="pill-lbl">Search Dashboards</span><span class="dal-kbd2">'+(navigator.platform&&/Mac/i.test(navigator.platform)?'⌘K':'Ctrl K')+'</span>';
    pill.addEventListener('click',function(){toggleSearch(true);});
    var host=bar.querySelector('.topbar-right')||bar.querySelector('.tb-right')||bar.lastElementChild;
    if(host&&host!==bar&&host.appendChild){ host.insertBefore(pill,host.firstChild); if(!host.style.gap)host.style.gap='12px'; }
    else { bar.appendChild(pill); }
  }
  injectPill(); setTimeout(injectPill,600); setTimeout(injectPill,2000);

  /* ---- de-dup: hide any legacy TOPBAR account avatar + Sign-out the page ships;
          the rail owns account/sign-out now. Precise selectors so the rail's own
          controls are never touched. Retried since the topbar can render late. ---- */
  function hideLegacyTopbarAccount(){
    try{
      var av=document.getElementById('dalos-avatar');
      if(av && !av.closest('.dal-rail')) av.style.display='none';
      document.querySelectorAll('button[onclick*="dalSignOut"]').forEach(function(b){
        if(!b.closest('.dal-rail')) b.style.display='none';
      });
    }catch(e){}
  }
  hideLegacyTopbarAccount(); setTimeout(hideLegacyTopbarAccount,600); setTimeout(hideLegacyTopbarAccount,2000);

  /* ---- rail actions ---- */
  document.getElementById('dal-home').addEventListener('click',function(){window.location='index.html';});

  /* ---- account identity + menu ---- */
  function initialsOf(n){var p=(n||'').trim().split(/\s+/);return (((p[0]||'')[0]||'')+((p[1]||'')[0]||'')).toUpperCase()||'?';}
  function renderAcct(){
    var u=getSession();
    var name=(u&&u.name)||'Account', email=(u&&u.email)||'', ini=initialsOf(name);
    var av=document.getElementById('dal-avatar'); if(av)av.textContent=ini;
    var av2=document.getElementById('dal-acct-av'); if(av2)av2.textContent=ini;
    var nm=document.getElementById('dal-acct-nm'); if(nm)nm.textContent=name;
    var em=document.getElementById('dal-acct-em'); if(em)em.textContent=email;
    var tip=document.getElementById('dal-acct-tip'); if(tip)tip.textContent=name;
  }
  renderAcct(); setTimeout(renderAcct,1200); setTimeout(renderAcct,3500);
  var acctOpen=false;
  function toggleAcct(v){acctOpen=(v===undefined)?!acctOpen:v;acctPop.classList.toggle('on',acctOpen);document.getElementById('dal-acct').classList.toggle('on',acctOpen);}
  document.getElementById('dal-acct').addEventListener('click',function(e){e.stopPropagation();toggleAcct();});
  acctPop.addEventListener('click',function(e){e.stopPropagation();});
  document.addEventListener('click',function(){if(acctOpen)toggleAcct(false);});
  document.getElementById('dal-signout').addEventListener('click',function(){
    if(typeof window.dalSignOut==='function')return window.dalSignOut();
    if(typeof window.signOut==='function')return window.signOut();
    window.location='daltex_login.html';
  });
  var accessBtn=document.getElementById('dal-access');
  accessBtn.addEventListener('click',function(){ if(typeof window.openPanel==='function')window.openPanel('all'); });
  // Mirror the legacy pending-request count onto the rail shield.
  function mirrorCount(){
    var badge=document.getElementById('ma-badge');
    var has = badge && badge.textContent && getComputedStyle(badge).display!=='none';
    var d=accessBtn.querySelector('.dal-cnt');
    if(has){ if(!d){d=document.createElement('span');d.className='dal-cnt';accessBtn.appendChild(d);} d.textContent=badge.textContent; }
    else if(d){ d.remove(); }
  }
  // Reveal the rail's Manage-access. Called by the page's admin branch, or auto-detected
  // if the legacy admin button is present and shown (belt-and-suspenders).
  function showAccess(){ accessBtn.style.display=''; mirrorCount(); }
  function autoDetect(){
    var legacy=document.getElementById('manage-access-btn');
    if(window.__dalIsAdmin===true || (legacy && getComputedStyle(legacy).display!=='none')) showAccess();
    mirrorCount();
  }
  autoDetect(); setTimeout(autoDetect,800); setTimeout(autoDetect,2000); setTimeout(autoDetect,4500);
  var mb=document.getElementById('ma-badge'); if(mb)new MutationObserver(mirrorCount).observe(mb,{attributes:true,childList:true,subtree:true});

  /* ---- decorate dashboard cards with a ★ pin ---- */
  function decorate(){
    var ctx=pageCtx();
    document.querySelectorAll('a.dash-card[href]').forEach(function(card){
      if(card.classList.contains('locked')||card.classList.contains('coming'))return;
      var href=card.getAttribute('href'); if(!href||href==='#')return;
      var nameEl=card.querySelector('.dc-name'); if(!nameEl)return;
      var name=nameEl.textContent.trim();
      var iconEl=card.querySelector('.dc-icon');
      var emo=iconEl?iconEl.textContent.trim():''; if(!emo||emo.length>3)emo='📊';
      var item={href:href,name:name,emo:emo,ctx:ctx};
      var on=isFav(href);
      var star=card.querySelector('.dal-star');
      if(!star){
        card.classList.add('dal-fav-host');
        star=document.createElement('button'); star.className='dal-star'; star.type='button';
        star.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();
          var it={href:card.getAttribute('href'),name:name,emo:emo,ctx:ctx};
          toggleFav(it);});
        card.appendChild(star);
      }
      star.classList.toggle('on',on);
      star.title=on?'Unpin from favorites':'Pin to favorites';
      star.innerHTML=ic('star',16,on);
    });
    // Home-page glass tiles (index.html drill-down): star sits inline before the arrow.
    document.querySelectorAll('a.dtile[href]').forEach(function(tile){
      var href=tile.getAttribute('href'); if(!href||href==='#')return;
      var head=tile.querySelector('.dt-head'), nameEl=tile.querySelector('.dt-name'); if(!head||!nameEl)return;
      var name=nameEl.textContent.trim();
      var ico=tile.querySelector('.dt-ico'), emo=ico?ico.textContent.trim():''; if(!emo||emo.length>4)emo='📊';
      var grid=tile.closest('#dept-grid')?'dept':'prod';
      var crumb=document.getElementById(grid+'-crumb');
      var tctx=crumb?crumb.textContent.replace(/\s*›\s*/g,' · ').trim():ctx;
      var on=isFav(href);
      var star=tile.querySelector('.dal-star');
      if(!star){
        star=document.createElement('button'); star.className='dal-star dal-star-inl'; star.type='button';
        star.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();
          toggleFav({href:href,name:name,emo:emo,ctx:tctx});});
        var arrow=head.querySelector('.dt-arrow'); head.insertBefore(star,arrow||null);
      }
      star.classList.toggle('on',on);
      star.title=on?'Unpin from favorites':'Pin to favorites';
      star.innerHTML=ic('star',14,on);
    });
  }

  /* ---- init ---- */
  // Observe DOM for cards that gate/switcher inject or unlock later. Disconnect
  // while we mutate (decorate adds/updates stars) so we never loop on our own edits.
  var mo=new MutationObserver(function(){schedule();});
  var schedTimer=null;
  function schedule(){ if(schedTimer)return; schedTimer=setTimeout(function(){schedTimer=null;decorate();},150); }
  var _decorate=decorate;
  decorate=function(){ mo.disconnect(); try{ _decorate(); }catch(e){} mo.observe(document.body,{childList:true,subtree:true}); };

  renderFlyout(); updateCount(); decorate();
  setTimeout(decorate,800); setTimeout(decorate,2500);
  // Sync favorites from Supabase for the signed-in user (retry once in case the session loads late).
  pullFavs(); setTimeout(pullFavs,1500);
  // Resolve which dashboards this user may open, so search only lists accessible ones.
  loadAccess(); setTimeout(loadAccess,1800);
  // Refresh the search catalog in the background (after the page's own data has had a head start).
  if(!catFresh) setTimeout(buildCatalog,2500);

  /* New Year 2027 look (newyear.js): only on its Cairo dates, only on the home and crop main pages, loaded once
     the page is idle. Preview any day: ?celebrate=ny27. Off for everyone sooner: set `to` to yesterday. */
  (function(){
    var NY={from:'2026-12-27',to:'2027-01-02',pages:/^(|index|daltex_grapes|citrus_hub|citrus_quality|mango_hub|pom_hub)$/};
    window.__nyDay=function(){try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}catch(e){return new Date().toISOString().slice(0,10);}};
    var pg=location.pathname.split('/').pop().replace(/\.html$/,''), d=window.__nyDay();
    if(!NY.pages.test(pg)||!((d>=NY.from&&d<=NY.to)||/[?&]celebrate=ny27(&|$)/.test(location.search))) return;
    var go=function(){var s=document.createElement('script');s.src='newyear.js?v=2';s.async=true;document.body.appendChild(s);};
    var idle=function(){ if(window.requestIdleCallback)requestIdleCallback(go,{timeout:2500}); else setTimeout(go,600); };
    if(document.readyState==='complete')idle(); else window.addEventListener('load',idle);
  })();

  window.DalRail={toggleFav:toggleFav,showAccess:showAccess,refresh:function(){renderFlyout();updateCount();decorate();}};
})();
