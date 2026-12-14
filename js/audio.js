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
  const day = gain(1, master), dusk = gain(.055, master);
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
  // cavity. Keep the scattered replies unsynchronized. Leave stretches where
  // the insects fall quiet and only the air over the field is audible.
  function insect(seconds, offset, bearing, frequency, pulseHz, type, level, distance) {
    const voice = loop(seconds, data => {
      let t = .12 + rnd() * 1.85;
      while (t < seconds - .9) {
        const count = type === 'hiss' ? 1 : 2 + Math.floor(rnd() * (type === 'dusk' ? 4 : 5));
        const pitch = frequency * (.96 + rnd() * .08);
        for (let i = 0; i < count && t < seconds - .78; ++i) {
          const long = type === 'hiss' || (type === 'call' && !i && rnd() > .23);
          const span = type === 'hiss' ? 1.5 + rnd() * 2.85 : long ? .85 + rnd() * 2.1 :
            .12 + rnd() * (type === 'dusk' ? .21 : .37);
          const length = Math.min(span, seconds - .18 - t);
          const start = Math.floor(t * rate), end = start + Math.floor(length * rate);
          const speed = pulseHz * (.84 + rnd() * .32);
          const amplitude = .49 + .51 * rnd();
          let prev = 0, older = 0;
          for (let n = start; n < end;) {
            const s = (n - start) / (end - start);
            const attack = Math.min(1, s * (long ? 2.2 : 4));
            const release = Math.min(1, (1 - s) * (long ? 2.3 : 2.1));
            const envelope = amplitude * attack * release * (.7 + .3 * rnd());
            const bend = type === 'hiss' ? .018 * Math.sin(17 * s) :
              type === 'call' ? .029 * Math.sin(4 * s) : .041 * (1 - s - i / count);
            const hz = pitch * (1 + bend + .027 * (rnd() - .5));
            const r = type === 'hiss' ? .845 : .915;
            const a = 2 * r * Math.cos(tau * hz / rate), b = r * r;
            const step = Math.round(rate / (speed * (1 - .14 * s)) * (.82 + .36 * rnd()));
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
          t += length + (long ? .13 + .41 * rnd() : .11 + .24 * rnd());
        }
        t += 1.7 + rnd() * (type === 'hiss' ? 4.3 : 5.2);
      }
    }, offset);
    const spread = .7 - .29 * distance;
    const place = pan(spread * Math.sin(bearing), type === 'dusk' ? dusk : day);
    const volume = gain(level, place);
    const occlusion = ctx.createBiquadFilter();
    occlusion.type = 'lowpass';
    occlusion.Q.value = .4;
    const line = 7500 - 2550 * distance;
    occlusion.frequency.value = line;
    voice.connect(occlusion).connect(volume);
    modulate(volume.gain, .019 + .024 * rnd(), level * .18);
    modulate(voice.detune, .057 + rnd() * .047, 12);
    choir.push({place, bearing, occlusion, spread, line});
  }
  insect(31.39, 2.56, -.95, 3040, 94, 'call', .085, .26);
  insect(36.23, 4.81, .83, 3620, 121, 'hiss', .076, .58);
  insect(22.79, 12.59, 2.78, 3300, 83, 'call', .063, .78);
  insect(28.73, .85, -2.2, 4110, 126, 'dusk', .077, .58);
  insect(25.61, 7.33, 1.39, 3840, 134, 'dusk', .071, .31);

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
    const air = gain(.86, pan(side * .43, master));
    const wind = band(src, 230, .81, .068, air);
    band(src, 850, 1.4, .016, air);
    const rice = gain(.77, pan(side * .71, master));
    band(src, 1920, 1.05, .021, rice);
    band(src, 4050, 1.42, .009, rice);
    band(src, 1350, .85, .043, pan(side * .58, walking));
    modulate(air.gain, .067 + side * .007, .28);
    modulate(air.gain, .118 - side * .031, .15);
    modulate(wind.frequency, .12 + side * .027, 47);
    modulate(rice.gain, .21 + side * .037, .31);
    modulate(rice.gain, .337 - side * .079, .16);
    modulate(rice.gain, 1.03 + side * .14, .07);
  }
  const front = pan(0, master), gustAir = gain(0, front), gustLeaves = gain(0, front);
  band(left, 330, .82, .13, gustAir);
  band(right, 1450, .98, .109, gustLeaves);
  band(left, 3450, 1.4, .021, gustLeaves);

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
      surge(gustLeaves.gain, now, power, .14, .47, .61);
      surge(gustAir.gain, now, power, .27, .92, 1.03);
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
        day.gain.setTargetAtTime(1 - .86 * mix, now, .38);
        dusk.gain.setTargetAtTime(.055 + .795 * mix, now, .45);
      }
      const steps = Math.round(unit(speed) * (63 + 12 * Math.sin(8.4 * time))) / 100;
      if (steps !== lastSteps) {
        lastSteps = steps;
        walking.gain.setTargetAtTime(steps, now, .11);
      }
      if (!Number.isFinite(lastYaw) || Math.abs(yaw - lastYaw) > .008) {
        lastYaw = yaw;
        for (const {place, bearing, occlusion, spread, line} of choir) {
          const delta = bearing - yaw;
          if (place.pan) place.pan.setTargetAtTime(spread * Math.sin(delta), now, .17);
          occlusion.frequency.setTargetAtTime(line - 800 + Math.cos(delta) * 800, now, .22);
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
