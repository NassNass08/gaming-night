"""Fabrique la voix et les bruitages : public/voix/*.mp3, public/sons/*.mp3 et src/lib/voix.json.

pip install numpy scipy soundfile ; ffmpeg.
python3 monter.py PRISES CLIPS [phrases|sons]
PRISES : dossier rempli par prises.py.
CLIPS : dossier de clips d'ESC-50, tous CC0 (voir CREDITS.md).
"""
import json, pathlib, re, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
from phrases import TOUTES

RACINE = pathlib.Path(__file__).parents[2]
SR = 44100
GRAVE = 104  # plus haut : plus grave et plus lent
alea = np.random.default_rng(12)

filtre = lambda x, f, genre, ordre=2: sosfilt(butter(ordre, f, genre, fs=SR, output="sos"), x)
db = lambda g: 10 ** (g / 20)
temps = lambda s: np.arange(int(s * SR)) / SR
def crete(x, niveau=0.9): return x / (np.abs(x).max() + 1e-9) * niveau
def fondu(x, entree=0.01, sortie=0.05):
    x = x.copy(); a, b = int(entree * SR), int(sortie * SR)
    x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    return x
def piece(duree, graves=250, aigus=5000):
    """Une salle : du bruit qui s'éteint, plus vite dans les aigus."""
    t = temps(duree * 1.3)
    r = alea.standard_normal(len(t)) * np.exp(-6.9 * t / duree)
    r = filtre(filtre(r, aigus, "low"), graves, "high")
    return r / np.sqrt((r ** 2).sum())
def salle(x, duree, dose, avance=0.02, **k):
    mouille = np.concatenate([np.zeros(int(avance * SR)), fftconvolve(x, piece(duree, **k))])
    y = np.zeros(max(len(x), len(mouille))); y[:len(x)] += x; y[:len(mouille)] += dose * mouille
    return y
def poser(total, *pistes):
    y = np.zeros(int(total * SR))
    for x, a, g in pistes:
        i = int(a * SR); n = min(len(x), len(y) - i)
        if n > 0: y[i:i + n] += g * x[:n]
    return y
def ecrire(x, chemin, debit):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-ar", "44100", "-b:a", debit, str(chemin)], input=x.astype(np.float32).tobytes(), check=True)

def comprimer(x, seuil=-22, rapport=3.0):
    env = np.sqrt(filtre(x ** 2, 12, "low", 1).clip(1e-10))
    exces = (20 * np.log10(env) - seuil).clip(0)
    return x * db(-exces * (1 - 1 / rapport))

def conteur(x):
    """Le grain : un peu plus grave, la poitrine en avant, une légère saturation, puis la pièce autour de lui."""
    x = resample_poly(x, GRAVE, 100)
    x = filtre(crete(x), 55, "high")
    corps = filtre(x, 190, "low")
    x = comprimer(x + 0.45 * corps)
    x = crete(x)
    grain = filtre(np.tanh(4.5 * x) - np.tanh(4.5 * x) * 0.15, [180, 4200], "band")
    souffle = filtre(alea.standard_normal(len(x)), [1500, 6000], "band") * np.sqrt(filtre(x ** 2, 25, "low", 1).clip(0))
    x = x + 0.13 * grain + 0.03 * souffle
    # Tout près de l'oreille, dans une grande pièce de pierre.
    return salle(crete(x), 1.2, 0.13, graves=250, aigus=4200)

def phrases(prises):
    fiche = {}
    for cle, texte in TOUTES.items():
        x = np.load(prises / f"{cle}.npy")
        y = fondu(crete(conteur(x), 0.93), 0.01, 0.4)
        # On attend la fin des mots, pas celle de l'écho.
        ms = round((len(x) * GRAVE / 100 / SR + 0.25) * 1000)
        ecrire(y, RACINE / "public/voix" / f"{cle}.mp3", "80k")
        fiche[cle] = {"texte": texte, "ms": ms}
    (RACINE / "src/lib/voix.json").write_text(json.dumps(fiche, ensure_ascii=False, indent=1) + "\n")

# ---------- Les bruitages ----------
def hurlement(duree, bas, haut, seconde=1.0):
    """Un loup au loin : la note monte, tient en tremblant un peu, puis retombe."""
    t = temps(duree); u = t / duree
    f = np.interp(u, [0, 0.10, 0.22, 0.60, 0.85, 1], [bas, bas * 1.15, haut, haut * 0.97, haut * 0.8, bas * 0.9])
    f = filtre(np.pad(f, 4000, "edge"), 6, "low")[4000:-4000]
    f *= 1 + 0.008 * np.sin(2 * np.pi * (4.6 * t + 0.3 * np.sin(2 * np.pi * 0.7 * t))) * np.clip(u * 3 - 0.6, 0, 1)
    f *= 1 + 0.004 * filtre(alea.standard_normal(len(t)), 12, "low") / 0.02
    p = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(p) + 0.42 * seconde * np.sin(2 * p) + 0.2 * np.sin(3 * p + 0.4) + 0.08 * np.sin(4 * p) + 0.03 * np.sin(5 * p)
    x += 0.05 * filtre(alea.standard_normal(len(t)), [500, 2400], "band") * (0.6 + 0.4 * np.sin(p))
    return x * np.interp(u, [0, 0.12, 0.3, 0.7, 1], [0, 0.55, 1, 0.8, 0]) ** 1.3
