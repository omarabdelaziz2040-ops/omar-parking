/* ================= particles ================= */
function spawnSparks(x,y){
  for(var i=0;i<16;i++){
    var a=Math.random()*Math.PI*2, sp=40+Math.random()*180;
    st.particles.push({
      x:x, y:y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      life:0.5+Math.random()*0.35, max:0.85,
      c: Math.random()<0.5 ? '#ffd166' : '#ff7b3c'
    });
  }
}
function stepParticles(dt){
  for(var i=st.particles.length-1;i>=0;i--){
    var q=st.particles[i];
    q.x+=q.vx*dt; q.y+=q.vy*dt;
    q.vx*=0.92; q.vy*=0.92;
    q.life-=dt;
    if(q.life<=0) st.particles.splice(i,1);
  }
}

