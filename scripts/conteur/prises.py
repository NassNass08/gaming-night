"""Enregistre chaque phrase, jusqu'à quatre prises : une reconnaissance vocale garde la mieux comprise.

pip install sherpa-onnx numpy scipy
python3 prises.py MODELE WHISPER PRISES [part sur 3 : 0, 1 ou 2]
MODELE : sherpa-onnx-supertonic-3-tts-int8-2026-05-11, WHISPER : sherpa-onnx-whisper-base (licence MIT, releases de k2-fsa/sherpa-onnx).
"""
import sys
import re,unicodedata,difflib,numpy as np,sherpa_onnx
from scipy.signal import resample_poly
from phrases import TOUTES
d, p, sortie = (a.rstrip("/") + "/" for a in sys.argv[1:4])
part = slice(int(sys.argv[4]), None, 3) if len(sys.argv) > 4 else slice(None)
m=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(duration_predictor=d+"duration_predictor.int8.onnx",text_encoder=d+"text_encoder.int8.onnx",vector_estimator=d+"vector_estimator.int8.onnx",vocoder=d+"vocoder.int8.onnx",tts_json=d+"tts.json",unicode_indexer=d+"unicode_indexer.bin",voice_style=d+"voice.bin"),num_threads=1,provider="cpu")))
r=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=p+"base-encoder.int8.onnx",decoder=p+"base-decoder.int8.onnx",tokens=p+"base-tokens.txt",language="fr",num_threads=1)
n=lambda s:re.sub(r"[^a-z]","",unicodedata.normalize("NFD",s.lower()))
for k in list(TOUTES)[part]:
    bouts=[b.strip() for b in TOUTES[k].replace("? ","?|").replace(". ",".|").replace("! ","!|").split("|")]
    best=None
    for essai in range(4):
        sec=[]
        for i,b in enumerate(bouts):
            g=sherpa_onnx.GenerationConfig(); g.sid=6; g.num_steps=14; g.speed=.86; g.extra["lang"]="fr"
            x=np.array(m.generate(b,g).samples); f=np.flatnonzero(np.abs(x)>.012); x=x[max(0,f[0]-900):f[-1]+2200]
            sec+=[x]+([np.zeros(int((.62 if len(b)<8 else .5)*44100))] if i<len(bouts)-1 else [])
        x=np.concatenate(sec); s=r.create_stream(); s.accept_waveform(16000,np.pad(resample_poly(x,160,441),8000).astype(np.float32)); r.decode_stream(s)
        c=difflib.SequenceMatcher(None,n(TOUTES[k]),n(s.result.text)).ratio()
        if best is None or c>best[0]: best=(c,x,s.result.text)
        if c>.97: break
    np.save(f"{sortie}{k}.npy",best[1]); print(round(best[0],2),essai+1,k,"" if best[0]>.95 else best[2],flush=True)
