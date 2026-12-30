import * as T from 'three';
import {buildVan,buildWheel,cooler,pumpSection,fanDetails,groundDetail,workshopItem} from './garage.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export const D=SCENE;
export const V=(...xyz)=>new T.Vector3(...xyz);
export const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export const slope=(s)=>(hill(s+1)-hill(s-1))/2;
export const course=s=>-Math.atan((mid(s+1)-mid(s-1))/2);
function ease(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export const mid=s=>18*ease(46,117,s)-33*ease(135,218,s)+16*ease(231,316,s);
export const hill=s=>5*ease(33,81,s)+22*ease(96,194,s)-9*ease(202,259,s)+14*ease(265,329,s);
export const point=(s,x=0,y=0)=>V(mid(s)+x,hill(s)+y,-s);
export const Y=V(0,1,0);
export const world=new T.Scene(),cam=new T.PerspectiveCamera(64,1,.045,450);
export function group(parent=world){const node=new T.Group();parent.add(node);return node}
export const car=group(),wheels=[],barriers=[],coins=[],turbines=[],pieces=[];
let renderer,sun,clouds,sky;
const plain=new T.MeshLambertMaterial(),box=new T.BoxGeometry(),geos=new Map();
function geometry(type,ratio=1){
  if(!type)return box;
  const key=type+':'+ratio;
  if(!geos.has(key))geos.set(key,new T.CylinderGeometry(ratio,1,1,type));
  return geos.get(key);
}
function label(p,t,col,m,size){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const font='bold 80px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.font=font;canvas.width=Math.ceil(ctx.measureText(t).width)+10;canvas.height=102;
  ctx.font=font;ctx.fillStyle='#'+col;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(t,canvas.width/2,52);
  const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const obj=new T.Mesh(new T.PlaneGeometry(canvas.width*size/80,102*size/80),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));
  obj.applyMatrix4(m);p.add(obj);
}
function model(parent,arr,shadow=true){
  const bins=new Map();
  for(const row of arr){
    const [kind,col]=row;
    const m=new T.Matrix4().fromArray([row[2],row[3],row[4],0,row[5],row[6],row[7],0,row[8],row[9],row[10],0,row[11],row[12],row[13],1]);
    if(kind===-1){label(parent,row[14],col,m,row[15]);continue}
    const geo=geometry(kind,row[14]);
    if(!bins.has(geo))bins.set(geo,[]);
    bins.get(geo).push([m,new T.Color('#'+col)]);
  }
  for(const [geo,instances] of bins){
    const mesh=new T.InstancedMesh(geo,plain,instances.length);
    instances.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);
  }
}
let roadTexture;
function ribbon(l,r,y,color,road=true){
  const verts=[],indices=[],uv=[];
  for(let s=-52;s<=470;s+=2){
    let x=road?mid(s):0,n=verts.length/3;
    verts.push(x+l,y+hill(s),-s,x+r,y+hill(s),-s);
    uv.push(0,(s+52)/522,1,(s+52)/522);
    if(s<470)indices.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const m=new T.Mesh(geo,new T.MeshLambertMaterial({color,map:l===-6.1?roadTexture:null}));
  m.receiveShadow=true;world.add(m);
}
function environment(){
  world.fog=new T.FogExp2(0xffdeb3,.0066);
  sky=new T.Mesh(new T.SphereGeometry(365,30,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v; void main(){
      vec3 n=normalize(v);
      float h=pow(clamp(n.y*1.85,0.,1.),.54);
      vec3 sky=mix(vec3(1.,.805,.554),vec3(.147,.626,.815),h);
      sky=mix(sky,vec3(.065,.33,.695),smoothstep(.28,.95,n.y));
      float d=distance(n,normalize(vec3(.45,.265,-1.)));
      sky+=vec3(.3,.16,.04)*exp(-d*5.);
      sky=mix(sky,vec3(1.,.98,.81),1.-smoothstep(.067,.069,d));
      gl_FragColor=vec4(sky,1.);
    }`
  }));
  world.add(sky);
  const ambient=new T.HemisphereLight(0xfff9ef,0xffd2a4,2.04);
  world.add(ambient);
  sun=new T.DirectionalLight(0xffeed3,2.05);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:15,bottom:-15,near:1,far:85});
  sun.shadow.normalBias=.024;sun.shadow.bias=-.00033;
  world.add(sun,sun.target);
  const fill=new T.DirectionalLight(0xadddff,.66);fill.position.set(4,2,-6);world.add(fill);
  clouds=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0xffefd4,fog:false}),39);
  for(let i=0;i<39;i++){
    const theta=Math.floor(i/3)*2.394,j=i%3;
    const m=new T.Matrix4().makeScale(17+11*j,2.5+Math.sin(i*5),10+j*4);
    m.setPosition(135*Math.sin(theta)+j*8,24+25*(Math.cos(theta*3)*.5+.5)+j*1.6,135*Math.cos(theta)+j*4);
    clouds.setMatrixAt(i,m);
  }
  world.add(clouds);
}
export function resize(){
  if(!renderer)return;
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(1.8,devicePixelRatio,Math.sqrt(1700000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
export async function build(){
  renderer=new T.WebGLRenderer({canvas:document.querySelector('#game'),antialias:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  resize();environment();roadTexture=groundDetail(world);
  ribbon(-155,155,-.064,0xd99a56,false);
  ribbon(-6.95,6.95,-.027,0xb96c42);ribbon(-6.1,6.1,0,0x54565c);
  for(const x of [-5.8,5.65])ribbon(x,x+.15,.014,0xffe8b0);
  // Group the static scenery in short sections, keeping draw calls small.
  for(let i=-1;i<5;i++){
    const rows=D.land.filter(r=>Math.floor(-r[13]/100)===i&&!(Math.abs(r[11])>=4.44&&Math.abs(r[11])<=5.3&&r[12]<2.2&&[-4,0,-3.5,.5].includes(r[13])));
    model(world,rows);
  }
  pumpSection(world);buildVan(car);
  for(const z of [-1.37,1.37])for(const side of [-1,1]){
    const hub=group(car),wheel=group(hub);hub.position.set(side,.41,z);
    if(side<0)wheel.rotation.y=Math.PI;
    buildWheel(wheel);
    wheels.push({hub,wheel,side});
  }
  D.turbines.forEach(pos=>{const n=group();n.position.set(...pos);model(n,D.turbine);turbines.push(n)});
  // Each order adds its own signs and pickups to the shared landscape.
  for(let i=0;i<13;i++){const n=group();model(n,D.barrier);barriers.push(n)}
  for(let i=0;i<12;i++){const n=group();model(n,D.coin,false);coins.push(n)}
  const buf=Uint8Array.from(atob(FAN),c=>c.charCodeAt(0));
  const fan=(await new GLTFLoader().parseAsync(buf.buffer,'')).scene;
  fan.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  for(const [kind,x,y,z] of D.places){
    const [name,kg,size,note,rows]=D.items[kind],node=group();
    if(kind==='fan'){
      const f=fan.clone();f.position.y=-.415;node.add(f);fanDetails(node);
    }else if(kind==='ice')cooler(node);
    else workshopItem(node,kind);
    pieces.push({node,kind,name,kg,size:V(...size),note,start:V(x,y,z),rotor:node.getObjectByName('Rotor')});
  }
}
export function resetRoute(order){
  barriers.forEach((n,i)=>{
    const pt=D.obstacles[i]||point([85,122,197,225,265,316][i-7],i%2?-1.9:1.6).toArray();
    n.position.set(...pt);
    const s=-pt[2];
    if(order===1)n.position.x=2*mid(s)-pt[0];
    if(order===2)n.position.x=mid(s)+(i%2?2.8:-2.35);
    n.rotation.set(Math.atan(slope(s)),course(s),0,'YXZ');
    n.visible=i<7+order*3;n.userData.hit=0;
  });
  coins.forEach((n,i)=>{
    n.visible=true;n.position.set(...D.loot[i]);
    const cx=mid(-n.position.z);
    n.position.x=cx+(Math.floor(i/4)%2?1:-1)*(order===1?-1:1)*(order===2?2.1+i%4*.42:2.95);
  });
}
export function render(dt,time){
  for(const n of turbines)n.rotation.z-=dt*.54;
  for(const n of coins)if(n.visible)n.rotation.y=time*2.95;
  for(const n of barriers)if(n.visible&&n.userData.hit){
    n.userData.hit+=dt;
    const t=n.userData.hit;
    n.position.y+=dt*(8-t*17);n.position.z-=dt*5;n.position.x+=n.userData.side*dt*5;n.rotation.z+=dt*6;
    if(t>1.2)n.visible=false;
  }
  sky.position.copy(cam.position);clouds.position.set(cam.position.x,cam.position.y,cam.position.z);
  sun.target.position.copy(car.position);sun.position.copy(car.position).add(V(17,24,12));
  renderer.render(world,cam);
}
