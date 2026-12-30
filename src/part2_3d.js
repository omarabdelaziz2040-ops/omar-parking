/* ================= 3D world (three.js) ================= */
var scene, camera, renderer, rootGroup, carGroup, playerWheels = [], playerSpins = [], playerTailMat = null, targetMesh = null, shadowLight = null;
var matCache = {};
var camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
var camYaw = 0, camFovTarget = 58;
var shakeV = new THREE.Vector3();

function M(key, make){
  if(!matCache[key]) matCache[key] = make();
  return matCache[key];
}
function lambert(hex){
  return M('L'+hex, function(){ return new THREE.MeshLambertMaterial({color:hex}); });
}
function phong(hex, shin, spec){
  return M('P'+hex+'_'+shin, function(){
    return new THREE.MeshPhongMaterial({color:hex, shininess:shin||40, specular:spec||0x2a2a2a});
  });
}

function initGL(){
  var stage = document.getElementById('stage');
  renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 1.4));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'cv';
  stage.insertBefore(renderer.domElement, stage.firstChild);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0f14);
  scene.fog = new THREE.Fog(0x0a0f14, 760, 1700);

  camera = new THREE.PerspectiveCamera(56, 1, 1, 3200);

  scene.add(new THREE.HemisphereLight(0xcddff2, 0x2a2f35, 0.72));
  scene.add(new THREE.AmbientLight(0x4a5560, 0.55));

  var dir = new THREE.DirectionalLight(0xfff2de, 1.2);
  dir.position.set(260, 430, 120);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  var sc = dir.shadow.camera;
  sc.left = -480; sc.right = 480; sc.top = 600; sc.bottom = -600; sc.near = 60; sc.far = 1500;
  dir.shadow.bias = -0.0012;
  dir.shadow.normalBias = 1.2;
  scene.add(dir);
  scene.add(dir.target);
  shadowLight = dir;

  rootGroup = new THREE.Group();
  scene.add(rootGroup);

  carGroup = buildCar(0xeef1f4, true);
  scene.add(carGroup);
}

/* ---------- car ---------- */
var geoCache = {};
function G(key, make){
  if(!geoCache[key]) geoCache[key] = make();
  return geoCache[key];
}

var CARPART_CACHE = null;
function carParts(){
  if(CARPART_CACHE) return CARPART_CACHE;
  var L = CAR.L, W = CAR.W;
  var box = function(w,h,d){ return new THREE.BoxGeometry(w,h,d); };
  var P = [];
  var LIFT = 2.5;
  function add(k, geo, x, y, z, rz){ P.push({k:k, geo:geo, p:[x, y + LIFT, z], rz:rz||0}); }

  /* lower body, main body, stepped bonnet and boot */
  add('body', G('sill', function(){ return box(L*0.97, 11, W*0.97); }), 0, 14, 0);
  add('body', G('body', function(){ return box(L*0.99, 15, W); }), 0, 23.5, 0);
  add('body', G('bonnet', function(){ return box(L*0.30, 7, W*0.94); }), L*0.30, 31.5, 0);
  add('body', G('boot', function(){ return box(L*0.26, 7, W*0.92); }), -L*0.35, 32, 0);
  add('body', G('nose', function(){ return box(16, 4, W*0.92); }), L*0.40, 32.5, 0, -0.34);

  /* cabin: low roofline */
  add('body', G('cabin', function(){ return box(L*0.42, 10, W*0.90); }), -L*0.03, 34, 0);
  add('body', G('roof', function(){ return box(L*0.34, 4, W*0.72); }), -L*0.05, 40.5, 0);
  add('glass', G('windscreen', function(){ return box(4, 14, W*0.80); }), L*0.185, 34, 0, 0.44);
  add('glass', G('rearwin', function(){ return box(4, 13, W*0.78); }), -L*0.245, 34, 0, -0.48);
  add('glass', G('sideglass', function(){ return box(L*0.34, 8, 2); }), -L*0.03, 36.5, W*0.44);
  add('glass', G('sideglass', function(){ return box(L*0.34, 8, 2); }), -L*0.03, 36.5, -W*0.44);

  /* wheel arch flares, wider than the body */
  var flare = G('flare', function(){ return box(L*0.30, 13, 6); });
  add('body', flare, L*0.30, 26, W*0.52);
  add('body', flare, L*0.30, 26, -W*0.52);
  add('body', flare, -L*0.30, 26, W*0.52);
  add('body', flare, -L*0.30, 26, -W*0.52);

  /* front and rear furniture */
  add('dark', G('grille', function(){ return box(3, 7, W*0.46); }), L*0.495, 22, 0);
  add('plate', G('plateF', function(){ return box(2, 5, 14); }), L*0.505, 17, 0);
  add('plate', G('plateR', function(){ return box(2, 5, 14); }), -L*0.505, 19, 0);
  add('dark', G('bumpF', function(){ return box(6, 8, W*0.96); }), L*0.47, 16, 0);
  add('dark', G('bumpR', function(){ return box(6, 8, W*0.96); }), -L*0.47, 16, 0);

  var head = G('head', function(){ return box(4, 6, 11); });
  add('lamp', head, L*0.485, 28.5, 13);
  add('lamp', head, L*0.485, 28.5, -13);
  var tail = G('tailb', function(){ return box(4, 6, 11); });
  add('tail', tail, -L*0.485, 29.5, 13);
  add('tail', tail, -L*0.485, 29.5, -13);

  var mirGeo = G('mirror', function(){ return box(5, 3, 4); });
  add('body', mirGeo, L*0.23, 33.5, W*0.51);
  add('body', mirGeo, L*0.23, 33.5, -W*0.51);

  CARPART_CACHE = P;
  return P;
}

