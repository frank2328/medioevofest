import type { Metadata } from "next";
import { Cinzel_Decorative } from "next/font/google";
import { FirebaseAnalytics } from "./firebase-analytics";
import "./globals.css";

const siteFont = Cinzel_Decorative({
  subsets: ["latin"],
  variable: "--font-cinzel-decorative",
  weight: ["400", "700", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Medioevofest",
  description: "Festival medieval en Cucuta, Colombia.",
  icons: {
    icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/medioevofest_favicon.ico`,
  },
};

type RootLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es" className={siteFont.variable}>
      <body>
        {children}
        <FirebaseAnalytics />
      </body>
    </html>
  );
}
