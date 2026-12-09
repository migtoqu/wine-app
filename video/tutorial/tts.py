# Locución local con Kokoro-82M (Apache 2.0) vía kokoro-onnx. Sin red ni claves.
#   python -I tts.py <texto> <voz> <velocidad> <salida.wav>
# Modelos en ~/.cache/hyperframes/tts (los descarga `npx hyperframes tts` la primera vez).
# El venv vive en ~/.cache/hyperframes/tts/venv: espeak-ng corta las rutas de datos largas (~160 car.)
# y dentro del repo la ruta del venv es demasiado larga.
import os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

texto, voz, velocidad, salida = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
m = os.path.expanduser("~/.cache/hyperframes/tts")
k = Kokoro(f"{m}/models/kokoro-v1.0.onnx", f"{m}/voices/voices-v1.0.bin")
s, sr = k.create(texto, voice=voz, speed=velocidad, lang="es")
# Recorta silencios de los extremos dejando 30 ms.
idx = np.where(np.abs(s) > 0.01)[0]
if len(idx):
    pad = int(0.03 * sr)
    s = s[max(0, idx[0] - pad): idx[-1] + pad]
sf.write(salida, s, sr, subtype="PCM_16")
print(f"{len(s) / sr:.3f}")
