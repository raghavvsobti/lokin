"""Generates the four tick sounds sold in the Spark shop: original, synthesised, mono 16 bit WAV, under 30 KB each.
Run: python3 scripts/make-tick-sounds.py"""
import math, struct, wave, os

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')

def note(freq, dur, vol=0.5, decay=9.0, kind='sine', slide=0.0):
    n = int(RATE * dur)
    out = []
    for i in range(n):
        t = i / RATE
        f = freq + slide * t
        env = math.exp(-decay * t) * min(1.0, i / 80)
        if kind == 'sine':
            s = math.sin(2 * math.pi * f * t)
        elif kind == 'wood':
            s = math.sin(2 * math.pi * f * t) + 0.35 * math.sin(2 * math.pi * f * 3.9 * t) * math.exp(-30 * t)
        else:
            s = math.sin(2 * math.pi * f * t) + 0.3 * math.sin(2 * math.pi * f * 2 * t)
        out.append(vol * env * s)
    return out

def mix(parts, total):
    buf = [0.0] * int(RATE * total)
    for start, samples in parts:
        o = int(RATE * start)
        for i, v in enumerate(samples):
            if o + i < len(buf):
                buf[o + i] += v
    return buf

def write(name, buf):
    peak = max(1e-6, max(abs(v) for v in buf))
    gain = min(1.0, 0.8 / peak)
    path = os.path.join(OUT, name)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v * gain)) * 32767)) for v in buf))
    print(name, os.path.getsize(path), 'bytes')

write('tick-pop.wav', mix([(0, note(520, 0.16, 0.7, 22, 'sine', slide=-1400))], 0.18))
write('tick-chime.wav', mix([(0, note(880, 0.5, 0.5, 6)), (0.11, note(1318.5, 0.5, 0.5, 6))], 0.6))
write('tick-marimba.wav', mix([(0, note(523.25, 0.3, 0.5, 11, 'wood')), (0.09, note(659.25, 0.3, 0.5, 11, 'wood')), (0.18, note(783.99, 0.4, 0.5, 9, 'wood'))], 0.6))
write('tick-sparkle.wav', mix([(i * 0.055, note(1046.5 * (1.19 ** i), 0.25, 0.4, 14, 'bell')) for i in range(5)], 0.55))
