import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Caveat, Instrument_Serif } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });
const hand = Caveat({ variable: "--font-hand", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: "italic" });

const title = "GAMEDISC™ — 3D video game archive", description = "Explore decades of video games in 3D CD cases. Data from lanzamientosdevideojuegos.es.";
// la imagen para compartir es app/opengraph-image.jpg; Next la añade sola
export const metadata: Metadata = {
  title, description,
  openGraph: { title, description, siteName: "GAMEDISC™", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} ${hand.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
