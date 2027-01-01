// Visual motion only. Distance follows the existing lane simulation, so
// slow/stun never reset the phase. Stride lengths are in model world units.
const TAU=Math.PI*2;
const profiles={
  goblin:[.66,.86,.075,.15,.10,.55], skeleton:[.76,.70,.055,.09,.08,.70],
  orc:[.90,.69,.045,.12,.09,.48], knight:[.81,.51,.025,.055,.045,.25],
  troll:[1.05,.57,.047,.16,.13,.35], golem:[1.13,.40,.022,.09,.12,.25],
  healer:[.75,.47,.035,.065,.05,.22], recruit:[.76,.76,.048,.12,.06,.65],
};
export const ease=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);};
export const mix=(a,b,k)=>a+(b-a)*k;
export function motionPhase(distance,size,kind,offset=0){
  return distance/((profiles[kind]?.[0]||.8)*Math.max(.5,size))*TAU+offset;
}
export function walkPose(kind,ph,time,activity){
  const [,swing,lift,lean,roll,arms]=profiles[kind]||profiles.recruit;
  const s=Math.sin(ph),c=Math.cos(ph),a=activity;
  // Alternate load-bearing steps. Hip/shoulder counter-motion and a
  // stronger backswing distinguish heavy walkers and armed characters.
  return {left:swing*a*s,right:-swing*a*s,armL:-.12-arms*a*s*.76,
    armR:(kind==='healer'?-.63:-.48)+arms*a*s*.62,
    y:lift*a*(.35+.65*c*c)+.006*Math.sin(time*2.7)*(1-a),
    pitch:lean*a+.045*a*Math.sin(ph*2),yaw:-s*a*.10,roll:s*roll*a,
    cape:.18+.12*a+.08*a*Math.sin(ph-.65)};
}
export function flightPose(kind,time,offset){
  const drake=kind==='drake', ph=time*(drake?7:16)+offset;
  return {wing:Math.sin(ph)*(drake?.63:.90)+.12*Math.sin(ph*2),
    pitch:(drake?.075:.10)*Math.cos(ph),y:1+(drake?.095:.055)*Math.sin(ph-.55),
    roll:.065*Math.sin(time*2+offset)};
}
export function fallPose(k,start,fly){
  const f=ease(k*2.2),sink=ease((k-.53)/.47);
  return {x:mix(start.x,-1.45,f),y:mix(start.y,fly?.06:0,f)-sink*(fly?.22:.42),
    z:mix(start.z,fly?1.2:.17,f)};
}
