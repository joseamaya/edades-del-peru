#!/usr/bin/env python3
"""Original cue for a per-mission trailer, timed from `scripts/mission-trailers.json`.

One cue per mission: a heartbeat over the opening shot, a pad and a hit on every cut, drums that thicken as
the trailer advances, and a resolve under the end card. Same synthesised palette and 120 BPM as the 60 s cue.

Usage:
  python3 scripts/mission_trailer_music.py --mission=m1_caral
  python3 scripts/mission_trailer_music.py --mission=m1_caral --out=review/mission-trailers-16x9/m1_caral-music.wav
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
    reverb,
    master,
)

PLAN_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mission-trailers.json')

Am = [110.0, 130.81, 164.81, 220.0]
F = [87.31, 110.0, 130.81, 174.61]
G = [98.0, 123.47, 146.83, 196.0]
AmAdd9 = [110.0, 164.81, 220.0, 246.94, 329.63]
PROG = [Am, F, G, AmAdd9]
NOTES = [220.0, 261.63, 329.63, 440.0]
# Missions with the same shot lengths would otherwise share a byte-identical cue: each one is transposed
# a pentatonic step and starts its progression elsewhere, so every trailer has its own colour.
SHIFTS = [0, 2, 3, 5, 7]


def transpose(chord, semitones):
    return [f * 2 ** (semitones / 12) for f in chord]


def compose(plan, mission):
    shots = [(shot['name'], shot['seconds']) for shot in mission['shots']]
    total = sum(seconds for _, seconds in shots)
    end = total - plan['end']['seconds']
    number = mission['number']
    shift = SHIFTS[(number - 1) % len(SHIFTS)]
    order = PROG[number % len(PROG) :] + PROG[: number % len(PROG)]
    chords = [transpose(chord, shift) for chord in order]
    notes = [n * 2 ** (shift / 12) for n in NOTES]
    reset(total)

    # `"music": "calm"` is the long showcase cut: the pad carries the picture, a hit lands only when the act
    # turns, and the pulse is a slow heartbeat instead of a drum per cut.
    calm = plan.get('music') == 'calm'
    # `"music": "rise"` is the director's cut: a sparse start that thickens toward the end.
    rise = plan.get('music') == 'rise'
    act = None
    t = 0.0
    for i, (_, seconds) in enumerate(shots):
        turn = i == 0 or mission['shots'][i].get('act') != act
        act = mission['shots'][i].get('act')
        if calm:
            add(pad(chords[min(i, len(chords) - 1)], seconds + 1.2, attack=1.2 if i else 2.2, release=1.2, cutoff=1300 + 120 * (i % 4)), t, 1.2)
            if turn:
                add(impact(), t, 0.55)
                add(whoosh(), t - 0.6 if i else 0.0, 0.2, pan=0.2 if i % 2 else -0.2)
                add(brass([55.0, 110.0], 0.9), t, 0.4, pan=-0.15)
            for j, at in enumerate(np.arange(t + BEAT, t + seconds, BEAT * 2)):
                add(pluck(notes[(j + number) % 4]), at, 0.12, pan=0.2 * np.sin(j * 0.7))
            for at in np.arange(t, t + seconds, BAR):
                add(taiko(88), at, 0.28, pan=-0.12)
            t += seconds
            continue
        if rise:
            k = i / max(1, len(shots) - 1)
            add(pad(chords[min(i // 3, len(chords) - 1)], seconds + 0.8, attack=0.8, release=0.8, cutoff=1200 + 2400 * k), t, 1.1 + 0.3 * k)
            if i % 4 == 0 or i == len(shots) - 1:
                add(impact(), t, 0.35 + 0.5 * k)
            step = BEAT * (2 if k < 0.5 else 1)
            for j, at in enumerate(np.arange(t + step / 2, t + seconds, step)):
                add(pluck(notes[(j + number) % 4]), at, 0.1 + 0.12 * k, pan=0.2 * np.sin(j * 0.7))
            drum = BAR if k < 0.4 else BEAT
            for at in np.arange(t, t + seconds, drum):
                add(taiko(88 + 10 * k), at, 0.22 + 0.3 * k, pan=-0.15)
            if k > 0.6:
                add(brass([55.0, 110.0], 0.6), t, 0.25 + 0.3 * k, pan=-0.15)
            t += seconds
            continue
        add(pad(chords[min(i, len(chords) - 1)], seconds + 0.3, attack=0.35 if i else 1.2, release=0.5, cutoff=2200 + 500 * i), t, 1.5)
        add(impact(), t, 0.9 + 0.1 * i)
        add(whoosh(), t - 0.42 if i else 0.0, 0.35 if i else 0.25, pan=0.25 if i % 2 else -0.25)
        if i:
            add(brass([55.0, 110.0] + ([164.81] if i > 2 else []), 0.5), t, 0.9, pan=-0.15)
        else:
            for at in (0.0, 0.7, 1.05, 1.8):
                add(taiko(80), at, 0.55)
        step = BEAT if i < 2 else BEAT / 2
        for j, at in enumerate(np.arange(t, t + seconds, step)):
            add(pluck(notes[(j + number) % 4]), at, 0.2 + 0.06 * i, pan=0.25 * np.sin(j * 0.8))
        for at in np.arange(t, t + seconds, step):
            accent = (at - t) % BAR < 1e-6
            add(taiko(92 + 3 * i + number % 3), at, (0.6 if accent else 0.32) + 0.05 * i, pan=-0.2 * np.sin(at))
        t += seconds

    if calm:
        add(riser(1.6), end - 1.6, 0.3)
        add(impact(3.0), end, 0.9)
        add(crash(3.0), end, 0.4, pan=-0.2)
        add(pad(transpose(AmAdd9, shift), total - end, attack=0.5, release=2.2, cutoff=2400), end, 1.2)
        add(brass([55.0, 110.0, 164.81, 220.0], 1.2), end, 0.6)
        for at in np.arange(end, total, BAR):
            add(taiko(96), at, 0.35)
        return total

    if rise:
        add(riser(1.8), end - 1.8, 0.45)
        add(impact(3.0), end, 1.1)
        add(crash(3.0), end, 0.5, pan=-0.2)
        add(pad(transpose(AmAdd9, shift), total - end, attack=0.4, release=2.0, cutoff=3000), end, 1.4)
        add(brass([55.0, 110.0, 164.81, 220.0], 1.2), end, 0.8)
        for at in np.arange(end, total, BAR):
            add(taiko(100), at, 0.45)
        return total

    add(riser(1.2), end - 1.2, 0.65)
    add(impact(3.0), end, 1.6)
    add(crash(3.0), end, 0.9, pan=-0.2)
    add(pad(transpose(AmAdd9, shift), total - end, attack=0.2, release=1.6, cutoff=3600), end, 1.7)
    add(brass([55.0, 110.0, 164.81, 220.0], 0.9), end, 1.2)
    for at in np.arange(end, total, BEAT):
        add(taiko(100), at, 0.85 if (at - end) % BAR < 1e-6 else 0.45)
    return total


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--mission', required=True)
    parser.add_argument('--plan', default=PLAN_PATH)
    parser.add_argument('--only', default='')
    parser.add_argument('--out', default='')
    args = parser.parse_args()

    plan = json.load(open(args.plan))
    mission = plan['missions'].get(args.mission)
    if mission is None:
        raise SystemExit(f'[music] {args.mission} is not in {args.plan}')
    only = [s for s in args.only.split(',') if s]
    if only:
        mission = {**mission, 'shots': [shot for shot in mission['shots'] if shot['name'] in only]}
        if not mission['shots']:
            raise SystemExit(f'[music] no shots match --only={args.only}')
    out = args.out or os.path.join('review', f'{args.mission}-music.wav')
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)

    duration = compose(plan, mission)
    mixed = master(reverb(MIX, wet=0.3))
    wavfile.write(out, SR, mixed.astype(np.float32))
    peak = 20 * np.log10(np.abs(mixed).max() + 1e-12)
    print(f'[music] {out} {duration:.1f}s peak {peak:.1f} dBFS')


if __name__ == '__main__':
    main()
