// Mechanical Foley, generated at the moment of the event. No music or network calls.
export function makeFoley(ctx,master){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const bus=ctx.createGain();
  bus.gain.value=.84;bus.connect(master);
  function pulse(src,t,d,vol,pan=0){
    const a=ctx.currentTime+t,g=ctx.createGain();
    g.gain.setValueAtTime(.00001,a);g.gain.exponentialRampToValueAtTime(vol,a+.006);
    g.gain.exponentialRampToValueAtTime(.00001,a+d);
    const side=ctx.createStereoPanner?.();
    if(side){side.pan.value=pan;src.connect(g).connect(side).connect(bus)}
    else src.connect(g).connect(bus);
  }
  function ring(hz,end,at,d,vol,type='sine',pan=0){
    const o=ctx.createOscillator(),a=ctx.currentTime+at;
    o.type=type;o.frequency.setValueAtTime(hz,a);o.frequency.exponentialRampToValueAtTime(end,a+d);
    pulse(o,at,d,vol,pan);o.start(a);o.stop(a+d);
  }
  function air(hz,t,d,vol,q=.82,pan=0){
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter();
    src.buffer=buffer;f.type='bandpass';f.frequency.value=hz;f.Q.value=q;
    src.connect(f);pulse(f,t,d,vol,pan);src.start(ctx.currentTime+t,Math.random()*.3,d);
  }
  function hit(t,pan=0){
    ring(187,72,t,.28,.36,'sine',pan);
    ring(434,247,t,.12,.155,'triangle',pan);
    air(1540,t,.11,.4,1.15,pan);air(540,t+.032,.22,.32,2,pan);
  }
  return {
    knock(hot=false){hit(0,-.27);hit(hot?.123:.237,.27);if(hot)hit(.32,-.11)},
    radio(){air(1600,0,.25,.22);ring(1160,1040,.038,.11,.062)},
    frost(){air(4200,0,.93,.31);air(1300,.07,1.35,.24);ring(620,113,.04,.72,.09,'triangle');hit(.37)},
    bite(){air(490,0,.44,.48);ring(84,210,0,.31,.19,'triangle');hit(.31);hit(.44);air(3100,.4,.36,.37);ring(273,55,.64,.54,.28,'triangle')},
    wreck(){air(640,0,.48,.5);hit(.02);air(3100,.06,.38,.26);ring(121,41,0,.61,.24)},
    gulp(){ring(284,89,0,.32,.21,'triangle');air(440,.03,.44,.23);ring(126,252,.14,.24,.14)},
    heartbeat(){ring(109,49,0,.32,.29);ring(86,48,.173,.252,.195)},
    weld(){for(let i=0;i<6;i++)air(2800+600*Math.random(),.048*i,.085,.27);hit(.26)},
    quiet(){bus.gain.setTargetAtTime(0,ctx.currentTime,.01)},
    resume(){bus.gain.setTargetAtTime(.84,ctx.currentTime,.016)}
  };
}
