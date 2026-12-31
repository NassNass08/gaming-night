export type Motif = "enveloppes" | "partage" | "regle" | "minuit" | "poste" | "loup";

/** Format 3:4. Les dessins tiennent dans 80 x 100, centrés. */
const L = 90;
const H = 120;

/** Rectangle perforé : demi-cercles régulièrement espacés sur les quatre bords. */
const CONTOUR = (() => {
  const r = 3.2;
  const pas = 10;
  const bord = (n: number, dx: number, dy: number, vx: number, vy: number) =>
    Array.from({ length: n }, () => `l${dx * (pas / 2 - r)} ${dy * (pas / 2 - r)}a${r} ${r} 0 0 0 ${vx} ${vy}l${dx * (pas / 2 - r)} ${dy * (pas / 2 - r)}`).join("");
  return `M0 0${bord(L / pas, 1, 0, 2 * r, 0)}${bord(H / pas, 0, 1, 0, 2 * r)}${bord(L / pas, -1, 0, -2 * r, 0)}${bord(H / pas, 0, -1, 0, -2 * r)}Z`;
})();

const FONDS: Record<Motif, string> = {
  enveloppes: "var(--color-brume)",
  partage: "var(--color-nuit-haute)",
  regle: "var(--color-trait-nuit)",
  minuit: "var(--color-nuit)",
  poste: "var(--color-papier-ombre)",
  loup: "var(--color-foret)",
};

/** Une main qui vient de la gauche : manche, paume, quatre doigts, pouce. */
const Poigne = ({ couleur }: { couleur: string }) => (
  <g stroke={couleur} fill={couleur} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 38H20V62H2Z" strokeWidth="2" />
    <path d="M18 38 30 40V58L18 62Z" strokeWidth="6" />
    <path d="M28 41H42M29 48H45M28 55H42" strokeWidth="6" />
    <path d="M22 37 34 29" strokeWidth="7" />
  </g>
);

function Dessin({ motif }: { motif: Motif }) {
  switch (motif) {
    // Une enveloppe entrouverte sur un œil.
    case "enveloppes":
      return (
        <g strokeLinejoin="round">
          <path d="M8 46 40 14 72 46Z" fill="var(--color-papier-ombre)" stroke="var(--color-encre)" strokeWidth="3" />
          <path d="M8 46H72V84H8Z" fill="var(--color-encre)" />
          <path d="M18 48Q40 26 62 48 40 70 18 48Z" fill="var(--color-papier)" />
          <circle cx="40" cy="48" r="9.5" fill="var(--color-encre)" />
          <circle cx="43" cy="45" r="2.6" fill="var(--color-papier)" />
          <path d="M8 46 40 68 72 46V84H8Z" fill="var(--color-papier)" stroke="var(--color-encre)" strokeWidth="3" />
        </g>
      );
    // Deux mains, une seule pièce.
    case "partage":
      return (
        <g>
          <circle cx="40" cy="50" r="19" fill="var(--color-papier)" />
          <circle cx="40" cy="50" r="14" fill="none" stroke="var(--color-nuit-haute)" strokeWidth="2.5" />
          <g transform="translate(-4 14)"><Poigne couleur="var(--color-brume)" /></g>
          <g transform="rotate(180 42 43)"><Poigne couleur="var(--color-trait-nuit)" /></g>
        </g>
      );
    // Une loupe dont le verre est une bulle de dialogue.
    case "regle":
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M55 62 70 82" stroke="var(--color-encre)" strokeWidth="11" />
          <path d="M20 58 14 78 34 67Z" fill="var(--color-papier)" stroke="var(--color-encre)" strokeWidth="5" />
          <circle cx="38" cy="42" r="27" fill="var(--color-papier)" stroke="var(--color-encre)" strokeWidth="5" />
          <path d="M22 60 18 71 31 65Z" fill="var(--color-papier)" />
          <path d="M26 42h.1M38 42h.1M50 42h.1" stroke="var(--color-encre)" strokeWidth="7" />
        </g>
      );
    // Un loup de face, dans la lune.
    case "loup":
      return (
        <g>
          <circle cx="40" cy="48" r="33" fill="var(--color-lune)" />
          <path d="M14 92Q14 78 26 72L22 54 17 47 23 40 20 12 33 27Q40 24 47 27L60 12 57 40 63 47 58 54 54 72Q66 78 66 92Z" fill="var(--color-noirceur)" />
          <path d="M25 47 35 52 27 54ZM55 47 45 52 53 54ZM36 64H44L40 69Z" fill="var(--color-lune)" />
        </g>
      );
    case "minuit":
      return (
        <g>
          <circle cx="40" cy="50" r="27" fill="none" stroke="var(--color-papier)" strokeWidth="3" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M40 27V31" stroke="var(--color-papier)" strokeWidth="2.4" transform={`rotate(${i * 30} 40 50)`} />
          ))}
          <path d="M40 54V30" stroke="var(--color-or)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="40" cy="50" r="4.5" fill="var(--color-or)" />
        </g>
      );
    case "poste":
      return (
        <g>
          <path d="M15 36H65V72H15Z" fill="var(--color-papier)" />
          <path d="M15 36 40 56 65 36" fill="none" stroke="var(--color-nuit)" strokeWidth="4" strokeLinejoin="round" />
          <path d="M40 16V30" stroke="var(--color-nuit)" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
  }
}

export function Timbre({ motif, taille = 40, valeur, className = "" }: { motif: Motif; taille?: number; valeur?: string | number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${L} ${H}`} width={taille} height={taille * (H / L)} className={className} aria-hidden>
      <path d={CONTOUR} fill="var(--color-papier)" stroke="var(--color-trait-nuit)" strokeWidth="0.8" />
      <path d={`M7 7H${L - 7}V${H - 7}H7Z`} fill={FONDS[motif]} />
      <g transform="translate(5 10)"><Dessin motif={motif} /></g>
      {valeur !== undefined && (
        <text x="76" y="106" textAnchor="end" fill={motif === "enveloppes" ? "var(--color-nuit)" : "var(--color-papier)"} fontSize="19" fontWeight="800" style={{ fontFamily: "var(--font-titre)" }}>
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
      <path d={CONTOUR} fill="var(--color-papier)" stroke="var(--color-trait-nuit)" strokeWidth="0.8" />
      <path d={`M7 7H${L - 7}V${H - 7}H7Z`} fill={or ? "var(--color-or)" : "var(--color-papier-ombre)"} />
      <path d={`M7 92H${L - 7}`} stroke="var(--color-nuit)" strokeWidth="2" />
      <text x="45" y="77" textAnchor="middle" fill="var(--color-nuit)" fontSize={valeur > 9 ? 56 : 64} fontWeight="900" style={{ fontFamily: "var(--font-titre)" }}>
        {valeur}
      </text>
      <text x="45" y="107" textAnchor="middle" fill="var(--color-nuit)" fontSize="11.5" fontWeight="800" style={{ fontFamily: "var(--font-titre)" }}>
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