function carWheelSpots(){
  var L = CAR.L, W = CAR.W;
  return [[L*0.30, W*0.5+0.8], [L*0.30, -W*0.5-0.8], [-L*0.30, W*0.5+0.8], [-L*0.30, -W*0.5-0.8]];
}

function wheelGeos(){
  var tireGeo = G('tire', function(){
    var geo = new THREE.CylinderGeometry(10.5, 10.5, 9, 16);
    geo.rotateX(Math.PI/2);
    return geo;
  });
  var rimGeo = G('rim', function(){
    var geo = new THREE.CylinderGeometry(5.6, 5.6, 8.4, 10);
    geo.rotateX(Math.PI/2);
    return geo;
  });
  var spokeGeo = G('spoke', function(){ return new THREE.BoxGeometry(2.2, 9, 1.5); });
  return {tire:tireGeo, rim:rimGeo, spoke:spokeGeo};
}

function buildCar(colorHex, isPlayer){
  var g = new THREE.Group();
  var bodyG = new THREE.Group();
  g.add(bodyG);

  var bodyMat = phong(colorHex, 90, 0x4a4a4a);
  var glassMat = M('glass', function(){ return new THREE.MeshPhongMaterial({color:0x0a1016, shininess:120, specular:0x8fb4cc}); });
  var tireMat = M('tire', function(){ return new THREE.MeshLambertMaterial({color:0x121417}); });
  var rimMat = M('rim', function(){ return new THREE.MeshPhongMaterial({color:0x9aa3ab, shininess:80, specular:0x666666}); });
  var lampMat = M('lamp', function(){ return new THREE.MeshBasicMaterial({color:0xf2f6e8}); });
  var tailMat = isPlayer
    ? new THREE.MeshBasicMaterial({color:0x7e1a1c})
    : M('tail', function(){ return new THREE.MeshBasicMaterial({color:0x7e1a1c}); });
  var darkMat = M('dark', function(){ return new THREE.MeshLambertMaterial({color:0x1e2226}); });
  var plateMat = M('plate', function(){ return new THREE.MeshLambertMaterial({color:0xc9cfd4}); });

  var parts = carParts();
  for(var i=0;i<parts.length;i++){
    var pt = parts[i];
    var mat = pt.k === 'body' ? bodyMat
            : pt.k === 'glass' ? glassMat
            : pt.k === 'lamp' ? lampMat
            : pt.k === 'tail' ? tailMat
            : pt.k === 'plate' ? plateMat
            : darkMat;
    var m = new THREE.Mesh(pt.geo, mat);
    m.position.set(pt.p[0], pt.p[1], pt.p[2]);
    if(pt.rz) m.rotation.z = pt.rz;
    m.castShadow = true;
    bodyG.add(m);
  }

  var wg = wheelGeos();
  var wheels = [], spins = [];
  var spots = carWheelSpots();
  for(var w=0;w<4;w++){
    var steerG = new THREE.Group();
    steerG.position.set(spots[w][0], 10.5, spots[w][1]);
    var spinG = new THREE.Group();
    var tire = new THREE.Mesh(wg.tire, tireMat);
    tire.castShadow = true;
    spinG.add(tire);
    spinG.add(new THREE.Mesh(wg.rim, rimMat));
    for(var k=0;k<3;k++){
      var spoke = new THREE.Mesh(wg.spoke, darkMat);
      spoke.rotation.z = k*Math.PI/3;
      spinG.add(spoke);
    }
    steerG.add(spinG);
    g.add(steerG);
    wheels.push(steerG);
    spins.push(spinG);
  }
  g.userData.body = bodyG;
  g.userData.wheels = wheels;
  g.userData.spins = spins;
  g.userData.tail = tailMat;
  if(isPlayer){ playerWheels = wheels; playerSpins = spins; playerTailMat = tailMat; }
  return g;
}

