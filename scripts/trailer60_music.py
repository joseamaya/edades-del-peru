#!/usr/bin/env python3
"""Original cue for the 60 s trailer, synthesised from scratch and timed from `scripts/trailer60.json`.

Five acts that grow in intensity: a pad and an impact open each act, a brass stab and a whoosh mark every
shot cut, the Junín charge gets the biggest hit and a double-time drum run, the night in Cusco drops the
drums for a low drone, the gameplay montage hits on every word and the end card resolves. 120 BPM.

Usage: python3 scripts/trailer60_music.py [--out=review/trailer60_music.wav]
"""
import argparse
import json
import os
import numpy as np
from scipy.io import wavfile
from trailer_music_lib import (
    SR,
    BEAT,
    BAR,
    MIX,
    reset,
    add,
    taiko,
    impact,
    crash,
    pad,
    pluck,
    brass,
    riser,
    whoosh,
    snare,
    reverb,
    master,
)

PLAN = json.load(open(os.path.join(os.path.dirname(__file__), 'trailer60.json')))
INTRO = PLAN['intro']['seconds']
ACTS = []
t = INTRO
for act in PLAN['acts']:
    shots = []
    for s in act['shots']:
        shots.append((s['name'], t, s['seconds']))
        t += s['seconds']
    ACTS.append((act['title'], shots[0][1], t, shots))
MONTAGE = []
for s in PLAN['montage']['shots']:
    MONTAGE.append((s['name'], t, s['seconds']))
    t += s['seconds']
END = t
DUR = END + PLAN['end']['seconds']
reset(DUR)


# --- the cue ------------------------------------------------------------------------------------

DRONE = [55.0, 82.41, 110.0, 164.81]
add(pad(DRONE, DUR, attack=2.0, release=3.0, cutoff=900, amp=1.5), 0.0, 1.6)

Am = [110.0, 130.81, 164.81, 220.0]
F = [87.31, 110.0, 130.81, 174.61]
G = [98.0, 123.47, 146.83, 196.0]
Dm = [73.42, 110.0, 146.83, 174.61]
E = [82.41, 123.47, 164.81, 207.65]
AmAdd9 = [110.0, 164.81, 220.0, 246.94, 329.63]
PROG = [(Am, F), (F, G), (Dm, E), (F, G), (AmAdd9, Am)]
NOTES = [220.0, 261.63, 329.63, 440.0]

# Intro: heartbeat into the first act.
for at in [0.0, 0.9, 1.25, 2.1, 2.45]:
    add(taiko(80), at, 0.6)
add(riser(1.5), INTRO - 1.5, 0.6)

for k, (title, t0, t1, shots) in enumerate(ACTS):
    level = k / 4.0
    span = t1 - t0
    a, b = PROG[k]
    add(pad(a, span / 2 + 0.4, attack=0.3, release=0.5, cutoff=2600 + 600 * k), t0, 1.6)
    add(pad(b, span / 2, attack=0.3, release=0.6, cutoff=2600 + 600 * k), t0 + span / 2, 1.6)
    add(impact(), t0, 1.0 + 0.12 * k)
    add(crash(), t0, 0.55 + 0.08 * k, pan=0.2 if k % 2 else -0.2)
    for i, (name, s0, sec) in enumerate(shots):
        s1 = s0 + sec
        night = name == 'cusco_llamas'
        charge = name == 'junin'
        if i:
            add(brass([55.0, 110.0] + ([164.81] if k >= 2 else []), 0.5), s0, 0.9 + 0.2 * level, pan=-0.15)
        add(whoosh(), s0 - 0.42, 0.45, pan=0.3 if i % 2 else -0.3)
        if night:
            # The city burns: drums out, a low cluster and a slow heartbeat.
            add(pad([41.2, 55.0, 61.74], sec, attack=0.2, release=0.4, cutoff=500, amp=1.4), s0, 1.4)
            for at in np.arange(s0, s1, BEAT * 2):
                add(taiko(70), at, 0.5)
            continue
        if charge:
            add(impact(3.0), s0, 1.7)
            add(crash(3.0), s0, 1.0)
            add(brass([55.0, 110.0, 164.81, 220.0], 0.9), s0, 1.4)
        # Ostinato from the second act on, denser towards the present.
        if k >= 1:
            step = BEAT / 2 if (k >= 2 or charge) else BEAT
            for j, at in enumerate(np.arange(s0, s1, step)):
                add(pluck(NOTES[j % 4] * (2 if k >= 4 else 1)), at, 0.22 + 0.2 * level, pan=0.25 * np.sin(j * 0.8))
        step = BEAT / 4 if charge else (BEAT if k < 2 else BEAT / 2)
        for at in np.arange(s0, s1, step):
            accent = (at - s0) % BAR < 1e-6
            add(taiko(92 + 3 * k), at, (0.65 if accent else 0.35) + 0.12 * level + (0.15 if charge else 0), pan=-0.2 * np.sin(at))
        if name == 'arica':
            add(impact(), s0, 1.4)
    # A snare build and a riser into the next act.
    build = min(2.0, span / 2)
    for at in np.arange(t1 - build, t1, BEAT / 4):
        add(snare(), at, 0.1 + 0.4 * ((at - (t1 - build)) / build) ** 2, pan=0.1)
    add(riser(build), t1 - build, 0.55 + 0.1 * level)

# Gameplay montage: one hit per word.
for i, (name, s0, sec) in enumerate(MONTAGE):
    add(impact(1.4), s0, 1.3 + 0.1 * i)
    add(brass([55.0, 110.0, 164.81] + ([220.0] if i == 2 else []), 0.6), s0, 1.3)
    for at in np.arange(s0, s0 + sec, BEAT / 2):
        add(taiko(100), at, 0.55)
add(riser(1.2), END - 1.2, 0.7)

# End card.
add(impact(3.0), END, 1.6)
add(crash(3.0), END, 0.9, pan=-0.2)
add(pad([110.0, 164.81, 220.0, 277.18, 329.63], DUR - END, attack=0.2, release=1.6, cutoff=3600), END, 1.8)
add(brass([55.0, 110.0, 164.81, 220.0], 0.9), END, 1.3)
for at in np.arange(END, END + 3.0, BEAT):
    add(taiko(100), at, 0.9 if (at - END) % BAR < 1e-6 else 0.5)


# --- mix ----------------------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', default='review/trailer60_music.wav')
    args = parser.parse_args()
    out = master(reverb(MIX, wet=0.3))
    wavfile.write(args.out, SR, out.astype(np.float32))
    peak = 20 * np.log10(np.abs(out).max() + 1e-12)
    print(f'[music] {args.out} {DUR:.1f}s peak {peak:.1f} dBFS')


if __name__ == '__main__':
    main()
