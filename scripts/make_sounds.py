"""Corva's sound effects, made from scratch: glassy bell plucks in D major pentatonic, a soft low body, a touch of
stereo width and a small warm room. Quiet, short and consistent, so they feel like one instrument.
Run: python3 scripts/make_sounds.py   (writes ui/public/sounds/*.wav; no dependencies)"""
import math, random, struct, wave, pathlib

RATE = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "ui" / "public" / "sounds"
# D major pentatonic: D E F# A B
N = {"G4": 392.0, "C5": 523.25, "G5": 783.99, "C6": 1046.5, "E6": 1318.51, "G6": 1568.0, "E5b": 659.25, "B2": 123.47, "D3": 146.83, "F#3": 185.0, "A3": 220.0, "B3": 246.94, "D4": 293.66, "E4": 329.63, "F#4": 369.99, "A4": 440.0,
     "B4": 493.88, "D5": 587.33, "E5": 659.25, "F#5": 739.99, "A5": 880.0, "B5": 987.77, "D6": 1174.66, "F#6": 1479.98, "A6": 1760.0}
def at(sec): return int(RATE * sec)

def pluck(freq, length, gain=1.0, glide=None, bright=1.0, body=0.35):
    """A glassy pluck: inharmonic partials that fade at different speeds, a soft FM shimmer at the start, a low sine body."""
    n = at(length); out = [0.0] * n; ph = [0.0] * 5; mph = 0.0
    ratios = (1.0, 2.0, 3.01, 4.17, 5.43); amps = (1.0, 0.34 * bright, 0.16 * bright, 0.07 * bright, 0.03 * bright); decs = (3.2, 5.5, 8.0, 11.0, 14.0)
    for i in range(n):
        t = i / RATE; u = t / length
        f = freq if glide is None else glide + (freq - glide) * min(1.0, t / (length * 0.3))
        mph += 2 * math.pi * f * 3.5 / RATE
        fm = math.sin(mph) * 1.6 * bright * math.exp(-28 * t)                  # shimmer that settles in ~60 ms
        att = min(1.0, t / 0.005)
        v = 0.0
        for k in range(5):
            ph[k] += 2 * math.pi * f * ratios[k] / RATE
            v += amps[k] * math.exp(-decs[k] * u * (length / 0.5) * 0.9) * math.sin(ph[k] + (fm if k == 0 else 0))
        sub = body * math.exp(-2.6 * u * (length / 0.5)) * math.sin(2 * math.pi * f * 0.5 * t) if body else 0.0
        out[i] = gain * att * (v + sub) * (1 - u ** 6)                          # long tail, closes cleanly
    return out

def lowpass(x, cutoff):
    a = 1 - math.exp(-2 * math.pi * cutoff / RATE); y = 0.0; out = []
    for v in x: y += a * (v - y); out.append(y)
    return out

def room(x, wet=0.2, size=1.0, seed=1):
    """A small warm room: a few combs and two all-passes, slightly different for each ear."""
    rng = random.Random(seed); chans = []
    for side in (0, 1):
        delays = [int(RATE * d * size * (1 + (0.013 if side else 0) + rng.uniform(-.004, .004))) for d in (0.0297, 0.0371, 0.0411, 0.0437)]
        n = len(x) + at(0.7); buf = x + [0.0] * (n - len(x)); acc = [0.0] * n
        for d in delays:
            fb = 0.78; hist = [0.0] * n; lp = 0.0
            for i in range(n):
                prev = hist[i - d] if i >= d else 0.0
                lp += 0.35 * (prev - lp)                                        # darker with every bounce
                hist[i] = buf[i] + fb * lp
                acc[i] += hist[i] * 0.25
        wetsig = lowpass(acc, 3800)
        pre = at(0.012 + 0.002 * side)
        chans.append([ (buf[i] if i < len(x) else 0.0) * (1 - wet * 0.3) + (wetsig[i - pre] if i >= pre else 0.0) * wet for i in range(n)])
    return chans

def mix(*parts):
    n = max(off + len(p) for off, p in parts); buf = [0.0] * n
    for off, p in parts:
        for i, v in enumerate(p): buf[off + i] += v
    return buf

def save(name, samples, peak=0.5, wet=0.2, size=1.0, pan=0.0, soften=9000):
    samples = lowpass(samples, soften)
    L, R = room(samples, wet, size, seed=len(name))
    n = max(len(L), len(R)); L += [0.0] * (n - len(L)); R += [0.0] * (n - len(R))
    peak0 = max(max(abs(a) for a in L), max(abs(b) for b in R), 1e-9); end = n
    while end > at(0.05) and max(abs(L[end - 1]), abs(R[end - 1])) < peak0 * 0.003: end -= 1   # drop the silent tail (about -50 dB)
    L, R, n = L[:end], R[:end], end
    gl = math.sqrt(0.5 * (1 - pan)); gr = math.sqrt(0.5 * (1 + pan))
    m = max(max(abs(a) * gl for a in L), max(abs(b) * gr for b in R), 1e-9)
    fade = at(0.03)
    for i in range(min(fade, n)): L[-1 - i] *= i / fade; R[-1 - i] *= i / fade
    data = b"".join(struct.pack("<hh", int(math.tanh(l * gl / m * 1.2) / math.tanh(1.2) * peak * 32767), int(math.tanh(r * gr / m * 1.2) / math.tanh(1.2) * peak * 32767)) for l, r in zip(L, R))
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(data)

