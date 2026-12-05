import { Inter, JetBrains_Mono } from "next/font/google";
import { Loader } from "./components/Loader";
import { Nav } from "./components/Nav";
import { Providers } from "./providers";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata = {
  title: "Omertà · Anonymous leniency for AI agent cartels",
  description: "Every AI cartel swears silence. Omertà pays whoever breaks it, and never names who did. On Bitcoin, through Tachi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <Loader />
          <Nav />
          {children}
        </Providers>
      </body>
    </html>
  );
}
