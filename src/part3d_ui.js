/* ================= HUD ================= */
function fmt(t){
  t = Math.max(0, Math.ceil(t));
  var m = Math.floor(t/60), s = t%60;
  return m+':'+(s<10?'0':'')+s;
}
var elName=document.getElementById('lvlName'), elTimer=document.getElementById('timer'),
    elPill=document.getElementById('timerPill'), elLives=document.getElementById('lives');
var hudCache={name:'',timer:'',lives:-1};
function updateHud(){
  var L = LEVELS[st.level];
  var nm = L ? L.name : 'Omar Parking';
  if(hudCache.name!==nm){ elName.textContent = nm; hudCache.name=nm; }
  var tt = fmt(st.remaining);
  if(hudCache.timer!==tt){ elTimer.textContent = tt; hudCache.timer=tt; }
  var low = st.remaining <= 10;
  if(low !== st.timeLow){ st.timeLow = low; elPill.classList.toggle('low', low); }
  if(hudCache.lives !== st.lives){
    hudCache.lives = st.lives;
    var h='';
    for(var i=0;i<MAX_LIVES;i++) h += '<span class="heart'+(i<st.lives?'':' gone')+'">♥</span>';
    elLives.innerHTML = h;
  }
}
var toastEl = document.getElementById('toast'), toastTimer=null;
function showToast(msg){
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, 1100);
}
var hintEl = document.getElementById('hint');
function hideHint(){ hintEl.classList.add('gone'); }

/* ================= overlays ================= */
var ov = document.getElementById('ov');
function hideOverlay(){ ov.classList.add('hidden'); ov.innerHTML=''; }
function overlay(html){ ov.innerHTML = '<div class="card">'+html+'</div>'; ov.classList.remove('hidden'); }

var LOGO_SVG =
'<svg class="logo" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' +
'<rect width="512" height="512" rx="104" fill="#ff5a1f"/>' +
'<circle cx="256" cy="256" r="156" fill="none" stroke="#fff6e9" stroke-width="54"/>' +
'<g transform="translate(256,258) scale(0.86) translate(-261,-262)">' +
'<path d="M138 322 L138 276 Q138 258 158 254 L200 248 L222 212 Q228 202 240 202 L282 202 Q294 202 300 212 L322 248 L364 254 Q384 258 384 276 L384 322 Z" fill="#fff6e9"/>' +
'<path d="M232 214 L246 214 L246 248 L216 248 Z" fill="#ff5a1f"/>' +
'<path d="M258 214 L276 214 L276 248 L258 248 Z" fill="#ff5a1f"/>' +
'<circle cx="186" cy="322" r="30" fill="#fff6e9"/><circle cx="186" cy="322" r="11" fill="#ff5a1f"/>' +
'<circle cx="336" cy="322" r="30" fill="#fff6e9"/><circle cx="336" cy="322" r="11" fill="#ff5a1f"/>' +
'</g></svg>';

function starRow(n){
  var h='';
  for(var i=0;i<3;i++) h += '<span class="s'+(i<n?' on':'')+'" style="animation-delay:'+(0.12*i)+'s">★</span>';
  return '<div class="stars">'+h+'</div>';
}

