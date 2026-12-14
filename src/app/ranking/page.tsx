import type { Metadata } from "next";
import { SiteHeader } from "@/shared/components/site-header/site-header";
import { RankingTable } from "@/features/ranking";
import styles from "./ranking-page.module.css";

export const metadata: Metadata = {
  title: "Ranking | Medioevofest",
  description: "Consulta la tabla de posiciones de Medioevofest.",
};

export default function RankingPage() {
  return (
    <main className={styles.page}>
      <SiteHeader />

      <RankingTable />
    </main>
  );
}
