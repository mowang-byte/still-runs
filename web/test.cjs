const esbuild=require('esbuild');
const assert=require('node:assert/strict');
const src=esbuild.buildSync({entryPoints:['./drive.js'],bundle:true,write:false,platform:'node',format:'cjs',define:{FAN:'""',SCENE:'{}'}}).outputFiles[0].text;
const target={exports:{}};
new Function('module','exports','require',src)(target,target.exports,require);
const {fresh,load,rescue,physics}=target.exports;
const scene=require('./scene.json');
const part=(kind,x,y,z)=>({kind,pos:{x,y,z},angle:0,kg:scene.items[kind][1],fixed:true});
const ice=part('ice',0,2.86,-.72);
const fan=x=>part('fan',x,1.24,2.55);
function run(items,boost,frames=3600){
  const v=fresh();load(v,[ice,...items]);
  let ticks=0;
  while(v.s<345&&ticks<frames){
    physics(v,1/60,1,0,boost&&v.s>95&&v.s<194,false,scene.walls,true);
    ticks++;
  }
  return {v,ticks};
}
const plain=run([],false),fast=run([fan(0)],true);
assert(plain.v.s>=345&&fast.v.s>=345);
assert(fast.ticks<plain.ticks);
const car=fresh();
load(car,[ice,fan(.8)]);
assert(car.torque>0);
load(car,[ice,fan(.8),fan(-.8),part('battery',0,2.8,1)]);
assert(Math.abs(car.torque)<.01);
assert.equal(car.capacity,200);
physics(car,1/60,1,0,true,false,scene.walls);
assert(car.charge<200);
rescue(car);
assert.equal(car.speed,0);
assert(scene.land.length>2000&&scene.land.filter(p=>p.slice(11,14).every(n=>n===0)).length<80);
console.log('Drive, thrust, paired fans, battery, rescue and map checks passed.');