/* ---------- static geometry batching ---------- */
function GeoBin(){ this.bins = {}; }
GeoBin.prototype.add = function(key, geo, mat4){
  var g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(mat4);
  var b = this.bins[key] || (this.bins[key] = {p:[], n:[], u:[]});
  var pa = g.attributes.position.array, na = g.attributes.normal.array;
  var ua = g.attributes.uv ? g.attributes.uv.array : null;
  for(var i=0;i<pa.length;i++) b.p.push(pa[i]);
  for(i=0;i<na.length;i++) b.n.push(na[i]);
  if(ua){ for(i=0;i<ua.length;i++) b.u.push(ua[i]); }
  else { for(i=0;i<pa.length/3*2;i++) b.u.push(0); }
  g.dispose();
};
GeoBin.prototype.meshes = function(matFor, cast, receive){
  var out = [];
  for(var key in this.bins){
    var b = this.bins[key];
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    geo.computeBoundingSphere();
    geo.userData.temp = true;
    var m = new THREE.Mesh(geo, matFor(key));
    m.castShadow = cast;
    m.receiveShadow = receive;
    out.push(m);
  }
  return out;
};

function staticMat(key){
  if(key.charAt(0) === 'c') return phong(key.slice(1), 90, 0x4a4a4a);
  if(key === 'glass') return M('glass', function(){ return new THREE.MeshPhongMaterial({color:0x0a1016, shininess:120, specular:0x8fb4cc}); });
  if(key === 'tire') return M('tire', function(){ return new THREE.MeshLambertMaterial({color:0x121417}); });
  if(key === 'rim') return M('rim', function(){ return new THREE.MeshPhongMaterial({color:0x9aa3ab, shininess:80, specular:0x666666}); });
  if(key === 'lamp') return M('lamp', function(){ return new THREE.MeshBasicMaterial({color:0xf2f6e8}); });
  if(key === 'tail') return M('tail', function(){ return new THREE.MeshBasicMaterial({color:0x7e1a1c}); });
  if(key === 'plate') return M('plate', function(){ return new THREE.MeshLambertMaterial({color:0xc9cfd4}); });
  if(key === 'wall') return lambert(0x5b6672);
  if(key === 'kerb') return lambert(0x3c4550);
  if(key === 'walltop') return lambert(0x5d6772);
  if(key === 'pillar') return lambert(0x8a939d);
  if(key === 'ring') return lambert(0xf0b429);
  return M('dark', function(){ return new THREE.MeshLambertMaterial({color:0x1e2226}); });
}

