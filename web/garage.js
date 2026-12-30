import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const pi=Math.PI, half=pi/2, tau=2*pi;
const v=(...p)=>new T.Vector3(...p),teal=0x138b89,blue=0x07606a,cream=0xffe9bd,coal=0x17262a,
 rubber=0x192229,chrome=0xb6c6be,amber=0xffad27,silver=0x788e8d,red=0xe94823;
const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x2b3536,shininess:37});
const matte=new T.MeshLambertMaterial({vertexColors:true});
const gloss=new T.MeshPhongMaterial({vertexColors:true,specular:0x697781,shininess:61});
const decals=new Map();
function sticker(id,ratio,draw){
  if(decals.has(id))return decals.get(id);
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(512/ratio);
  const x=c.getContext('2d');x.scale(c.width/512,c.height/256);
  draw(x);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.MeshBasicMaterial({map,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,depthWrite:false});
  decals.set(id,m);return m;
}
function lettering(ctx,str,x,y,w,sz,color){
  ctx.font='900 '+sz+'px "Arial Black","Microsoft YaHei",sans-serif';ctx.fillStyle=color;
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(str,x,y,w);
}
function logo(ctx){
  ctx.fillStyle='#102c36';ctx.beginPath();ctx.roundRect(22,10,468,234,92);ctx.fill();
  ctx.strokeStyle='#ffe4ad';ctx.lineWidth=10;ctx.stroke();
  ctx.fillStyle='#ff9131';ctx.beginPath();ctx.arc(140,124,85,0,tau);ctx.fill();
  for(let i=0;i<4;i++)ctx.fillRect(85,110+i*18,352,7);
  lettering(ctx,'77',137,133,145,112,'#153336');
  lettering(ctx,'快运',335,104,186,82,'#ffedc9');
  lettering(ctx,'ROAD EXPRESS',333,183,185,27,'#ffbf42');
}
function rubberStamp(ctx){
  ctx.fillStyle='#fdba34';ctx.fillRect(0,0,512,256);
  ctx.lineWidth=13;ctx.strokeStyle='#263136';ctx.strokeRect(11,12,490,232);
  lettering(ctx,'SR · 077',256,137,435,164,'#172b2d');
}
function glass(ctx){
  const sky=ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#214451');sky.addColorStop(.32,'#547e88');sky.addColorStop(.63,'#30545e');sky.addColorStop(1,'#142d39');
  ctx.fillStyle=sky;ctx.beginPath();ctx.roundRect(0,0,512,256,34);ctx.fill();ctx.clip();
  ctx.fillStyle='#14273077';ctx.beginPath();ctx.moveTo(0,180);
  for(let i=0;i<=20;i++)ctx.lineTo(i*26,153+Math.cos(i*1.3)*18+Math.sin(i*2.8)*7);
  ctx.lineTo(512,256);ctx.lineTo(0,256);ctx.fill();
  ctx.fillStyle='#bfd8d82d';
  for(const [x,w] of [[119,95],[231,19],[462,39]]){
    ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+w,0);ctx.lineTo(x+w-160,256);ctx.lineTo(x-160,256);ctx.fill();
  }
  ctx.fillStyle='#08243250';ctx.fillRect(0,0,512,20);
  for(let i=0;i<5;i++){ctx.fillStyle='#dbc58525';ctx.fillRect(0,76+i*30,512,2)}
}
function wear(ctx){
  let seed=64;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let i=0;i<375;i++){
    let x=rnd()*512,y=250-225*rnd()**4;
    ctx.fillStyle=['#5f3616b5','#372812b5','#ddbb7e9c'][i%3];ctx.fillRect(x,y,rnd()*6+1,rnd()*5+1);
  }
  ctx.fillStyle='#ffdfaa7a';
  for(let i=0;i<14;i++)ctx.fillRect(rnd()*500,126+rnd()*130,rnd()*35,1.5);
}
function iceLabel(ctx){
  ctx.fillStyle='#164456';ctx.beginPath();ctx.roundRect(10,19,492,218,32);ctx.fill();
  ctx.strokeStyle='#e5fbff';ctx.lineWidth=10;ctx.stroke();
  lettering(ctx,'冰  ICE',256,113,425,137,'#fafbdf');
  lettering(ctx,'COLD   CHAIN',256,197,385,29,'#93e9ff');
}
// Merge the opaque shapes by material. Trim, bolts and seams share a draw call.
class Kit{
  constructor(root){this.root=root;this.sets=new Map()}
  add(g,color,x,y,z,rx=0,ry=0,rz=0,m=paint){
    if(g.index)g=g.toNonIndexed();
    g.clearGroups();g.deleteAttribute('uv');
    const q=rx?.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    g.applyQuaternion(q);g.translate(x,y,z);
    const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3)c.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));
    if(!this.sets.has(m))this.sets.set(m,[]);
    this.sets.get(m).push(g);
  }
  box(c,x,y,z,w,h,d,r=0,ry=0,rx=0,rz=0,m=paint){
    const g=r>0?new RoundedBoxGeometry(w,h,d,r>.09?3:1,r):new T.BoxGeometry(w,h,d);
    this.add(g,c,x,y,z,rx,ry,rz,m);
  }
  disk(c,x,y,z,r,d,axis='z',n=16,m=paint){
    this.add(new T.CylinderGeometry(r,r,d,n),c,x,y,z,axis==='z'?half:0,0,axis==='x'?half:0,m);
  }
  tube(c,path,r,n=10){
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(q=>v(...q))),n,r,7,false),c,0,0,0);
  }
  rod(c,a,b,r){
    const p=v(...a),end=v(...b),q=new T.Quaternion().setFromUnitVectors(v(0,1,0),end.clone().sub(p).normalize());
    this.add(new T.CylinderGeometry(r,r,p.distanceTo(end),8),c,...p.lerp(end,.5),q);
  }
  decal(x,y,z,w,h,ry,id,draw,rx=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),sticker(id,w/h,draw));
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0,'YXZ');this.root.add(mesh);
  }
  pane(x,y,z,w,h,ry,tilt=0){
    // Capsule-corner window gasket and an inset sheet of tinted glass.
    const dir=v(Math.sin(ry),0,Math.cos(ry));
    for(const [pad,depth,color] of [[.058,0,coal],[.025,.012,silver],[0,.02,0x19333b]]){
      const b=.067;
      const f=new T.Shape(),a=(w+pad)/2,d=(h+pad)/2;
      f.moveTo(-a+b,-d);f.lineTo(a-b,-d);f.quadraticCurveTo(a,-d,a,-d+b);f.lineTo(a,d-b);
      f.quadraticCurveTo(a,d,a-b,d);f.lineTo(-a+b,d);f.quadraticCurveTo(-a,d,-a,d-b);
      f.lineTo(-a,-d+b);f.quadraticCurveTo(-a,-d,-a+b,-d);
      const g=new T.ExtrudeGeometry(f,{depth:.014,bevelEnabled:false,curveSegments:3});
      this.add(g,color,x+dir.x*depth,y,z+dir.z*depth,tilt,ry);
    }
    this.decal(x+dir.x*.036,y,z+dir.z*.036,w-.018,h-.018,ry,'glass',glass,tilt);
  }
  finish(){
    for(const [mat,list] of this.sets){
      const m=new T.Mesh(mergeGeometries(list),mat);
      m.castShadow=m.receiveShadow=true;this.root.add(m);
      for(const geo of list)geo.dispose();
    }
    this.sets.clear();
  }
}
export function buildVan(root){
  const k=new Kit(root),B=k.box.bind(k);
  // Layered pressed-steel shell, cream roof, and wraparound rain channel.
  B(coal,0,.5,0,1.85,.27,4.26,.095);
  B(teal,0,1.008,0,2.045,.99,4.375,.151);
  B(cream,0,1.733,.038,1.984,.968,4.222,.165);
  B(0x805733,0,2.134,.04,2.03,.052,4.268,.026);
  B(cream,0,2.205,.04,2.051,.175,4.3,.087);
  B(0xffedca,0,2.256,.04,1.91,.145,4.055,.071);
  for(const x of [-.64,-.32,0,.32,.64])B(0xdbc394,x,2.327,0,.038,.016,3.7);
  B(0xf48326,0,1.357,0,2.065,.121,4.398,.057);
  B(cream,0,1.267,0,2.062,.038,4.399,.017);
  B(blue,0,.628,0,2.068,.112,4.325,.05);
  B(rubber,0,.568,0,2.079,.055,4.29,.024);
  for(const end of [-1,1]){
    B(coal,0,.565,end*2.208,2.137,.224,.187,.065);
    B(chrome,0,.638,end*2.28,2.082,.07,.067,.03);
    for(const x of [-.8,-.65,.65,.8])B(0xffbf4b,x,.544,end*2.304,.072,.09,.016,0,0,0,-.26);
  }
  for(const side of [-1,1]){
    const R=side*half;
    k.pane(.991*side,1.77,-1.246,1.094,.56,R);
    k.pane(.991*side,1.77,.002,1.123,.56,R);
    k.pane(.991*side,1.77,1.283,1.103,.56,R);
    B(coal,side*1.031,1.77,-1.475,.03,.536,.024);
    for(const z of [-1.87,-.622,.624,1.92]){
      B(blue,side*1.025,1.019,z,.019,.728,.013);
      B(0x977343,side*.993,1.765,z,.015,.686,.013);
    }
    for(const z of [-.81,.445]){
      B(coal,side*1.038,1.142,z,.034,.092,.212,.016);
      B(chrome,side*1.065,1.165,z,.045,.034,.202,.012);
    }
    B(silver,side*1.037,1.148,1.32,.031,.028,1.044);
    B(blue,side*1.032,.753,0,.026,.03,1.68);
    k.decal(side*1.04,1.003,-.015,.89,.438,R,'courier',logo);
    k.decal(side*1.046,.8,.03,3.81,.434,R,'dirt',wear);
    // Arch trims sit proud of the body, with an inset dark wheel well.
    for(const z of [-1.37,1.37]){
      k.disk(rubber,side*1.024,.404,z,.476,.03,'x',30,matte);
      const trim=new T.TorusGeometry(.482,.056,6,28,pi);
      k.add(trim,blue,side*1.035,.393,z,0,R);
      k.add(new T.TorusGeometry(.491,.016,5,28,pi),silver,side*1.082,.395,z,0,R);
      B(coal,side*.978,.331,z+.492,.271,.386,.043,.017);
    }
    // Mirror with protective arms.
    k.rod(coal,[side*.98,1.53,-1.84],[side*1.23,1.56,-1.88],.029);
    k.rod(coal,[side*.98,1.67,-1.84],[side*1.23,1.56,-1.88],.019);
    B(coal,side*1.233,1.685,-1.867,.192,.292,.113,.049);
    B(0x96afae,side*1.233,1.685,-1.804,.16,.253,.021,.01);
    // Rear doors, handles, window heater traces and hinges.
    k.pane(side*.457,1.777,2.148,.763,.523,0);
    B(blue,side*.831,.992,2.192,.014,.774,.014);
    for(const y of [.786,1.318,1.976]){
      const z=y>1.5?2.144:2.2;
      B(0xa4ad94,side*.834,y,z,.12,.052,.056,.016);
      k.disk(silver,side*.824,y,z+.023,.024,.11,'y',8);
    }
    B(rubber,side*.916,.96,2.158,.157,.449,.112,.051);
    for(const [i,c] of [red,0xf32e19,0xffda97,0xff9123].entries())
      B(c,side*.915,.824+i*.093,2.221,.126,.086,.055,.023);
    B(coal,side*.171,1.157,2.206,.198,.089,.044,.02);
    B(chrome,side*.179,1.17,2.233,.151,.024,.03,.009);
    k.decal(.421*side,.878,2.196,.779,.377,0,'dirt',wear);
    // Recessed headlights, bezels and indicator.
    k.disk(coal,side*.759,1.02,-2.175,.174,.093,'z',24);
    k.disk(chrome,side*.759,1.02,-2.226,.148,.047,'z',24);
    k.disk(0xffedb3,side*.759,1.02,-2.251,.119,.026,'z',24);
    B(amber,side*.766,1.255,-2.19,.242,.077,.062,.028);
    k.rod(coal,[side*.82,2.355,-1.71],[side*.82,2.35,1.76],.035);
    k.rod(coal,[side*.82,2.53,-1.71],[side*.82,2.53,1.76],.026);
    for(const z of [-1.69,-.76,.25,1.05,1.74]){
      k.rod(coal,[side*.82,2.306,z],[side*.82,2.54,z],.031);
      B(silver,side*.822,2.337,z,.116,.046,.112,.018);
    }
  }
  // Passenger-side service vents and high-mounted stop light.
  for(let i=0;i<6;i++)B(coal,1.028,1.093-i*.036,1.723,.019,.018,.295);
  for(const z of [-1.7,-1.26,-.78,-.3,.18,.68,1.14,1.74])B(coal,0,2.392,z,1.702,.054,.076,.02);
  for(const z of [-1.7,1.74])k.rod(coal,[-.84,2.53,z],[.84,2.53,z],.031);
  B(0x224949,0,1.122,2.198,.017,.838,.014);
  B(0x826852,0,1.809,2.154,.014,.662,.01);
  B(coal,0,.864,2.201,.547,.195,.064,.03);
  k.decal(0,.86,2.239,.49,.148,0,'plate',rubberStamp);
  B(red,0,2.164,2.208,.418,.062,.04,.02);
  k.disk(coal,-.74,.37,2.143,.062,.332);
  k.disk(silver,-.74,.37,2.304,.064,.026);
  k.disk(0x0b0d12,-.74,.37,2.321,.045,.019);
  k.pane(0,1.77,-2.098,1.736,.611,pi);
  for(const x of [-.44,.44])k.rod(coal,[x-.31,1.467,-2.153],[x+.32,1.529,-2.153],.014);
  B(coal,0,1.012,-2.202,1.019,.32,.06,.029);
  for(let i=-2;i<3;i++)B(chrome,0,1.012+i*.06,-2.233,.98,.018,.015);
  for(let i=-2;i<=2;i++){
    k.disk(coal,i*.286,2.46,-1.767,.11,.089);
    k.disk(0xffedbc,i*.286,2.46,-1.814,.086,.02);
  }
  k.rod(coal,[-.847,2.297,.962],[-.882,2.983,1.115],.012);
  k.finish();
}

