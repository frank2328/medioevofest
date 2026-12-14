"use client";

import Image from "next/image";
import { SiteHeader } from "@/shared/components/site-header/site-header";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BattleProvider,
  battleActions,
  useBattleDispatch,
  useBattleSelector,
  type Slot,
} from "./battle-store";
import {
  clearBattle,
  isReady,
  saveBattleTitle,
  saveParticipants,
  setVoting,
  slots,
  subscribeToBattle,
  vote,
} from "./battle-service";
import { compressPhoto } from "./compress-photo";
import styles from "./battle.module.css";

const cooldownKey = "medioevofest-battle-cooldown";
function Content({ admin }: { admin: boolean }) {
  const dispatch = useBattleDispatch();
  const { battle, loading, error, pending, cooldownUntil } = useBattleSelector(
    (state) => state.battle,
  );
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState("");
  const busy = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [formVersion, setFormVersion] = useState(0);
  useEffect(
    () =>
      subscribeToBattle(
        (value) => dispatch(battleActions.received(value)),
        (failure) => dispatch(battleActions.failed(failure.message)),
      ),
    [dispatch],
  );
  useEffect(() => {
    function refresh() {
      setNow(Date.now());
      try {
        dispatch(
          battleActions.cooldown(
            Number(localStorage.getItem(cooldownKey)) || 0,
          ),
        );
      } catch {
        /* Storage can be disabled by the browser. */
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 100);
    window.addEventListener("storage", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, [dispatch]);
  async function perform(action: () => Promise<unknown>, message: string) {
    if (busy.current) return;
    busy.current = true;
    dispatch(battleActions.pending(true));
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (failure) {
      setNotice(
        failure instanceof Error
          ? failure.message
          : "No se pudo completar la operación.",
      );
    } finally {
      busy.current = false;
      dispatch(battleActions.pending(false));
    }
  }
  function castVote(slot: Slot) {
    if (now < cooldownUntil || pending || !battle.enabled) return;
    void perform(async () => {
      let voterId = localStorage.getItem("medioevofest-battle-voter");
      if (!voterId) {
        voterId = crypto.randomUUID();
        localStorage.setItem("medioevofest-battle-voter", voterId);
      }
      await vote(slot, voterId);
      const until = Date.now() + 2000;
      dispatch(battleActions.cooldown(until));
      localStorage.setItem(cooldownKey, String(until));
    }, "¡Voto registrado!");
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void perform(async () => {
      const participants = { ...battle.participants };
      for (const slot of slots) {
        const name = String(data.get(`${slot}-name`) ?? "").trim();
        const file = data.get(`${slot}-file`);
        const photo =
          file instanceof File && file.size > 0
            ? await compressPhoto(file)
            : String(data.get(`${slot}-photo`) ?? "").trim() ||
              battle.participants[slot].photo;
        if (!name || !/^(https?:\/\/|data:image\/jpeg;base64,)/i.test(photo)) {
          throw new Error(
            "Indica el nombre y una foto o enlace válido para ambos participantes.",
          );
        }
        participants[slot] = { ...participants[slot], name, photo };
      }
      await saveParticipants(participants);
      formRef.current
        ?.querySelectorAll<HTMLInputElement>('input[type="file"]')
        .forEach((input) => {
          input.value = "";
        });
    }, "Participantes guardados.");
  }
  function saveTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("battle-title") ?? "");
    void perform(() => saveBattleTitle(title), "Título de la batalla guardado.");
  }
  function clear(removeParticipants: boolean) {
    void perform(
      async () => {
        await clearBattle(removeParticipants);
        if (removeParticipants) setFormVersion((version) => version + 1);
      },
      removeParticipants
        ? "Batalla limpiada y votación desactivada."
        : "Puntos en cero y votación desactivada.",
    );
  }
  const waiting = now < cooldownUntil;
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
      <h1>{battle.title}</h1>
      {loading ? (
        <p role="status">Cargando batalla…</p>
      ) : error ? (
        <p role="alert">No se pudo cargar la batalla: {error}</p>
      ) : (
        <>
          {/* <p role="status">
            Votación {battle.enabled ? "activa" : "desactivada"}
          </p> */}
          {admin && (
            <>
              <form key={battle.title} onSubmit={saveTitle} className={styles.form}>
                <label>
                  Título de la batalla
                  <input
                    name="battle-title"
                    defaultValue={battle.title}
                    required
                    maxLength={100}
                    disabled={pending}
                  />
                </label>
                <button type="submit" disabled={pending}>Guardar título</button>
              </form>
              <form
                key={formVersion}
                ref={formRef}
                onSubmit={save}
                className={styles.form}
              >
                {slots.map((slot, index) => (
                  <fieldset key={slot} disabled={pending}>
                    <legend>Participante {index + 1}</legend>
                    <label>
                      Nombre
                      <input
                        name={`${slot}-name`}
                        defaultValue={battle.participants[slot].name}
                        required
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Subir foto
                      <input
                        name={`${slot}-file`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <small>
                      JPG, PNG o WebP, máximo 10 MB. Se comprime automáticamente
                      al guardar.
                    </small>
                    <label>
                      O usar un enlace de foto
                      <input
                        name={`${slot}-photo`}
                        type="url"
                        defaultValue={
                          battle.participants[slot].photo.startsWith("http")
                            ? battle.participants[slot].photo
                            : ""
                        }
                        placeholder="https://…"
                      />
                    </label>
                    <small>
                      Si subes un archivo, se usará esa imagen. Sin cambios, se
                      conserva la foto guardada.
                    </small>
                  </fieldset>
                ))}
                <button disabled={pending} type="submit">
                  Guardar participantes
                </button>
              </form>
              <div className={styles.actions}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => clear(false)}
                >
                  Poner votos en cero
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => clear(true)}
                >
                  Limpiar toda la batalla
                </button>
              </div>
              <p>
                Ambas opciones desactivan la votación. Limpiar toda la batalla
                también elimina los nombres y las fotos.
              </p>
              <button
                onClick={() =>
                  void perform(
                    () => setVoting(!battle.enabled),
                    "Estado de votación actualizado.",
                  )
                }
                disabled={pending || (!battle.enabled && !isReady(battle))}
              >
                {battle.enabled ? "Desactivar votación" : "Activar votación"}
              </button>
              {!isReady(battle) && (
                <p>
                  Guarda los nombres y las fotos de ambos participantes para
                  activar la votación.
                </p>
              )}
            </>
          )}
          <section
            className={styles.versus}
            aria-label="Participantes de la batalla"
          >
            {slots.map((slot, index) => (
              <article key={slot} className={styles.card}>
                <h2>
                  {battle.participants[slot].name ||
                    `Participante ${index + 1}`}
                </h2>
                {battle.participants[slot].photo && (
                  <Image
                    unoptimized
                    src={battle.participants[slot].photo}
                    alt={`Foto de ${battle.participants[slot].name}`}
                    width={240}
                    height={240}
                    className={styles.photo}
                  />
                )}
                <p className={styles.score}>
                  {battle.participants[slot].score} puntos
                </p>
                {!admin && (
                  <button
                    disabled={
                      !battle.enabled || !isReady(battle) || pending || waiting
                    }
                    onClick={() => castVote(slot)}
                  >
                    {pending
                      ? "Registrando…"
                      : waiting
                        ? `Espera ${Math.ceil((cooldownUntil - now) / 1000)} s`
                        : `Votar por ${battle.participants[slot].name || `participante ${index + 1}`}`}
                  </button>
                )}
                {index === 0 && (
                  <span className={styles.vs} aria-hidden="true">
                    VS
                  </span>
                )}
              </article>
            ))}
          </section>
          <p role="status">{notice}</p>
        </>
      )}
      </main>
    </>
  );
}
export function BattlePage({ admin = false }: { admin?: boolean }) {
  return (
    <BattleProvider>
      <Content admin={admin} />
    </BattleProvider>
  );
}
