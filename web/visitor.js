import * as T from 'three';
import {V,group,world,point,course,slope} from './view.js';
import {STOP} from './cargo.js';

const ink=0x142934,jade=0x127577,mint=0x7fffea,mauve=0x592035,pink=0xff5870,ivory=0xffe7ad;
const mats=new Map();
const hotFog=new T.Color(0xf78064);
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,14,10);
function mesh(parent,g,c,x,y,z,w,h,d,lit=true){
  const id=c+':'+lit;
  if(!mats.has(id))mats.set(id,new (lit?T.MeshLambertMaterial:T.MeshBasicMaterial)({color:c}));
  const m=new T.Mesh(g,mats.get(id));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
const box=(p,...args)=>mesh(p,cube,...args),ball=(p,...args)=>mesh(p,sphere,...args);
function eyes(p,x,y,z,r){
  const list=[];
  for(const sign of [-1,1]){
    const node=group(p);node.position.set(x*sign,y,z);
    ball(node,ink,0,0,0,r*1.08,r*1.07,r*.83);
    ball(node,0xffe16a,0,0,r*.19,r,r,r*.91,false);
    const pupil=group(node);
    ball(pupil,0x121723,0,0,r*1.00,r*.47,r*.62,r*.18,false);
    ball(pupil,0xffffff,-r*.125,r*.202,r*1.18,r*.12,r*.12,r*.085,false);
    list.push({node,pupil,sign,r});
  }
  return list;
}
function blink(list,t,look,open){
  for(const {node,pupil,sign,r} of list){
    const lid=Math.min(1,Math.abs((t+sign*.024)%3.24-1.31)*15);
    node.scale.y=.038+.96*open*lid;
    pupil.position.x=r*(look*.44-sign*.09);
  }
}
function sign(p,words,y,width){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=128;
  const x=cv.getContext('2d');
  x.fillStyle='#115759';x.fillRect(0,0,1024,128);
  x.strokeStyle='#f6efc9';x.lineWidth=5;x.strokeRect(6,6,1012,116);
  x.fillStyle='#fff5c8';x.font='bold 76px "Microsoft YaHei",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(words,512,67,952);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(width,width/8),new T.MeshBasicMaterial({map}));
  p.add(m);m.position.set(0,y,.73);
}
function gateModel(){
  const anchor=group(),stop=STOP+12;
  anchor.position.copy(point(stop));anchor.rotation.set(Math.atan(slope(stop)),course(stop),0,'YXZ');
  const arch=group(anchor);
  for(const s of [-1,1]){
    box(arch,jade,5.35*s,2.67,0,1.17,5.3,1.27);
    box(arch,ink,5.35*s,.39,0,1.56,.77,1.58);
    for(let i=0;i<4;i++)box(arch,0xffb327,5.36*s,1+i*.78,.65,.96,.32,.05).rotation.z=.32*s;
    box(arch,ink,s*4.48,3.28,.17,.57,1.22,.6);
    for(let i=0;i<2;i++)ball(arch,i?0xfd3c2a:0x476864,s*4.48,3+i*.56,.47,.196,.196,.1,false);
  }
  box(arch,jade,0,5.09,0,11.9,1.64,1.45);
  box(arch,ivory,0,5.96,0,12.58,.24,1.62);
  box(arch,0xd84b2c,0,6.26,0,12.64,.4,1.78);
  sign(arch,'77    自 助 进 食 收 费 站    77',5.07,10.64);
  const look=eyes(arch,1.16,6.62,.22,.99);
  const rod=group(arch);
  rod.position.set(-4.82,1.06,.3);
  box(rod,ivory,4.82,0,0,9.72,.45,.24);
  for(let i=0;i<11;i++)box(rod,0xd83329,.46+i*.86,0,.133,.413,.45,.033).rotation.z=-.37;
  const tooth=new T.ConeGeometry(.28,.73,8);
  for(let i=0;i<12;i++){
    mesh(arch,tooth,ivory,-3.81+.69*i,3.963,.32,1,1+i%3*.22,1).rotation.x=Math.PI;
    mesh(rod,tooth,ivory,1.03+.69*i,.495,.1,.92,1,.8);
  }
  return {anchor,arch,look,rod};
}
export function makeVisitor(ice){
  const gate=gateModel(),boxling=group(ice),gaze=eyes(boxling,.146,.408,.204,.145);
  const mouth=group(boxling);mouth.position.set(0,-.079,.39);
  ball(mouth,mauve,0,0,0,.4,.172,.142);
  ball(mouth,pink,.034,-.078,.086,.215,.065,.093);
  const fang=new T.ConeGeometry(.027,.095,6);
  for(let i=-3;i<=3;i++)mesh(mouth,fang,ivory,i*.072,.058,.128,1,1,.86).rotation.x=Math.PI;
  const cold=[];
  for(let i=0;i<9;i++)cold.push(box(boxling,mint,0,0,0,.04,.11,.034,false));
  const limbs=[];
  for(const s of [-1,1]){
    const arm=group(boxling);arm.position.set(.53*s,-.016,.02);
    ball(arm,0x663459,.234*s,0,0,.31,.067,.074);
    ball(arm,0xf69493,.53*s,0,0,.109,.12,.12);
    for(let i=-1;i<=1;i++)ball(arm,0xf69493,.617*s,.081*i,0,.118,.051,.055).rotation.z=s*i*.38;
    limbs.push(arm);
  }
  const cells=[];
  for(let n=0;n<3;n++)for(const side of [-1,1]){
    const s=[76,192,274][n]+(side>0?6:0);
    const p=group();p.position.copy(point(s,side*3.05,1.33));
    box(p,0x124a5a,0,0,0,1.16,1.41,.59);
    box(p,0x29bbcc,0,.77,0,.56,.24,.48);
    box(p,0x43f4f1,0,0,.32,1.04,1.27,.12,false);
    for(const k of [-1,1])box(p,ink,0,.193*k,.4,.244,.60,.03,false).rotation.z=-.59;
    box(p,ink,0,0,.402,.49,.19,.02,false);
    cells.push(p);
  }
  const tongue=mesh(world,cube,pink,0,0,0,.18,.18,1);
  const target=V(),eyePos=V();
  let elapsed=0;
  function reset(){
    elapsed=0;gate.anchor.visible=true;gate.rod.rotation.z=0;gate.arch.scale.setScalar(1);gate.arch.position.set(0,0,0);
    for(const p of cells)p.visible=true;
    tongue.visible=false;mouth.visible=false;ice.scale.setScalar(1);ice.position.y=2.86;
  }
  function tick(c,v,mode,dt,t){
    const menu=mode==='menu',hot=c.heat/100,awake=mode==='escape'||hot>=1,alarm=hot>.66||awake;
    if(mode==='escape'){
      const big=T.MathUtils.smoothstep(c.escape,0,.55);
      ice.scale.setScalar(1+big*1.09);ice.position.y=2.86+.48*big;
      gate.rod.rotation.z=1.57;
    }
    const visitorAwake=menu||c.nextLine>0||hot>.28;
    if(c.choice)elapsed+=dt;
    if(c.choice==='meal'){
      const eat=T.MathUtils.smoothstep(elapsed,.21,1.25);
      gate.arch.scale.setScalar(Math.max(.001,1-eat));
      eyePos.copy(ice.localToWorld(V(0,-.06,0)));
      gate.arch.position.copy(gate.anchor.worldToLocal(eyePos.clone())).multiplyScalar(eat);
      target.copy(gate.arch.localToWorld(V(0,4,.34)));
      tongue.visible=elapsed<1.19;
      if(tongue.visible){
        target.lerp(eyePos,Math.max(0,1-elapsed/.23));
        tongue.position.lerpVectors(eyePos,target,.5);tongue.scale.z=eyePos.distanceTo(target);
        tongue.lookAt(target);
      }
      gate.anchor.visible=eat<1;
    }else if(c.choice)gate.rod.rotation.z=T.MathUtils.smoothstep(elapsed,0,.77)*1.57;
    else gate.rod.rotation.z=Math.sin(t*4)*.032;
    blink(gate.look,t,Math.sin(t*2)*.69,1);
    blink(gaze,t+.9,Math.sin(t*3),menu?.88:visitorAwake?Math.min(1,.3+hot):0);
    mouth.visible=visitorAwake&&(hot>.43||c.opened>0);
    mouth.scale.y=c.opened>0||awake?1:Math.max(.12,.5*hot+Math.sin(5*t)*.21);
    for(let i=0;i<2;i++){
      const arm=limbs[i];arm.visible=alarm||c.opened>0;
      arm.rotation.z=(i?1:-1)*(awake?1.1+.52*Math.cos(t*9+i):.61+Math.sin(t*6+i)*.5);
    }
    boxling.position.y=alarm?.017*Math.sin(t*20):0;
    cold.forEach((m,i)=>{
      m.visible=c.chill>0;
      const phase=(i/9+t*1.9)%1;
      m.position.set(Math.sin(i*2.399)*(.5+phase*.32),.04+phase*.87,Math.cos(i*2.399)*.36);
      m.rotation.z=t+i;
    });
    cells.forEach((p,i)=>{p.rotation.y=course(-p.position.z)+.28*Math.sin(t*2+i)});
    world.fog.color.set(0xffdeb3).lerp(hotFog,Math.max(0,hot-.65)*1.5);
  }
  reset();
  return {tick,reset,cells};
}