function showMenu(){
  st.mode='menu';
  updateHud();
  var lvl = clamp(save.last,1,LEVELS.length);
  var totalStars = 0;
  for(var k in save.stars) totalStars += save.stars[k]||0;
  overlay(
    LOGO_SVG +
    '<h1>Omar Parking</h1>' +
    '<h2>لعبة ركن العربية</h2>' +
    '<button class="big" data-act="play">العب — مستوى '+lvl+'</button>' +
    '<button class="big ghost" data-act="levels">المستويات</button>' +
    '<p>نجومك: '+totalStars+' من '+(LEVELS.length*3)+'</p>' +
    (save.mute?'':'') +
    '<button class="tiny" data-act="mute">'+(save.mute?'الصوت مقفول — شغّله':'الصوت شغّال — اقفله')+'</button>'
  );
  hideHint();
}
function showLevels(){
  var tiles = '';
  for(var i=0;i<LEVELS.length;i++){
    var n=i+1;
    var unlocked = n <= save.unlocked;
    var stars = save.stars[n]||0;
    var sts='';
    for(var s=0;s<3;s++) sts += (s<stars?'★':'☆');
    tiles += '<button class="tile'+(unlocked?'':' locked')+(n===save.last?' cur':'')+'" '+
             (unlocked?'data-act="go" data-lvl="'+n+'"':'disabled')+'>'+
             (unlocked? '<span class="num">'+n+'</span><span class="st">'+sts+'</span>'
                       : '<span class="lk">🔒</span><span class="st"></span>')+
             '</button>';
  }
  overlay(
    '<h1 style="font-size:24px">المستويات</h1>'+
    '<div class="grid">'+tiles+'</div>'+
    '<button class="big ghost" data-act="menu" style="margin-top:16px">رجوع</button>'+
    '<button class="tiny" data-act="reset">تصفير التقدم</button>'
  );
  st.mode='levels';
}
function showPause(){
  st.paused = true;
  overlay(
    '<h1 style="font-size:26px">وقفة</h1>'+
    '<p>'+LEVELS[st.level].name+'</p>'+
    '<button class="big" data-act="resume">استمرار</button>'+
    '<div class="row"><button class="big ghost" data-act="retry">إعادة</button>'+
    '<button class="big ghost" data-act="levels">المستويات</button></div>'
  );
}
function win(){
  st.mode='win';
  var L = LEVELS[st.level];
  var used = L.time - st.remaining;
  var stars = 1;
  if(used <= L.t2 && st.crashes <= 1) stars = 2;
  if(used <= L.t3 && st.crashes === 0) stars = 3;
  var n = st.level+1;
  if(!save.stars[n] || save.stars[n] < stars) save.stars[n] = stars;
  if(!save.best[n] || save.best[n] > used) save.best[n] = used;
  if(save.unlocked < Math.min(LEVELS.length, n+1)) save.unlocked = Math.min(LEVELS.length, n+1);
  save.last = Math.min(LEVELS.length, n+1);
  persist();
  Snd.win();
  hideHint();
  var last = st.level >= LEVELS.length-1;
  overlay(
    starRow(stars) +
    '<h1 style="font-size:26px">'+(last?'خلصت اللعبة!':'ركنتها صح')+'</h1>'+
    '<p>الوقت: '+fmt(used)+' &nbsp;•&nbsp; خبطات: '+st.crashes+'</p>'+
    (last ? '<button class="big" data-act="menu">القائمة</button>'+
            '<div class="row"><button class="big ghost" data-act="retry">إعادة</button></div>'
          : '<button class="big" data-act="next">المستوى اللي بعده</button>'+
            '<div class="row"><button class="big ghost" data-act="retry">إعادة</button>'+
            '<button class="big ghost" data-act="levels">المستويات</button></div>')
  );
}
function fail(reason){
  st.mode='fail';
  Snd.fail();
  var msg = reason==='time' ? 'الوقت خلص' : 'خبطت العربية كتير';
  overlay(
    '<h1 style="font-size:26px;color:#ff8a8f">'+msg+'</h1>'+
    '<p>'+LEVELS[st.level].name+'</p>'+
    '<button class="big" data-act="retry">تاني</button>'+
    '<button class="big ghost" data-act="levels">المستويات</button>'
  );
}

/* ================= level flow ================= */
function startLevel(i){
  st.level = clamp(i, 0, LEVELS.length-1);
  var L = LEVELS[st.level];
  st.car = {x:L.start.x, y:L.start.y, a:L.start.a, speed:0, steer:0};
  st.remaining = L.time;
  st.lives = MAX_LIVES;
  st.crashes = 0;
  st.holdTime = 0;
  st.particles = [];
  st.shake = 0; st.flash = 0; st.invuln = 0;
  st.frozen = false; st.paused = false; st.aligned = false;
  st.contact = null;
  st.mode = 'play';
  st.t = 0;
  hudCache.lives = -1; hudCache.name=''; hudCache.timer='';
  save.last = st.level+1;
  persist();
  hideOverlay();
  hideHint();
  setTimeout(function(){ hintEl.classList.remove('gone'); }, 60);
  setTimeout(hideHint, 4200);
  updateHud();
  buildLevel(st.level);
  updateCamera(0, true);
  syncCar();
  Snd.init();
}
function nextLevel(){
  if(st.level < LEVELS.length-1) startLevel(st.level+1);
  else showMenu();
}

