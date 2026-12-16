"""Prepare the clean bridge recordings in .work/strings for the offline game."""
import base64
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, lfilter

source = Path('.work/strings')
samples = {}
for file in sorted(source.glob('*_s*_01.wav')):
    rate, data = wavfile.read(file)
    assert rate == 32000 and data.ndim == 1 and data.dtype == np.int16
    signal = data / 32768.
    start = max(0, np.argmax(np.abs(signal) > np.max(np.abs(signal)) * .08) - 24)
    x = signal[start:start + 40000]
    # Center tuning on the sustained portion of the actual picked note.
    name = file.stem[:2]
    midi = 12 * (int(name[1])+1) + dict(C=0,E=4,F=5,G=7,B=11)[name[0]]
    fundamental = 440 * 2 ** ((midi-69)/12)
    body = x[640:9120]
    spectrum = abs(np.fft.rfft(body * np.hanning(len(body)), rate * 16))
    peaks, strengths = [], []
    for harmonic in [1, 2, 3]:
        ideal = fundamental * harmonic * 16
        lo = round(ideal*.988)
        k = lo + np.argmax(spectrum[lo:round(ideal*1.012)])
        peaks.append(k/ideal)
        strengths.append(spectrum[k] / harmonic)
    ratio = np.average(peaks, weights=strengths)
    # Small pitch corrections without changing the timing of the attack.
    x = np.interp(np.arange(len(x))/ratio, np.arange(len(x)), x)
    # Roll off the wiry pick resonance like a clean amp cabinet. Keep the
    # string's fundamental and its first few harmonics in the foreground.
    def filt(cut, mode):
        return sosfilt(butter(2,cut,btype=mode,fs=rate,output='sos'), x)
    x = filt(84,'highpass')
    x = filt(3450,'lowpass')
    x = .56*x + .44*filt(1070,'lowpass')
    # Match the bridge resonance of the individual strings before normalizing.
    eq = {'B3': (1990, -5.0), 'G4': (2350, -3.0), 'C3': (670, 3.0), 'E3': (865, 2.0)}
    if name in eq:
        center, gain = eq[name]
        a = 10**(gain/40)
        w = 2*np.pi*center/rate
        f = np.sin(w)/2.1
        c = -2*np.cos(w)
        x = lfilter([1+f*a, c, 1-f*a], [1+f/a, c, 1-f/a], x)
    x[:150] *= np.sin(np.linspace(0, np.pi/2, 150))**2
    x[-1900:] *= np.linspace(1,0,1900)
    x = np.tanh(.23*x / np.std(x[:6500]))
    # Equalize perceived level through the first eighth note.
    presence = filt(560,'highpass')
    energy = np.sqrt(np.mean((x*x + .58*presence*presence)[:6280]))
    x *= .221 / energy
    samples[name] = base64.b64encode((np.clip(x,-1,1)*32767).astype('<i2').tobytes()).decode()
    print(name, 'cents corrected', round(1200*np.log2(ratio),1), 'peak',round(abs(x).max(),2))
Path('assets/guitar.js').write_text('// FreePats FSBS Electric Guitar Clean, bridge, CC0. Mono 32 kHz signed PCM.\nconst guitarSamples='+json.dumps(samples)+';\n')
