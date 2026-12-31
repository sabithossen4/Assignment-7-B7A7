import "@fontsource-variable/manrope";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/source-serif-4/latin-400-italic.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import type { Metadata } from "next";
export const metadata: Metadata = {
  metadataBase: new URL("https://campus-0729.vercel.app"),
  title: {
    default: "Alder University | Campus portal",
    template: "%s · Alder University",
  },
  description:
    "Course registration, teaching and student services at Alder University.",
  openGraph: {
    title: "Alder University",
    description: "One campus portal for learning, teaching and registration.",
    type: "website",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