function addStaticCar(bin, colorHex, x, y, a){
  var carM = new THREE.Matrix4().makeRotationY(-a);
  carM.setPosition(x, 0, y);
  var parts = carParts();
  var tmp = new THREE.Matrix4();
  for(var i=0;i<parts.length;i++){
    var pt = parts[i];
    var key = pt.k === 'body' ? ('c' + colorHex) : pt.k;
    tmp.makeRotationZ(pt.rz || 0);
    tmp.setPosition(pt.p[0], pt.p[1], pt.p[2]);
    var m = carM.clone().multiply(tmp);
    bin.add(key, pt.geo, m);
  }
  var wg = wheelGeos();
  var spots = carWheelSpots();
  for(var w=0;w<4;w++){
    tmp.makeTranslation(spots[w][0], 10.5, spots[w][1]);
    var wm = carM.clone().multiply(tmp);
    bin.add('tire', wg.tire, wm);
    bin.add('rim', wg.rim, wm);
    for(var k=0;k<3;k++){
      var sm = new THREE.Matrix4().makeRotationZ(k*Math.PI/3);
      sm.setPosition(0, 0, 0);
      var m2 = wm.clone().multiply(sm);
      bin.add('dark', wg.spoke, m2);
    }
  }
}

/* ---------- ground texture ---------- */
function makeGroundTexture(L){
  var cw = 512, ch = Math.round(512 * WORLD.h / WORLD.w);
  var cv2 = document.createElement('canvas');
  cv2.width = cw; cv2.height = ch;
  var g = cv2.getContext('2d');
  var sx = cw / WORLD.w, sy = ch / WORLD.h;

  g.fillStyle = '#22262b';
  g.fillRect(0, 0, cw, ch);
  for(var i=0;i<5200;i++){
    var x = Math.random()*cw, y = Math.random()*ch;
    var v = 28 + Math.random()*22;
    g.fillStyle = 'rgba(' + (v|0) + ',' + ((v+4)|0) + ',' + ((v+10)|0) + ',' + (0.25+Math.random()*0.55).toFixed(2) + ')';
    g.fillRect(x, y, 2, 2);
  }

  g.strokeStyle = 'rgba(232,238,245,0.55)';
  g.lineWidth = Math.max(2, 3*sx);
  for(var c=0;c<L.cars.length;c++){
    var pc = L.cars[c];
    g.save();
    g.translate(pc.x*sx, pc.y*sy);
    g.rotate(pc.a);
    var w = (pc.w + 22) * sx, h = (pc.h + 22) * sy;
    g.strokeRect(-w/2, -h/2, w, h);
    g.restore();
  }
  var tex = new THREE.CanvasTexture(cv2);
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* ---------- target decal ---------- */
function makeTargetTexture(w, h){
  var s = 256;
  var cv2 = document.createElement('canvas');
  cv2.width = s; cv2.height = Math.round(s * h / w);
  var g = cv2.getContext('2d');
  var W = cv2.width, H = cv2.height;
  g.clearRect(0,0,W,H);
  g.fillStyle = 'rgba(47,191,113,0.26)';
  g.fillRect(0,0,W,H);
  g.strokeStyle = 'rgba(126,240,176,0.95)';
  g.lineWidth = Math.max(4, W*0.035);
  g.setLineDash([W*0.10, W*0.07]);
  g.strokeRect(g.lineWidth/2, g.lineWidth/2, W-g.lineWidth, H-g.lineWidth);
  g.setLineDash([]);
  g.fillStyle = 'rgba(160,245,196,0.55)';
  g.font = 'bold ' + Math.round(Math.min(W,H)*0.5) + 'px Cairo, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P', W/2, H/2);
  var tex = new THREE.CanvasTexture(cv2);
  tex.anisotropy = 4;
  return tex;
}

/* ---------- level build ---------- */
function disposeTree(obj){
  obj.traverse(function(o){
    if(o.isMesh){
      if(o.geometry && !o.geometry.userData.shared) { /* cached geometries stay */ }
    }
  });
}

