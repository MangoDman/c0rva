"""Corva's sound effects, made from scratch: soft sine bells with quick attacks and smooth decays.
Run: python3 scripts/make_sounds.py   (writes ui/public/sounds/*.wav; no dependencies)"""
import math, struct, wave, pathlib

RATE = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "ui" / "public" / "sounds"
NOTE = {"C4": 261.63, "E4": 329.63, "G4": 392.0, "A4": 440.0, "C5": 523.25, "D5": 587.33, "E5": 659.25, "G5": 783.99, "A5": 880.0, "C6": 1046.5, "E6": 1318.5, "F3": 174.61, "A3": 220.0, "D4": 293.66}

def bell(freq, length, gain=1.0, attack=0.006, decay=6.0, glide=None):
    """One soft tone: sine plus a quiet octave, exponential decay. glide=(from_freq) slides into freq."""
    n = int(RATE * length); out = []; phase = 0.0
    for i in range(n):
        t = i / RATE
        f = freq if glide is None else glide + (freq - glide) * min(1.0, t / (length * 0.35))
        phase += 2 * math.pi * f / RATE
        env = min(1.0, t / attack) * math.exp(-decay * t / length * 1.0)
        out.append(gain * env * (math.sin(phase) + 0.18 * math.sin(2 * phase) + 0.05 * math.sin(3 * phase)))
    return out

def mix(*parts):
    n = max(off + len(p) for off, p in parts); buf = [0.0] * n
    for off, p in parts:
        for i, v in enumerate(p): buf[off + i] += v
    return buf

def at(sec): return int(RATE * sec)

def save(name, samples, peak=0.5):
    m = max(abs(v) for v in samples) or 1.0
    fade = at(0.01)
    for i in range(min(fade, len(samples))): samples[-1 - i] *= i / fade   # no click at the end
    data = b"".join(struct.pack("<h", int(max(-1, min(1, v / m * peak)) * 32767)) for v in samples)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(data)

OUT.mkdir(parents=True, exist_ok=True)
save("open",   mix((0, bell(NOTE["G4"], 0.30, 0.8, decay=5, glide=NOTE["D4"])), (at(0.07), bell(NOTE["D5"], 0.32, 0.7, decay=5))), 0.42)
save("retract", mix((0, bell(NOTE["D4"], 0.26, 0.8, decay=6, glide=NOTE["G4"]))), 0.34)
save("notice", mix((0, bell(NOTE["A5"], 0.55, 0.8, decay=5)), (at(0.14), bell(NOTE["E6"], 0.6, 0.6, decay=5))), 0.4)
save("done",   mix((0, bell(NOTE["C5"], 0.5, 0.7, decay=4.5)), (at(0.09), bell(NOTE["E5"], 0.5, 0.7, decay=4.5)), (at(0.18), bell(NOTE["G5"], 0.5, 0.7, decay=4.5)), (at(0.27), bell(NOTE["C6"], 0.8, 0.8, decay=4))), 0.42)
save("error",  mix((0, bell(NOTE["A3"], 0.28, 0.8, decay=6)), (at(0.12), bell(NOTE["F3"], 0.4, 0.8, decay=6))), 0.4)
save("start",  mix((0, bell(NOTE["E5"], 0.16, 0.8, decay=7, glide=NOTE["C5"]))), 0.34)
save("stop",   mix((0, bell(NOTE["C5"], 0.16, 0.8, decay=7, glide=NOTE["E5"]))), 0.3)
save("tap",    mix((0, bell(NOTE["A5"], 0.07, 0.8, attack=0.002, decay=9))), 0.3)
save("hover",  mix((0, bell(NOTE["C6"], 0.05, 0.8, attack=0.003, decay=9))), 0.12)
print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