def tambour(f=52, duree=1.6):
    t = temps(duree); ph = 2 * np.pi * np.cumsum(f * (1 + 1.3 * np.exp(-t * 28))) / SR
    return np.sin(ph) * np.exp(-t * 3.4) + 0.3 * filtre(alea.standard_normal(len(t)), 500, "low") * np.exp(-t * 45)
def verre(f, duree=3.0):
    t = temps(duree)
    return sum(g * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t * d) for r, g, d in [(1, 1, 1.4), (2.76, 0.4, 2.6), (5.4, 0.16, 4.5)]) * np.clip(t / 0.012, 0, 1)
def bulles(duree):
    y = np.zeros(int(duree * SR))
    for a in np.sort(alea.uniform(0, duree - 0.2, int(duree * 13))):
        d = alea.uniform(0.04, 0.11); t = temps(d); f = alea.uniform(170, 480)
        b = np.sin(2 * np.pi * (f * t + f * 3.2 * t ** 2)) * np.sin(np.pi * t / d) ** 2 * alea.uniform(0.25, 1)
        i = int(a * SR); y[i:i + len(b)] += b
    return y
def boucle(x, duree, fond=1.5):
    """Se raccorde sans couture : la fin se fond dans le début."""
    n, c = int(duree * SR), int(fond * SR)
    x = np.tile(x, int(np.ceil((n + c) / len(x))))[:n + c]
    m = np.sin(np.linspace(0, np.pi / 2, c)); y = x[:n].copy()
    y[:c] = y[:c] * m + x[n:n + c] * m[::-1]
    return y
def etirer(x, duree, fond=1.2):
    """Un clip de 5 s devient une nappe plus longue, morceaux croisés."""
    c = int(fond * SR); y = x.copy(); m = np.sin(np.linspace(0, np.pi / 2, c))
    while len(y) < duree * SR:
        y = np.concatenate([y[:-c], y[-c:] * m[::-1] + x[:c] * m, x[c:]])
    return y[:int(duree * SR)]