function buildLevel(idx){
  var L = LEVELS[idx];
  while(rootGroup.children.length){
    var o = rootGroup.children.pop();
    if(o.material && o.material.map && o.material.userData.tempMap) o.material.map.dispose();
    if(o.material && o.material.userData.temp) o.material.dispose();
    if(o.geometry && o.geometry.userData.temp) o.geometry.dispose();
  }

  var groundGeo = new THREE.PlaneGeometry(WORLD.w, WORLD.h);
  groundGeo.userData.temp = true;
  var groundMat = new THREE.MeshLambertMaterial({map: makeGroundTexture(L)});
  groundMat.userData.temp = true;
  var ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI/2;
  ground.position.set(WORLD.w/2, 0, WORLD.h/2);
  ground.receiveShadow = true;
  rootGroup.add(ground);

  var bin = new GeoBin();
  var m4 = new THREE.Matrix4();

  /* walls, one merged mesh per material */
  for(var i=0;i<L.walls.length;i++){
    var w = L.walls[i];
    var onEdge = (w.x - w.w/2 <= 1) || (w.x + w.w/2 >= WORLD.w - 1) ||
                 (w.y - w.h/2 <= 1) || (w.y + w.h/2 >= WORLD.h - 1);
    var wh = onEdge ? 17 : 44;
    var geo = new THREE.BoxGeometry(w.w, wh, w.h);
    m4.makeTranslation(w.x, wh/2, w.y);
    bin.add(onEdge ? 'kerb' : 'wall', geo, m4);
    if(!onEdge){
      var capGeo = new THREE.BoxGeometry(w.w + 5, 6, w.h + 5);
      m4.makeTranslation(w.x, wh + 3, w.y);
      bin.add('walltop', capGeo, m4);
    }
    geo.dispose();
  }

  /* pillars */
  for(var p=0;p<L.pillars.length;p++){
    var pl = L.pillars[p];
    var cg = new THREE.CylinderGeometry(pl.r, pl.r, 96, 12);
    m4.makeTranslation(pl.x, 48, pl.y);
    bin.add('pillar', cg, m4);
    var ringGeo = new THREE.CylinderGeometry(pl.r*1.12, pl.r*1.12, 10, 12);
    m4.makeTranslation(pl.x, 26, pl.y);
    bin.add('ring', ringGeo, m4);
    cg.dispose();
    ringGeo.dispose();
  }

  /* parked cars, merged */
  for(var c=0;c<L.cars.length;c++){
    var pc = L.cars[c];
    addStaticCar(bin, pc.c, pc.x, pc.y, pc.a);
  }

  var merged = bin.meshes(staticMat, true, true);
  for(var mi=0;mi<merged.length;mi++) rootGroup.add(merged[mi]);

  var tGeo = new THREE.PlaneGeometry(L.target.w, L.target.h);
  tGeo.userData.temp = true;
  var tMat = new THREE.MeshBasicMaterial({
    map: makeTargetTexture(L.target.w, L.target.h),
    transparent: true, opacity: 0.95, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  tMat.userData.temp = true;
  targetMesh = new THREE.Mesh(tGeo, tMat);
  targetMesh.rotation.x = -Math.PI/2;
  targetMesh.rotation.z = -L.target.a;
  targetMesh.position.set(L.target.x, 0.7, L.target.y);
  rootGroup.add(targetMesh);

  /* outer kerb strip for depth */
  var kerbMat = lambert(0x0f1419);
  var kerb = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.w + 220, WORLD.h + 220), kerbMat);
  kerb.rotation.x = -Math.PI/2;
  kerb.position.set(WORLD.w/2, -1.2, WORLD.h/2);
  kerb.receiveShadow = true;
  rootGroup.add(kerb);
}

