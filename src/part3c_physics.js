/* ================= physics ================= */
function carObb(c){
  return {x:c.x, y:c.y, w:CAR.L, h:CAR.W, a:c.a};
}
function collides(x,y,a){
  var L=LEVELS[st.level];
  var o={x:x,y:y,w:CAR.L,h:CAR.W,a:a};
  for(var i=0;i<L.obs.length;i++) if(obbOverlap(o, L.obs[i])) return true;
  for(var p=0;p<L.pillars.length;p++){
    var pl=L.pillars[p];
    if(circleObb(pl.x,pl.y,pl.r,o)) return true;
  }
  return false;
}
function crash(){
  var c=st.car;
  if(st.invuln>0){ c.speed = -c.speed*0.2; return; }
  if(st.contact){
    /* still pressed against the same obstacle: bounce, do not drain lives */
    c.speed = -c.speed*0.25;
    st.shake = Math.max(st.shake, 0.45);
    return;
  }
  st.contact = {x:c.x, y:c.y};
  st.invuln = 0.85;
  st.crashes++;
  st.lives--;
  st.shake = 1;
  st.flash = 1;
  c.speed = -c.speed*0.32;
  spawnSparks(c.x+Math.cos(c.a)*CAR.L*0.42, c.y+Math.sin(c.a)*CAR.L*0.42);
  Snd.crash();
  showToast(st.lives>0 ? 'خبطة! فاضل '+st.lives : 'خبطة!');
  updateHud();
  if(st.lives<=0) fail('crash');
}
function stepCar(dt){
  var c = st.car;
  if(st.contact){
    var cdx=c.x-st.contact.x, cdy=c.y-st.contact.y;
    if(cdx*cdx+cdy*cdy > 34*34) st.contact = null;
  }
  /* steering */
  var si = (input.left?-1:0) + (input.right?1:0);
  var spd = Math.abs(c.speed);
  var lim = CAR.maxSteer * (1 - 0.42*Math.min(1, spd/CAR.maxF));
  var want = si*lim;
  var rate = si===0 ? CAR.steerReturn : CAR.steerRate;
  c.steer += clamp(want - c.steer, -rate*dt, rate*dt);

  /* throttle */
  var a = 0;
  if(input.gas) a += (c.speed < -1 ? CAR.brake : CAR.accel);
  if(input.rev) a -= (c.speed >  1 ? CAR.brake : CAR.accel*0.85);
  if(a === 0){
    var d = CAR.drag*dt;
    c.speed = Math.abs(c.speed) <= d ? 0 : c.speed - Math.sign(c.speed)*d;
  } else {
    c.speed += a*dt;
  }
  c.speed = clamp(c.speed, -CAR.maxR, CAR.maxF);
  c.acc = a;

  /* integrate with substeps */
  var total = c.speed*dt;
  var steps = Math.max(1, Math.ceil(Math.abs(total)/5));
  var sdt = dt/steps;
  for(var i=0;i<steps;i++){
    var nh = c.a + (c.speed/CAR.wb)*Math.tan(c.steer)*sdt;
    var nx = c.x + Math.cos(nh)*c.speed*sdt;
    var ny = c.y + Math.sin(nh)*c.speed*sdt;
    if(collides(nx,ny,nh)){ crash(); return; }
    c.x = nx; c.y = ny; c.a = nh;
  }
}
function checkPark(dt){
  var c=st.car, T=LEVELS[st.level].target;
  var cs = corners({x:c.x,y:c.y,w:CAR.L,h:CAR.W,a:c.a});
  var inside = true;
  for(var i=0;i<4;i++){ if(!pointInObb(cs[i].x, cs[i].y, T, 1.5)){ inside=false; break; } }
  st.aligned = inside;
  if(inside && Math.abs(c.speed) < 9){
    st.holdTime += dt;
    if(st.holdTime > 0.35) win();
  } else {
    st.holdTime = 0;
  }
}

