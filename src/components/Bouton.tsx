import type { ReactNode } from "react";

type Props = { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean };
const PILULE = "touche w-full rounded-full px-[1em] py-[0.4em] leading-[1.15]";

/** L'action de l'écran : le seul bouton de cire, et jamais à côté d'un sceau. */
export const Bouton = ({ type = "button", ...reste }: Props) => <button type={type} className={`${PILULE} bouton-cire min-h-[60px] text-[19px] font-bold`} {...reste} />;

/** Même poids, sans l'engagement : papier clair. */
export const Clair = ({ type = "button", ...reste }: Props) => <button type={type} className={`${PILULE} bouton-clair min-h-[60px] text-[19px] font-bold disabled:opacity-55`} {...reste} />;

/** Bouton discret : une pilule de verre. */
export const Second = ({ type = "button", ...reste }: Props) => <button type={type} className={`${PILULE} verre-doux min-h-[56px] font-semibold disabled:text-brume disabled:opacity-60`} {...reste} />;

/** Rond de verre de 44 px, dans une cible de 56. */
export const Rond = ({ label, onClick, children, className = "" }: { label: string; onClick: () => void; children: ReactNode; className?: string }) => (
  <button type="button" onClick={onClick} aria-label={label} className={`group touche grid h-[56px] w-[56px] place-items-center rounded-full focus-visible:outline-none ${className}`}>
    <span className="verre-doux grid h-[44px] w-[44px] place-items-center rounded-full outline-or group-focus-visible:outline-3">{children}</span>
  </button>
);