/* ---------- per frame sync ---------- */
function syncCar(){
  if(!st.car) return;
  var c = st.car;
  carGroup.position.set(c.x, 0, c.y);
  carGroup.rotation.y = -c.a;

  var now = st.t || 0;
  var dtc = st._syncT == null ? 0 : Math.min(0.05, Math.max(0, now - st._syncT));
  st._syncT = now;

  /* body lean and pitch */
  var ud = carGroup.userData;
  if(ud && ud.body){
    var lat = (c.speed*c.speed*Math.tan(c.steer))/CAR.wb;
    var rollT = clamp(lat*0.00024, -0.09, 0.09);
    var pitchT = clamp((c.acc||0)*0.00013, -0.05, 0.05);
    ud.body.rotation.x += (-rollT - ud.body.rotation.x)*0.16;
    ud.body.rotation.z += (pitchT - ud.body.rotation.z)*0.16;
  }

  /* front wheels steer, all four roll */
  if(playerWheels.length){
    playerWheels[0].rotation.y = -c.steer;
    playerWheels[1].rotation.y = -c.steer;
  }
  if(playerSpins.length){
    st.wheelRoll = (st.wheelRoll || 0) - (c.speed*dtc)/10;
    for(var i=0;i<playerSpins.length;i++) playerSpins[i].rotation.z = st.wheelRoll;
  }

  /* brake lights */
  if(playerTailMat){
    var braking = (typeof input !== 'undefined') && (input.rev || ((c.acc||0) < -1));
    playerTailMat.color.setHex(braking ? 0xff4444 : 0x8f2226);
  }

  /* keep the shadow map centred on the car for crisp shadows */
  if(shadowLight){
    shadowLight.position.set(c.x + 210, 400, c.y + 130);
    shadowLight.target.position.set(c.x, 0, c.y);
    shadowLight.target.updateMatrixWorld();
  }

  if(targetMesh){
    var pulse = 0.72 + 0.28*Math.sin(st.t*3.2);
    targetMesh.material.opacity = st.aligned ? 1 : 0.55 + 0.25*pulse;
  }
}

function angDiff(a, b){
  var d = (a - b) % (Math.PI*2);
  if(d > Math.PI) d -= Math.PI*2;
  if(d < -Math.PI) d += Math.PI*2;
  return d;
}

function updateCamera(dt, instant){
  if(!st.car){
    camera.position.set(WORLD.w/2, 560, WORLD.h/2 + 300);
    camera.lookAt(WORLD.w/2, 0, WORLD.h/2);
    return;
  }
  var c = st.car;
  var spd = Math.min(1, Math.abs(c.speed)/CAR.maxF);

  if(instant){
    camYaw = c.a;
  } else {
    camYaw += angDiff(c.a, camYaw) * (1 - Math.pow(0.0009, Math.min(dt, 0.05)));
  }

  var back = 190 + 28*spd;
  var up = 114 + 14*spd;
  var fx = Math.cos(camYaw), fz = Math.sin(camYaw);
  var want = new THREE.Vector3(c.x - fx*back, up, c.y - fz*back);
  var look = new THREE.Vector3(c.x + fx*34, 26, c.y + fz*34);

  if(instant){ camPos.copy(want); camLook.copy(look); }
  else {
    var k = 1 - Math.pow(0.0022, Math.min(dt, 0.05));
    camPos.lerp(want, k);
    camLook.lerp(look, k);
  }

  var sx = 0, sy = 0;
  if(st.shake > 0){
    var m = st.shake*st.shake*10;
    sx = (Math.random()*2-1)*m; sy = (Math.random()*2-1)*m;
  }
  camera.position.set(camPos.x + sx, camPos.y + sy*0.6, camPos.z);
  camera.lookAt(camLook);

  camFovTarget = 60 + 7*spd;
  if(Math.abs(camera.fov - camFovTarget) > 0.12){
    camera.fov += (camFovTarget - camera.fov)*(instant ? 1 : 0.12);
    camera.updateProjectionMatrix();
  }
}

function resizeGL(){
  var stage = document.getElementById('stage');
  var w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
  var pr = Math.min(window.devicePixelRatio || 1, 1.4);
  if(renderer.__w === w && renderer.__h === h && renderer.__pr === pr && Math.abs(camera.aspect - w/h) < 0.001) return;
  renderer.__w = w; renderer.__h = h; renderer.__pr = pr;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function renderGL(){
  renderer.render(scene, camera);
}
