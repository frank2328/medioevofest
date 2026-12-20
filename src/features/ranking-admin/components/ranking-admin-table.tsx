"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { getAssetPath } from "@/lib/get-asset-path";
import { filterParticipants } from "@/lib/filter-participants";
import { ParticipantSearch } from "@/shared/components/participant-search/participant-search";
import { Button } from "@/shared/components/ui";
import type { RankingAdminEntry } from "../data/ranking-admin-entries";
import { addPoints, addPointsToParticipants, resetAllRankingPoints } from "../services/ranking-admin-points-service";
import { subscribeToRankingAdminEntries } from "../services/ranking-admin-service";
import styles from "./ranking-admin-table.module.css";

const POINTS_PER_CLICK = 10;

const ticketTypeLabels = {
  leon: "León",
  lobo: "Lobo",
  kraken: "Kraken",
  bosque: "Bosque",
};

const podiumImages: Record<number, { src: string; alt: string }> = {
  1: { src: getAssetPath("/images/first.png"), alt: "Primer lugar" },
  2: { src: getAssetPath("/images/second.png"), alt: "Segundo lugar" },
  3: { src: getAssetPath("/images/third.png"), alt: "Tercer lugar" },
};

type Feedback = {
  type: "success" | "error";
  message: string;
};

export function RankingAdminTable() {
  const [rankingEntries, setRankingEntries] = useState<RankingAdminEntry[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [search, setSearch] = useState("");
  const [manualPoints, setManualPoints] = useState("");
  const [isApplyingPoints, setIsApplyingPoints] = useState(false);
  const [isResettingPoints, setIsResettingPoints] = useState(false);
  const mutationPending = useRef(false);
  const isBusy = isApplyingPoints || isResettingPoints || pendingUserId !== null;
  const points = Number(manualPoints);
  const filteredEntries = filterParticipants(rankingEntries, search);
  const canApplyPoints = search.trim().length > 0 && filteredEntries.length > 0 && Number.isSafeInteger(points) && points > 0 && !isBusy;

  useEffect(() => {
    return subscribeToRankingAdminEntries(
      (entries) => {
        setRankingEntries(entries);
        setHasLoaded(true);
      },
      (error) => {
        console.error(
          "No fue posible cargar el ranking desde Firebase.",
          error,
        );
        setRankingEntries([]);
        setHasLoaded(true);
      },
    );
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setFeedback(null);
    }, 5000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function handleAddPoints(entry: RankingAdminEntry, point: number) {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setPendingUserId(entry.userId);
    setFeedback(null);

    const isReduction = point < 0;
    const pointAmount = Math.abs(point);

    try {
      const result = await addPoints({
        userId: entry.userId,
        participant: entry.participant,
        guild: entry.guild,
        points: point,
        type: "MANUAL",
        reason: "ADMIN_ADJUSTMENT",
        description: `${isReduction ? "Reduccion" : "Asignacion"} manual de ${pointAmount} puntos desde la tabla de ranking a ${entry.participant}`,
        createdBy: "ranking-admin-table",
      });

      setFeedback({
        type: "success",
        message: result.added
          ? `Se ${isReduction ? "redujeron" : "agregaron"} ${pointAmount} puntos a ${entry.participant}.`
          : `La asignacion para ${entry.participant} ya estaba registrada.`,
      });
    } catch (error) {
      console.error("No fue posible registrar los puntos en Firebase.", error);
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "No fue posible registrar los puntos en Firebase.",
      });
    } finally {
      mutationPending.current = false;
      setPendingUserId(null);
    }
  }

  async function handleApplyPoints() {
    if (!canApplyPoints || mutationPending.current) return;
    mutationPending.current = true;
    setIsApplyingPoints(true);
    setFeedback(null);
    const userIds = filteredEntries.map((entry) => entry.userId);
    try {
      const count = await addPointsToParticipants(userIds, points);
      setFeedback({ type: "success", message: `Se agregaron ${points} puntos a cada uno de los ${count} participantes de la búsqueda.` });
      setManualPoints("");
    } catch (error) {
      setFeedback({ type: "error", message: error instanceof Error ? error.message : "No fue posible registrar los puntos." });
    } finally {
      mutationPending.current = false;
      setIsApplyingPoints(false);
    }
  }

  async function handleResetAllPoints() {
    if (mutationPending.current || !rankingEntries.length) return;
    if (!window.confirm(`¿Poner en cero los puntos de TODOS los ${rankingEntries.length} participantes del ranking? Esta acción incluye a quienes no aparecen en la búsqueda. El historial se conservará.`)) return;
    mutationPending.current = true;
    setIsResettingPoints(true);
    setFeedback(null);
    try {
      const count = await resetAllRankingPoints();
      setFeedback({ type: "success", message: count ? `Se reiniciaron los puntos de ${count} participantes. Todos los puntajes quedaron en cero.` : "Todos los participantes ya tenían cero puntos." });
    } catch (error) {
      setFeedback({ type: "error", message: error instanceof Error ? error.message : "No fue posible reiniciar los puntos." });
    } finally {
      mutationPending.current = false;
      setIsResettingPoints(false);
    }
  }

  if (!hasLoaded || rankingEntries.length === 0) {
    return (
      <div className="flex flex-row w-full justify-center items-center h-10">
        <div>
          <h1>No hay datos disponibles.</h1>
          <button
            className={styles.addPointsButton}
            disabled={pendingUserId !== null}
            onClick={() => handleAddPoints({
              position: 4,
              userId: "4",
              participant: "Participante 4",
              guild: "Gremio 4",
              score: 100
            }, POINTS_PER_CLICK)}
            type="button"
          >
            {pendingUserId === '4'
              ? "Registrando..."
              : `Agregar ${POINTS_PER_CLICK}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className={`${styles.section} w-full flex flex-col justify-center `} id="ranking-admin">
      <div className={`${styles.header} w-full flex flex-row justify-center items-center`}>
        <h2>Tabla de posiciones</h2>
      </div>

      {feedback && (
        <p
          className={
            feedback.type === "success" ? styles.success : styles.error
          }
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      <ParticipantSearch value={search} onChange={setSearch} resultCount={filteredEntries.length} />

      <form className={styles.manualPoints} onSubmit={(event) => { event.preventDefault(); void handleApplyPoints(); }}>
        <label htmlFor="ranking-manual-points">Puntos para cada participante de la búsqueda</label>
        <div className={styles.manualPointsControls}>
          <input id="ranking-manual-points" type="number" min={1} step={1} required value={manualPoints} onChange={(event) => setManualPoints(event.target.value)} disabled={isBusy} aria-describedby="ranking-manual-points-help" placeholder="Ej.: 10" />
          <Button type="submit" disabled={!canApplyPoints}>
            {isApplyingPoints ? "Registrando..." : `Agregar puntos a ${filteredEntries.length} ${filteredEntries.length === 1 ? "participante" : "participantes"}`}
          </Button>
        </div>
        <p id="ranking-manual-points-help">
          {search.trim() ? `La cantidad se sumará a cada uno de los ${filteredEntries.length} participantes mostrados.` : "Realiza una búsqueda para elegir a quiénes agregar puntos."}
        </p>
      </form>

      <div className={styles.resetPoints}>
        <p>Reiniciar los puntos de todos los participantes, sin importar la búsqueda actual.</p>
        <Button variant="danger" disabled={isBusy} onClick={() => void handleResetAllPoints()}>
          {isResettingPoints ? "Reiniciando..." : "Resetear todos los puntos a 0"}
        </Button>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Puesto</th>
              <th scope="col">Participante</th>
              <th scope="col">Tipo de boleta</th>
              <th scope="col">Número de boleta</th>
              {/* <th scope="col">Categoria</th> */}
              <th scope="col">Puntos</th>
              <th scope="col">Adicionar Puntos</th>
              <th scope="col">Reducir Puntos</th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 && (
              <tr><td colSpan={7}>No se encontraron participantes con esa búsqueda.</td></tr>
            )}
            {filteredEntries.map((entry) => (
              <tr key={entry.userId}>
                <td>
                  {podiumImages[entry.position] ? (
                    <Image
                      alt={podiumImages[entry.position].alt}
                      className={styles.podiumImage}
                      height={48}
                      src={podiumImages[entry.position].src}
                      width={48}
                    />
                  ) : (
                    <span className={`${styles.position} text-[24px]`}>
                      {entry.position}
                    </span>
                  )}
                </td>
                <td>{entry.participant}</td>
                <td>{entry.ticketType ? ticketTypeLabels[entry.ticketType] ?? "NO aplica" : "NO aplica"}</td>
                <td>{entry.ticketNumber ?? "NO aplica"}</td>
                {/* <td>{entry.guild}</td> */}
                <td className={styles.score}>{entry.score}</td>
                <td>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, 3)} variant="secondary" size="small">+3</Button>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, 2)} variant="secondary" size="small">+2</Button>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, 1)} variant="secondary" size="small">+1</Button>
                </td>
                <td>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, -3)} variant="danger" size="small">-3</Button>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, -2)} variant="danger" size="small">-2</Button>
                  <Button disabled={isBusy} onClick={() => handleAddPoints(entry, -1)} variant="danger" size="small">-1</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
