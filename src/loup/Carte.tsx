"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { estLoup, PERSONNAGES, type Personnage } from "@/lib/loup";

/** Les dégradés de tous les dessins, posés une seule fois par page. */
export const Encres = () => (
  <svg width="0" height="0" className="absolute" aria-hidden>
    <defs>
      <radialGradient id="c-lunb" cx=".38" cy=".3"><stop stopColor="#FFE9C0"/><stop offset="1" stopColor="#C98A55"/></radialGradient>
      <radialGradient id="c-lun" cx=".38" cy=".34"><stop stopColor="#FFFBEA"/><stop offset=".7" stopColor="#EADFBF"/><stop offset="1" stopColor="#C3B48C"/></radialGradient>
      <linearGradient id="c-pel" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#5B6A96"/><stop offset=".5" stopColor="#2B3763"/><stop offset="1" stopColor="#0E1532"/></linearGradient>
      <linearGradient id="c-mus" x1=".2" y1="0" x2=".8" y2="1"><stop stopColor="#D5DCF0"/><stop offset="1" stopColor="#7F8DB8"/></linearGradient>
      <radialGradient id="c-oeil"><stop stopColor="#FFF1B0"/><stop offset="1" stopColor="#FFAE2B"/></radialGradient>
      <linearGradient id="c-orc" x1=".1" y1="0" x2=".7" y2="1"><stop stopColor="#FFEBB0"/><stop offset=".45" stopColor="#EDAE45"/><stop offset="1" stopColor="#9A5B10"/></linearGradient>
      <radialGradient id="c-bul" cx=".36" cy=".3"><stop stopColor="#A9C6FF"/><stop offset=".5" stopColor="#3F6BD8"/><stop offset="1" stopColor="#132A74"/></radialGradient>
      <radialGradient id="c-ver" cx=".4" cy=".35"><stop offset=".72" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#CFE0FF" stopOpacity=".55"/></radialGradient>
      <radialGradient id="c-iri"><stop stopColor="#7FE0D6"/><stop offset="1" stopColor="#1B6E86"/></radialGradient>
      <linearGradient id="c-cha" x1=".1" y1="0" x2=".8" y2="1"><stop stopColor="#4F6CB8"/><stop offset=".55" stopColor="#26397A"/><stop offset="1" stopColor="#0F1A42"/></linearGradient>
      <linearGradient id="c-rub" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#EE5A4C"/><stop offset="1" stopColor="#9E1E1C"/></linearGradient>
      <radialGradient id="c-lue"><stop stopColor="#FFC666" stopOpacity=".55"/><stop offset="1" stopColor="#FFC666" stopOpacity="0"/></radialGradient>
      <linearGradient id="c-met" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#B4C3E8"/><stop offset="1" stopColor="#3A4A7C"/></linearGradient>
      <linearGradient id="c-ver2" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFE1A0" stopOpacity=".55"/><stop offset="1" stopColor="#E08A2A" stopOpacity=".45"/></linearGradient>
      <linearGradient id="c-fla" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFD45E"/><stop offset="1" stopColor="#F0672A"/></linearGradient>
      <linearGradient id="c-pap" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#B9C6E6"/></linearGradient>
      <linearGradient id="c-coe" x1=".1" y1="0" x2=".7" y2="1"><stop stopColor="#FF7A68"/><stop offset="1" stopColor="#B01E27"/></linearGradient>
      <linearGradient id="c-aci" x1=".1" y1="0" x2=".8" y2="1"><stop stopColor="#8EACFF"/><stop offset="1" stopColor="#27428F"/></linearGradient>
      <linearGradient id="c-boi" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#A8683A"/><stop offset="1" stopColor="#4B2712"/></linearGradient>
      <radialGradient id="c-lh2"><stop stopColor="#C8D4FF" stopOpacity=".36"/><stop offset="1" stopColor="#C8D4FF" stopOpacity="0"/></radialGradient>
      <linearGradient id="c-noir" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#3A3F58"/><stop offset=".5" stopColor="#171A2C"/><stop offset="1" stopColor="#05060E"/></linearGradient>
      <linearGradient id="c-gris" x1=".2" y1="0" x2=".8" y2="1"><stop stopColor="#8A91AC"/><stop offset="1" stopColor="#3C4260"/></linearGradient>
      <radialGradient id="c-braise"><stop stopColor="#FFC9A0"/><stop offset="1" stopColor="#F0402E"/></radialGradient>
    </defs>
  </svg>
);

