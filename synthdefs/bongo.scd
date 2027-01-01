// The SynthDefs of Bongo. scripts/engine.ts runs this file with sclang.
//
// Each sound has one number from the coding pirate: "amount", from 0 to 10. In a voice, "x" is that number from 0 to 1.
// To tune a sound, change what x does in its function.
(
var dir = thisProcess.nowExecutingPath.dirname.dirname +/+ "static" +/+ "synthdefs";
var defs = List.new;
var plaits = \MiPlaits.asClass, woodbar = \IsoWoodbar.asClass;
var middleC = 60.midicps;

var gain = { |loud| (loud / 5) ** 1.5 }; // 5 changes nothing.
var starts = { |start| 0.001 * (1500 ** (start / 10)) }; // 0 is 1 ms, 10 is 1.5 s.
var seconds = { |fade| 0.04 * (100 ** (fade / 10)) }; // 0 is 40 ms, 5 is 0.4 s, 10 is 4 s.

// Each bus has two sides, left and right. A sound is the same on both until an effect moves it.
// A changer reads one bus and writes a different bus. The gate removes it without a click.
var fx = { |name, func|
defs.add(SynthDef(name, { |in, out, gate = 1, amount = 5, loud = 5|
var env = EnvGen.kr(Env.asr(0.01, 1, 0.02), gate, doneAction: 2);
Out.ar(out, SynthDef.wrap(func, nil, [In.ar(in, 2), (amount / 10).clip(0, 1).lag(0.05)]) * env * gain.(loud).lag(0.05));
}));
};
// A maker starts one synth for each note. The synth removes itself.
// The gate stays open for "dur" seconds, or until a message closes it. "hit" is 1 at each new note, also in a sound that never ends.
var voice = { |name, func, level = 0.3|
defs.add(SynthDef(name, { |out, freq = 440, amount = 5, start = 0, stay = 0, fade = 5, gate = 1, dur = 1, t_hit = 1|
var long = seconds.(fade);
var shape = Env([0, 1, (stay / 10) ** 1.5, 0], [starts.(start), long, long], [0, -4, -4], 2);
var env = EnvGen.ar(shape, gate * Trig1.kr(1, dur), doneAction: 2);
var sig = SynthDef.wrap(func, nil, [freq.lag(0.04), (amount / 10).clip(0, 1), env, t_hit, long]);
// OffsetOut starts the sound on the exact sample, not at the start of a block.
OffsetOut.ar(out, (sig * env * level) ! 2);
}));
};

// ---- Parts of the machine ----

// InFeedback lets a cable go back to an earlier box. That cable is one block late.
defs.add(SynthDef(\bgWire, { |in, out, gate = 1|
Out.ar(out, InFeedback.ar(in, 2) * EnvGen.kr(Env.asr(0.01, 1, 0.02), gate, doneAction: 2));
}));
// A cable that closes a circle. Without a limit, the sound grows until no machine gives sound.
defs.add(SynthDef(\bgLoop, { |in, out, gate = 1|
var sig = HPF.ar(Sanitize.ar(InFeedback.ar(in, 2)).tanh, 40) * 0.7;
Out.ar(out, sig * EnvGen.kr(Env.asr(0.01, 1, 0.02), gate, doneAction: 2));
}));
defs.add(SynthDef(\bgScope, { |in, out| Out.ar(out, InFeedback.ar(in, 2).sum * 0.5) }));
defs.add(SynthDef(\bgMaster, { |in, out = 0, vol = 0.4|
var sig = LeakDC.ar(Sanitize.ar(In.ar(in, 2))) * vol.lag(0.05);
// The limiter and the clip keep the sound below half of the full scale.
Out.ar(out, Limiter.ar(sig, 0.45, 0.003).clip2(0.5));
}));
fx.(\bgPass, { |sig| sig });

// One echo. It is one delay line with its own feedback loop. It always drifts a little, like tape.
defs.add(SynthDef(\bgEcho, { |in, out, gate = 1, time = 0.3, feedback = 4, loud = 5, maxtime = 1|
var env = EnvGen.kr(Env.asr(0.01, 1, 0.02), gate, doneAction: 2);
var move = (SinOsc.ar(0.6) * 0.0007) + (SinOsc.ar(1.62) * 0.0001);
var sig = DelayC.ar(In.ar(in, 2) + LocalIn.ar(2), maxtime, (time.lag(0.15) + move).clip(0.003, maxtime));
LocalOut.ar(HPF.ar(Sanitize.ar(sig).tanh, 40) * (feedback / 10 * 0.95).lag(0.05));
Out.ar(out, sig * env * gain.(loud).lag(0.05));
}, [nil, nil, nil, nil, nil, nil, \ir]));

// The first echo is on the left. Each echo goes into the delay line of the other side.
defs.add(SynthDef(\bgPingpong, { |in, out, gate = 1, time = 0.3, feedback = 6, loud = 5, maxtime = 1|
var env = EnvGen.kr(Env.asr(0.01, 1, 0.02), gate, doneAction: 2);
var back = LocalIn.ar(2);
var sig = DelayC.ar([(In.ar(in, 2).sum * 0.5) + back[1], back[0]], maxtime, time.lag(0.15).clip(0.003, maxtime));
LocalOut.ar(HPF.ar(Sanitize.ar(sig).tanh, 40) * (feedback / 10 * 0.95).lag(0.05));
Out.ar(out, sig * env * gain.(loud).lag(0.05));
}, [nil, nil, nil, nil, nil, nil, \ir]));

// ---- Effects: 0 does nothing, 10 is too much ----

fx.(\bg_wobble, { |sig, x|
// The number is the largest change of tape speed: 0 to 5 percent.
var swing = x.squared * 0.05 / (2pi * 0.6);
DelayC.ar(sig, 0.2, 0.03 + (SinOsc.ar(0.6) * swing * 0.8) + (SinOsc.ar(1.62) * swing * 0.1));
});
fx.(\bg_lowpass, { |sig, x| BLowPass.ar(sig, 16000 * ((260 / 16000) ** x), x.linlin(0, 1, 0.9, 0.4)) });
fx.(\bg_highpass, { |sig, x| BHiPass.ar(sig, 20 * (130 ** x), x.linlin(0, 1, 1, 0.5)) });
fx.(\bg_dirt, { |sig, x| var k = 80 ** x; (sig * k).tanh * (1 + (k - 1).min(5.5)).reciprocal });
fx.(\bg_crush, { |sig, x|
// The steps follow the level of the sound, so that a quiet sound does not disappear.
var level = Amplitude.ar(sig, 0.001, 0.2).max(0.0005), q = 2 ** (1 - x * 7);
var held = Latch.ar(sig / level, Impulse.ar(48000 * ((1500 / 48000) ** x)));
XFade2.ar(sig, (held * q).round(1) / q * level, (x * 8 - 1).min(1));
});
fx.(\bg_ring, { |sig, x| XFade2.ar(sig, sig * SinOsc.ar(15 * (100 ** x)) * 1.4, (x * 6 - 1).min(1)) });
fx.(\bg_room, { |sig, x| FreeVerb.ar(sig, x * 0.75, 0.3 + (x * 0.68), 0.35) * (1 + x) });

// ---- Sounds ----

voice.(\bg_sine, { |freq, x| (SinOsc.ar(freq) * (1 + (x.squared * 9))).sin });
voice.(\bg_saw, { |freq, x|
var spread = x.squared * 0.45;
var side = [-1, -0.62, -0.27, 0.31, 0.58, 1].collect { |d| Saw.ar(freq * (d * spread).midiratio) }.sum;
(Saw.ar(freq) + (side * x.min(0.7))) / (1 + (x * 0.7));
});
voice.(\bg_square, { |freq, x| Pulse.ar(freq, x.linlin(0, 1, 0.5, 0.04)) * x.linlin(0, 1, 0.75, 1.3) });
voice.(\bg_organ, { |freq, x|
[1, 2, 3, 4, 0.5, 6, 8, 5].collect { |h, i| SinOsc.ar(freq * h) * ((x * 8) - i + 1).clip(0, 1) * (0.9 ** i) }.sum / (1 + (x * 2.2));
});
// Five vowels: ooh, oh, aah, eh, eee. The number moves the three formants between them.
voice.(\bg_talk, { |freq, x|
var at = { |list| IEnvGen.kr(Env(list, 0.25 ! 4, \lin), x) };
var source = Saw.ar(freq * (1 + (SinOsc.kr(5.2) * 0.008)));
(BPF.ar(source, at.([320, 420, 720, 480, 290]), 0.16) * at.([3, 3, 3, 1.8, 0.7])) + (BPF.ar(source, at.([750, 850, 1150, 1800, 2250]), 0.11) * at.([1, 1.6, 2.6, 4, 7])) + (BPF.ar(source, at.([2400, 2450, 2600, 2550, 3000]), 0.09) * at.([0.4, 0.5, 1.2, 3, 8]));
});
voice.(\bg_bell, { |freq, x, env| SinOsc.ar(freq + (SinOsc.ar(freq * 2.76) * freq * ((x.squared * 9) + 0.15) * env)) });
voice.(\bg_pluck, { |freq, x, env, hit|
var string = Pluck.ar(LPF.ar(WhiteNoise.ar, 800 * (20 ** x)), T2A.ar(hit), 0.05, freq.reciprocal.min(0.05), 6, x.linlin(0, 1, 0.75, 0.02));
LeakDC.ar(string) * x.linexp(0, 1, 7, 0.9)
});
voice.(\bg_kick, { |freq, x, env, hit|
// The note moves the drum up and down. Middle C is a normal kick.
var r = freq / middleC, drop = EnvGen.ar(Env.perc(0, 0.02 + (x * 0.06), 1, -6), hit);
var body = SinOsc.ar((48 * r) + (r * drop * (60 + (x * 340))));
(body * (1 + (x * 5))).tanh + (HPF.ar(WhiteNoise.ar, 3000) * EnvGen.ar(Env.perc(0, 0.008), hit) * x * 0.7);
}, 0.4);
voice.(\bg_snare, { |freq, x, env, hit|
var r = freq / middleC, tone = SinOsc.ar([185, 330] * r * (1 + (EnvGen.ar(Env.perc(0, 0.03), hit) * 0.4))).sum * 0.5;
XFade2.ar(tone, BPF.ar(WhiteNoise.ar, (3200 * r).min(12000), 1.6) * 1.5, x.linlin(0, 1, -0.75, 1), 1.4);
});
voice.(\bg_hat, { |freq, x|
var r = freq / middleC, metal = Pulse.ar([205, 304, 370, 523, 540, 800] * r).sum * 0.25;
HPF.ar((metal + (WhiteNoise.ar * x)), x.linexp(0, 1, 3000, 9500)) * x.linexp(0, 1, 6, 1.5);
});
voice.(\bg_noise, { |freq, x|
var rq = x.linexp(0, 1, 0.01, 3);
BPF.ar(WhiteNoise.ar, (freq * 3).min(12000), rq) * (rq ** -0.4) * 5;
});

// A recorded sound. Middle C is its own speed. The place is where it starts, and the end is where it stops, from 0 to 10.
// Backwards, the sound is a mirror image of itself. The place, the end and the form are then places in the mirror image.
voice.(\bg_sample, { |freq, x, env, hit|
var buffer = \buffer.kr(0), frames = BufFrames.kr(buffer);
var place = \place.kr(0).clip(0, 9.8), from = frames * place / 10;
var length = frames * \end.kr(10).clip(place + 0.2, 10) / 10 - from;
var at = Sweep.ar(T2A.ar(hit), BufSampleRate.kr(buffer) * freq / middleC).min(length);
// The last 5 ms fade, so that there is no click.
var ends = ((length - at) / (BufSampleRate.kr(buffer) * 0.005)).clip(0, 1);
// The form is the part of the sound that fades: below 0 it fades out, and above 0 it fades in. form.ts has the same formula for the picture.
var form = \form.kr(0).clip(-10, 10) / 10, played = at / length;
var falls = ((1 - played) / form.neg.max(0.0001)).min(1);
var rises = (played / form.max(0.0001)).min(1);
// BufRd gets each place from here, and the last place is inside the buffer. So it does not matter in which direction it reads.
var spot = (from + at).min(frames - 1);
BufRd.ar(1, buffer, Select.ar(\reverse.kr(0) > 0.5, [spot, frames - 1 - spot]), 0, 4) * ends * falls * rises;
}, 0.9);

if (plaits.notNil) {
// Plaits model 22 is a string machine. Model 7 speaks.
voice.(\bg_strings, { |freq, x| LPF.ar(plaits.ar(freq.cpsmidi, 22, 0.1, x, 0.8)[0], 700 * (20 ** x)) }, 0.75);
voice.(\bg_robot, { |freq, x| plaits.ar(freq.cpsmidi, 7, 0.35, 0.3, x)[0] });
} { "No MiPlaits class".error; 1.exit };
if (woodbar.notNil) {
voice.(\bg_wood, { |freq, x, env, hit, long|
woodbar.ar(freq: freq, gain: 0.8, gate: Trig1.kr(hit, 0.01), decay: long, hardness: x, position: 0.3).asArray.sum
}, 0.55);
} { "No IsoWoodbar class".error; 1.exit };

defs.do { |d| d.writeDefFile(dir) };
("Wrote" + defs.size + "SynthDefs").postln;
0.exit;
)
