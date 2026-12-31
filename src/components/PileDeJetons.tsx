import { Jeton } from "./Jeton";

const DECALAGES = [0, 0.045, -0.035, 0.025, -0.02, 0.04];

/** La cagnotte : la pile grossit avec sa valeur. `taille` : diamètre d'un jeton, en em. */
export function PileDeJetons({ valeur, taille }: { valeur: number; taille: number }) {
  const n = Math.min(DECALAGES.length, Math.max(2, Math.round(valeur)));
  const pas = taille * 0.147;
  return (
    <span role="img" aria-label={`Cagnotte : ${valeur} points`} className="relative block" style={{ width: `${taille}em`, height: `${taille + pas * (n - 1)}em` }}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="absolute" style={{ bottom: `${pas * i}em`, left: `${DECALAGES[i] * taille}em` }}><Jeton taille={taille}>{i === n - 1 ? valeur : undefined}</Jeton></span>
      ))}
    </span>
  );
}
