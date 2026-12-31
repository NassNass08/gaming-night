/** Un disque d'or : un gain révélé, ou la cagnotte de Partage ou Vol. Rien d'autre. */
export const Jeton = ({ children, taille, className = "" }: { children?: string | number; /** En em. */ taille: number; className?: string }) => (
  <span className={`jeton grid shrink-0 place-items-center rounded-full ${className}`} style={{ width: `${taille}em`, height: `${taille}em` }}>
    {children !== undefined && <span className="chiffres" style={{ fontSize: `${taille * 0.39}em` }}>{children}</span>}
  </span>
);
