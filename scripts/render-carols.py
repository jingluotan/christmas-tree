"""Render the three Jingluoyun CC0 recordings from notes and synthesized voices.

uv run --with numpy --with imageio-ffmpeg python scripts/render-carols.py
"""

import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

import imageio_ffmpeg
import numpy as np

RATE = 44_100
DESTINATION = Path(__file__).resolve().parents[1] / 'public' / 'audio'
PITCH = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

# Each score bar carries the melody and an original harmonic voicing from low to high.
# Durations count quarter notes, with the opening of Silent Night counted in eighths.
SILENT_NIGHT = [
    ('A4:1.5 B4:.5 A4 F#4:2 -', 'D3 A3 F#4 A4'),
    ('A4:1.5 B4:.5 A4 F#4:2 -', 'D3 A3 E4 F#4'),
    ('E5:1.5 E5:.5 E5 C#5:2 -', 'A2 A3 E4 G4'),
    ('D5:1.5 C#5:.5 B4 A4:2 -', 'D3 A3 F#4 A4'),
    ('B4:2 B4 D5:1.5 C#5:.5 B4', 'G2 D3 B3 E4'),
    ('A4 B4:.5 A4:.5 F#4:3 -', 'D3 A3 E4 F#4'),
    ('B4:2 B4 D5:1.5 C#5:.5 B4', 'G2 D3 B3 E4'),
    ('A4 B4:.5 A4:.5 F#4:3 -', 'F#3 A3 C#4 E4'),
    ('E5 E5:.5 E5:.5 G5:1.5 E5:.5 D5', 'A2 E3 G3 C#4'),
    ('D5:3 F#5:3', 'B2 F#3 A3 D4'),
    ('D5 C#5:.5 A4:.5 A4:1.5 B4:.5 G4', 'D3 G3 B3 E4'),
    ('F#4 G4 E4 D4:3', 'D3 A3 E4 F#4'),
]

AWAY_IN_A_MANGER = [
    ('C5', ''),
    ('C5:1.5 Bb4:.5 A4', 'F3 C4 G4 A4'),
    ('A4:1.5 G4:.5 F4', 'A2 F3 C4 F4'),
    ('F4 E4 D4', 'Bb2 F3 A3 D4'),
    ('C4:2 C4', 'F3 C4 G4 A4'),
    ('C4:1.5 D4:.5 C4', 'C3 G3 D4 E4'),
    ('C4 G4 E4', 'C3 Bb3 E4 G4'),
    ('D4 C4 F4', 'F3 A3 C4 A4'),
    ('A4:2 C5', 'A2 F3 C4 F4'),
    ('C5:1.5 Bb4:.5 A4', 'F3 C4 G4 A4'),
    ('A4:1.5 G4:.5 F4', 'A2 E3 G3 C4'),
    ('F4 E4 D4', 'Bb2 F3 A3 D4'),
    ('C4:2 C4', 'F3 C4 F4 A4'),
    ('Bb4:1.5 A4:.5 G4', 'G2 D3 F3 Bb3'),
    ('A4 G4 F4', 'F3 A3 C4 G4'),
    ('G4 D4 E4', 'C3 Bb3 D4 E4'),
    ('F4:3', 'F3 C4 G4 A4'),
]

O_CHRISTMAS_TREE = [
    ('E4:.5', ''),
    ('A4:.5 A4:.5 A4:1.5 E4:.5', 'A2 E3 G#3 C#4'),
    ('B4:.5 B4:.5 B4:1.5 E4:.5', 'G#2 E3 B3 D4'),
    ('C#5:.5 A4:.5 D5 C#5', 'F#3 A3 C#4 E4'),
    ('B4 A4 -:.5 E5:.5', 'E3 D4 F#4 G#4'),
    ('E5:.5 E5:.5 E5:1.5 F#5:.5', 'A2 E3 B3 C#4'),
    ('D5:.5 D5:.5 D5:1.5 D5:.5', 'B2 F#3 A3 D4'),
    ('C#5:.5 C#5:.5 C#5:1.5 C#5:.5', 'A2 E3 G#3 C#4'),
    ('B4:.5 B4:.5 B4:1.5 E4:.5', 'E3 B3 D4 G#4'),
    ('A4:.5 A4:.5 A4:1.5 E4:.5', 'A2 E3 A3 C#4'),
    ('B4:.5 B4:.5 B4:1.5 E4:.5', 'G#2 E3 B3 D4'),
    ('C#5:.5 A4:.5 D5 C#5', 'F#3 A3 C#4 E4'),
    ('B4 A4:1.5 -:.5', 'A2 E3 B3 C#4'),
]

TRACKS = [
    ('silent-night', 'Silent Night', SILENT_NIGHT, 0.39, 'felt', 'felt', 'bell'),
    ('away-in-a-manger', 'Away in a Manger', AWAY_IN_A_MANGER, 0.66, 'bell', 'harp', 'felt'),
    ('o-christmas-tree', 'O Christmas Tree', O_CHRISTMAS_TREE, 0.73, 'nylon', 'nylon', 'bell'),
]


