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
# Calm and smooth: low, round, singing-bowl tones. Soft attack, a warm bass underneath, no bright overtones,
# a long gentle decay and a soft room. Everything sits in the lower middle of the range.
Y = {"B3": 246.94, "A2": 110.0, "C3": 130.81, "E3": 164.81, "G3": 196.0, "A3": 220.0, "C4": 261.63, "D4": 293.66, "E4": 329.63, "G4": 392.0, "A4": 440.0, "C5": 523.25}

def bowl(note, length, gain=0.8, attack=0.022, tail=3.2, glide=None):
    f0 = Y[note]; g0 = Y[glide] if glide else None; n = at(length); out = [0.0] * n; ph = 0.0
    for i in range(n):
        t = i / RATE; u = t / length
        f = f0 if g0 is None else g0 + (f0 - g0) * min(1.0, t / 0.18)
        ph += 2 * math.pi * f / RATE
        env = (1 - math.exp(-t / attack)) * math.exp(-tail * t) * (1 - u ** 4)
        v = math.sin(ph) + 0.22 * math.sin(2 * ph) * math.exp(-t * 4) + 0.06 * math.sin(3 * ph) * math.exp(-t * 7) + 0.42 * math.sin(ph * 0.5)
        out[i] = gain * env * v
    return out

KW = dict(wet=0.34, size=1.4, soften=1900)
# Relaxed: no bouncing, no glides, no stepping notes. Each sound is one soft chord that swells in and fades away.
def chord(notes, length, gain=.6, attack=.1, tail=2.4):
    return mix(*[(at(.012 * k), bowl(n, length, gain / (1 + .15 * k), attack=attack, tail=tail)) for k, n in enumerate(notes)])
save("open",    chord(["C3", "G3", "E4"], 1.3, .7, .09, 3.0), 0.22, **KW)
save("retract", chord(["C3", "G3"], 1.0, .6, .06, 4.0), 0.17, **KW)
save("start",   chord(["G3", "C4", "E4"], 1.1, .65, .07, 3.6), 0.19, **KW)
save("stop",    chord(["C3", "G3"], .95, .6, .05, 4.2), 0.16, **KW)
save("send",    chord(["C4", "G4"], .9, .55, .04, 4.6), 0.16, **KW)
save("notice",  chord(["E3", "B3", "G4"], 1.3, .6, .09, 3.0), 0.19, **KW)
save("done",    chord(["C3", "G3", "E4", "C5"], 1.7, .6, .11, 2.4), 0.22, **KW)
save("error",   chord(["A2", "E3"], 1.1, .7, .05, 4.0), 0.17, **dict(KW, soften=1500))
save("tap",     chord(["G3"], .45, .6, .025, 8.0), 0.09, wet=0.18, size=.8, soften=1800)
save("hover",   chord(["C4"], .25, .4, .025, 12.0), 0.03, wet=0.1, size=.6, soften=1700)
print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
