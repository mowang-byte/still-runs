import * as T from 'three';
import {D,V,Y,cam,world,car,pieces,wheels,barriers,coins,build,resetRoute,render,resize,point,mid,hill,slope,course,clamp} from './view.js';
import {fresh,load,physics,rescue} from './drive.js';
import {consignment,advance,impact,cool,offer,pay,STOP} from './cargo.js';
import {makeVisitor} from './visitor.js';
import {makeFoley} from './noise.js';
let c,visitor,foley,camYaw=0,camGrade=0,heartbeat=0,decisionTime=0,storyUntil=0;

const $=s=>document.getElementById(s),text=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t},show=(id,yes)=>$(id).hidden=!yes;
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const canvas=$('game'),ray=new T.Raycaster(),mouse=new T.Vector2(),up=V(0,1,0);
const keys=new Set(),pads=new Map(),toggles=new Map();
const byKind=k=>pieces.find(p=>p.kind===k);
let mode='loading',prev='walk',order=0,v,held=null,focus=null,snap=null,chargeFx=false;
let yaw=0,pitch=0,hero=V(),stick=[0,0],lookId=null,time=0,t0=0,toastUntil=0,best=0,record=0,total=0;
let audio,volume,motor,rumble,muted=false,rotation=0;
let heldOutline,fanArrow;
const vanBox=new T.Box3(V(-1.07,.14,-2.26),V(1.07,2.35,2.26));
function note(t,d=2.15,priority=false){
  if(!priority&&time<storyUntil)return;
  text('toast',t);show('toast',true);toastUntil=time+d;
  if(priority)storyUntil=toastUntil;
}
function sound(){
  if(muted)return;
  try{
    if(!audio){
      audio=new AudioContext();volume=audio.createGain();volume.connect(audio.destination);
      foley=makeFoley(audio,volume);
      rumble=audio.createGain();rumble.gain.value=0;rumble.connect(volume);
      motor=audio.createOscillator();motor.type='triangle';motor.frequency.value=55;
      motor.connect(rumble);motor.start();
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function fx(hz=420,end=180,d=.14,power=.12,type='sine'){
  if(!audio||muted)return;
  const a=audio.currentTime,o=audio.createOscillator(),gain=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,a);o.frequency.exponentialRampToValueAtTime(end,a+d);
  gain.gain.setValueAtTime(power,a);gain.gain.exponentialRampToValueAtTime(.0001,a+d);
  o.connect(gain);gain.connect(volume);o.start(a);o.stop(a+d+.01);
}
function vibrate(ms){try{if(!muted)navigator.vibrate?.(ms)}catch{}}
function setMode(to){
  mode=to;document.body.dataset.state=to;
  const walking=to==='walk',driving=to==='drive',play=walking||driving;
  show('menu',to==='menu');show('playing',play);show('utils',play||to==='menu');
  show('veil',to==='pause'||to==='done');
  show('toll',to==='toll');
  if(to==='pause'||to==='menu')foley?.quiet();else foley?.resume();
  storyUntil=0;
  for(const id of ['speed','drive','reset','exitCar'])show(id,driving);
  for(const id of ['reticle','walk','prompt'])show(id,walking);
  show('marker',false);show('pause',play);show('boostFx',false);
  show('toast',false);show('fullscreen',!!document.documentElement.requestFullscreen);
  $('stick').classList.toggle('steer',driving);text('nub',driving?'方向':'移动');
  if(rumble)rumble.gain.value=0;
  release();
}
function release(){
  pads.clear();keys.clear();toggles.clear();lookId=null;stick=[0,0];
  $('nub').style.transform='';document.querySelectorAll('.down').forEach(el=>el.classList.remove('down'));
}
function newTrip(home=false){
  v=fresh();v.story=true;c=consignment();visitor.reset();heartbeat=0;decisionTime=0;debt=0;
  releaseHeld();
  if(fanArrow)fanArrow.visible=false;
  for(const p of pieces){
    p.fixed=p.kind==='ice';p.angle=0;p.pos=p.start.clone();p.velocity=null;
    p.node.visible=true;p.spent=false;
    (p.fixed?car:world).add(p.node);p.node.position.copy(p.start);p.node.rotation.set(0,0,0);
  }
  const ice=byKind('ice');ice.pos.y=2.86;ice.node.position.copy(ice.pos);
  resetRoute(order);load(v,pieces);moveCar();
  for(const bit of coins)bit.visible=false;
  text('goal','装风扇能加速，装电池能多制冷');
  hero.set(1.25,1.62,5.82);yaw=-.09;pitch=-.171;
  text('job','01 · 别把它吵醒');
  setMode(home?'menu':'walk');walkView();
  if(!home)note('右边风扇，左边电池。点零件再点车身。',3);
  if(best)text('best','最快 '+best.toFixed(1)+' 秒   ·   最高单 '+record);
  if(!home)target();
}
function moveCar(){
  car.position.set(v.x,hill(v.s)+.04+v.impact*.24,-v.s);
  car.rotation.set(v.pitch,v.yaw,v.roll,'YXZ');
  for(const {hub,wheel,side} of wheels){
    hub.rotation.y=hub.position.z<0?v.steer*.43:0;
    wheel.rotation.set(v.spin*side,side<0?Math.PI:0,0,'YXZ');
  }
  car.updateMatrixWorld(true);
}
function walkView(){
  cam.position.copy(hero);cam.rotation.set(pitch,yaw,0,'YXZ');
  cam.fov=cam.aspect<.9?83:65;cam.updateProjectionMatrix();cam.updateMatrixWorld();
}
function titleView(){
  const portrait=cam.aspect<.91;
  const angle=portrait?.49:.655;
  const r=portrait?9.62:7.3;
  cam.position.set(r*Math.sin(angle),portrait?2.94:2.11,r*Math.cos(angle));
  cam.lookAt(portrait?V(.18,2.64,.8):V(-1.39,1.44,1.16));
  cam.fov=portrait?66:cam.aspect>2?57:62;
  cam.updateProjectionMatrix();
}
function driveView(dt,instant=false){
  const wide=cam.aspect>1.1;
  // Follow the road tangent, independent of suspension, steering corrections and acceleration.
  const tangent=Math.atan2(mid(v.s-5)-mid(v.s+14),19);
  const angle=tangent+clamp(Math.atan2(Math.sin(v.yaw-tangent),Math.cos(v.yaw-tangent)),-.65,.65)*.38;
  const grade=(hill(v.s+11)-hill(v.s-7))/18;
  camYaw+=(angle-camYaw)*(instant?1:1-Math.exp(-dt*4.8));
  camGrade+=(grade-camGrade)*(instant?1:1-Math.exp(-dt*4.6));
  const base=V(v.x,hill(v.s)+.04,-v.s);
  const offset=V(0,(wide?4.18:4.8)-camGrade*5.8,wide?9.55:10.35).applyAxisAngle(Y,camYaw);
  cam.position.copy(base).add(offset);
  const goal=V(0,1.46+camGrade*4.95,-(wide?5.55:6.8)).applyAxisAngle(Y,camYaw).add(base);
  cam.lookAt(goal);
  cam.fov=wide?65:73;
  cam.updateProjectionMatrix();
}
function closeToCar(){
  const q=car.worldToLocal(hero.clone());return Math.abs(q.x)<3.75&&Math.abs(q.z)<6.32;
}
function pointAt(x=innerWidth*.5,y=innerHeight*.5){
  mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);
  ray.setFromCamera(mouse,cam);
  const r=ray.ray.clone().applyMatrix4(car.matrixWorld.clone().invert());
  let hit=r.intersectBox(vanBox,V());
  const dist=hit?hit.distanceTo(r.origin):1000;
  if(dist>4.85)hit=null;
  let nearest=Infinity,pick=null;
  if(!held)for(const p of pieces){
    if(p.kind==='ice'||p.spent)continue;
    const pos=p.node.getWorldPosition(V()),offset=pos.clone().sub(cam.position),len=offset.length(),depth=offset.dot(ray.ray.direction);
    if(len>4.95||depth<.05||depth>dist+.55)continue;
    const miss=ray.ray.distanceToPoint(pos);
    if(miss>Math.max(.31,p.size.length()*.43)+len*.055)continue;
    const rank=miss+.09*len;if(rank<nearest){nearest=rank;pick=p}
  }
  return {pick,hit};
}
function extent(p){
  const {x,y,z}=p.size,c=Math.abs(Math.cos(p.angle)),s=Math.abs(Math.sin(p.angle));
  return V(x*c+z*s,y,z*c+x*s);
}
function mountPoint(hit){
  const p=held;
  if(!hit||!p)return null;
  const sz=extent(p),pos=V();
  if(hit.y>2.15)pos.set(clamp(hit.x,-.87,.87),2.54+sz.y/2,clamp(hit.z,-1.72,1.72));
  else if(Math.abs(hit.z)>2.23)pos.set(clamp(hit.x,-.9,.9),clamp(hit.y,.57+sz.y/2,2.02),Math.sign(hit.z)*(2.34+sz.z/2));
  else pos.set(Math.sign(hit.x||1)*(1.19+sz.x/2),clamp(hit.y,.6+sz.y/2,2.08),clamp(hit.z,-1.82,1.82));
  if(Math.abs(pos.x)<.21)pos.x=0;
  pos.multiplyScalar(20).round().multiplyScalar(.05);
  const ok=!pieces.some(o=>{
    if(!o.fixed)return false;
    const d=pos.clone().sub(o.pos),size=extent(o).add(sz).multiplyScalar(.485);
    return Math.abs(d.x)<size.x&&Math.abs(d.y)<size.y&&Math.abs(d.z)<size.z;
  });
  return {pos,ok};
}
function take(p){
  world.attach(p.node);p.fixed=false;p.angle=0;p.velocity=null;held=p;load(v,pieces);
  heldOutline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(...p.size.toArray())),new T.LineBasicMaterial({color:0x53ffc7}));
  held.node.add(heldOutline);
  fx();vibrate(12);note(p.name+' · '+p.kg+' kg · '+p.note,2.4);target();
}
function releaseHeld(){
  if(heldOutline){heldOutline.removeFromParent();heldOutline.geometry.dispose();heldOutline.material.dispose()}
  heldOutline=null;held=null;snap=null;fanArrow.visible=false;focus=null;
}
function weld(at){
  if(!at?.ok){note(at?'位置重叠，挪一点再装':'靠近车辆，点车尾或车侧焊接');return}
  const p=held;
  car.add(p.node);p.pos=at.pos.clone();p.node.position.copy(p.pos);p.node.rotation.set(0,p.angle,0);
  p.fixed=true;releaseHeld();load(v,pieces);moveCar();
  foley?.weld();vibrate(20);
  note(p.kind==='fan'?'风扇已接电，可以上车了':'已焊接 '+p.name+' · 载重 '+(v.mass-1110)+' kg');
}
function drop(toss=false){
  if(!held)return;
  const dir=cam.getWorldDirection(V());
  held.node.position.copy(hero).addScaledVector(dir,1.1);
  held.node.rotation.set(0,yaw+held.angle,0);
  held.velocity=dir.multiplyScalar(toss?7:1.1);held.velocity.y+=toss?2:1;
  releaseHeld();fx(190,87);
}
function target(){
  const {hit,pick}=pointAt();
  snap=mountPoint(hit);focus=pick;
  let active=null;
  if(held){
    const n=held.node;
    if(snap){
      n.position.copy(car.localToWorld(snap.pos.clone()));
      n.quaternion.copy(car.quaternion).multiply(new T.Quaternion().setFromAxisAngle(Y,held.angle));
    }else{
      n.position.copy(cam.localToWorld(V(.41,-.31,-1.36)));
      n.rotation.set(0,yaw+held.angle,0);
    }
    heldOutline.visible=!!snap;heldOutline.material.color.set(snap?.ok?0x50ffd4:0xff3d2c);
    fanArrow.visible=held.kind==='fan'&&!!snap;
    if(fanArrow.visible){
      fanArrow.position.copy(n.position);fanArrow.position.y+=.5;
      fanArrow.setDirection(V(0,0,1).applyQuaternion(n.quaternion));
    }
    text('use','焊接');
    text('prompt',snap&&!snap.ok?'位置重叠，换个位置':held.name+' · 点车身焊接'+(held.kind==='fan'&&snap?'，绿箭头为出风方向':''));
  }else{
    active=focus||(!v.moving&&!byKind('fan').fixed?byKind('fan'):null);
    text('use',focus?.fixed?'拆下':'拿取');
    text('prompt',touch?'左手移动 · 右手滑动看车 · 点零件拿取':'WASD 移动 · 拖动看车 · E 拿取 / 焊接 · F 上车');
  }
  show('marker',false);
  if(active){
    const q=active.node.getWorldPosition(V());q.y+=active.size.y*.5+.26;q.project(cam);
    if(Math.abs(q.x)<.86&&Math.abs(q.y)<.76&&q.z<1&&q.z>0&&(time>toastUntil||(1-q.y)*.5*innerHeight>154)){
      const label=$('marker');text('marker',(active.fixed?'拆下 ':'')+active.name);
      label.style.left=((1+q.x)*50)+'%';label.style.top=((1-q.y)*50)+'%';show('marker',true);
    }
  }
  show('enter',!held);show('rotate',held);show('drop',held);
}
function interact(x,y){
  if(mode!=='walk')return;
  const {pick,hit}=pointAt(x,y);
  if(held){
    const snapHere=mountPoint(hit);
    if(!snapHere&&x===undefined&&closeToCar()){
      const aim=car.worldToLocal(hero.clone());
      const side=Math.abs(aim.x)>2.1&&Math.abs(aim.z)<2.42;
      weld(mountPoint(side?V(Math.sign(aim.x)*1.07,1.36,clamp(aim.z,-1.65,1.65)):V(0,1.36,Math.sign(aim.z||1)*2.26)));
    }else weld(snapHere);
  }else if(pick)take(pick);
  else if(x===undefined){
    const p=pieces.filter(o=>!o.spent&&o.kind!=='ice'&&o.node.getWorldPosition(V()).distanceTo(hero)<4.4)
        .sort((a,b)=>a.node.getWorldPosition(V()).distanceTo(hero)-b.node.getWorldPosition(V()).distanceTo(hero))[0];
    if(p)take(p);else note('靠近零件再拿取');
  }
}
function enter(){
  if(mode==='drive'){
    if(Math.abs(v.speed)>2.4){note('先按住刹车，停稳再下车');return}
    hero.copy(car.position).add(V(2.26,0,1.1).applyAxisAngle(Y,v.yaw));hero.y=hill(-hero.z)+1.62;
    yaw=v.yaw+1.17;pitch=-.22;v.speed=0;v.yawRate=0;v.boost=false;
    setMode('walk');walkView();target();return;
  }
  if(mode!=='walk')return;
  if(held){note('先装好零件，或者放下');return}
  if(!closeToCar()){note('靠近面包车再上车');return}
  setMode('drive');driveView(.1,true);fx(90,264,.33,.13,'triangle');
  updateBoost();
  note(v.moving?'继续送货，注意箱子里的动静':'按住油门。躁动满了，它就会醒。',2.5);
}
function walk(dt){
  const f=(+keys.has('KeyW')-keys.has('KeyS'))-stick[1],side=+keys.has('KeyD')-keys.has('KeyA')+stick[0];
  const vec=V(side,0,-f).applyAxisAngle(Y,yaw).clampLength(0,1).multiplyScalar(dt*(held?3.15:4.65));
  for(const dim of ['x','z']){
    const next=hero.clone();next[dim]+=vec[dim];
    const local=car.worldToLocal(next.clone());
    if(Math.abs(local.x)<1.42&&Math.abs(local.z)<2.61)continue;
    if(D.walls.some(([p,sz])=>Math.abs(next.x-p[0])<sz[0]*.5+.28&&Math.abs(next.z-p[2])<sz[2]*.5+.28))continue;
    if(Math.abs(next.x-mid(-next.z))<=22&&next.z<19&&next.z>-366)hero.copy(next);
  }
  hero.y=1.62+hill(-hero.z);walkView();target();
  for(const p of pieces)if(p.velocity&&!p.fixed&&p!==held){
    p.velocity.y-=dt*16;p.node.position.addScaledVector(p.velocity,dt);
    const lo=hill(-p.node.position.z)+p.size.y/2;
    if(p.node.position.y<lo){p.node.position.y=lo;p.velocity=null}
  }
}
function pressed(name){return toggles.has(name)}
function drive(dt){
  if(decisionTime>0){decisionTime-=dt;return}
  let gas=+!!(pressed('gas')||keys.has('KeyW')||keys.has('ArrowUp'));
  const boost=pressed('boost')||keys.has('Space');
  const brake=pressed('brake')||keys.has('ShiftLeft');
  if(keys.has('KeyS')||keys.has('ArrowDown'))gas=-1;
  if(boost&&!gas)gas=1;
  if(brake)gas=0;
  const turn=clamp(-stick[0]+(+!!(keys.has('KeyA')||keys.has('ArrowLeft')))-(+!!(keys.has('KeyD')||keys.has('ArrowRight'))),-1,1);
  physics(v,dt,gas,turn,boost&&!brake,brake,D.walls,true);
  if(v.moving){v.timer+=dt;advance(c,v,dt)}
  if(!c.choice&&v.s>=STOP){stopAtToll();return}
  moveCar();
  for(const n of barriers){
    if(!n.visible||n.userData.hit)continue;
    const d=n.worldToLocal(car.position.clone());
    if(Math.abs(d.z)<1.95&&Math.abs(d.x)<2.54){
      n.userData.hit=.01;n.userData.side=d.x<0?1:-1;
      const loss=Math.max(1,(Math.abs(v.speed)>13?16:9)-5*v.armor);
      v.health=Math.max(0,v.health-loss);v.speed*=.65;v.impact=1;
      impact(c,loss);foley?.wreck();vibrate(29);note('别颠！它被撞醒了一点',1.2);
    }
  }
  for(const n of visitor.cells)if(n.visible&&Math.hypot(n.position.x-v.x,n.position.z+v.s)<1.75){
    n.visible=false;v.pickup++;v.charge=Math.min(v.capacity,v.charge+35);fx(950,1510,.18);note('捡到电池，补充 35 电',1.3);
  }
  if(v.boost)for(const p of pieces)if(p.fixed&&p.rotor)p.rotor.rotation.z+=dt*31;
  story();
  if(c.heat>=100||v.health<=0)finish(false);
  else if(v.s>=345&&Math.abs(v.x-mid(v.s))<6.3)finish(true);
  else if(v.s>347){rescue(v);note('从绿色拱门中间交货')}
}
function updateBoost(){
  $('boost').disabled=!v.fans;text('boost',v.fans?'助推':'无风扇');
}
function story(){
  const beats=[
    [27,'咚、咚。声音从车顶的冰箱里传来。'],
    [61,'箱子：「师傅，前面那个收费站……你吃吗？」'],
    [96,'调度：「别答话！按制冷让它睡回去。」'],
    [149,c.choice==='meal'?'箱子：「谢谢款待。下一个是你吗？」':'调度：「看到蓝色电池就捡，别让它醒。」'],
    [222,'箱子：「前面有电池。别捡，求你了。」'],
    [301,'调度：「冲过绿门，千万别回头！」']
  ];
  if(c.nextLine<beats.length&&v.s>=beats[c.nextLine][0]){
    const i=c.nextLine++;
    if(i===0||i===1||i===4){foley?.knock(i!==0);c.opened=.85}
    else foley?.radio();
    note(beats[i][1],1.98,true);
  }
  if(c.heat>65&&time>=heartbeat){
    heartbeat=time+(c.heat>83?.62:1.16);
    foley?.heartbeat();
    if(c.heat>82&&time>storyUntil){foley?.knock(true);note('箱盖顶开了！快按制冷',1.4,true)}
  }
}
function stopAtToll(){
  v.s=STOP;v.speed=0;v.steer=v.yawRate=v.slide=v.impact=0;
  v.boost=false;moveCar();
  if(c.heat>=100){finish(false);return}
  setMode('toll');foley?.knock(true);
  const item=offer(pieces);
  text('trade',item?'拆下'+item.name:'没装零件');
  $('payPart').disabled=!item;
  $('payPower').disabled=v.charge<45;
  text('balance','电量 '+Math.floor(v.charge)+'　·　躁动 '+Math.ceil(c.heat)+'%　·　'+(c.heat>=73?'掀盖会惊醒它！':'选一种过路费'));
}
function bargain(choice){
  if(mode!=='toll')return;
  const item=offer(pieces);
  if(!pay(c,v,choice,item))return;
  if(c.stolen){
    item.spent=true;item.node.visible=false;item.node.removeFromParent();load(v,pieces);
  }
  setMode('drive');updateBoost();
  if(choice==='meal'||c.stolen)foley?.bite();else foley?.radio();
  if(c.heat>=100){finish(false);return}
  decisionTime=choice==='meal'?1.38:.85;
  v.speed=6;v.yaw=course(v.s);
  note(choice==='meal'?'它吞了收费站！按住油门继续':c.stolen?'它嚼碎了'+c.stolen+'。按油门继续':'扣除 45 电，按油门继续',2.4,true);
}
function refrigerate(){
  if(mode!=='drive')return;
  const warning=cool(c,v);
  if(warning){note(warning,1.22,true);return}
  foley?.frost();note('制冷中，箱子安静了下来',1.28);
}
function getaway(dt){
  const old=c.escape;c.escape+=dt;
  if(old<.76&&c.escape>=.76){
    fx(259,248,.34,.08,'square'); fx(325,314,.33,.045,'square');
  }
  const dist=7.6*Math.max(0,c.escape-.91)**2;
  const s=v.s+dist;
  car.position.set(mid(s)+(v.x-mid(v.s))*Math.exp(-dist*.21),hill(s)+.04,-s);
  car.rotation.set(Math.atan(slope(s)),course(s),0,'YXZ');
  for(const {wheel,side} of wheels)wheel.rotation.x=(v.spin-dist/.41)*side;
  if(c.escape>=2.48)setMode('done');
}
function finish(ok){
  setMode('done');v.won=ok;v.boost=false;
  if(!ok){
    if(held)drop();
    setMode('escape');c.escape=0;
    if(foley)foley.bite();vibrate(30);
    driveView(.1,true);
    text('result',v.health<=0?'箱子散架了':'它醒了。你下车了。');
    text('details','它把你请下车，系好安全带，自己开走了。\n离收货站还有 '+Math.max(0,Math.ceil(345-v.s))+' 米。\n'+(v.health<=0?'装木板或轮胎，减轻撞击。':v.charge<25?'下一趟带上左边的电池，少用助推。':'听见心跳就按制冷，别等它开口。'));
    text('continue','重跑本单');show('retry',false);return;
  }
  v.score=Math.floor(240+v.health*3+v.bonus+Math.max(0,66-v.timer)*5+100-c.heat);
  record=Math.max(record,v.score);best=best?Math.min(best,v.timer):v.timer;total+=v.score;
  try{localStorage.setItem('sr-road77-ice',JSON.stringify({best,record}))}catch{}
  fx(268,870,.4);foley?.knock();vibrate(25);
  text('result',c.choice==='meal'?'签收了一座收费站':c.stolen?'零件失踪案':'您的冰已签收');
  text('details',(c.choice==='meal'?'箱子打了个嗝，吐出一张过路费发票。\n抬头写着「下一辆车」。':c.stolen?'收货员打开箱子。里面只有一只'+c.stolen+'。\n它还在小声说「欢迎下次光临」。':'收货员看了看你，又看了看箱子。\n「奇怪，今天怎么来了两个司机？」')+'\n用时 '+v.timer.toFixed(1)+' 秒　制冷 '+c.coolCount+' 次　收入 '+v.score);
  text('continue','再接一单');show('retry',true);
}
function pause(){
  if(mode==='pause'){setMode(prev);return}
  if(!['walk','drive'].includes(mode))return;
  prev=mode;setMode('pause');text('result','路边歇一会');
text('details',(touch?'点零件再点车身安装，左手转向，右手踩油门。':'点击零件和车身改装。F 上车，WASD 驾驶，空格助推。')+'\n每次制冷耗 25 电，降低 39 躁动。躁动满格就会醒。\n助推也耗电。沿路捡蓝色电池，每枚补 35 电。\n到收费站时选一种代价，设法撑到绿门。');
  show('retry',true);
  text('continue','继续');
}
function hud(){
  if(mode!=='walk'&&mode!=='drive')return;
  if(time>toastUntil)show('toast',false);
show('goal',mode==='drive'||(time>toastUntil&&!held));
  const alarm=c.heat>65;
  const hint=mode==='walk'?'风扇加速 · 电池增加储电量':!v.moving?'制冷与助推共用电池':alarm?'快制冷！躁动满格就会醒':v.charge<25?'去路边捡蓝色电池':c.choice?'趁它没醒，穿过绿门':'制冷 −25 电 · 蓝电池 +35 电';
  text('goal',mode==='walk'&&v.moving?'它还在醒来，快回车上制冷！':hint);$('goal').style.color=alarm?'#ff9877':'';
  text('job','01 · 别把它吵醒');
  text('stats','余 '+Math.max(0,Math.round(345-v.s))+' m  ·  箱体 '+v.health+'%');
  text('agitation','躁动 '+Math.floor(c.heat)+'%');
  $('level').style.transform='scaleX('+c.heat/100+')';
  $('level').style.background=alarm?'#ff623e':'#73ecfa';
  $('fridge').style.color=alarm?'#ff9877':'';
  text('cool',c.delay>0?'回气 '+Math.ceil(c.delay)+'s':'制冷');
  $('cool').disabled=c.delay>0;
  $('cool').classList.toggle('ready',alarm&&c.delay<=0);
  $('progress').style.transform='scaleX('+clamp(v.s/345,0,1)+')';
  text('kph',Math.round(Math.abs(v.speed)*3.6)+'');
  text('battery','电 '+Math.floor(v.charge));
  $('energy').style.transform='scaleX('+v.charge/v.capacity+')';
  show('boostFx',mode==='drive'&&v.boost);
  if(rumble&&mode==='drive'){
    motor.frequency.setTargetAtTime(49+Math.abs(v.speed)*3+(v.boost?35:0),audio.currentTime,.08);
    rumble.gain.setTargetAtTime(v.boost?.12:.056,audio.currentTime,.08);
  }
}
function inputs(){
  $('start').onclick=()=>{sound();newTrip();fx(85,210)};
  $('enter').onclick=$('exitCar').onclick=enter;
  $('use').onclick=()=>interact();
  $('rotate').onclick=()=>{if(held){held.angle+=Math.PI/4;note('旋转到 '+(Math.round(held.angle*180/Math.PI)%360)+'°',1)}};
  $('drop').onclick=()=>drop();
  $('pause').onclick=pause;
  $('continue').onclick=()=>{if(mode==='done'){if(v.won)order=(order+1)%3;newTrip()}else pause()};
  $('cool').onclick=refrigerate;
  $('payPart').onclick=()=>bargain('part');
  $('payPower').onclick=()=>bargain('power');
  $('feed').onclick=()=>bargain('meal');
  $('retry').onclick=()=>newTrip();
  $('home').onclick=()=>{order=0;newTrip(true)};
  $('reset').onclick=()=>{rescue(v);moveCar();driveView(.1,true);note('已扶正，回到公路中央')};
  $('mute').onclick=()=>{muted=!muted;if(!muted)sound();if(volume)volume.gain.value=muted?0:1;
    $('wave').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 9q3 3 0 6 M19 5q7 7 0 14')};
  $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
  for(const name of ['brake','gas','boost']){
    const b=$(name);
    b.onpointerdown=e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);toggles.set(name,e.pointerId);b.classList.add('down');
      if(name==='boost'&&!v.fans)note('未装风扇，停车后可以下车改装');
    };
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>{
      if(toggles.get(name)===e.pointerId){toggles.delete(name);b.classList.remove('down')}
    };
  }
  const s=$('stick');
  function moveStick(e){
    if(!pads.has(e.pointerId))return;
    const r=s.getBoundingClientRect(),a=r.width*(mode==='drive'?.31:.32);
    const d=V(e.clientX-r.left-r.width/2,mode==='drive'?0:e.clientY-r.top-r.height/2,0).clampLength(0,a);
    stick=[d.x/a,d.y/a];$('nub').style.transform='translate('+d.x+'px,'+d.y+'px)';
  }
  s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);pads.set(e.pointerId,1);moveStick(e)};
  s.onpointermove=moveStick;
  s.onlostpointercapture=s.onpointercancel=s.onpointerup=e=>{pads.delete(e.pointerId);if(!pads.size){stick=[0,0];$('nub').style.transform=''}};
  let x0,y0,moved;
  canvas.onpointerdown=e=>{
    if(mode!=='walk')return;
    if(e.button===2){drop();return}
    lookId=e.pointerId;canvas.setPointerCapture(lookId);x0=e.clientX;y0=e.clientY;moved=0;
  };
  canvas.onpointermove=e=>{
    if(lookId!==e.pointerId)return;
    const dx=e.clientX-x0,dy=e.clientY-y0;moved+=Math.abs(dx)+Math.abs(dy);
    x0=e.clientX;y0=e.clientY;
    if(moved>5){yaw-=dx*2.9/Math.max(innerWidth,520);pitch=clamp(pitch-dy*2.2/Math.max(innerHeight,440),-1.25,1.29)}
  };
  canvas.onpointerup=e=>{if(lookId===e.pointerId&&moved<12)interact(e.clientX,e.clientY);lookId=null};
  canvas.onpointercancel=()=>{lookId=null};
  addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{
    if(e.repeat)return;
    const k=e.code;keys.add(k);
    if(k==='Escape')pause();
    if(k==='Enter'){if(mode==='menu')$('start').click();else if(mode==='done'||mode==='pause')$('continue').click()}
    if(mode==='walk'){
      if(k==='KeyE')interact();
      if(k==='KeyQ')$('rotate').click();
      if(k==='KeyG')drop(true);
    }
    if(k==='KeyF')enter();
    if(k==='KeyC')refrigerate();
    if(k==='KeyR'&&mode==='drive')$('reset').click();
    if(k==='Space')e.preventDefault();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('resize',()=>{resize();if(mode==='pause'||mode==='done')render(0,time)});
  addEventListener('blur',()=>{release();if(['walk','drive'].includes(mode))pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&['walk','drive'].includes(mode))pause()});
}
let debt=0;
function frame(now){
  const dt=clamp((now-t0)/1000,0,.095);t0=now;
  if(mode!=='pause'&&mode!=='done'){
    time+=dt;
    if(mode==='menu')titleView();
    if(mode==='walk'){
      walk(dt);
      if(v.moving){
        advance(c,v,dt);v.timer+=dt;
        if(c.heat>=100)finish(false);
      }
    }
    if(mode==='drive'){
      debt+=dt;
      while(debt>=1/60&&mode==='drive'){debt-=1/60;drive(1/60)}
      if(mode==='drive')driveView(dt);
    }
    if(mode==='toll')driveView(dt);
    if(mode==='escape')getaway(dt);
    visitor.tick(c,v,mode,dt,time);
    hud();render(dt,time);
  }else if(canvas.width===0)resize();
  requestAnimationFrame(frame);
}
async function main(){
  try{const data=JSON.parse(localStorage.getItem('sr-road77-ice')||'{}');best=data.best||0;record=data.record||0}catch{}
  await build();fanArrow=new T.ArrowHelper(V(0,0,1),V(),1.04,0x22ff92,.34,.22);
  visitor=makeVisitor(byKind('ice').node);
  world.add(fanArrow);inputs();newTrip(true);titleView();render(0,0);show('boot',false);requestAnimationFrame(frame);
}
main().catch(err=>{console.error(err);text('boot','车辆加载失败，请在支持 WebGL 2 的系统浏览器中打开。')});
