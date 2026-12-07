import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Kodchi — AI bilan ilova yaratish tekin",
  description: "G‘oyangizni yozing. Kodchi sizga kod yozishda, xatolarni tuzatishda va ilovangizni yaratishda yordam beradi.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="uz"><body>{children}</body></html>;
}