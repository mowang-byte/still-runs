// Pure rules for the first consignment. Heat and energy are shared with the driving loop.
export const STOP=119,COOL=25;
export function consignment(){
  return {heat:12,delay:0,choice:'',nextLine:0,knocks:0,chill:0,opened:0,coolCount:0,stolen:''};
}
export function advance(c,v,dt){
  if(!v.moving)return;
  c.delay=Math.max(0,c.delay-dt);
  c.opened=Math.max(0,c.opened-dt);
  c.chill=Math.max(0,c.chill-dt);
  c.heat=Math.min(100,c.heat+dt*((c.choice?4.25:3.95)+(v.boost?1.65:0)));
}
export function cool(c,v){
  if(!v.moving)return '等箱里有动静再开制冷';
  if(c.delay>0)return '压缩机回气中';
  if(c.heat<12)return '箱子很安静，先省点电';
  if(v.charge<COOL)return '还差 '+Math.ceil(COOL-v.charge)+' 电，捡蓝色电池';
  c.heat=Math.max(0,c.heat-39);v.charge-=COOL;c.delay=3.3;c.chill=1.25;c.coolCount++;
  return '';
}
export function impact(c,damage){c.heat=Math.min(100,c.heat+Math.ceil(damage*.7))}
export function offer(parts){
  for(const kind of ['wheel','board','fridge','fuel','fan','generator','battery']){
    const p=parts.find(o=>o.kind===kind&&o.fixed);
    if(p)return p;
  }
  return null;
}
export function pay(c,v,choice,item){
  if(c.choice||!['power','meal','part'].includes(choice))return false;
  if(choice==='power'){
    if(v.charge<45)return false;
    v.charge-=45;
  }else if(choice==='meal'){
    c.heat=Math.min(100,c.heat+27);c.opened=1.6;
  }else{
    if(!item||!item.fixed||item.kind==='ice')return false;
    item.fixed=false;c.stolen=item.name;
  }
  c.choice=choice;
  return true;
}