export function workshopItem(root,kind){
  if(kind==='wheel'){buildWheel(root);return}
  const k=new Kit(root);
  const B=k.box.bind(k);
  if(kind==='fridge'){
    B(0x86b9ad,0,0,0,.8,1.5,.73,.095);
    B(0xe3e6c8,0,-.19,.316,.807,1.078,.198,.075);
    B(cream,0,.542,.316,.807,.373,.199,.079);
    B(coal,0,.348,.347,.767,.024,.1);
    B(chrome,-.269,.079,.443,.049,.356,.088,.024);
    B(chrome,-.269,.526,.437,.049,.159,.074,.02);
    k.decal(.13,.547,.42,.362,.181,0,'badge',logo);
    for(const i of [-1,1])for(const j of [-1,1])k.disk(coal,.251*i,-.747,.257*j,.05,.065,'y');
    for(let i=0;i<10;i++)B(coal,.401,-.581+.041*i,0,.021,.018,.434);
  }else if(kind==='generator'){
    B(0xce4821,0,-.046,0,.793,.488,.631,.051);
    B(amber,0,.195,0,.837,.171,.664,.065);
    k.disk(coal,0,.292,0,.083,.053,'y');
    for(let i=0;i<6;i++)B(coal,0,-.209+i*.051,.328,.493,.027,.026);
    for(const s of [-1,1]){
      const x=s*.403;
      for(const r of [-1,1])k.rod(coal,[x,-.322,r*.321],[x,.294,r*.321],.041);
      for(const y of [-.323,.296])k.rod(coal,[x,y,-.334],[x,y,.337],.043);
      B(0x374950,x,-.058,0,.04,.377,.476,.018);
      for(let j=0;j<4;j++)B(coal,x+s*.028,-.151+j*.067,0,.024,.024,.31);
      k.rod(silver,[x,-.277,-.276],[x,-.277,.276],.026);
    }
    k.decal(0,.191,.337,.45,.116,0,'power',c=>lettering(c,'POWER  3.0',256,136,486,166,'#182829'));
  }else if(kind==='battery'){
    B(coal,0,-.035,0,.64,.375,.402,.03);
    B(amber,0,.155,0,.663,.095,.439,.028);
    B(0x344144,0,.207,0,.655,.034,.413,.013);
    for(const s of [-1,1]){
      k.disk(s>0?red:coal,.215*s,.234,.073,.051,.051,'y',10);
      for(const j of [0,1,2])B(0x43505a,s*.322,-.044,(j-1)*.074,.022,.231,.023);
      k.decal(0,-.029,.207*s,.481,.21,s===1?0:pi,'battery',c=>{
        c.fillStyle='#f5b433';c.fillRect(0,0,512,256);
        lettering(c,'+ 48V –',256,111,444,134,'#173434');lettering(c,'HEAVY DUTY',256,208,366,35,'#173434');
      });
    }
  }else if(kind==='board'){
    for(let i=-1;i<=1;i++)B(i===0?0xe5a264:0xb57336,0,i*.149,0,1.664,.144,.11,.018);
    for(const x of [-.56,.56]){
      B(0x795030,x,0,.071,.13,.45,.052,.014);
      for(let i=-1;i<=1;i++)k.disk(silver,x,i*.148,.101,.016,.011,'z',7);
    }
  }else if(kind==='fuel'){
    B(0xc6432a,0,-.024,0,.454,.535,.32,.055);
    B(0x95261e,0,-.252,0,.462,.04,.316,.016);
    for(const a of [-.78,.78])B(0xe96532,0,-.034,.164,.043,.422,.028,.013,0,0,a);
    for(const a of [-1,1])B(coal,.114*a,.25,0,.054,.132,.094,.017);
    B(coal,0,.303,0,.275,.048,.098,.013);
    k.disk(amber,.173,.254,0,.054,.064,'y');
  }
  k.finish();
}

