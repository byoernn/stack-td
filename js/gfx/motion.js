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

// Two-bone sagittal IK. Inputs are the model's real bind-pose pivots;
// positions use Y up, Z forward. No allocations or raycasts in the solver.
export function legRig(hip,kneeLocal,foot){
  const [hy,hz]=[hip[1],hip[2]],ky=kneeLocal[1],kz=kneeLocal[2],
    sy=foot[1]-hy-ky,sz=foot[2]-hz-kz;
  return {hy,hz,fy:foot[1],fz:foot[2],thigh:Math.hypot(ky,kz),shin:Math.hypot(sy,sz),
    restA:Math.atan2(kz,-ky),restB:Math.atan2(sz,-sy)};
}
export function solveLeg(rig,y,z){
  const {thigh:l,shin:m,restA,restB}=rig;
  const r=Math.max(Math.abs(l-m)+.001,Math.min(l+m-.001,Math.hypot(y,z)));
  const d=-Math.acos(Math.max(-1,Math.min(1,(r*r-l*l-m*m)/(2*l*m))));
  const a=Math.atan2(z,-y)-Math.atan2(m*Math.sin(d),l+m*Math.cos(d));
  return {hip:restA-a,knee:restB-restA-d};
}
export function legCycle(kind,ph,activity,bodyY,pitch,rig){
  const f=((ph/TAU)%1+1)%1,stance=.58,step=(rig.thigh+rig.shin)*.36*activity;
  const s=f<stance?f/stance:(f-stance)/(1-stance);
  const forward=(f<stance?1-2*s:-1+2*ease(s))*step;
  const lift=f<stance?0:Math.sin(Math.PI*s)*Math.min(.075,(rig.thigh+rig.shin)*.21)*activity;
  const y=rig.fy+lift-bodyY,z=rig.fz+forward,c=Math.cos(pitch),p=Math.sin(pitch);
  return solveLeg(rig,c*y+p*z-rig.hy,-p*y+c*z-rig.hz);
}

// Each attack reaches a different wind-up and impact pose at a different
// point of its visual exit animation; this never changes combat timing.
const strikes={
  goblin:[.23,.43,-1.2,-1.50,-.85,-.22,.19,.28,-.38,.35,.23],
  skeleton:[.31,.53,-2.35,.20,-.75,-.10,.24,.31,-.42,.40,.22],
  orc:[.42,.60,-2.65,.24,-.67,-.10,.42,.38,-.50,.38,.32],
  troll:[.48,.65,-2.70,.38,-.50,-.04,.50,.29,-.40,.26,.30],
  golem:[.46,.65,-2.35,-.70,-.83,-.12,.38,.31,-.12,.12,.19],
  knight:[.33,.55,-1.75,-.75,-.62,-.18,.18,.27,-.55,.65,.25],
  recruit:[.27,.47,-.60,-1.32,-1.10,-.18,.23,.35,-.15,.10,.29],
  healer:[.40,.62,-1.45,-1.85,-.81,-.40,-.12,.18,-.18,.10,.14],
  ghost:[.29,.52,-1.05,-1.85,-.35,-.12,.37,.33,-.15,.15,.28],
  drake:[.35,.54,0,0,0,0,.47,.42,0,0,.42],
  bat:[.22,.48,0,0,0,0,.37,.30,0,0,.35],
  ram:[.37,.54,0,0,0,0,.06,.12,0,0,.20],
};
export function attackPose(kind,k,from){
  const [w,h,armWind,armHit,elbowWind,elbowHit,pitchHit,rush,yawWind,yawHit,rollHit]=strikes[kind]||strikes.skeleton;
  const wind=ease(k/w),hit=ease((k-w)/(h-w));
  const pose=(key,a,b)=>mix(mix(from[key]??0,a,wind),b,hit);
  const heavy=kind==='golem',ram=kind==='ram',fly=kind==='bat'||kind==='drake',hover=kind==='ghost';
  return {wind,hit,
    armR:pose('armR',armWind,armHit),elbowR:pose('elbowR',elbowWind,elbowHit),
    armL:pose('armL',heavy?-2.25:hover?-1.05:-.46,heavy?-.70:hover?-1.85:-.58),
    elbowL:pose('elbowL',heavy?-.75:-.4,heavy?-.12:-.35),
    pitch:pose('x',ram?-.03:-.16,pitchHit),yaw:pose('yaw',yawWind,yawHit),
    roll:pose('z',-.04,rollHit*.35),forward:pose('forward',-.055,rush),
    y:fly?pose('y',1.22,.43):hover?pose('y',.22,.10):pose('y',.025,.007),
    log:pose('log',-.20,.45),wing:pose('wing',.95,-.47),wingtip:pose('wingtip',.23,-.52),
    head:pose('head',-.16,.12),wisp:pose('wisp',-.3,.5)};
}
