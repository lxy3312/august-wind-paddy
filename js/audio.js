// Only construct this graph after a user gesture. No samples, remote URLs,
// timers or worklet files: the same synthesis works in the offline edition.
function makeSummerAudio(ctx) {
  'use strict';
  const sources = [], choir = [], tau = 2 * Math.PI;
  const rate = 16000, rnd = Math.random;
  const unit = n => Math.max(0, Math.min(1, Number(n) || 0));
  const gain = (value, output) => {
    const node = ctx.createGain();
    node.gain.value = value;
    if (output) node.connect(output);
    return node;
  };
  const master = gain(0, ctx.destination);
  const day = gain(1, master), dusk = gain(.1, master);
  let disposed = false, lastUpdate = -1, lastYaw = NaN, lastMix = 0, lastSteps = 0;
  function pan(x, output) {
    if (!ctx.createStereoPanner) return gain(1, output);
    const node = ctx.createStereoPanner();
    node.pan.value = x;
    node.connect(output);
    return node;
  }
  function loop(seconds, generate, offset = 0) {
    const buffer = ctx.createBuffer(1, Math.round(seconds * rate), rate);
    generate(buffer.getChannelData(0));
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start(0, offset);
    sources.push(source);
    return source;
  }
  function modulate(param, hz, depth) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    osc.connect(gain(depth, param));
    osc.start();
    sources.push(osc);
  }
  function band(source, hz, q, level, output) {
    const node = ctx.createBiquadFilter();
    node.type = 'bandpass';
    node.frequency.value = hz;
    node.Q.value = q;
    source.connect(node).connect(gain(level, output));
    return node;
  }

  // An insect's call consists of short timbal clicks exciting a resonant
  // cavity. Vary pulse spacing, pitch and gaps per phrase rather than playing
  // a fixed sine trill. Silence at both ends keeps loop boundaries inaudible.
  function insect(seconds, offset, bearing, frequency, pulseHz, type, level) {
    const voice = loop(seconds, data => {
      let t = .06;
      while (t < seconds - .55) {
        const count = type === 'hiss' ? 1 : 4 + Math.floor(rnd() * 5);
        const pitch = frequency * (.96 + rnd() * .08);
        for (let i = 0; i < count && t < seconds - .45; ++i) {
          const long = type === 'hiss' || (type === 'call' && !i);
          const span = long ? 1.9 + rnd() * 2.2 : (.24 + rnd() * .2);
          const length = Math.min(span, seconds - .18 - t);
          const start = Math.floor(t * rate), end = start + Math.floor(length * rate);
          const speed = pulseHz * (.9 + rnd() * .19);
          const amplitude = .7 + .3 * rnd();
          let prev = 0, older = 0;
          for (let n = start; n < end;) {
            const s = (n - start) / (end - start);
            const attack = Math.min(1, s * (long ? 4 : 7));
            const release = Math.min(1, (1 - s) * (long ? 3 : 2));
            const envelope = amplitude * attack * release * (.7 + .3 * rnd());
            const bend = type === 'hiss' ? .016 * Math.sin(16 * s) :
              type === 'call' ? .054 * Math.sin(4 * s) : .092 * (1 - s - i / count);
            const hz = pitch * (1 + bend + .016 * (rnd() - .5));
            const r = type === 'hiss' ? .885 : .957;
            const a = 2 * r * Math.cos(tau * hz / rate), b = r * r;
            const step = Math.round(rate / speed * (.89 + .22 * rnd()));
            const stop = Math.min(end, n + step);
            let burst = 1;
            for (; n < stop; ++n) {
              const excite = (rnd() - .5) * (.07 + burst);
              const y = excite + a * prev - b * older;
              data[n] = y * envelope;
              older = prev;
              prev = y;
              burst *= .968;
            }
          }
          t += length + (long ? .085 : .09 + .13 * rnd());
        }
        t += .65 + rnd() * (type === 'hiss' ? 1.2 : 4.2);
      }
    }, offset);
    const place = pan(.66 * Math.sin(bearing), type === 'dusk' ? dusk : day);
    const volume = gain(level, place);
    voice.connect(volume);
    modulate(volume.gain, .019 + .024 * rnd(), level * .2);
    modulate(voice.detune, .057 + rnd() * .047, 17);
    choir.push({place, bearing});
  }
  insect(17.39, 1.03, -.95, 3070, 94, 'call', .067);
  insect(23.23, 1.91, .83, 3710, 121, 'hiss', .083);
  insect(13.79, 7.54, 2.78, 3370, 83, 'call', .048);
  insect(19.73, .85, -2.2, 4250, 126, 'dusk', .061);
  insect(15.61, 2.33, 1.39, 3920, 134, 'dusk', .048);

  // Stereo movement emerges from different noise periods on either side.
  // Keep the close, dry leaf rub on a separate bus from the distant breeze.
  function noise(data) {
    let level = .65, i = 0;
    while (i < data.length) {
      const end = Math.min(data.length, i + 250 + Math.floor(rnd() * 850));
      const delta = ((end === data.length ? .65 : .43 + rnd() * .57) - level) / (end - i);
      for (; i < end; i++) data[i] = (level += delta) * (2 * rnd() - 1);
    }
  }
  const left = loop(6.71, noise), right = loop(8.97, noise);
  const walking = gain(0, master);
  for (const [src, side] of [[left, -1], [right, 1]]) {
    const air = gain(1, pan(side * .48, master));
    const wind = band(src, 235, .81, .139, air);
    band(src, 910, 1.5, .035, air);
    const rice = gain(1, pan(side * .8, master));
    band(src, 2080, 1.08, .026, rice);
    band(src, 4400, 1.65, .008, rice);
    band(src, 1450, .78, .047, pan(side * .67, walking));
    modulate(air.gain, .073 + side * .006, .23);
    modulate(wind.frequency, .12 + side * .027, 69);
    modulate(rice.gain, .23 + side * .017, .29);
    modulate(rice.gain, 2.43 + side * .1, .09);
  }
  const front = pan(0, master), gustAir = gain(0, front), gustLeaves = gain(0, front);
  band(left, 440, 1.06, .184, gustAir);
  band(right, 1650, .93, .118, gustLeaves);
  band(left, 3810, 1.6, .027, gustLeaves);

  function surge(param, now, strength, rise, hold, decay) {
    // Retarget the same nodes on rapid taps; don't stack unlimited voices.
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
    else {
      const current = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(current, now);
    }
    param.setTargetAtTime(strength, now, rise);
    param.setTargetAtTime(0, now + hold, decay);
  }
  return {
    set(level) {
      if (disposed) return;
      const amount = unit(level);
      master.gain.setTargetAtTime(amount, ctx.currentTime, amount ? .32 : .08);
    },
    gust(panX = 0, strength = 1) {
      if (disposed) return;
      const now = ctx.currentTime, power = unit(strength);
      if (front.pan) front.pan.setTargetAtTime(Math.max(-1, Math.min(1, panX)) * .74, now, .15);
      surge(gustLeaves.gain, now, power, .09, .43, .51);
      surge(gustAir.gain, now, power, .27, .85, .91);
    },
    update(time = ctx.currentTime, evening = 0, speed = 0, yaw = 0) {
      const now = ctx.currentTime;
      if (disposed || now - lastUpdate < .066) return;
      lastUpdate = now;
      // The listener can stand still for a long time. Avoid queuing any
      // redundant AudioParam events once a movement or transition settles.
      const mix = Math.round(unit(evening) * 500) / 500;
      if (mix !== lastMix) {
        lastMix = mix;
        day.gain.setTargetAtTime(1 - .78 * mix, now, .33);
        dusk.gain.setTargetAtTime(.1 + .9 * mix, now, .38);
      }
      const steps = Math.round(unit(speed) * (68 + 17 * Math.sin(8.4 * time))) / 100;
      if (steps !== lastSteps) {
        lastSteps = steps;
        walking.gain.setTargetAtTime(steps, now, .11);
      }
      if (!Number.isFinite(lastYaw) || Math.abs(yaw - lastYaw) > .008) {
        lastYaw = yaw;
        for (const {place, bearing} of choir) {
          if (place.pan) place.pan.setTargetAtTime(.66 * Math.sin(bearing - yaw), now, .13);
        }
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, .018);
      for (const source of sources) source.stop(now + .12);
    }
  };
}
if (typeof window !== 'undefined') window.makeSummerAudio = makeSummerAudio;
