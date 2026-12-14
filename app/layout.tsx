import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
});

const description = "Small-space help for families. A few questions, a few photos.";

export const metadata: Metadata = {
  metadataBase: new URL("https://intake.slowlyorganizing.com"),
  title: "Tell me about your space · slowly organizing",
  description,
  openGraph: {
    title: "Tell me about your space",
    description,
    siteName: "slowly organizing",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body className="bg-oat font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
