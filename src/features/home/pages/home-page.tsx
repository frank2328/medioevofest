import Image from "next/image";
import styles from "./home-page.module.css";
import Link from "next/link";

export function HomePage() {
  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="festival-title">
        <div className={styles.content}>
          <div className={styles.houses} aria-hidden="true">
            {[
              { name: "kraken", position: styles.houseTopLeft },
              { name: "lobo", position: styles.houseTopRight },
              { name: "bosque", position: styles.houseBottomRight },
              { name: "leon", position: styles.houseBottomLeft },
            ].map(({ name, position }) => (
              <div key={name} className={`${styles.house} ${position}`}>
                <Image
                  src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/casa_${name}.png`}
                  alt=""
                  fill
                  sizes="208px"
                />
              </div>
            ))}
          </div>
          <p className={styles.eyebrow}>
            Medio Evo Fest<span className={styles.eyebrowSeparator}> · </span>
            <span className={styles.houseName}>Reyes del Norte</span>
          </p>
          <p className={styles.date}>Domingo · 20 de diciembre</p>
          <h1 id="festival-title" className={styles.title}>
            Un<br />encuentro<br /><span>épico.</span>
          </h1>
          <p className={styles.subtitle}>Anime, K-pop y videojuegos</p>
          <Link href="/batalla">Entrar a la batalla →</Link>
          <p className={styles.description}>Compite, demuestra tu talento y vive una experiencia diferente. Un festival para reunir tus pasiones y compartir la aventura.</p>
          <ul className={styles.activities} aria-label="Actividades del festival">
            <li>Concurso de K-pop</li><li>Torneo de videojuegos</li><li>Cosplay</li><li>Torneo de Beyblade</li><li>Karaoke</li><li>Trivia</li>
          </ul>
          <div className={styles.venue}><p>The 90s Pizza Bar</p><span>Calle 16 #0E–48 · Caobos</span></div>
        </div>
        <figure className={styles.cover}>
          <Image
            src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/medioevofest-portada.png`}
            alt="Portada de Medio Evo Fest, Reyes del Norte: festival de anime, K-pop y videojuegos el domingo 20 de diciembre en The 90s Pizza Bar, Caobos. Contacto: 313 444 7201."
            width={535}
            height={858}
            sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1200px) 46vw, 500px"
            priority
          />
        </figure>
      </section>
    </main>
  );
}
