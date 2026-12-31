export type Ton = "calme" | "revelation" | "minuit" | "lune";

/**
 * Le fond de nuit, monté une seule fois à la racine : il dérive sans jamais redémarrer d'un écran à l'autre.
 * Les tons sont des calques qui se fondent ; la nuit du Loup-Garou fige tout.
 */
export const Ciel = ({ ton = "calme" }: { ton?: Ton }) => (
  <div className="ciel" data-ton={ton} aria-hidden>
    <div className="ciel-derive" />
    <div className="ciel-eclat" />
    <div className="ciel-or" />
  </div>
);

/** Le ton suit la phase : les lueurs montent pour une révélation, virent à l'or à minuit. */
export const tonDe = (phase?: string): Ton => (!phase ? "calme" : phase.startsWith("lg-") ? "lune" : phase === "minuit-decompte" || phase === "minuit-voeux" ? "minuit" : phase.endsWith("-revel") ? "revelation" : "calme");
