// The intermittent cicada calls follow 332d35a's envelopes. Air and reed
// noise move in the same field as the crop; no downloaded or film audio.
export function summerSound() {
  let ctx,master,air,leaves,channel,dust,enabled=false,pace=0,last=-1;
  const calls=[],{PI,sin,cos,random}=Math,turn=2*PI;
  function noise(seconds,envelope){
    const hz=16000,b=ctx.createBuffer(1,Math.round(hz*seconds),hz),a=b.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=(random()*2-1)*envelope(i/hz);
    return b;
  }
  function source(buffer,loop=true){
    const n=ctx.createBufferSource();n.buffer=buffer;n.loop=loop;return n;
  }
  function bed(src,kind,hz,q,volume){
    const filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    filter.type=kind;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=volume;
    const pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();
    src.connect(filter).connect(gain).connect(pan).connect(master);
    return {filter,gain,pan};
  }
  function mount(){
    ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    const episodes=[[10.7,1.2,3440,91,.119,-19,14],[13.3,5.8,3890,107,.10,29,-22],[16.9,9.1,2970,83,.058,-8,-34]];
    for(const [period,offset,hz,speed,gain,x,z] of episodes){
      const voice=source(noise(period,t=>{
        const s=(t+offset)%period;
        const rise=Math.min(1,s/1.3)*Math.min(1,Math.max(0,(period*.78-s)/1.8));
        const phrase=s<2.1?1:.24+.76*Math.pow(.5+.5*sin(turn*(s-2.1)*1.42+1.57),1.8);
        return rise*phrase*(.64+.36*sin(turn*speed*t+2*sin(17*t)));
      }));
      const one=bed(voice,'bandpass',hz,23,gain),two=bed(voice,'bandpass',hz*1.27,10,gain*.27);
      calls.push({one,two,x,z,hz});voice.start();
    }
    const broad=source(noise(6.7,()=>1));
    air=bed(broad,'lowpass',425,-3,.10);
    leaves=bed(broad,'bandpass',1380,.85,.026);
    channel=bed(broad,'bandpass',720,4,.005);
    dust=noise(.28,()=>1);broad.start();
  }
  function aim(param,target,time,rate=.15){param?.setTargetAtTime(target,time,rate);}
  return {
    enable(){
      try{
        if(!ctx)mount();
        ctx.resume().catch(()=>{});enabled=true;last=-1;
        aim(master.gain,.46,ctx.currentTime,.34);
      }catch{enabled=false;}
    },
    pause(){enabled=false;if(ctx)ctx.suspend().catch(()=>{});},
    wind(time,x,z,yaw,bank){
      if(!enabled||!ctx||ctx.currentTime-last<.05)return;
      last=ctx.currentTime;
      const phase=1.54*x+.63*z-2.25*time+.47*sin(.67*x+1.57*z-.3*time);
      const sweep=.5+.5*sin(phase),surge=(.5+.5*sin(.45*x+.14*z-1.15*time+.55*sin(.7*z+.55*time)))**6;
      aim(air.filter.frequency,342+122*sweep+181*surge,last,.24);
      aim(air.gain.gain,.075+.023*sweep+.042*surge,last,.22);
      aim(leaves.gain.gain,.018+.011*sweep+.025*surge,last,.19);
      aim(leaves.pan.pan,.30*cos(yaw+.2),last);
      aim(channel.gain.gain,.004+.023*bank,last,.30);
      for(const {one,two,x:px,z:pz,hz} of calls){
        const dx=px-x,dz=pz-z;
        const pan=.77*(dx*cos(yaw)-dz*sin(yaw))/Math.max(1,Math.hypot(dx,dz));
        aim(one.pan.pan,pan,last);aim(two.pan.pan,pan,last);
        aim(one.filter.frequency,hz+75*sin(time*8.92)+48*sin(time*1.068),last,.032);
      }
    },
    step(distance,bank){
      if(!enabled||!ctx)return;
      pace+=distance;if(pace<.59)return;pace%=.59;
      const t=ctx.currentTime,n=source(dust,false);
      n.playbackRate.value=.83+.31*random();
      const g=ctx.createGain(),f=ctx.createBiquadFilter();
      f.type='lowpass';f.frequency.value=420+bank*780;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.054+bank*.017,t+.016);
      g.gain.exponentialRampToValueAtTime(.0001,t+.22);
      n.connect(f).connect(g).connect(master);n.start(t);
    },
    gust(){
      if(!enabled||!ctx)return;
      const n=source(noise(2.4,t=>Math.sin(PI*t/2.4)**1.8),false);
      const layer=bed(n,'bandpass',1180,.72,.071);
      n.onended=()=>{n.disconnect();layer.pan.disconnect();};
      n.start();
    }
  };
}
