import { usePartie, type Partie } from "@/lib/partie";

/** Une couleur par place à table, la même partout, TV comprise. */
const TEINTES = [
  ["#F08A5B", "#B2412E"], ["#6D8BE8", "#2F459E"], ["#E8B04C", "#A5661A"], ["#8FA3C9", "#455A86"], ["#E08097", "#94304E"], ["#96B25E", "#4B6A26"], ["#7CC6B4", "#246C66"], ["#D99A6A", "#7E4A24"],
  ["#62B7D6", "#1F6486"], ["#6D9BE8", "#28509E"], ["#E58A6D", "#963A2C"], ["#C7A860", "#77591F"], ["#6FC09A", "#276B4C"], ["#D9656B", "#86222F"], ["#B9BE5A", "#6A6D1C"], ["#A9B4C4", "#566073"],
];

/** `[...nom]` : un emoji compte pour une lettre, `nom[0]` le couperait en deux. */
export function initiales(nom: string) {
  const mots = nom.split(/[\s-]+/).filter(Boolean);
  return mots.length > 1 ? [...mots[0]][0].toUpperCase() + [...mots[1]][0].toUpperCase() : [...nom].slice(0, 2).join("");
}
/** Une lettre suffit ; deux quand deux personnes portent le même prénom. */
function lettre(p: Partie, j: number) {
  const nom = p.joueurs[j];
  const prenom = (n: string) => n.split(/\s/)[0].toLowerCase();
  return p.joueurs.some((n, i) => i !== j && prenom(n) === prenom(nom)) ? initiales(nom) : [...nom][0].toUpperCase();
}

/** Le joueur. `taille` en em, pour suivre l'écran où il paraît. */
export function Pastille({ j, taille, className = "" }: { j: number; taille: number; className?: string }) {
  const p = usePartie();
  if (p.joueurs[j] === undefined) return null;
  // Le siège ne change jamais, même quand quelqu'un quitte la table.
  return <Disque teinte={p.vrai?.vue.joueurs[j]?.siege ?? j} taille={taille} className={className}>{lettre(p, j)}</Disque>;
}

export function Disque({ teinte, taille, children, className = "" }: { teinte: number; taille: number; children: string; className?: string }) {
  const [a, b] = TEINTES[teinte % TEINTES.length];
  return (
    <span aria-hidden className={`pastille grid shrink-0 place-items-center rounded-full ${className}`} style={{ width: `${taille}em`, height: `${taille}em`, backgroundImage: `linear-gradient(160deg, ${a}, ${b})` }}>
      <span className="chiffres" style={{ fontSize: `${taille * (children.length > 1 ? 0.34 : 0.42)}em` }}>{children}</span>
    </span>
  );
}