OUT.mkdir(parents=True, exist_ok=True)
# Cinematic and warm, like a high-end assistant waking up: a deep sub thump, a slow harmonic pad that swells,
# a soft filtered air sweep, and one clean bell on top. Long, heavy, calm, but alive.
F = {"D2": 73.42, "A2": 110.0, "B1": 61.74, "F2": 87.31, "D3": 146.83, "F3": 174.61, "A3": 220.0, "D4": 293.66, "F4": 349.23, "A4": 440.0,
     "D5": 587.33, "A5": 880.0, "D6": 1174.66, "F#4": 369.99, "E3": 164.81, "E4": 329.63}
_rng = random.Random(7)

def pad(freq, length, gain=1.0, attack=0.12, glide=None, release=0.6):
    """A warm swelling chord tone: three slightly detuned voices, each with a few soft harmonics."""
    n = at(length); out = [0.0] * n; ph = [0.0, 0.0, 0.0]; dets = (0.996, 1.0, 1.004)
    for i in range(n):
        t = i / RATE; f = freq if glide is None else glide + (freq - glide) * min(1.0, t / length)
        env = min(1.0, t / attack) ** 2 * (1.0 if t < length - release else max(0.0, (length - t) / release) ** 2) * math.exp(-0.9 * t / length)
        v = 0.0
        for k in range(3):
            ph[k] += 2 * math.pi * f * dets[k] / RATE
            v += math.sin(ph[k]) + 0.42 * math.sin(2 * ph[k]) + 0.18 * math.sin(3 * ph[k]) + 0.07 * math.sin(4 * ph[k])
        out[i] = gain * env * v / 3
    return out

def thump(f0, f1, length, gain=1.0):
    n = at(length); out = []; ph = 0.0
    for i in range(n):
        t = i / RATE; f = f1 + (f0 - f1) * math.exp(-t * 28); ph += 2 * math.pi * f / RATE
        out.append(gain * min(1.0, t / 0.004) * math.exp(-4.5 * t / length) * math.sin(ph))
    return out

def air(length, lo, hi, gain=1.0, down=False):
    """A soft sweep of filtered air that rises (or falls) while it swells and fades."""
    n = at(length); out = []; a = b = 0.0
    for i in range(n):
        u = i / n; u = 1 - u if down else u
        cutoff = lo * (hi / lo) ** u; k = 1 - math.exp(-2 * math.pi * cutoff / RATE)
        a += k * (_rng.uniform(-1, 1) - a); b += k * (a - b)
        env = math.sin(math.pi * (i / n)) ** 1.6
        out.append(gain * env * b * 6)
    return out

def bell(note, length, gain=0.6):
    return pluck(F[note], length, gain, bright=.9, body=.4)

KW = dict(wet=0.30, size=1.4, soften=5200)
# The ask bar opens: sub thump, chord swells upward, air rises, bell lands on top.
save("open", mix((0, thump(120, 48, 0.9, .9)), (0, pad(F["D3"], 1.5, .8, .25, glide=F["A2"])), (at(.05), pad(F["A3"], 1.4, .55, .3)),
                 (0, air(1.2, 400, 3500, .5)), (at(.42), bell("A5", 1.0, .5))), 0.42, **KW)
# ...and closes: the chord sinks, air falls away.
save("retract", mix((0, thump(90, 42, .6, .6)), (0, pad(F["A2"], 1.1, .8, .05, glide=F["D3"], release=.7)), (0, air(1.0, 300, 2500, .4, down=True)),
                    (at(.08), bell("D5", .8, .35))), 0.34, **KW)
# Listening starts: a low pulse and a rising chord.
save("start", mix((0, thump(110, 46, .7, .8)), (0, pad(F["E3"], 1.0, .8, .18, glide=F["A2"])), (0, air(.8, 500, 3000, .4)), (at(.3), bell("D5", .9, .45))), 0.38, **KW)
save("stop", mix((0, thump(80, 40, .6, .6)), (0, pad(F["A2"], 1.0, .8, .04, glide=F["E3"], release=.6)), (0, air(.9, 350, 2600, .35, down=True)), (at(.06), bell("A4", .8, .35))), 0.32, **KW)
# A message is sent: a punchy thump and a quick lift.
save("send", mix((0, thump(140, 50, .8, 1.0)), (0, pad(F["D3"], .9, .55, .08)), (0, air(.6, 600, 4200, .45)), (at(.14), bell("D5", .8, .45))), 0.38, **KW)
# Something needs you: two deep bell tones with sub.
save("notice", mix((0, thump(100, 55, .8, .6)), (0, pad(F["D3"], 1.6, .6, .1)), (0, bell("A4", 1.6, .6)), (at(.28), bell("D5", 1.6, .55))), 0.38, **KW)
# All done: a full chord blooms, bells climb through it.
save("done", mix((0, thump(110, 46, 1.0, .9)), (0, pad(F["D3"], 2.6, .75, .35)), (at(.05), pad(F["A3"], 2.5, .55, .4)), (at(.1), pad(F["F#4"], 2.4, .4, .5)), (0, air(1.6, 400, 4000, .45)),
                (at(.35), bell("D5", 1.8, .45)), (at(.55), bell("A5", 1.8, .45)), (at(.8), bell("D6", 2.0, .5))), 0.44, **KW)
# Something went wrong: low, close, soft. Never harsh.
save("error", mix((0, thump(90, 36, 1.0, .9)), (0, pad(F["B1"], 1.3, .9, .06)), (at(.14), pad(F["F2"], 1.2, .7, .06))), 0.36, **dict(KW, soften=3600))
# Tiny interface sounds, still weighty.
save("tap", mix((0, thump(150, 60, .3, .9)), (at(.01), bell("D5", .35, .3))), 0.22, wet=0.16, size=.8, soften=4800)
save("hover", mix((0, thump(200, 90, .14, .6)), (0, air(.14, 1500, 3000, .25))), 0.08, wet=0.1, size=.6, soften=4000)
print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
