import type { ComponentProps } from "react";

/** Ce qui se lit ou se décide : lettre, carte, mission. */
export const Papier = ({ className = "", ...reste }: ComponentProps<"div">) => <div className={`papier rounded-carte ${className}`} {...reste} />;