/* ================= input ================= */
function bindPad(id, key){
  var el = document.getElementById(id);
  function on(e){
    e.preventDefault();
    input[key] = true;
    el.classList.add('on');
    if(el.setPointerCapture && e.pointerId!=null){ try{ el.setPointerCapture(e.pointerId); }catch(err){} }
    Snd.init();
  }
  function off(){ input[key] = false; el.classList.remove('on'); }
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
}
bindPad('bLeft','left'); bindPad('bRight','right');
bindPad('bGas','gas');  bindPad('bRev','rev');

window.addEventListener('keydown', function(e){
  if(e.key==='ArrowLeft') input.left=true;
  else if(e.key==='ArrowRight') input.right=true;
  else if(e.key==='ArrowUp') input.gas=true;
  else if(e.key==='ArrowDown') input.rev=true;
  else return;
  e.preventDefault();
});
window.addEventListener('keyup', function(e){
  if(e.key==='ArrowLeft') input.left=false;
  else if(e.key==='ArrowRight') input.right=false;
  else if(e.key==='ArrowUp') input.gas=false;
  else if(e.key==='ArrowDown') input.rev=false;
});

document.getElementById('btnPause').addEventListener('click', function(){
  Snd.init(); Snd.click();
  if(st.mode==='play'){ if(st.paused){ st.paused=false; hideOverlay(); } else showPause(); }
  else if(st.mode==='menu') showLevels();
});

ov.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-act]') : null;
  if(!b) return;
  var act = b.getAttribute('data-act');
  Snd.init(); Snd.click();
  if(act==='play'){ startLevel(clamp(save.last,1,LEVELS.length)-1); }
  else if(act==='levels'){ showLevels(); }
  else if(act==='go'){ startLevel(parseInt(b.getAttribute('data-lvl'),10)-1); }
  else if(act==='menu'){ showMenu(); }
  else if(act==='resume'){ st.paused=false; hideOverlay(); }
  else if(act==='retry'){ startLevel(st.level); }
  else if(act==='next'){ nextLevel(); }
  else if(act==='mute'){ save.mute=!save.mute; persist(); showMenu(); }
  else if(act==='reset'){
    save = {stars:{}, best:{}, unlocked:1, last:1, mute:save.mute};
    persist(); showLevels();
  }
});

/* android back */
window.omarBack = function(){
  if(st.mode==='play'){
    if(st.paused){ st.paused=false; hideOverlay(); }
    else showPause();
    return true;
  }
  if(st.mode==='levels' || st.mode==='win' || st.mode==='fail'){ showMenu(); return true; }
  return false;
};

/* ================= diagnostics ================= */
function diagnose(){
  var out = [];
  for(var i=0;i<LEVELS.length;i++){
    var L=LEVELS[i], issues=[];
    /* start pose clear */
    var o={x:L.start.x,y:L.start.y,w:CAR.L,h:CAR.W,a:L.start.a};
    for(var w=0;w<L.obs.length;w++) if(obbOverlap(o,L.obs[w])) issues.push('start-hits-obs');
    for(var p=0;p<L.pillars.length;p++) if(circleObb(L.pillars[p].x,L.pillars[p].y,L.pillars[p].r,o)) issues.push('start-hits-pillar');
    /* target vs obstacles */
    for(var w2=0;w2<L.obs.length;w2++) if(obbOverlap(L.target, L.obs[w2])) issues.push('target-overlaps-obs');
    for(var p2=0;p2<L.pillars.length;p2++) if(circleObb(L.pillars[p2].x,L.pillars[p2].y,L.pillars[p2].r,L.target)) issues.push('target-overlaps-pillar');
    /* target fits car */
    var mn=Math.min(L.target.w,L.target.h), mx=Math.max(L.target.w,L.target.h);
    if(mn < CAR.W+6) issues.push('target-too-narrow');
    if(mx < CAR.L+6) issues.push('target-too-short');
    /* min gap between target and nearest obstacle (approx, axis aligned bbox) */
    out.push({level:i+1, name:L.name, issues:issues, target:[Math.round(L.target.w),Math.round(L.target.h)]});
  }
  return out;
}