const DESSINS: Record<Personnage, ReactNode> = {
  loup: <><circle cx="100" cy="96" r="78" fill="url(#c-lunb)" opacity=".95"/><path d="M40 18 Q62 34 80 62 Q100 56 120 62 Q138 34 160 18 Q170 66 158 98 L166 118 L150 124 L146 146 L130 148 Q116 176 100 184 Q84 176 70 148 L54 146 L50 124 L34 118 L42 98 Q30 66 40 18Z" fill="url(#c-pel)"/><path d="M40 18 Q62 34 80 62 Q90 58 100 58 V184 Q84 176 70 148 L54 146 L50 124 L34 118 L42 98 Q30 66 40 18Z" fill="#fff" opacity=".09"/><path d="M50 40 Q64 54 73 70 Q60 78 55 92 Q48 68 50 40Z" fill="#7E1A22"/><path d="M150 40 Q136 54 127 70 Q140 78 145 92 Q152 68 150 40Z" fill="#5E1219"/><path d="M100 92 Q112 116 125 136 Q116 168 100 176 Q84 168 75 136 Q88 116 100 92Z" fill="url(#c-mus)"/><path d="M86 143 Q100 134 114 143 Q112 158 100 162 Q88 158 86 143Z" fill="#0A0F22"/><ellipse cx="95" cy="144" rx="5" ry="2.4" fill="#fff" opacity=".4"/><path d="M58 98 Q74 90 90 108 Q72 116 58 98Z" fill="url(#c-oeil)"/><path d="M142 98 Q126 90 110 108 Q128 116 142 98Z" fill="url(#c-oeil)"/><ellipse cx="76" cy="102" rx="2.6" ry="7" fill="#1A0D05"/><ellipse cx="124" cy="102" rx="2.6" ry="7" fill="#1A0D05"/></>,
  villageois: <><ellipse cx="100" cy="184" rx="50" ry="8" fill="#000" opacity=".35"/><circle cx="100" cy="112" r="86" fill="url(#c-lue)"/><path d="M74 46 Q100 -4 126 46" stroke="#8DA0CC" strokeWidth="7" fill="none" strokeLinecap="round"/><path d="M62 68 L82 42 H118 L138 68Z" fill="url(#c-met)"/><rect x="66" y="68" width="68" height="92" rx="10" fill="url(#c-ver2)"/><path d="M100 88 Q122 116 114 134 Q109 148 100 148 Q91 148 86 134 Q80 116 100 88Z" fill="url(#c-fla)"/><path d="M100 116 Q109 128 106 137 Q104 143 100 143 Q96 143 94 137 Q92 128 100 116Z" fill="#FFF7DC"/><path d="M67 70 V160 M133 70 V160" stroke="url(#c-met)" strokeWidth="7"/><rect x="56" y="156" width="88" height="22" rx="9" fill="url(#c-met)"/><path d="M78 78 V132" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5"/></>,
  voyante: <><ellipse cx="100" cy="180" rx="62" ry="9" fill="#000" opacity=".35"/><path d="M58 156 Q100 178 142 156 L152 180 Q100 194 48 180Z" fill="url(#c-orc)"/><path d="M58 156 Q100 178 142 156 L144 163 Q100 184 56 163Z" fill="#fff" opacity=".35"/><circle cx="100" cy="92" r="72" fill="url(#c-bul)"/><path d="M52 94 Q100 48 148 94 Q100 140 52 94Z" fill="#EAF1FF"/><circle cx="100" cy="94" r="22" fill="url(#c-iri)"/><circle cx="100" cy="94" r="9.5" fill="#081030"/><circle cx="92" cy="86" r="5" fill="#fff"/><circle cx="100" cy="92" r="72" fill="url(#c-ver)"/><path d="M48 66 Q58 38 86 29" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".75"/></>,
  sorciere: <><ellipse cx="100" cy="166" rx="86" ry="15" fill="#000" opacity=".35"/><path d="M12 146 Q100 118 188 146 Q176 172 100 172 Q24 172 12 146Z" fill="url(#c-cha)"/><path d="M52 142 Q66 96 78 52 Q86 24 112 18 Q136 14 150 36 Q132 32 124 46 Q136 96 148 142 Q100 160 52 142Z" fill="url(#c-cha)"/><path d="M52 142 Q66 96 78 52 Q86 24 112 18 Q94 34 92 60 Q84 108 82 151 Q64 148 52 142Z" fill="#fff" opacity=".12"/><path d="M57 124 Q100 142 143 124 L148 142 Q100 160 52 142Z" fill="url(#c-rub)"/><rect x="87" y="129" width="27" height="24" rx="5" fill="none" stroke="#FFD27C" strokeWidth="5.5"/></>,
  chasseur: <><ellipse cx="100" cy="182" rx="60" ry="8" fill="#000" opacity=".3"/><circle cx="84" cy="112" r="46" fill="none" stroke="url(#c-orc)" strokeWidth="17"/><circle cx="84" cy="112" r="50" fill="none" stroke="#FFF0C4" strokeWidth="3" opacity=".6" strokeDasharray="86 240" strokeDashoffset="-160"/><path d="M84 66 Q126 60 144 32 L184 74 Q152 92 106 74Z" fill="url(#c-orc)"/><path d="M144 32 Q170 38 184 74 Q160 70 144 32Z" fill="#6B3E08"/><path d="M144 32 Q170 38 184 74" stroke="#FFE7AE" strokeWidth="5" fill="none"/><path d="M84 66 Q50 62 24 34" stroke="url(#c-orc)" strokeWidth="10" strokeLinecap="round" fill="none"/><circle cx="22" cy="32" r="9" fill="#FFE1A0"/><path d="M62 154 Q52 178 66 190 M76 159 Q74 180 86 188" stroke="url(#c-rub)" strokeWidth="8" strokeLinecap="round" fill="none"/></>,
  cupidon: <><path d="M46 158 Q18 70 142 34" stroke="url(#c-orc)" strokeWidth="13" strokeLinecap="round" fill="none"/><path d="M46 158 L142 34" stroke="#D9E3FF" strokeWidth="2.5" opacity="0"/><path d="M46 158 Q120 136 142 34" stroke="#DCE6FF" strokeWidth="3" fill="none"/><path d="M118 122 L58 62" stroke="#C99055" strokeWidth="7" strokeLinecap="round"/><path d="M112 128 L140 158 L156 156 L146 134 L160 130 L134 106Z" fill="url(#c-pap)"/><g transform="rotate(-45 50 54)"><path d="M50 84 Q14 58 18 38 Q22 22 38 24 Q47 26 50 36 Q53 26 62 24 Q78 22 82 38 Q86 58 50 84Z" fill="url(#c-coe)"/><path d="M27 42 Q28 32 37 32" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" fill="none" opacity=".75"/></g></>,
  salvateur: <><ellipse cx="100" cy="188" rx="52" ry="7" fill="#000" opacity=".3"/><path d="M100 14 L170 38 V94 Q170 154 100 186 Q30 154 30 94 V38Z" fill="url(#c-orc)"/><path d="M100 28 L157 48 V94 Q157 144 100 171 Q43 144 43 94 V48Z" fill="url(#c-aci)"/><path d="M100 28 L157 48 V94 Q157 144 100 171Z" fill="#07103A" opacity=".28"/><circle cx="100" cy="84" r="17" fill="none" stroke="#FFE2A0" strokeWidth="10"/><path d="M100 101 V146 M100 124 H116 M100 140 H112" stroke="#FFE2A0" strokeWidth="10" strokeLinecap="round"/></>,
  "petite-fille": <><path d="M42 188 V74 Q42 18 100 18 Q158 18 158 74 V188Z" fill="url(#c-boi)"/><path d="M72 30 V188 M100 20 V188 M128 30 V188" stroke="#2B1609" strokeWidth="3" opacity=".55"/><path d="M42 188 V74 Q42 18 100 18" stroke="#E0A468" strokeWidth="4" fill="none" opacity=".6"/><path d="M100 66 A30 30 0 0 1 116 121 L126 160 H74 L84 121 A30 30 0 0 1 100 66Z" fill="#050817" stroke="#E7BC7A" strokeWidth="6"/><path d="M76 97 Q100 78 124 97 Q100 116 76 97Z" fill="#F4F8FF"/><circle cx="103" cy="97" r="9.5" fill="url(#c-iri)"/><circle cx="103" cy="97" r="4.2" fill="#081030"/><circle cx="99.500" cy="93.500" r="2.300" fill="#fff"/></>,
  "loup-noir": <><circle cx="100" cy="96" r="78" fill="url(#c-lun)" opacity=".95"/><path d="M40 18 Q62 34 80 62 Q100 56 120 62 Q138 34 160 18 Q170 66 158 98 L166 118 L150 124 L146 146 L130 148 Q116 176 100 184 Q84 176 70 148 L54 146 L50 124 L34 118 L42 98 Q30 66 40 18Z" fill="url(#c-noir)"/><path d="M40 18 Q62 34 80 62 Q90 58 100 58 V184 Q84 176 70 148 L54 146 L50 124 L34 118 L42 98 Q30 66 40 18Z" fill="#fff" opacity=".09"/><path d="M50 40 Q64 54 73 70 Q60 78 55 92 Q48 68 50 40Z" fill="#7E1A22"/><path d="M150 40 Q136 54 127 70 Q140 78 145 92 Q152 68 150 40Z" fill="#5E1219"/><path d="M100 92 Q112 116 125 136 Q116 168 100 176 Q84 168 75 136 Q88 116 100 92Z" fill="url(#c-gris)"/><path d="M86 143 Q100 134 114 143 Q112 158 100 162 Q88 158 86 143Z" fill="#0A0F22"/><ellipse cx="95" cy="144" rx="5" ry="2.4" fill="#fff" opacity=".4"/><path d="M58 98 Q74 90 90 108 Q72 116 58 98Z" fill="url(#c-braise)"/><path d="M142 98 Q126 90 110 108 Q128 116 142 98Z" fill="url(#c-braise)"/><ellipse cx="76" cy="102" rx="2.6" ry="7" fill="#1A0D05"/><ellipse cx="124" cy="102" rx="2.6" ry="7" fill="#1A0D05"/></>,
  idiot: <><ellipse cx="100" cy="180" rx="62" ry="9" fill="#000" opacity=".35"/><path d="M56 128 Q22 112 20 70 Q24 44 50 40 Q74 40 84 74 L74 134Z" fill="url(#c-rub)"/><path d="M144 128 Q178 112 180 70 Q176 44 150 40 Q126 40 116 74 L126 134Z" fill="url(#c-cha)"/><path d="M62 132 Q66 62 100 22 Q134 62 138 132Z" fill="url(#c-orc)"/><path d="M62 132 Q66 62 100 22 V132Z" fill="#fff" opacity=".16"/><path d="M50 126 Q100 148 150 126 L154 150 Q100 174 46 150Z" fill="url(#c-rub)"/><path d="M50 126 Q100 148 150 126 L151 133 Q100 155 49 133Z" fill="#fff" opacity=".25"/><circle cx="20" cy="76" r="12" fill="url(#c-orc)"/><circle cx="180" cy="76" r="12" fill="url(#c-orc)"/><circle cx="100" cy="22" r="12" fill="url(#c-orc)"/><path d="M14 78 H26 M174 78 H186 M94 24 H106" stroke="#5B3400" strokeWidth="3" strokeLinecap="round"/><circle cx="78" cy="151" r="5" fill="#FFE2A0"/><circle cx="100" cy="155" r="5" fill="#FFE2A0"/><circle cx="122" cy="151" r="5" fill="#FFE2A0"/></>,
};

