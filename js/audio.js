// All signals are generated locally. No recordings or autoplay.
function makeSummerAudio(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const tau = Math.PI * 2, {sin, random} = Math, rate = 16000;
  function loop(seconds, sample) {
    const buf = ctx.createBuffer(1, Math.round(seconds * rate), rate);
    const data = buf.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i]=(random()*2-1)*sample(i/rate);
    const src=ctx.createBufferSource();
    src.buffer=buf; src.loop=true; src.start();
    return src;
  }
  function layer(src,type,hz,q,volume,pan) {
    const filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    filter.type=type; filter.frequency.value=hz; filter.Q.value=q;
    gain.gain.value=volume;
    const stereo=ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if(stereo.pan) stereo.pan.value=pan;
    src.connect(filter).connect(gain).connect(stereo).connect(master);
    return {filter,gain};
  }
  function modulate(param,hz,depth) {
    const osc=ctx.createOscillator(), amount=ctx.createGain();
    osc.frequency.value=hz;amount.gain.value=depth;
    osc.connect(amount).connect(param);osc.start();
  }
  function cicada(period,offset,hz,speed,volume,pan) {
    const src=loop(period,t=>{
      const s=(t+offset)%period;
      const swell=Math.min(1,s/1.3)*Math.min(1,Math.max(0,(period*.78-s)/1.8));
      const call=s<2.1?1:.24+.76*Math.pow(.5+.5*sin(tau*(s-2.1)*1.42+1.57),1.8);
      const trill=.64+.36*sin(tau*speed*t+2*sin(17*t));
      return swell*call*trill;
    });
    const voice=layer(src,'bandpass',hz,23,volume,pan);
    layer(src,'bandpass',hz*1.27,10,volume*.32,pan);
    modulate(voice.filter.frequency,1.42,75);
    modulate(voice.filter.frequency,.17,48);
  }
  cicada(10.7,1.2,3440,91,.29,-.46);
  cicada(13.3,5.8,3890,107,.2,.58);
  cicada(16.9,9.1,2970,83,.14,.12);
  const air=loop(6.7,()=>1);
  const wind=layer(air,'lowpass',390,-3,.13,0);
  const leaves=layer(air,'bandpass',1380,.85,.036,.18);
  modulate(wind.filter.frequency,.071,135);
  modulate(wind.gain.gain,.113,.034);
  modulate(leaves.gain.gain,.089,.015);
  return {
    set(level){master.gain.setTargetAtTime(level,ctx.currentTime,level?.32:.12)},
    gust(){
      const now=ctx.currentTime;
      for(const [param,peak,base] of [[wind.gain.gain,.29,.13],[leaves.gain.gain,.11,.036],[wind.filter.frequency,710,390]]){
        param.cancelScheduledValues(now);
        param.setTargetAtTime(peak,now,.28);
        param.setTargetAtTime(base,now+.85,1.1);
      }
    }
  };
}
