import type { Metadata, Viewport } from "next";
import { Figtree, Gabarito } from "next/font/google";
import "./globals.css";

const titre = Gabarito({ variable: "--police-titre", subsets: ["latin", "latin-ext"] });
const texte = Figtree({ variable: "--police-texte", subsets: ["latin", "latin-ext"] });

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
  themeColor: "#0B1535",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no" className={`${titre.variable} ${texte.variable}`}>
      <body>{children}</body>
    </html>
  );
}
