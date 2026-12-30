import { Suspense } from "react";
import { Application } from "@/jeu/Application";

async function Porte({ params }: { params: Promise<{ code: string }> }) {
  return <Application code={(await params).code.toUpperCase()} />;
}

/** L'adresse du QR code. */
export default function Page({ params }: PageProps<"/s/[code]">) {
  return <Suspense><Porte params={params} /></Suspense>;
}
