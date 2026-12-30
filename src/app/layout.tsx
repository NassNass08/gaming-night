import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Instrument_Sans } from "next/font/google";
import "./globals.css";

// Google a fusionné « Big Shoulders Display » dans cette famille : la coupe Display est l'axe opsz.
const titre = Big_Shoulders({ variable: "--police-titre", subsets: ["latin", "latin-ext"], axes: ["opsz"] });
const texte = Instrument_Sans({ variable: "--police-texte", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "La Poste de Minuit",
  description: "Un bureau de poste clandestin qui n'ouvre qu'une nuit par an.",
  // La traduction automatique du navigateur casserait les écrans d'un ami dont le téléphone n'est pas en français.
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0E1B3D",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no" className={`${titre.variable} ${texte.variable}`}>
      <body>{children}</body>
    </html>
  );
}
