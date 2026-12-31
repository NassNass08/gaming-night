export type Motif = "enveloppes" | "partage" | "regle" | "minuit" | "poste" | "loup" | "anonymes";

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
  loup: "var(--color-nuit-haute)",
  anonymes: "var(--color-trait-nuit)",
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
    // Une lettre qui sort de l'enveloppe, signée d'un point d'interrogation.
    case "anonymes":
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 50 40 26 72 50V86H8Z" fill="var(--color-papier-ombre)" stroke="var(--color-encre)" strokeWidth="3" />
          <path d="M18 10H62V74H18Z" fill="var(--color-papier)" stroke="var(--color-encre)" strokeWidth="3" />
          <path d="M31 28Q32 19 40 19 49 19 49 27 49 33 40 37V43M40 53h.1" fill="none" stroke="var(--color-cire)" strokeWidth="6.5" />
          <path d="M8 52 40 72 72 52V86H8Z" fill="var(--color-papier)" stroke="var(--color-encre)" strokeWidth="3" />
        </g>
      );
    // Un loup de face, dans la lune.
    case "loup":
      return (
        <g>
          <circle cx="40" cy="48" r="33" fill="#eadfbf" />
          <path d="M14 92Q14 78 26 72L22 54 17 47 23 40 20 12 33 27Q40 24 47 27L60 12 57 40 63 47 58 54 54 72Q66 78 66 92Z" fill="var(--color-nuit-0)" />
          <path d="M25 47 35 52 27 54ZM55 47 45 52 53 54ZM36 64H44L40 69Z" fill="#eadfbf" />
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
