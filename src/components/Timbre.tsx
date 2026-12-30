export type Motif = "enveloppes" | "partage" | "regle" | "minuit" | "poste";

const L = 80;
const H = 100;

/** Rectangle perforé : demi-cercles régulièrement espacés sur les quatre bords. */
const CONTOUR = (() => {
  const r = 3.2;
  const pas = 10;
  const bord = (n: number, dx: number, dy: number, vx: number, vy: number) =>
    Array.from({ length: n }, () => `l${dx * (pas / 2 - r)} ${dy * (pas / 2 - r)}a${r} ${r} 0 0 0 ${vx} ${vy}l${dx * (pas / 2 - r)} ${dy * (pas / 2 - r)}`).join("");
  return `M0 0${bord(L / pas, 1, 0, 2 * r, 0)}${bord(H / pas, 0, 1, 0, 2 * r)}${bord(L / pas, -1, 0, -2 * r, 0)}${bord(H / pas, 0, -1, 0, -2 * r)}Z`;
})();

const FONDS: Record<Motif, string> = {
  enveloppes: "#9fb0da",
  partage: "#b8301d",
  regle: "#1a2a57",
  minuit: "#0e1b3d",
  poste: "#e8432e",
};

function Dessin({ motif }: { motif: Motif }) {
  switch (motif) {
    // Une lettre qui tombe du ciel.
    case "enveloppes":
      return (
        <g>
          <circle cx="54" cy="27" r="11" fill="#f2f4ec" />
          <circle cx="59" cy="23" r="10" fill="#9fb0da" />
          <g transform="rotate(-14 38 60)">
            <path d="M16 45H62V76H16Z" fill="#f2f4ec" />
            <path d="M16 45 39 64 62 45" fill="none" stroke="#0e1b3d" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="39" cy="63" r="5.5" fill="#e8432e" />
          </g>
        </g>
      );
    // Une pièce fendue : une moitié tient, l'autre file.
    case "partage":
      return (
        <g>
          <path d="M36 26A24 24 0 0 0 36 74L31 62 38 50 31 38Z" fill="#f2f4ec" />
          <path d="M44 22A24 24 0 0 1 44 70L39 58 46 46 39 34Z" fill="#0e1b3d" />
          <path d="M12 84H46" stroke="#f2f4ec" strokeWidth="3" />
        </g>
      );
    // L'œil collé à la serrure.
    case "regle":
      return (
        <g>
          <path d="M10 48Q40 16 70 48 40 80 10 48Z" fill="#f2f4ec" />
          <circle cx="40" cy="48" r="14" fill="#e8432e" />
          <path d="M40 40a5.5 5.5 0 0 1 3 10l2.4 8H34.6L37 50a5.5 5.5 0 0 1 3-10Z" fill="#0e1b3d" />
        </g>
      );
    case "minuit":
      return (
        <g>
          <circle cx="40" cy="50" r="27" fill="none" stroke="#f2f4ec" strokeWidth="3" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M40 27V31" stroke="#f2f4ec" strokeWidth="2.4" transform={`rotate(${i * 30} 40 50)`} />
          ))}
          <path d="M40 54V30" stroke="#ffc23c" strokeWidth="6" strokeLinecap="round" />
          <circle cx="40" cy="50" r="4.5" fill="#ffc23c" />
        </g>
      );
    case "poste":
      return (
        <g>
          <path d="M15 36H65V72H15Z" fill="#f2f4ec" />
          <path d="M15 36 40 56 65 36" fill="none" stroke="#0e1b3d" strokeWidth="4" strokeLinejoin="round" />
          <path d="M40 16V30" stroke="#0e1b3d" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
  }
}

export function Timbre({ motif, taille = 40, valeur, className = "" }: { motif: Motif; taille?: number; valeur?: string | number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${L} ${H}`} width={taille} height={taille * (H / L)} className={className} aria-hidden>
      <path d={CONTOUR} fill="#f2f4ec" stroke="#9fb0da" strokeWidth="0.8" />
      <path d={`M7 7H${L - 7}V${H - 7}H7Z`} fill={FONDS[motif]} />
      <Dessin motif={motif} />
      {valeur !== undefined && (
        <text x="66" y="87" textAnchor="end" fill={motif === "enveloppes" ? "#0e1b3d" : "#f2f4ec"} fontSize="19" fontWeight="800" style={{ fontFamily: "var(--font-titre)" }}>
          {valeur}
        </text>
      )}
    </svg>
  );
}

/** La cagnotte : un timbre dont la valeur est l'illustration. */
export function TimbreValeur({ valeur, taille = 88, or = false, className = "" }: { valeur: number; taille?: number; or?: boolean; className?: string }) {
  return (
    <svg viewBox={`0 0 ${L} ${H}`} width={taille} height={taille * (H / L)} className={className} aria-hidden>
      <path d={CONTOUR} fill="#f2f4ec" stroke="#9fb0da" strokeWidth="0.8" />
      <path d={`M7 7H${L - 7}V${H - 7}H7Z`} fill={or ? "#ffc23c" : "#9fb0da"} />
      <path d={`M7 78H${L - 7}`} stroke="#0e1b3d" strokeWidth="2" />
      <text x="40" y="66" textAnchor="middle" fill="#0e1b3d" fontSize={valeur > 9 ? 56 : 64} fontWeight="900" style={{ fontFamily: "var(--font-titre)" }}>
        {valeur}
      </text>
      <text x="40" y="90" textAnchor="middle" fill="#0e1b3d" fontSize="11.5" fontWeight="800" style={{ fontFamily: "var(--font-titre)" }}>
        {valeur > 1 ? "points" : "point"}
      </text>
    </svg>
  );
}

/** Oblitération : le cadran à douze crans et ses vagues. */
export function Obliteration({ taille = 96, couleur = "currentColor", vagues = true, haut = "Minuit", bas = "31.12", className = "" }: { taille?: number; couleur?: string; vagues?: boolean; haut?: string; bas?: string; className?: string }) {
  const largeur = vagues ? 200 : 100;
  return (
    <svg viewBox={`-50 -50 ${largeur} 100`} width={taille * (largeur / 100)} height={taille} className={className} fill="none" stroke={couleur} aria-hidden>
      <circle r="46" strokeWidth="3" />
      <circle r="31" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M0-43V-34" strokeWidth={i ? 2.5 : 6} transform={`rotate(${i * 30})`} />
      ))}
      <g fill={couleur} stroke="none" fontWeight="800" textAnchor="middle" style={{ fontFamily: "var(--font-titre)" }}>
        <text y="-1" fontSize="17">{haut}</text>
        <text y="16" fontSize="17">{bas}</text>
      </g>
      {vagues && [-24, -8, 8, 24].map((y) => <path key={y} d={`M50 ${y}q12-9 24 0t24 0 24 0 24 0`} strokeWidth="3" />)}
    </svg>
  );
}
