// Hasard à graine et tirage des paires. Même graine, même résultat.

export function hasard(graine: string): () => number {
  let h = 1779033703 ^ graine.length;
  for (let i = 0; i < graine.length; i++) {
    h = Math.imul(h ^ graine.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function melanger<T>(liste: readonly T[], alea: () => number): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

export type Paires = { paires: [number, number][]; parieur: number | null };

/** Paires sans revanche ; à moins de 8 joueurs, on tolère le moins de revanches possible. */
function sansRevanche(joueurs: number[], vus: Set<string>, tolerance: number): [number, number][] | null {
  if (!joueurs.length) return [];
  const [a, ...reste] = joueurs;
  // Les adversaires nouveaux d'abord, les revanches ensuite.
  for (const revanche of [0, 1]) {
    if (revanche > tolerance) break;
    for (const b of reste) {
      if (Number(vus.has(cle(a, b))) !== revanche) continue;
      const suite = sansRevanche(reste.filter((j) => j !== b), vus, tolerance - revanche);
      if (suite) return [[a, b], ...suite];
    }
  }
  return null;
}

const cle = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Manches 1 à 4. Le parieur est tiré parmi ceux qui l'ont le moins été. */
export function tirerPaires(joueurs: number[], passees: Paires[], alea: () => number): Paires {
  const vus = new Set(passees.flatMap((m) => m.paires.map(([a, b]) => cle(a, b))));
  const dejaParieur = (j: number) => passees.filter((m) => m.parieur === j).length;
  const melange = melanger(joueurs, alea);
  const candidats = joueurs.length % 2 ? [...melange].sort((a, b) => dejaParieur(a) - dejaParieur(b)) : [null];
  const minimum = candidats[0] === null ? 0 : dejaParieur(candidats[0]);
  for (let tolerance = 0; ; tolerance++)
    for (const parieur of candidats) {
      if (parieur !== null && dejaParieur(parieur) > minimum) break;
      const paires = sansRevanche(melange.filter((j) => j !== parieur), vus, tolerance);
      if (paires) return { paires, parieur };
    }
}

/** Finale : 1er contre 2e, 3e contre 4e… Le parieur est le moins bien classé de ceux qui l'ont le moins été. */
export function tirerFinale(classement: number[], passees: Paires[]): Paires {
  let parieur: number | null = null;
  if (classement.length % 2) {
    const fois = (j: number) => passees.filter((m) => m.parieur === j).length;
    const minimum = Math.min(...classement.map(fois));
    parieur = classement.findLast((j) => fois(j) === minimum)!;
  }
  const restants = classement.filter((j) => j !== parieur);
  return { paires: restants.flatMap((j, i) => (i % 2 ? [] : [[j, restants[i + 1]] as [number, number]])), parieur };
}
