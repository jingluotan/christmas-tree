"""Render Jingluoyun's CC0 arrangement of Jingle Bells (J. L. Pierpont, 1857, public domain).

Sleigh bells, glockenspiel and soft piano melody, swung piano comping, pizzicato bass and a
string pad at 112 BPM. Note tails wrap to the start so the file loops cleanly.
uv run --with numpy --with imageio-ffmpeg python scripts/render-jingle.py
"""

import importlib.util
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory

import imageio_ffmpeg
import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('carols', HERE / 'render-carols.py')
carols = importlib.util.module_from_spec(spec)
spec.loader.exec_module(carols)
RATE, pitch, voice = carols.RATE, carols.pitch, carols.voice
BEAT = 60 / 112

VERSE = [
    ('G4 E5 D5 C5', 'C'), ('G4:3 G4:.5 G4:.5', 'C'), ('G4 E5 D5 C5', 'C'), ('A4:4', 'F'),
    ('A4 F5 E5 D5', 'F'), ('B4:4', 'G'), ('G5 G5 F5 D5', 'G7'), ('E5:4', 'C'),
    ('G4 E5 D5 C5', 'C'), ('G4:4', 'C'), ('G4 E5 D5 C5', 'C'), ('A4:3 A4', 'F'),
    ('A4 F5 E5 D5', 'F'), ('G5 G5 G5 G5', 'G'), ('A5 G5 F5 D5', 'G7'), ('C5:2 G5:2', 'C'),
]
CHORUS = [
    ('E5 E5 E5:2', 'C'), ('E5 E5 E5:2', 'C'), ('E5 G5 C5:1.5 D5:.5', 'C'), ('E5:4', 'C'),
    ('F5 F5 F5:1.5 F5:.5', 'F'), ('F5 E5 E5 E5:.5 E5:.5', 'C'), ('E5 D5 D5 E5', 'D7'), ('D5:2 G5:2', 'G7'),
    ('E5 E5 E5:2', 'C'), ('E5 E5 E5:2', 'C'), ('E5 G5 C5:1.5 D5:.5', 'C'), ('E5:4', 'C'),
    ('F5 F5 F5 F5', 'F'), ('F5 E5 E5 E5:.5 E5:.5', 'C'), ('G5 G5 F5 D5', 'G7'), ('C5:4', 'C'),
]
CHORDS = {
    'C': ('C3', 'G2', 'E4 G4 C5'), 'F': ('F2', 'C3', 'F4 A4 C5'), 'G': ('G2', 'D3', 'D4 G4 B4'),
    'G7': ('G2', 'D3', 'F4 G4 B4'), 'D7': ('D3', 'A2', 'F#4 A4 C5'),
}


def swing(beats):
    # Offbeat eighths land two thirds of the way through the beat.
    whole = np.floor(beats)
    return (whole + np.where(np.isclose(beats - whole, .5), 2 / 3, beats - whole)) * BEAT


def sleigh(length):
    t = np.arange(round(length * RATE)) / RATE
    rng = np.random.default_rng(int(length * 1e6) % 9973)
    out = np.zeros_like(t)
    for k in range(7):
        start = rng.random() * .018
        f = 5200 + rng.random() * 3400
        shifted = np.maximum(0, t - start)
        out += np.sin(2 * np.pi * f * shifted) * np.exp(-shifted * (38 + rng.random() * 30)) * (t >= start)
    noise = rng.standard_normal(len(t))
    noise = np.diff(noise, prepend=0)  # tilt toward the highs
    out += noise * np.exp(-t * 55) * .35
    return out * .12


def main():
    events = []
    bells = []
    bar = 0
    for section in (VERSE, CHORUS):
        for line, chord in section:
            start = bar * 4
            cursor = 0.
            for item in line.split():
                note, _, duration = item.partition(':')
                length = float(duration or 1)
                at = float(swing(np.array(start + cursor)))
                value = pitch(note)
                events.append((at, value + 12, length * BEAT * .9, .2, .18, 'bell'))
                events.append((at + .008, value, length * BEAT * .92, .2, -.12, 'felt'))
                cursor += length
            bass, fifth, upper = CHORDS[chord]
            for beat, note in ((0, bass), (2, fifth)):
                events.append((swing(np.array(start + beat)), pitch(note), BEAT * 1.6, .26, -.05, 'nylon'))
            for beat in (1.5, 3.5):
                for i, note in enumerate(upper.split()):
                    events.append((float(swing(np.array(start + beat))) + i * .006, pitch(note) - 12, BEAT * .45,
                                   .07, (-1) ** i * .3, 'felt'))
            for note in upper.split():
                events.append((start * BEAT, pitch(note) - 12, BEAT * 4, .045, .2, 'strings'))
            for eighth in range(8):
                accent = .55 if eighth in (2, 6) else .3
                bells.append((float(swing(np.array(start + eighth / 2))), accent))
            bar += 1
    loop = bar * 4 * BEAT
    stereo = np.zeros((round((loop + 3) * RATE), 2))
    for time, note, length, gain, pan, patch in events:
        segment = np.arange(round((length + 1.05) * RATE)) / RATE
        signal = voice(patch, segment, 440 * 2 ** ((note - 69) / 12), length) * gain
        offset = round(float(time) * RATE)
        stereo[offset:offset + len(signal), 0] += signal * (.5 - pan / 2) ** .5
        stereo[offset:offset + len(signal), 1] += signal * (.5 + pan / 2) ** .5
    for time, gain in bells:
        signal = sleigh(.3) * gain
        offset = round(time * RATE)
        stereo[offset:offset + len(signal), 0] += signal * .8
        stereo[offset:offset + len(signal), 1] += signal * .6
    direct = stereo.copy()
    for delay, gain in ((.031, .1), (.067, .08), (.113, .06), (.171, .045), (.241, .03)):
        frames = round(delay * RATE)
        stereo[frames:] += gain * direct[:-frames, ::-1]
    frames = round(loop * RATE)
    tail = stereo[frames:]
    stereo = stereo[:frames]
    stereo[:len(tail)] += tail
    stereo *= .74 / np.max(np.abs(stereo))
    audio = (stereo * 32767).astype('<i2')
    output = HERE.parent / 'public/audio/jingle-bells.mp3'
    with TemporaryDirectory() as temp:
        intermediate = Path(temp) / 'jingle.wav'
        with wave.open(str(intermediate), 'wb') as wav:
            wav.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
            wav.writeframes(audio.tobytes())
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-y',
                        '-i', str(intermediate), '-c:a', 'libmp3lame', '-q:a', '3',
                        '-metadata', 'title=Jingle Bells', '-metadata', 'artist=Jingluoyun',
                        '-metadata', 'copyright=CC0 1.0 Universal', str(output)], check=True)
    print(f'{output.name}  {loop:.2f} seconds  {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
