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
# Glass-and-marimba, the way a premium device sounds: a bright FM "glass" strike that mellows into a pure tone,
# a soft wooden body underneath, a tiny upward bloom on every note, then a shimmering room tail. Alive, but gentle.
Z = {"E4": 329.63, "A4": 440.0, "C5": 523.25, "D5": 587.33, "E5": 659.25, "G5": 783.99, "A5": 880.0, "C6": 1046.5, "D6": 1174.66, "E6": 1318.51, "G6": 1567.98, "B5": 987.77}

def glass(note, length, gain=0.8, index=2.4, ratio=3.01, bloom=0.012, tail=3.0):
    f0 = Z[note]; n = at(length); out = [0.0] * n; ph = mp = ph2 = bp = 0.0
    for i in range(n):
        t = i / RATE; u = t / length
        f = f0 * (1 + bloom * math.exp(-t * 40))                       # a hair sharp at the strike, settles in
        mp += 2 * math.pi * f * ratio / RATE; ph += 2 * math.pi * f / RATE; ph2 += 2 * math.pi * f * 2.0 / RATE; bp += 2 * math.pi * f * 0.5 / RATE
        idx = index * math.exp(-t * 14)                                # bright strike, mellow after ~100 ms
        env = min(1.0, t / 0.003) * math.exp(-tail * t) * (1 - u ** 5)
        shimmer = 1 + 0.06 * math.sin(2 * math.pi * 5.2 * t) * min(1.0, t * 6)   # a slow breath in the sustain
        v = math.sin(ph + idx * math.sin(mp)) + 0.22 * math.sin(ph2 + 0.5 * idx * math.sin(mp * 1.5)) * math.exp(-t * 5) + 0.28 * math.sin(bp) * math.exp(-t * 9)
        out[i] = gain * env * shimmer * v
    return out

KW = dict(wet=0.26, size=1.1, soften=9000)
# Open: a rising glass arpeggio that lands and rings.
save("open",    mix((0, glass("C5", .8, .6)), (at(.07), glass("G5", .9, .65)), (at(.14), glass("E6", 1.1, .7, tail=2.6))), 0.26, **KW)
# Retract: it falls back down, quicker and quieter.
save("retract", mix((0, glass("E6", .6, .5, tail=4)), (at(.06), glass("G5", .7, .5, tail=4)), (at(.12), glass("C5", .8, .55, tail=3.5))), 0.19, **KW)
# Listening: two bright pings, upward. Stop: the same, downward.
save("start",   mix((0, glass("G5", .6, .6, tail=3.5)), (at(.09), glass("D6", .85, .7, tail=3))), 0.22, **KW)
save("stop",    mix((0, glass("D6", .5, .5, tail=4)), (at(.09), glass("G5", .75, .55, tail=3.5))), 0.18, **KW)
# Send: one clean glass note with a lift.
save("send",    mix((0, glass("A5", .6, .6, tail=4.5, bloom=.03)), (at(.05), glass("E6", .6, .4, tail=5))), 0.2, **KW)
# Notice: two soft pings, the second higher, left to ring.
save("notice",  mix((0, glass("E5", .7, .6)), (at(.17), glass("B5", 1.1, .7, tail=2.4))), 0.23, **KW)
# Done: a gentle four-note bloom with a long glittering tail.
save("done",    mix((0, glass("C5", .8, .5)), (at(.09), glass("E5", .8, .55)), (at(.18), glass("G5", .9, .6)), (at(.3), glass("C6", 1.5, .75, tail=2.0)), (at(.3), glass("E6", 1.5, .3, tail=2.4))), 0.26, **KW)
# Error: low, rounded and soft; falls a little.
save("error",   mix((0, glass("A4", .7, .6, index=1.2, tail=4)), (at(.11), glass("E4", .9, .65, index=1.0, tail=3.5))), 0.2, **dict(KW, soften=4500, wet=.2))
# Tiny sounds: a crisp tink and a whisper.
save("tap",     mix((0, glass("E6", .22, .6, index=1.6, tail=9))), 0.12, wet=0.12, size=.6, soften=8000)
save("hover",   mix((0, glass("G6", .1, .4, index=1.0, tail=14))), 0.04, wet=0.08, size=.5, soften=7000)
print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
