// Deterministic height and cliff profiles. Noise is injected so the scene
// uses one common field for the terrain, roots, water and rock placement.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TAU=Math.PI*2;
export function valleyRelief(x,z,noise) {
  const d=Math.hypot(x/10,z/11);
  const mid=clamp((d-.77)/1.82,0,1);
  // Open valley floor and separate broad ridges instead of one grass cone.
  const roll=.5+.5*Math.sin(x*.31+Math.sin(z*.25)*1.8);
  const bank=mid*mid*(1.9+noise(x*.79,z*.79,17)*4.3+roll*1.7);
  // Mountains start beyond the maximum orbit radius. Near/medium slopes
  // are bounded so the foreground never blocks the interactive diorama.
  const far=clamp((d-4.1)/2.0,0,1);
  const crest=Math.pow(.5+.5*Math.sin(x*.13+Math.sin(z*.14)*2.1),1.6);
  return -2.35+bank+far*far*(4.2+crest*8.6+noise(x*.43,z*.43,39)*5.3);
}
export function rimSurface(x,z,w,Z,clear,noise) {
  if(!clear(x,z,.14))return -.065;
  const outer=Math.max(Math.abs(x)/w,Math.abs(z)/Z);
  const fall=clamp((outer-.64)/.36,0,1);
  const pocket=clamp((noise(x*2.7,z*2.7,140)-.34)*1.9,0,1);
  // No elevated terrain under paths or builds, no visible ground above
  // the board plane anywhere. Only non-interactive margins are recessed.
  return -.065-fall*(.035+pocket*.21);
}
export const CLIFF_LAYERS=9;
const DROP=[0,.17,.35,.64,.93,1.27,1.66,2.16,2.92];
const SHELF=[0,.08,.23,.17,.46,.39,.69,.95,1.17];
export function cliffSection(x,z,y,length,perimeter,nx,nz,noise) {
  const tx=nz,tz=-nx,ang=length/perimeter*TAU;
  // Broad buttresses & narrow recesses stay coherent around the perimeter.
  const broad=.5+.5*Math.sin(ang*8+noise(x*1.4,z*1.4,23)*3.2);
  const cleft=Math.pow(.5+.5*Math.cos(ang*18+noise(x*3,z*3,71)*2.6),5);
  const shear=.16*Math.sin(ang*9+noise(x,z,89)*2.4);
  const cap=noise(x*6,z*6,117);
  const points=[];
  for(let k=0;k<CLIFF_LAYERS;k++){
    const t=k/(CLIFF_LAYERS-1),f=Math.sin(t*Math.PI*.72);
    const dist=k===0?0:Math.max(.035,SHELF[k]+f*(.22+.48*broad-.38*cleft));
    const shift=k===0?0:shear*f;
    const yy=k===0?y:y-DROP[k]+(noise(x*3,z*3,12+k)-.5)*.11;
    points.push([x+nx*dist+tx*shift,yy,z+nz*dist+tz*shift]);
  }
  return {points,broad,cleft,cap};
}