/* ================= boot ================= */
load();
initGL();
initSparks();
resizeGL();
window.addEventListener('resize', function(){ resizeGL(); });
window.addEventListener('orientationchange', function(){ setTimeout(resizeGL, 150); });
updateHud();
buildLevel(1);
updateCamera(0, true);
syncCar();
requestAnimationFrame(frame);
showMenu();

/* url hooks (screenshots / testing) */
var Q = new URLSearchParams(location.search);
if(Q.get('stats')==='1'){
  var rows = [];
  for(var si=0; si<LEVELS.length; si++){
    buildLevel(si);
    renderGL();
    var inf = renderer.info.render;
    rows.push({lvl: si+1, calls: inf.calls, tris: inf.triangles});
  }
  buildLevel(1);
  var sd = document.getElementById('diag');
  if(sd){ sd.hidden = false; sd.textContent = 'STATS:' + JSON.stringify(rows); }
}

if(Q.get('diag')==='1'){
  var d = document.getElementById('diag');
  d.hidden = false;
  d.textContent = 'DIAG:' + JSON.stringify(diagnose());
}
if(Q.has('level')){
  var li = parseInt(Q.get('level'),10)-1;
  if(isFinite(li)) startLevel(li);
}
if(Q.get('selftest')==='1'){
  var R = {};
  /* 1: drive straight up into an open bay and stop inside it */
  startLevel(0);
  input.gas = true;
  for(var i=0;i<60*20 && st.mode==='play';i++){
    var T1 = LEVELS[0].target;
    var d1 = Math.hypot(st.car.x-T1.x, st.car.y-T1.y);
    if(d1 < 175) input.gas = false;
    update(1/60);
  }
  R.parkMode = st.mode;
  R.parkPos = [Math.round(st.car.x), Math.round(st.car.y)];
  R.parkCrashes = st.crashes;
  R.parkStars = save.stars[1] || 0;
  input.gas = false;

  /* 2: reverse into the bottom wall -> must cost a life and never pass through */
  startLevel(0);
  input.rev = true;
  var minY = -1e9, y0 = st.car.y;
  for(var j=0;j<60*8 && st.mode==='play';j++){
    update(1/60);
    if(st.car.y > minY) minY = st.car.y;
  }
  R.crashLives = st.lives;
  R.crashCount = st.crashes;
  R.maxY = Math.round(minY);
  R.stillInside = minY < 740;
  input.rev = false;

  /* 3: timer expiry fails the level */
  startLevel(0);
  for(var k=0;k<60*60 && st.mode==='play';k++) update(1/60);
  R.timeoutMode = st.mode;
  R.timeoutRemaining = +st.remaining.toFixed(1);

  /* 4: progress persisted */
  R.saved = localStorage.getItem('omarParking.v1');

  var dd = document.getElementById('diag');
  dd.hidden = false;
  dd.textContent = 'SELFTEST:' + JSON.stringify(R);
  startLevel(0);
  hideOverlay();
}
if(Q.get('shot')==='midpark' && st.car){
  var T = LEVELS[st.level].target;
  var ca = Math.cos(T.a), sa = Math.sin(T.a);
  st.car.x = T.x - ca*54 - sa*16;
  st.car.y = T.y - sa*54 + ca*16;
  st.car.a = T.a - 0.42;
  st.car.steer = 0.45;
  st.car.speed = 0;
  st.frozen = true;
  syncCar();
  updateCamera(0, true);
  hideHint();
}
if(Q.get('shot')==='win' && st.car){
  var T2 = LEVELS[st.level].target;
  st.car.x = T2.x; st.car.y = T2.y; st.car.a = T2.a; st.car.speed = 0;
  st.remaining = LEVELS[st.level].time - LEVELS[st.level].t3 + 4;
  st.crashes = 0;
  win();
  var st8 = document.querySelectorAll('.stars .s');
  for(var si=0; si<st8.length; si++){ st8[si].style.animation = 'none'; }
}