def pitch(note):
    sharp = 1 if '#' in note else -1 if 'b' in note else 0
    return 12 * (int(note[-1]) + 1) + PITCH[note[0]] + sharp


def voice(patch, t, f, length):
    phase = 2 * np.pi * f * t
    if patch == 'felt':
        partials = ((1, 0.90, 1.6), (2.002, 0.29, 3.2), (3.017, 0.11, 5.7), (4.04, 0.065, 11))
        attack, release = 0.011, 0.28
    elif patch == 'bell':
        partials = ((1, 0.86, 2.2), (1.998, 0.12, 3.9), (2.76, 0.17, 7), (4.07, 0.045, 9))
        attack, release = 0.006, 0.49
    elif patch == 'harp':
        partials = ((1, 0.86, 2.1), (2, 0.22, 3.1), (3, 0.16, 4.4), (5.005, 0.09, 8))
        attack, release = 0.017, 0.40
    elif patch == 'nylon':
        partials = ((1, 0.75, 1.9), (2, 0.31, 3.3), (3.001, 0.17, 5.1), (4.001, 0.055, 8.7))
        attack, release = 0.012, 0.25
    else:
        partials = ((1, 0.78, 0.19), (2.001, 0.10, 0.7), (1.004, 0.15, 0.18))
        attack, release = 0.22, 0.42
    damp = np.exp(-np.maximum(0, t - length) / release * 3)
    envelope = np.minimum(1, t / attack) * damp
    harmonic = sum(gain * np.exp(-falloff * t) * np.sin(phase * ratio)
                   for ratio, gain, falloff in partials)
    return envelope * harmonic


def render(score, beat, melody_patch, chord_patch, descant):
    events = []
    cursor = 0.3
    for verse in range(2):
        for index, (line, chord) in enumerate(score):
            unit = beat * (1 + 0.027 * math.sin(index * 0.83) + (0.14 if index == len(score) - 1 else 0))
            start = cursor
            for item in line.split():
                note, _, duration = item.partition(':')
                length = unit * float(duration or 1)
                if note != '-':
                    value = pitch(note)
                    motion = 1 + 0.09 * math.sin(cursor * 1.6) + 0.07 * math.cos(cursor * 0.44)
                    events.append((cursor, value, length, 0.31 * motion, -0.1, melody_patch))
                    if verse == 1 and length > 0.49 and index % 3 != 1:
                        events.append((cursor + 0.024, value + 12, length, 0.066, 0.3, descant))
                cursor += length
            if not chord:
                continue
            bass, third, fifth, top = map(pitch, chord.split())
            length = cursor - start
            events.append((start + .012, bass, length, .24, -.17, chord_patch))
            if melody_patch == 'nylon':
                strokes = ((.34, third), (.38, fifth), (.42, top), (.68, fifth), (.72, top))
            elif melody_patch == 'bell':
                strokes = ((.02, third), (.22, fifth), (.48, top), (.69, fifth), (.84, third))
            else:
                strokes = ((.09, third), (.27, fifth), (.44, top), (.58, fifth), (.76, third))
            for step, (offset, note) in enumerate(strokes):
                events.append((start + length * offset, note, length * (1 - offset),
                               .132 - step * .012, (-1) ** step * .25, chord_patch))
            if verse == 1 or melody_patch == 'felt':
                events.append((start + .018, fifth - 12, length + .06, .066, .17, 'strings'))
        if verse == 0:
            cursor += beat * 1.2
    stereo = np.zeros((round((cursor + 2.5) * RATE), 2))
    for time, note, length, gain, pan, patch in events:
        segment = np.arange(round((length + 1.05) * RATE)) / RATE
        signal = voice(patch, segment, 440 * 2 ** ((note - 69) / 12), length) * gain
        offset = round(time * RATE)
        stereo[offset:offset + len(signal), 0] += signal * (0.5 - pan / 2) ** .5
        stereo[offset:offset + len(signal), 1] += signal * (0.5 + pan / 2) ** .5
    direct = stereo.copy()
    for delay, gain in ((.048, .11), (.079, .084), (.127, .082), (.183, .065), (.269, .042), (.357, .033)):
        frames = round(delay * RATE)
        stereo[frames:] += gain * direct[:-frames, ::-1]
    stereo *= .72 / np.max(np.abs(stereo))
    fade = round(.7 * RATE)
    stereo[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return (stereo * 32767).astype('<i2')


def main():
    DESTINATION.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        for filename, title, score, beat, melody, chord, descant in TRACKS:
            output = DESTINATION / f'{filename}.mp3'
            intermediate = Path(temp) / f'{filename}.wav'
            audio = render(score, beat, melody, chord, descant)
            with wave.open(str(intermediate), 'wb') as wav:
                wav.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
                wav.writeframes(audio.tobytes())
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-y',
                            '-i', str(intermediate), '-c:a', 'libmp3lame', '-q:a', '3',
                            '-metadata', f'title={title}', '-metadata', 'artist=Jingluoyun',
                            '-metadata', 'copyright=CC0 1.0 Universal', str(output)], check=True)
            print(f'{output.name}  {len(audio) / RATE:.2f} seconds  {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
