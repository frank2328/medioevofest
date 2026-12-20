"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { getAssetPath } from "@/lib/get-asset-path";
import { filterParticipants } from "@/lib/filter-participants";
import { ParticipantSearch } from "@/shared/components/participant-search/participant-search";
import type { RankingEntry } from "../data/ranking-entries";
import { subscribeToRankingEntries } from "../services/ranking-service";
import styles from "./ranking-table.module.css";

export function RankingTable() {
  const [rankingEntries, setRankingEntries] = useState<RankingEntry[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const warriors = rankingEntries.filter((entry) => entry.position > 3);
  const filteredEntries = filterParticipants(warriors, search);

  useEffect(() => subscribeToRankingEntries(
    (entries) => {
      setRankingEntries(entries);
      setHasLoaded(true);
      setError(false);
    },
    (error) => {
      console.error("No fue posible cargar el ranking desde Firebase.", error);
      setError(true);
      setHasLoaded(true);
    },
  ), []);

  return (
    <section className={styles.section} id="ranking" aria-labelledby="ranking-title">
      <div className={styles.frame}>
        <header className={styles.header}>
          <p>Medioevofest</p>
          <h1 id="ranking-title">La conquista del norte</h1>
          {/* <span>Clasificación general</span> */}
        </header>

        {!hasLoaded || error || rankingEntries.length === 0 ? (
          <p className={styles.empty} role="status">
            {!hasLoaded ? "Cargando clasificación…" : error ? "No fue posible cargar la clasificación. Inténtalo de nuevo más tarde." : "Aún no hay guerreros en la clasificación."}
          </p>
        ) : (
          <div className={styles.content}>
            <div className={styles.podiumArea}>
              <div className={styles.podium} aria-label="Los tres primeros lugares">
                {[2, 1, 3].map((position) => {
                  const entry = rankingEntries.find((entry) => entry.position === position);
                  return (
                    <div key={position} className={`${styles.banner} ${styles[`place${position}`]}`}>
                      <div className={styles.bannerInner}>
                        {position === 1 ? (
                          <>
                            <span className={styles.crown} aria-hidden="true" />
                            <span className={styles.placeLabel}>1.er lugar</span>
                          </>
                        ) : (
                          <Image
                            className={styles.tower}
                            src={getAssetPath(`/images/${position === 2 ? "second" : "third"}.png`)}
                            alt={position === 2 ? "Segundo lugar" : "Tercer lugar"}
                            width={64}
                            height={64}
                          />
                        )}
                        <h2 className={styles.name}>{entry?.participant ?? "Por definir"}</h2>
                        <strong className={styles.podiumScore}>{entry?.score ?? "—"}</strong>
                        <span className={styles.points}>Puntos</span>
                        {position < 3 && <span className={styles.finalist}>Zona finalista</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* <p className={styles.caption}>Los dos primeros avanzan a la final</p> */}
            </div>

            <div className={styles.warriors}>
              <h2>Guerreros del reino</h2>
              <ParticipantSearch value={search} onChange={setSearch} resultCount={filteredEntries.length} />
              <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Clasificación desde el cuarto puesto">
                <table className={styles.table}>
                  <thead><tr><th scope="col">Puesto</th><th scope="col">Guerrero</th><th scope="col">Puntos</th></tr></thead>
                  <tbody>
                    {filteredEntries.length === 0 && <tr><td colSpan={3}>{search ? "No se encontraron participantes con esa búsqueda." : "Aún no hay más guerreros en la clasificación."}</td></tr>}
                    {filteredEntries.map((entry) => (
                      <tr key={entry.userId}>
                        <td className={styles.position}>{entry.position}</td>
                        <td className={styles.warriorName}>{entry.participant}</td>
                        <td className={styles.score}>{entry.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <footer className={styles.footer}>
          <p><span className={styles.statusDot} aria-hidden="true" />En competición · {hasLoaded && !error ? `${rankingEntries.length} ${rankingEntries.length === 1 ? "guerrero" : "guerreros"}` : "—"}</p>
          <p>El trono aún no tiene dueño</p>
        </footer>
      </div>
    </section>
  );
}