export const Portrait = ({ qui, className = "" }: { qui: Personnage; className?: string }) => <svg viewBox="0 0 200 200" className={className} aria-hidden>{DESSINS[qui]}</svg>;

/** Le dos, le même pour tous : la lune prise dans des branches. */
const Dos = () => (
  <svg viewBox="0 0 250 350" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
    <circle cx="125" cy="150" r="120" fill="url(#c-lh2)" />
    <circle cx="125" cy="150" r="58" fill="url(#c-lun)" />
    <circle cx="108" cy="138" r="10" fill="#C9BB94" opacity=".5" />
    <circle cx="142" cy="166" r="14" fill="#C9BB94" opacity=".4" />
    <g stroke="#060B1D" fill="none" strokeLinecap="round"><path d="M-10 330 Q50 290 66 214 Q76 160 58 92" strokeWidth="13"/><path d="M66 214 Q104 184 118 128" strokeWidth="7"/><path d="M71 176 Q40 160 22 120" strokeWidth="6"/><path d="M104 172 Q136 166 156 140" strokeWidth="4"/><path d="M260 350 Q206 310 196 240 Q188 186 212 116" strokeWidth="12"/><path d="M196 240 Q162 214 150 176" strokeWidth="6"/><path d="M198 196 Q226 180 238 150" strokeWidth="5"/></g>
  </svg>
);

