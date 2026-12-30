var D2R = Math.PI/180;
var WORLD = {w:600, h:800};
var CAR = {L:92, W:44, wb:58, maxF:238, maxR:138, accel:255, brake:650, drag:170,
           maxSteer:0.66, steerRate:3.9, steerReturn:7.2};
var MAX_LIVES = 3;
var SAVE_KEY = 'omarParking.v1';
var PAL = ['#e9edf0','#b9c0c7','#6f767d','#23272b','#7a1f22','#1f2a44','#d7dbde','#8c939a','#4a5057'];

/* ================= math helpers ================= */
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function rr(g,x,y,w,h,r){
  r = Math.min(r, Math.abs(w)/2, Math.abs(h)/2);
  g.beginPath();
  g.moveTo(x+r,y);
  g.arcTo(x+w,y,x+w,y+h,r);
  g.arcTo(x+w,y+h,x,y+h,r);
  g.arcTo(x,y+h,x,y,r);
  g.arcTo(x,y,x+w,y,r);
  g.closePath();
}
function corners(o){
  var c=Math.cos(o.a), s=Math.sin(o.a), hw=o.w/2, hh=o.h/2;
  return [
    {x:o.x + c*hw - s*hh, y:o.y + s*hw + c*hh},
    {x:o.x - c*hw - s*hh, y:o.y - s*hw + c*hh},
    {x:o.x - c*hw + s*hh, y:o.y - s*hw - c*hh},
    {x:o.x + c*hw + s*hh, y:o.y + s*hw - c*hh}
  ];
}
function axesOf(o){
  var c=Math.cos(o.a), s=Math.sin(o.a);
  return [{x:c,y:s},{x:-s,y:c}];
}
function range(pts, ax){
  var mn=Infinity, mx=-Infinity;
  for(var i=0;i<pts.length;i++){
    var d = pts[i].x*ax.x + pts[i].y*ax.y;
    if(d<mn) mn=d; if(d>mx) mx=d;
  }
  return [mn,mx];
}
function obbOverlap(a,b){
  var pa=corners(a), pb=corners(b), ax=axesOf(a).concat(axesOf(b));
  for(var i=0;i<4;i++){
    var ra=range(pa,ax[i]), rb=range(pb,ax[i]);
    if(ra[1] < rb[0] || rb[1] < ra[0]) return false;
  }
  return true;
}
function circleObb(cx,cy,r,o){
  var dx=cx-o.x, dy=cy-o.y, c=Math.cos(-o.a), s=Math.sin(-o.a);
  var lx=dx*c-dy*s, ly=dx*s+dy*c;
  var qx=clamp(lx,-o.w/2,o.w/2), qy=clamp(ly,-o.h/2,o.h/2);
  var ex=lx-qx, ey=ly-qy;
  return ex*ex+ey*ey <= r*r;
}
function pointInObb(px,py,o,inset){
  inset = inset||0;
  var dx=px-o.x, dy=py-o.y, c=Math.cos(-o.a), s=Math.sin(-o.a);
  var lx=dx*c-dy*s, ly=dx*s+dy*c;
  return Math.abs(lx) <= o.w/2-inset && Math.abs(ly) <= o.h/2-inset;
}

/* ================= levels ================= */
/* walls/pillars/cars in world units; target = [x,y,w,h,angleDeg] */
var RAW = [
{ n:'موقف فاضي', t:45, t2:30, t3:18, start:[300,720,-90], target:[300,200,90,140,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]], cars:[], pil:[] },

{ n:'أول مكان', t:55, t2:36, t3:23, start:[300,730,-90], target:[300,170,86,140,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[110,170,-90,2],[200,170,-90,0],[400,170,-90,1],[490,170,-90,3]], pil:[] },

{ n:'الممر الضيق', t:65, t2:42, t3:27, start:[110,730,-90], target:[300,170,80,136,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800],[190,330,380,20]],
  cars:[[222,170,-90,4],[378,170,-90,5]], pil:[] },

{ n:'ركنة بالخلف', t:70, t2:46, t3:29, start:[140,640,-90], target:[470,300,140,88,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[470,196,0,6],[470,404,0,7]], pil:[] },

{ n:'الأعمدة', t:65, t2:42, t3:26, start:[300,722,-90], target:[300,140,90,136,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[180,140,-90,0],[420,140,-90,2]], pil:[[200,470,26],[400,470,26],[300,330,22]] },

{ n:'المنعطف', t:75, t2:50, t3:32, start:[110,730,-90], target:[150,180,92,140,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800],[180,480,360,20]],
  cars:[[60,180,-90,3],[250,180,-90,4]], pil:[] },

{ n:'ركنة مايلة', t:75, t2:50, t3:31, start:[300,720,-90], target:[300,210,96,146,35],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[389,272,35,5],[211,148,35,6]], pil:[] },