def sons(clips):
    def clip(nom, de=0.0, a=5.0, bas=60):
        x, sr = sf.read(clips / f"{nom}.wav"); x = x.mean(1) if x.ndim > 1 else x
        return crete(fondu(filtre(x[int(de * sr):int(a * sr)], bas, "high"), 0.02, 0.08))
    loin = lambda x, coupe=1800: filtre(x, coupe, "low")
    cloche = crete(salle(clip("5-219044-A-46", 1.5, 5.0), 3.0, 0.5))
    vent, rafale = clip("3-117504-A-16", bas=90), clip("5-117773-A-16", bas=70)
    grillons, corbeau = clip("4-202749-A-13", bas=2000), clip("1-75162-A-9", 0, 1.8)
    grive, oiseaux = clip("2-122616-A-14", bas=1500), clip("4-223127-A-14", bas=1500)
    coq, carillon = clip("5-233160-A-1", 0.2, 2.1, 300), clip("3-87936-A-46", 0.4, 4.9)
    foudre, gond = clip("5-156999-A-19", 1.0, 5.0, 40), clip("1-51805-A-33", 0.8, 1.9, 200)
    bois = clip("3-103401-A-33", 0.8, 4.2, 150)
    souffle = lambda d: etirer(rafale, d) * np.sin(np.linspace(0, np.pi, int(d * SR))) ** 1.5
    meute = lambda: crete(salle(poser(7.5, (hurlement(3.6, 290, 540), 0.1, 1), (loin(hurlement(3.8, 260, 455)), 1.5, 0.55), (loin(hurlement(3.2, 330, 640, 0.6)), 2.6, 0.45), (loin(hurlement(3.0, 240, 410)), 3.9, 0.3)), 3.2, 0.75, 0.05))
    nappe_nuit = 0.5 * etirer(vent, 27) * (1 + 0.45 * np.sin(2 * np.pi * temps(27) / 12)) + 0.05 * etirer(grillons, 27) + 0.12 * poser(27, (salle(bois, 1.5, 0.5), 7, 1), (salle(bois, 1.5, 0.5), 18, 0.6))
    nappe_jour = 0.22 * etirer(vent, 27) + 0.30 * loin(poser(27, *[(oiseaux, a, 1) for a in (1, 6, 12, 17, 22)]), 5000) + 0.13 * poser(27, (grive, 3.5, 1), (grive, 14.5, 1))
    tout = {
        "nappe-nuit": (boucle(nappe_nuit, 24), 0.2), "nappe-jour": (boucle(nappe_jour, 24), 0.2),
        "nuit": (poser(8, (cloche, 0, 1), (cloche, 2.3, 0.8), (cloche, 4.6, 0.65), (souffle(7.5), 0.3, 0.5)), 0.8),
        "loup": (meute(), 0.85),
        "loup-dort": (poser(6, (loin(salle(hurlement(3.4, 270, 470), 3.5, 1.2, 0.08), 1100), 0.6, 1)), 0.4),
        "voyante": (salle(poser(5, *[(verre(f), a, g) for f, a, g in [(523, 0, 1), (784, 0.35, 0.8), (1175, 0.7, 0.6), (932, 1.3, 0.5), (1568, 1.9, 0.3)]]), 3.5, 0.9), 0.5),
        "sorciere": (poser(7, (salle(gond, 1.4, 0.5), 0, 0.45), (salle(bulles(6), 1.0, 0.35), 0.9, 0.9)), 0.6),
        "aube": (poser(8, (salle(coq, 1.6, 0.35), 0.1, 1), (oiseaux, 2.2, 0.35), (grive, 3.2, 0.4), (loin(salle(coq, 2.4, 1.0)), 3.9, 0.3)), 0.75),
        "mort": (salle(poser(5, (tambour(), 0, 1), (tambour(46), 0.75, 0.8), (corbeau, 2.4, 0.22)), 2.2, 0.35), 0.85),
        "calme": (poser(5, (grive, 0, 0.7), (oiseaux, 1, 0.4)), 0.45),
        "chasseur": (salle(poser(3, (tambour(60, 1.0), 0, 0.7), (filtre(alea.standard_normal(1400), [900, 5000], "band") * np.exp(-np.arange(1400) / 160), 0.7, 0.5), (filtre(alea.standard_normal(1400), [700, 4000], "band") * np.exp(-np.arange(1400) / 200), 0.95, 0.7)), 1.2, 0.4), 0.7),
        "tir": (poser(5, (salle(crete(alea.standard_normal(int(0.35 * SR)) * np.exp(-temps(0.35) * 26) + 0.8 * tambour(70, 0.35)[:int(0.35 * SR)]), 3.0, 0.8), 0, 1), (corbeau, 1.5, 0.25)), 0.95),
        "verdict": (salle(poser(3.5, (tambour(58), 0, 1), (tambour(48), 0.55, 1)), 2.0, 0.35), 0.85),
        "dix": (poser(10.2, *[(tambour(50, 0.5), k + d, g) for k in np.arange(0, 10, 1.0) for d, g in ((0, 0.8), (0.24, 0.5))]), 0.7),
        "victoire-village": (poser(9, (etirer(carillon, 9), 0, 1), (oiseaux, 1, 0.3)) , 0.7),
        "victoire-loups": (poser(9, (crete(salle(foudre, 2.5, 0.4)), 0, 0.8), (meute(), 1.2, 0.9)), 0.9),
        "victoire-personne": (poser(9, (souffle(9), 0, 0.7), (cloche, 1.2, 0.7)), 0.7),
    }
    # Quand le conteur prend la parole (DECORS dans village.ts), le bruitage s'efface derrière lui.
    parole = {n: int(a) / 1000 for n, a in re.findall(r'son: "([^"]+)", avant: (\d+)', (RACINE / "src/lib/village.ts").read_text())}
    for nom, (x, niveau) in tout.items():
        if parole.get(nom): x = x * np.interp(np.arange(len(x)) / SR, [parole[nom] - 0.3, parole[nom] + 0.5], [1, 0.3])
        nappe = nom.startswith("nappe")
        if nappe: x = np.concatenate([x[-int(0.5 * SR):], x, x[:int(0.5 * SR)]])  # marge pour le début et la fin du mp3
        ecrire(crete(x if nappe else fondu(x, 0.005, 0.6), niveau), RACINE / "public/sons" / f"{nom}.mp3", "64k")
        print(nom, round(len(x) / SR, 1))

if __name__ == "__main__":
    quoi = sys.argv[3] if len(sys.argv) > 3 else "tout"
    if quoi in ("tout", "phrases"): phrases(pathlib.Path(sys.argv[1]))
    if quoi in ("tout", "sons"): sons(pathlib.Path(sys.argv[2]))
