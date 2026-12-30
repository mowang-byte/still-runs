const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
process.chdir(__dirname);
const data=JSON.parse(fs.readFileSync('scene.json','utf8'));
if(data.land.filter(p=>p.slice(11,14).every(v=>!v)).length>300)throw Error('Bake must use --bake');
const fan=fs.readFileSync('../assets/fan.glb','base64');
const bundle=esbuild.buildSync({absWorkingDir:__dirname,entryPoints:['./play.js'],minify:true,bundle:true,write:false,format:'iife',target:'es2020',define:{FAN:JSON.stringify(fan),SCENE:JSON.stringify(data)}}).outputFiles[0].text;
const lic=fs.readFileSync(path.join(path.dirname(require.resolve('three')),'../LICENSE'),'utf8');
const page=fs.readFileSync('index.html','utf8').replace('/*GAME*/',()=> '/* '+lic+' */\n'+bundle.replace(/<\/script/gi,'<\\/script'));
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',page.replace('/*SPRITE*/',fs.readFileSync('../assets/fan.png','base64')));
console.log(fs.statSync('dist/index.html').size+' bytes');