{ n:'زحمة', t:80, t2:54, t3:35, start:[300,722,-90], target:[360,150,84,140,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[90,150,-90,0],[180,150,-90,1],[270,150,-90,2],[450,150,-90,3],[540,150,-90,4],
        [140,430,90,5],[230,430,90,6],[320,430,90,7],[470,430,90,0]], pil:[] },

{ n:'ممر بالخلف', t:85, t2:58, t3:38, start:[200,726,-90], target:[105,340,150,88,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800],
         [340,200,20,300],[190,600,340,20]],
  cars:[[105,230,0,1],[105,450,0,2]], pil:[] },

{ n:'زجزاج', t:85, t2:58, t3:38, start:[110,726,-90], target:[480,180,86,132,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800],
         [150,610,300,20],[450,430,300,20]],
  cars:[[370,180,-90,3],[560,180,-90,4]], pil:[] },

{ n:'جراج مزدحم', t:90, t2:62, t3:42, start:[300,722,-90], target:[300,150,80,132,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800]],
  cars:[[90,150,-90,7],[200,150,-90,5],[400,150,-90,6],[510,150,-90,0]],
  pil:[[200,300,24],[400,300,24],[300,450,24],[150,610,24],[450,610,24]] },

{ n:'التحدي الأخير', t:95, t2:66, t3:46, start:[90,722,-90], target:[500,250,132,84,0],
  walls:[[300,8,600,16],[300,792,600,16],[8,400,16,800],[592,400,16,800],[300,690,284,20]],
  cars:[[500,148,0,1],[500,352,0,2]], pil:[[300,500,26],[160,380,26],[350,620,26]] }
];

var LEVELS = RAW.map(function(l){
  var L = {
    name:l.n, time:l.t, t2:l.t2, t3:l.t3,
    start:{x:l.start[0], y:l.start[1], a:l.start[2]*D2R},
    target:{x:l.target[0], y:l.target[1], w:l.target[2], h:l.target[3], a:l.target[4]*D2R},
    walls:l.walls.map(function(w){ return {x:w[0],y:w[1],w:w[2],h:w[3],a:0}; }),
    cars:l.cars.map(function(c){ return {x:c[0],y:c[1],a:c[2]*D2R,w:CAR.L,h:CAR.W,c:PAL[c[3]%PAL.length]}; }),
    pillars:l.pil.map(function(p){ return {x:p[0],y:p[1],r:p[2]}; })
  };
  L.obs = L.walls.concat(L.cars);
  return L;
});

/* ================= save ================= */
var save = {stars:{}, best:{}, unlocked:1, last:1, mute:false};
function load(){
  try{
    var raw = localStorage.getItem(SAVE_KEY);
    if(raw){
      var o = JSON.parse(raw);
      if(o && typeof o==='object'){
        save.stars = o.stars||{}; save.best = o.best||{};
        save.unlocked = Math.max(1, Math.min(LEVELS.length, o.unlocked||1));
        save.last = Math.max(1, Math.min(LEVELS.length, o.last||1));
        save.mute = !!o.mute;
      }
    }
  }catch(e){}
}
function persist(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }catch(e){}
}

/* ================= sound ================= */
var Snd = {
  ctx:null,
  init:function(){
    if(this.ctx) { if(this.ctx.state==='suspended') this.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    try{ this.ctx = new AC(); }catch(e){ this.ctx=null; }
  },
  tone:function(freq, dur, type, vol, slideTo){
    if(!this.ctx || save.mute) return;
    var t=this.ctx.currentTime;
    var o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type||'sine'; o.frequency.setValueAtTime(freq,t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo), t+dur);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(vol||0.12, t+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t+dur+0.02);
  },
  click:function(){ this.tone(520,0.07,'triangle',0.07); },
  crash:function(){
    if(!this.ctx || save.mute) return;
    var t=this.ctx.currentTime, dur=0.34, sr=this.ctx.sampleRate;
    var buf=this.ctx.createBuffer(1, Math.floor(sr*dur), sr), d=buf.getChannelData(0);
    for(var i=0;i<d.length;i++){
      var k=1-i/d.length;
      d[i]=(Math.random()*2-1)*k*k;
    }
    var src=this.ctx.createBufferSource(); src.buffer=buf;
    var f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.setValueAtTime(1800,t);
    f.frequency.exponentialRampToValueAtTime(240,t+dur);
    var g=this.ctx.createGain(); g.gain.setValueAtTime(0.4,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start(t);
    this.tone(70,0.22,'sine',0.3,40);
  },
  win:function(){
    var self=this;
    [523.25,659.25,783.99,1046.5].forEach(function(f,i){
      setTimeout(function(){ self.tone(f,0.22,'triangle',0.11); }, i*95);
    });
  },
  fail:function(){
    var self=this;
    [392,329.63,261.63].forEach(function(f,i){
      setTimeout(function(){ self.tone(f,0.26,'sawtooth',0.07); }, i*120);
    });
  },
  tick:function(){ this.tone(880,0.05,'square',0.04); }
};

