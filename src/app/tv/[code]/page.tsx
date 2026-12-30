import { Suspense } from "react";
import { EcranTv } from "@/jeu/Application";

async function Tv({ params }: { params: Promise<{ code: string }> }) {
  return <EcranTv code={(await params).code.toUpperCase()} />;
}

export default function Page({ params }: PageProps<"/tv/[code]">) {
  return <Suspense><Tv params={params} /></Suspense>;
}