function fuelFace(ctx){
  ctx.fillStyle='#fbe5b9';ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#142b2c';ctx.fillRect(22,22,468,130);
  lettering(ctx,'0 0 7 7 . 5',256,90,420,80,'#e4ffc9');
  lettering(ctx,'LITRES    •    92',256,202,383,46,'#421f18');
}
function crate(ctx){
  ctx.fillStyle='#9b542e';ctx.fillRect(0,0,512,256);
  for(let i=0;i<6;i++){
    ctx.fillStyle=['#b86c39','#c57c45','#ac6135'][i%3];ctx.fillRect(i*86,0,82,256);
    for(let j=0;j<9;j++){ctx.fillStyle='#682e1825';ctx.fillRect(i*86+j*9,(i*119+j*41)%160,2,123)}
  }
  ctx.fillStyle='#ac6034';ctx.fillRect(0,0,512,14);ctx.fillRect(0,240,512,16);
  lettering(ctx,'SR  /  77',184,92,238,71,'#54321e');
  lettering(ctx,'THIS SIDE UP',184,174,239,38,'#62371e');
  lettering(ctx,'↑↑',392,121,119,120,'#63361d');
}
function placard(ctx){
  ctx.fillStyle='#15353b';ctx.fillRect(0,0,512,256);
  ctx.strokeStyle='#fbdda1';ctx.lineWidth=8;ctx.strokeRect(10,9,491,238);
  lettering(ctx,'77',113,139,147,151,'#ffa52f');
  lettering(ctx,'公路加油',334,92,234,65,'#fff5cf');
  lettering(ctx,'LAST   STOP',335,173,209,34,'#f4b159');
}
export function pumpSection(root){
  const k=new Kit(root),B=k.box.bind(k);
  for(const side of [-1,1]){
    for(const z of [-4,0]){
      const x=side*4.88;
      B(coal,x,.091,z,1.08,.2,1.15,.071);
      B(0xb83723,x,.717,z,.721,1.31,.841,.09);
      B(0xf75a23,x,.26,z,.779,.083,.894,.037);
      B(cream,x,1.56,z,.804,.885,.958,.139);
      B(red,x,2,z,.833,.156,.967,.068);
      B(0x812719,x,1.3,z,.844,.109,.972,.052);
      for(const dir of [-1,1]){
        const xx=x+.411*dir;
        k.decal(xx,1.64,z,.69,.391,dir*half,'meter',fuelFace);
        k.decal(x+.375*dir,.861,z,.65,.299,dir*half,'fuel-sign',placard);
      }
      for(const dir of [-1,1])k.decal(x,.785,z+dir*.428,.502,.35,dir===1?0:pi,'badge',logo);
      const hook=x-side*.12;
      k.tube(0x181e22,[[hook,1.69,z+.468],[hook-side*.16,1.665,z+.672],[hook-side*.19,.48,z+.87],[hook-side*.145,.279,z+.653],[hook-.262*side,.71,z+.374],[hook-.302*side,1.298,z+.264]],.036,26);
      k.rod(0x263638,[hook-.301*side,1.22,z+.271],[hook-.302*side,1.488,z+.228],.061);
      k.rod(amber,[hook-.294*side,1.41,z+.259],[hook-.282*side,1.55,z+.335],.063);
    }
    const x=side*2.16;
    for(const s of [-1,1]){
      k.decal(x,.311,2.45+.583*s,1.46,.535,s===1?0:pi,'crate',crate);
      k.decal(x+.765*s,.311,2.45,1.064,.535,s*half,'crate-end',crate);
      for(const u of [-1,1]){
        const corner=x+.721*u;
        B(0x574535,corner,.329,2.45+s*.591,.127,.609,.083,.015);
        for(const h of [.141,.489])k.disk(chrome,corner,h,2.45+s*.634,.021,.016,'z',8);
      }
      B(0x7d4425,x,.053,2.45+.588*s,1.5,.098,.065);
    }
    for(let i=0;i<6;i++)B(i%2?0xd18948:0xe09551,x,.654,1.946+i*.2,1.581,.028,.194,.011);
    for(const u of [-1,1])B(silver,x+.512*u,.663,2.45,.059,.044,1.21,.016);
    const wx=side*6.722;
    for(const z of [-4,-1,2]){
      for(let j=-1;j<2;j++)B(0x273438,wx,2.28,z+j*.747,.072,2,.061);
      B(0xd69753,wx,1.184,z,.269,.148,2.645,.05);
      k.decal(wx-.05*side,2.216,z,2.327,1.58,-side*half,'gas-window',glass);
    }
    for(let i=0;i<11;i++)B(0x8c5236,6.847*side,.53,-6.4+i*.9,.143,.985,.049);
    B(0xab5838,6.834*side,.12,-2,.211,.223,10.28);
    B(0x932e22,6.39*side,3.707,-2,.211,.425,10.57);
    for(const z of [-7.9,3.95]){
      for(const off of [-1,1]){
        k.rod(0xe0c798,[4.72*side,4.25,z],[4.72*side+.98*off,5.325,z],.077);
        k.rod(0xb33523,[4.72*side,4.15,z],[4.72*side,5.33,z+1.16*off],.063);
      }
      B(0x882c1d,4.72*side,1.46,z,.43,.108,.414,.03);
    }
    for(let j=-7;j<=3;j+=2)B(0x944232,side*5.1,5.134,j,3.43,.162,.113);
    for(const sign of [-1,1]){
      const pole=4.135*side,zz=sign*1.17;
      k.disk(coal,pole,.056,zz,.155,.131,'y');
      k.disk(amber,pole,.423,zz,.084,.82,'y');
      for(const y of [.583,.747])k.disk(coal,pole,y,zz,.093,.066,'y');
    }
  }
  k.finish();
}
export function fanDetails(root){
  const k=new Kit(root);
  for(const radius of [.085,.129,.167,.235]){
    k.add(new T.TorusGeometry(radius,.0046,5,36),0x43535a,0,.004,.198);
  }
  k.add(new T.TorusGeometry(.304,.009,6,36),0xffc547,0,.005,.19);
  for(let j=0;j<8;j++){
    const t=j*pi/4;
    k.rod(silver,[Math.cos(t)*.061,.005+Math.sin(t)*.061,.199],[Math.cos(t)*.27,.005+Math.sin(t)*.27,.192],.0041);
    k.disk(coal,.295*Math.cos(t),.005+.295*Math.sin(t),.201,.009,.012,'z',6);
  }
  k.decal(0,.005,.241,.078,.046,0,'small',logo);
  k.tube(coal,[[0,.024,-.147],[.168,-.245,-.271],[.207,-.359,-.23],[.293,-.37,-.136],[.25,-.366,.128]],.012,20);
  k.finish();
}
export function groundDetail(root){
  // A deterministic tile with aggregate, repaired seams, stains and fine rubber tracks.
  const cv=document.createElement('canvas');cv.width=cv.height=768;
  const ctx=cv.getContext('2d');
  let seed=823;
  function rng(){seed=seed*16807%2147483647;return seed/2147483647}
  ctx.fillStyle='#fff';ctx.fillRect(0,0,768,768);
  for(let i=0;i<41000;i++){
    ctx.fillStyle='rgba(33,25,22,'+rng()*.28+')';
    ctx.fillRect(rng()*768,rng()*768,1+rng()*2.3,1+rng()*1.65);
  }
  for(let i=0;i<27;i++){
    let x=rng()*697,y=rng()*740;
    ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<12;j++){x+=rng()*9-2;y+=rng()*9-4;ctx.lineTo(x,y)}
    ctx.lineWidth=rng()*1.52+.35;ctx.strokeStyle='#4031274a';ctx.stroke();
  }
  for(let i=0;i<90;i++){
    const x=rng()*768,y=rng()*768,r=18+rng()*50;
    const g=ctx.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,'#3f282115');g.addColorStop(1,'#855f4700');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  tex.colorSpace=T.SRGBColorSpace;tex.repeat.set(1.5,64);
  return tex;
}
export function buildWheel(root){
  const k=new Kit(root);
  k.disk(rubber,0,0,0,.392,.263,'x',32,matte);
  for(const x of [-.093,.093])k.add(new T.TorusGeometry(.322,.073,8,32),rubber,x,0,0,0,half,0,matte);
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    k.box(0x272e2f,0,.388*Math.cos(a),.388*Math.sin(a),.267,.035,.073,0,0,a);
  }
  k.disk(0x0c191e,.134,0,0,.282,.047,'x',32);
  k.disk(cream,.167,0,0,.238,.043,'x',24);
  k.add(new T.TorusGeometry(.239,.016,6,24),chrome,.183,0,0,0,half,0,gloss);
  k.disk(silver,.192,0,0,.129,.024,'x',20);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    k.disk(0x20292b,.192,.178*Math.cos(a),.178*Math.sin(a),.033,.014,'x',8);
    k.disk(chrome,.206,.099*Math.cos(a),.099*Math.sin(a),.014,.021,'x',6);
  }
  k.disk(blue,.218,0,0,.077,.075,'x');
  k.disk(amber,.261,0,0,.051,.02,'x',8);
  k.finish();
}
export function cooler(root){
  const k=new Kit(root);
  k.box(0x50a7c6,0,-.047,0,1.17,.664,.73,.078);
  k.box(coal,0,.193,0,1.18,.04,.76,.019);
  k.box(cream,0,.281,0,1.22,.166,.783,.068);
  k.box(0x1e637d,0,-.38,0,1.15,.105,.744,.042);
  for(const x of [-.46,.46]){
    k.box(0xe86a22,x,-.034,0,.064,.837,.807,.03);
    k.box(coal,x,-.07,.419,.108,.11,.046,.017);
    k.box(silver,x,-.07,.444,.077,.049,.014);
  }
  for(const side of [-1,1]){
    k.decal(0,-.055,.372*side,.657,.323,side===1?0:pi,'ice',iceLabel);
    k.box(0xe2d4ac,.595*side,.036,0,.052,.166,.32,.022);
    k.box(blue,.627*side,.036,0,.02,.085,.23,.008);
  }
  k.finish();
}