/**
 * Format 5:7. `visible` : la face. Un secret garde toujours le même fond bleu, pour que rien ne se devine de loin ;
 * `publique` : la carte est révélée à tous, et celle d'un loup vire au rouge.
 */
export function Carte({ qui, visible, publique = false, className = "" }: { qui: Personnage; visible: boolean; publique?: boolean; className?: string }) {
  const p = PERSONNAGES[qui];
  return (
    <div className={`carte [container-type:inline-size] ${className}`} data-visible={visible}>
      <div className="carte-corps">
        <div className="carte-face carte-dos overflow-hidden rounded-[12cqw]"><Dos /></div>
        <div className={`carte-face carte-recto flex flex-col items-center overflow-hidden rounded-[12cqw] px-[7cqw] pt-[6cqw] text-center ${publique && estLoup(qui) ? "carte-loup" : ""}`} aria-hidden={!visible}>
          <Portrait qui={qui} className="w-[72cqw] shrink-0" />
          <p className="titre mt-[3cqw] whitespace-nowrap text-[12.4cqw]">{p.nom}</p>
          <p className="mt-[3cqw] text-balance text-[7cqw] leading-[1.24] opacity-85">{p.texte}</p>
        </div>
      </div>
    </div>
  );
}

/** Garder le doigt appuyé retourne la carte ; relâcher, ou perdre la fenêtre, la referme. */
export function useAppui() {
  const [tenu, setTenu] = useState(false);
  const doigt = useRef<number | null>(null);
  useEffect(() => {
    const fermer = () => setTenu(false);
    window.addEventListener("blur", fermer);
    document.addEventListener("visibilitychange", fermer);
    return () => {
      window.removeEventListener("blur", fermer);
      document.removeEventListener("visibilitychange", fermer);
    };
  }, []);
  const lacher = () => {
    doigt.current = null;
    setTenu(false);
  };
  const touche = (e: React.KeyboardEvent) => e.key === " " || e.key === "Enter";
  return {
    tenu,
    gestes: {
      type: "button" as const,
      "aria-expanded": tenu,
      "aria-description": "Garde appuyé pour lire, relâche pour refermer",
      style: { touchAction: "none" as const },
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onPointerDown: (e: React.PointerEvent) => {
        if (doigt.current !== null || e.button !== 0) return;
        doigt.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setTenu(true);
      },
      onPointerUp: lacher,
      onPointerCancel: lacher,
      onBlur: lacher,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (!touche(e)) return;
        e.preventDefault();
        setTenu(true);
      },
      onKeyUp: (e: React.KeyboardEvent) => {
        if (!touche(e)) return;
        e.preventDefault();
        lacher();
      },
      // Lecteur d'écran : un clic sans pointeur ouvre, un autre referme.
      onClick: (e: React.MouseEvent) => {
        if (e.detail === 0) setTenu((t) => !t);
      },
    },
  };
}
