import Link from "next/link";
import styles from "./site-header.module.css";

export function SiteHeader() {
  return (
    <header className={styles.navigation}>
      <Link className={styles.brand} href="/">Medioevofest</Link>
      <Link className={styles.backLink} href="/">Volver al inicio</Link>
    </header>
  );
}
