import type { Metadata } from "next";
import { SiteHeader } from "@/shared/components/site-header/site-header";
import { RankingAdminTable } from "@/features/ranking-admin";
import styles from "./ranking-admin-page.module.css";

export const metadata: Metadata = {
  title: "Administrar ranking | Medioevofest",
  description: "Administra la tabla de posiciones de Medioevofest.",
};

export default function RankingAdminPage() {
  return (
    <main className={styles.page}>
      <SiteHeader />

      <RankingAdminTable />
    </main>
  );
}
