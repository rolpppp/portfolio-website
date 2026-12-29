import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

const title = "Rolf Genree Garces, full-stack software engineer";
const description =
  "Full-stack software engineer in Leyte, Philippines, working in backend systems and applied AI. Experience, projects and undergraduate thesis.";

export const metadata: Metadata = {
  metadataBase: new URL("https://rolf-garces.tech"),
  title,
  description,
  openGraph: { type: "website", url: "/", siteName: "Rolf Genree Garces", title, description, images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Rolf Genree L. Garces over a misty mountain ridge at sunset" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
};
export const viewport: Viewport = { themeColor: "#0E1214", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
