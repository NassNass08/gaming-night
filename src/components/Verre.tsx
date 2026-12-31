import type { ComponentProps } from "react";

/** Ce qui informe : classement, compteurs. Jamais posé sur un autre verre. */
export const Verre = ({ className = "", ...reste }: ComponentProps<"div">) => <div className={`verre rounded-panneau ${className}`} {...reste} />;

/** Une étiquette en pilule, dans l'en-tête. */
export const Pilule = ({ className = "", ...reste }: ComponentProps<"span">) => <span className={`verre-doux inline-flex h-[44px] min-w-0 items-center gap-[8px] rounded-full px-[17px] text-[16px] font-semibold ${className}`} {...reste} />;
