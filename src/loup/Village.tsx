"use client";

import type { CSSProperties } from "react";

const ETOILES = [[310, 100, 1.8, 0.5], [94, 186, 2.6, 0.9], [982, 134, 2, 0.6], [229, 101, 1.5, 1], [1063, 304, 2.4, 0.5], [404, 252, 2.3, 0.9], [1128, 95, 2.1, 0.8], [653, 122, 1.9, 0.5], [1197, 321, 2, 0.6], [1164, 236, 2.5, 0.9], [656, 190, 2.1, 0.7], [215, 158, 2.4, 0.4], [69, 252, 1.6, 0.7], [608, 169, 2.7, 0.5], [534, 129, 2.1, 0.6], [462, 287, 1.7, 0.7], [1158, 99, 1.3, 0.5], [235, 203, 1.3, 0.8], [33, 154, 2.6, 0.9], [383, 126, 1.9, 0.5]];
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Le décor du jeu : deux collines, un village, une fenêtre allumée par vivant.
 * `lune` de 0 (la nuit tombe) à 1 (elle finit). `jour` lance l'aube : même colline, autre lumière.
 * `sommet` : hauteur de la colline du fond. `astre` : rayon de la lune.
 */
export function Village({ largeur, hauteur, sommet, astre, vivants, lune = 0.8, jour = false }: { largeur: number; hauteur: number; sommet: number; astre: number; vivants: boolean[]; lune?: number; jour?: boolean }) {
  const pas = largeur / (vivants.length + 0.4);
  const u = pas * 0.76;
  // Les collines gardent leur pente, quel que soit le nombre de maisons.
  const k = largeur * 0.0567;
  const loin = `M0 ${r1(sommet + k * 0.88)}Q${r1(largeur / 4)} ${r1(sommet - k * 1.41)} ${r1(largeur / 2)} ${r1(sommet)}T${largeur} ${r1(sommet - k * 0.7)}V${hauteur}H0Z`;
  const pres = `M0 ${r1(sommet + k * 2.47)}Q${r1(largeur * 0.28)} ${r1(sommet + k * 0.88)} ${r1(largeur * 0.55)} ${r1(sommet + k * 1.68)}T${largeur} ${r1(sommet + k * 1.24)}V${hauteur}H0Z`;
  const maisons = vivants.map((vit, i) => ({ vit, x: r1(pas * (i + 0.7)), y: r1(sommet - k * 0.31 * Math.cos((2 * Math.PI * (i - 1.4)) / 7.2)) }));
  const village = (mur: string, toit: string, vitre: string, eteinte: string, lueur: boolean) => maisons.map(({ vit, x, y }, i) => (
    <g key={i} transform={`translate(${x} ${y})`}>
      {lueur && <circle className="v-fenetre" data-allumee={vit} r={u} cy={u * 0.38} fill="url(#v-halo)" opacity="0.5" />}
      <path d={`M${-u * 0.62} ${u * 0.04}L0 ${-u * 0.62}L${u * 0.62} ${u * 0.04}Z`} fill={toit} />
      <rect x={-u / 2} width={u} height={k * 3} fill={mur} />
      <rect x={-u * 0.17} y={u * 0.24} width={u * 0.34} height={u * 0.42} rx={u * 0.07} fill={eteinte} />
      <rect className="v-fenetre" data-allumee={vit} x={-u * 0.17} y={u * 0.24} width={u * 0.34} height={u * 0.42} rx={u * 0.07} fill={vitre} />
    </g>
  ));
  const toile = { viewBox: `0 0 ${largeur} ${hauteur}`, preserveAspectRatio: "xMidYMid slice", className: "absolute inset-0 h-full w-full" };
  const lx = largeur * (0.16 + 0.74 * lune);
  const ly = sommet * (0.72 - 0.36 * Math.sin(Math.PI * lune));
  return (
    <div className="village-decor absolute inset-0 overflow-hidden" data-jour={jour} aria-hidden>
      <svg {...toile}>
        <defs>
          <linearGradient id="v-nuit" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#050816" /><stop offset=".5" stopColor="#101D44" /><stop offset="1" stopColor="#050816" /></linearGradient>
          <linearGradient id="v-n1" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1C2C5A" /><stop offset="1" stopColor="#0A1230" /></linearGradient>
          <linearGradient id="v-n2" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#0E1838" /><stop offset="1" stopColor="#040714" /></linearGradient>
          <radialGradient id="v-halo"><stop stopColor="#FFC268" stopOpacity=".75" /><stop offset="1" stopColor="#FFC268" stopOpacity="0" /></radialGradient>
          <radialGradient id="v-clair"><stop stopColor="#C8D4FF" stopOpacity=".36" /><stop offset="1" stopColor="#C8D4FF" stopOpacity="0" /></radialGradient>
          <radialGradient id="v-lune" cx=".38" cy=".34"><stop stopColor="#FFFBEA" /><stop offset=".7" stopColor="#EADFBF" /><stop offset="1" stopColor="#C3B48C" /></radialGradient>
          <linearGradient id="v-ciel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#6E9BC8" /><stop offset=".28" stopColor="#F3C79B" /><stop offset=".5" stopColor="#F0A66C" /></linearGradient>
          <radialGradient id="v-soleil"><stop stopColor="#FFF3CF" /><stop offset="1" stopColor="#FFE0A0" stopOpacity="0" /></radialGradient>
          <linearGradient id="v-j1" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#A8615A" /><stop offset="1" stopColor="#6B3A4A" /></linearGradient>
          <linearGradient id="v-j2" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FBE6CB" /><stop offset="1" stopColor="#EBC7A4" /></linearGradient>
        </defs>
        <rect width={largeur} height={hauteur} fill="url(#v-nuit)" />
        <g fill="#DCE5FF">{ETOILES.map(([x, y, r, o]) => <circle key={x} cx={r1((x / 1280) * largeur)} cy={r1((y / 400) * sommet)} r={r1(Math.max(1, (r / 1280) * largeur))} opacity={o} />)}</g>
        <g className="v-course" style={{ transform: `translate(${r1(lx)}px, ${r1(ly)}px)` }}>
          <circle r={astre * 4.2} fill="url(#v-clair)" />
          <circle r={astre} fill="url(#v-lune)" />
          <circle cx={-astre * 0.25} cy={-astre * 0.2} r={astre * 0.18} fill="#C9BB94" opacity=".5" />
          <circle cx={astre * 0.28} cy={astre * 0.3} r={astre * 0.25} fill="#C9BB94" opacity=".38" />
        </g>
        <path d={loin} fill="url(#v-n1)" />
        {village("#0C1536", "#080E27", "#FFD287", "#060B1E", true)}
        <path d={pres} fill="url(#v-n2)" />
      </svg>
      <svg {...toile} className={`${toile.className} v-jour`}>
        <rect width={largeur} height={hauteur} fill="url(#v-ciel)" />
        <g className="v-soleil" style={{ "--chute": `${r1(astre * 2.4)}px` } as CSSProperties}>
          <circle cx={largeur * 0.72} cy={sommet} r={largeur * 0.34} fill="url(#v-soleil)" />
          <circle cx={largeur * 0.72} cy={sommet - k * 0.4} r={astre * 1.16} fill="#FFF2CC" />
        </g>
        <path d={loin} fill="url(#v-j1)" />
        {village("#4B2A3F", "#35203A", "#FFE9B8", "#33203A", false)}
        <path d={pres} fill="url(#v-j2)" />
      </svg>
    </div>
  );
}
