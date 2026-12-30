/* ================= state ================= */
var st = {
  mode:'menu', level:0, car:null, remaining:0, lives:MAX_LIVES, crashes:0,
  holdTime:0, particles:[], shake:0, flash:0, invuln:0, frozen:false, paused:false,
  t:0, aligned:false, timeLow:false, startedAt:0
};
var input = {left:false, right:false, gas:false, rev:false};

