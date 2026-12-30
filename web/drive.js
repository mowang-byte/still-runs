import {clamp,mid,hill,slope,course} from './view.js';
export function fresh(){
  return {x:0,s:0,yaw:0,yawRate:0,steer:0,speed:0,slide:0,pitch:0,roll:0,
    timer:0,moving:false,health:100,pickup:0,charge:100,capacity:100,boost:false,lock:false,
    impact:0,score:0,distance:345,spin:0};
}
export function load(v,parts){
  let kg=1110,x=0,y=.76*kg,z=0;
  v.fans=v.generator=v.armor=v.bonus=v.gas=v.torque=v.pitchForce=v.force=v.cross=0;
  let capacity=100;
  const items=parts.filter(p=>p.fixed);
  for(const p of items){
    kg+=p.kg;x+=p.kg*p.pos.x;y+=p.kg*p.pos.y;z+=p.kg*p.pos.z;
    if(p.kind==='battery')capacity+=100;
    if(p.kind==='fridge')v.bonus+=185;
    if(p.kind==='generator')v.generator++;
    if(p.kind==='fuel')v.gas++;
    if(['board','wheel'].includes(p.kind))v.armor++;
  }
  v.mass=kg;v.cx=x/kg;v.cy=y/kg;
  for(const p of items)if(p.kind==='fan'){
    v.fans++;
    const f=6100*Math.cos(p.angle),side=-6100*Math.sin(p.angle);
    v.force+=f;v.cross+=side;
    v.torque+=(p.pos.z-z/kg)*side+(p.pos.x-v.cx)*f;
    v.pitchForce-=f*(p.pos.y-v.cy);
  }
  v.charge=clamp(v.charge+capacity-v.capacity,0,capacity);
  v.capacity=capacity;
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function rescue(v){
  v.s=clamp(v.s,0,337);v.x=mid(v.s);v.yaw=course(v.s);
  v.speed=v.steer=v.yawRate=v.slide=v.roll=v.impact=0;
}
export function physics(v,h,gas,turn,boost,brake,walls,assist=true){
  if(gas||boost)v.moving=true;
  if(!v.moving)return;
  const s=v.s,edge=Math.abs(v.x-mid(s)),rough=edge>6.1;
  if(v.charge<=.01)v.lock=true;
  if(v.charge>14||!boost)v.lock=false;
  v.boost=boost&&v.fans>0&&!v.lock;
  v.charge=clamp(v.charge+h*(v.boost?-14*v.fans:(v.story?(Math.abs(v.speed)>1?1.05:0):3.4)+v.generator*5),0,v.capacity);
  const f=v.boost?v.force:0,torque=v.boost?v.torque:0;
  const grade=slope(s)*Math.cos(v.yaw);
  const acceleration=((4900+v.gas*530)*gas*(gas*v.speed<0?2.45:1)+f)/v.mass-grade*9.81;
  const drag=.0056*v.speed**2+.4+(rough?1.7+.013*v.speed**2:0)+(brake?16:0);
  v.speed+=acceleration*h;
  const limit=v.story?(v.boost?24:17):41;
  const top=v.speed>limit?Math.max(limit,v.speed-h*3.7):limit;
  v.speed=clamp(Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-drag*h),-9,top);
  // A mild correction near a bend keeps the steering usable on a small screen.
  const look=clamp(v.speed*.69,7,23);
  const target=Math.atan2(v.x-mid(s+look),look);
  const correction=clamp(3.85*wrap(target-v.yaw)-.32*v.yawRate,-1,1);
  if(assist&&v.speed>0)turn=clamp(turn*.84+correction*(1-.34*Math.abs(turn)),-1,1);
  v.steer+=clamp(turn-v.steer,-4.6*h,4.6*h);
  const rate=v.steer*clamp(v.speed/4.5,-1,1)*(1.78-clamp(Math.abs(v.speed)*.035,0,1.02));
  v.yawRate+=(rate+torque/(v.mass*9.8)-v.yawRate)*h*(rough?3.6:7.1);
  v.yaw=wrap(v.yaw+v.yawRate*h);
  v.slide+=((v.boost?v.cross:0)/(v.mass*.78)+v.yawRate*v.speed*.085-v.slide)*h*5;
  let x=v.x+(v.slide*Math.cos(v.yaw)-v.speed*Math.sin(v.yaw))*h;
  let next=v.s+(v.speed*Math.cos(v.yaw)+v.slide*Math.sin(v.yaw))*h;
  if(next<-8){next=-8;v.speed=0}
  if(next<11)for(const [p,sz] of walls){
    if(Math.abs(x-p[0])<sz[0]*.5+1.11&&Math.abs(-next-p[2])<sz[2]*.5+1.89){
      x=v.x;next=v.s;v.speed*=-.2;v.slide=0;break;
    }
  }
  if(Math.abs(x-mid(next))>9.32){
    x=mid(next)+Math.sign(x-mid(next))*9.31;
    v.yaw+=wrap(course(next)-v.yaw)*h*5;
    v.speed*=.967;
  }
  v.x=x;v.s=next;v.spin-=h*v.speed/.41;
  v.impact=Math.max(0,v.impact-2.2*h);
  v.pitch+=(Math.atan(grade)+clamp(acceleration*.005+(v.boost?v.pitchForce:0)/(v.mass*70),-.12,.154)+v.impact*.11-v.pitch)*h*6;
  v.roll+=(clamp(-v.speed*v.yawRate*.009-v.cx*.22,-.24,.24)*Math.max(1,v.cy)+(rough?.045*Math.sin(s*3):0)-v.roll)*h*6;
}
