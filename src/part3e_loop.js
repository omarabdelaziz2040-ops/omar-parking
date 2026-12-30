/* ================= loop ================= */
var lastT = 0;
var sparkPoints = null, sparkGeo = null;
var arrowEl = document.getElementById('arrow');
var DBG = new URLSearchParams(location.search).get('cam');
function dbgDump(){
  var d = document.getElementById('diag');
  if(!d) return;
  d.hidden = false;
  var c = st.car;
  var v = new THREE.Vector3(c.x, 20, c.y).project(camera);
  d.textContent = 'DBG:' + JSON.stringify({
    car: c ? [Math.round(c.x), Math.round(c.y), +c.a.toFixed(2)] : null,
    cam: [Math.round(camera.position.x), Math.round(camera.position.y), Math.round(camera.position.z)],
    look: [Math.round(camLook.x), Math.round(camLook.y), Math.round(camLook.z)],
    ndc: [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)],
    kids: carGroup ? carGroup.children.length : -1,
    aspect: +camera.aspect.toFixed(3),
    size: [renderer.domElement.width, renderer.domElement.height],
    win: [window.innerWidth, window.innerHeight],
    doc: [document.documentElement.clientWidth, document.documentElement.clientHeight],
    stage: [document.getElementById('stage').clientWidth, document.getElementById('stage').clientHeight],
    carPos: carGroup ? [+carGroup.position.x.toFixed(1), +carGroup.position.y.toFixed(1), +carGroup.position.z.toFixed(1)] : null,
    carVis: carGroup ? carGroup.visible : null,
    dist: carGroup ? +camera.position.distanceTo(carGroup.position).toFixed(1) : null,
    chassisWorld: (function(){ var m = new THREE.Matrix4(); carGroup.updateWorldMatrix(true,true); carGroup.children[0].getWorldPosition(new THREE.Vector3()); var v = new THREE.Vector3(); carGroup.children[0].getWorldPosition(v); return [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]; })()
  });
}

function initSparks(){
  sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48*3), 3));
  var mat = new THREE.PointsMaterial({
    color:0xffc04d, size:8, sizeAttenuation:true,
    transparent:true, opacity:0, depthWrite:false
  });
  sparkPoints = new THREE.Points(sparkGeo, mat);
  sparkPoints.frustumCulled = false;
  scene.add(sparkPoints);
}

function updateSparks(){
  if(!sparkPoints) return;
  var arr = sparkGeo.attributes.position.array;
  var n = Math.min(st.particles.length, 48);
  for(var i=0;i<arr.length;i++) arr[i] = 0;
  for(var k=0;k<n;k++){
    var q = st.particles[k];
    arr[k*3] = q.x;
    arr[k*3+1] = 6 + Math.max(0, q.life) * 34;
    arr[k*3+2] = q.y;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkPoints.material.opacity = n ? 0.95 : 0;
}

function updateArrow(){
  if(st.mode !== 'play' || !st.car || !arrowEl){ if(arrowEl) arrowEl.classList.remove('on'); return; }
  var T = LEVELS[st.level].target, c = st.car;
  var dx = T.x - c.x, dy = T.y - c.y;
  var dist = Math.sqrt(dx*dx + dy*dy);
  if(dist < 170){ arrowEl.classList.remove('on'); return; }
  var fx = Math.cos(c.a), fy = Math.sin(c.a);
  var cross = fx*dy - fy*dx;
  var dot = fx*dx + fy*dy;
  var deg = Math.atan2(cross, dot) * 180/Math.PI;
  arrowEl.classList.add('on');
  arrowEl.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';
}

function decayFx(dt){
  if(st.shake > 0) st.shake = Math.max(0, st.shake - dt*3.2);
  if(st.flash > 0) st.flash = Math.max(0, st.flash - dt*2.6);
}

function update(dt){
  st.t += dt;
  if(st.invuln > 0) st.invuln -= dt;
  if(!st.frozen){
    st.remaining -= dt;
    if(st.remaining <= 0){ st.remaining = 0; updateHud(); fail('time'); return; }
  }
  stepCar(dt);
  checkPark(dt);
  stepParticles(dt);
  decayFx(dt);
  updateHud();
}

var PERF = new URLSearchParams(location.search).get('perf');
var perfPrev = 0, perfFirst = 0, perfMs = [];
function perfTick(ts){
  if(!perfFirst){ perfFirst = ts; perfPrev = ts; return; }
  perfMs.push(ts - perfPrev);
  perfPrev = ts;
  if(perfMs.length < 2) return;
  var el = document.getElementById('diag');
  var s2 = perfMs.slice(1).sort(function(a,b){ return a-b; });
  if(!s2.length) return;
  var info = renderer.info;
  if(el){
    el.hidden = false;
    el.textContent = 'PERF:' + JSON.stringify({
      frames: s2.length,
      ms_med: +s2[Math.floor(s2.length/2)].toFixed(2),
      ms_p90: +s2[Math.floor(s2.length*0.9)].toFixed(2),
      ms_max: +s2[s2.length-1].toFixed(2),
      fps_med: +(1000/s2[Math.floor(s2.length/2)]).toFixed(1),
      calls: info.render.calls,
      tris: info.render.triangles,
      geos: info.memory.geometries,
      texs: info.memory.textures,
      size: [renderer.domElement.width, renderer.domElement.height]
    });
  }
  PERF = null;
}

function frame(ts){
  if(!lastT) lastT = ts;
  var dt = Math.min(0.045, (ts - lastT)/1000);
  lastT = ts;
  if(st.mode === 'play' && !st.paused) update(dt);
  else { stepParticles(dt); decayFx(dt); }
  if(st.car){
    syncCar();
    updateCamera(dt, false);
  }
  updateSparks();
  updateArrow();
  if(DBG === 'car' && st.car){ rootGroup.visible = false; }
  if(DBG === 'top' && st.car){
    camera.position.set(st.car.x, 640, st.car.y + 1);
    camera.lookAt(st.car.x, 0, st.car.y);
  }
  resizeGL();
  renderGL();
  if(DBG) dbgDump();
  if(PERF) perfTick(ts);
  requestAnimationFrame(frame);
}
