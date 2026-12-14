import { onValue, ref, runTransaction } from "firebase/database";
import { realtimeDatabase } from "@/lib/firebase/database";
import { emptyBattle, type Battle, type Slot } from "./battle-store";

const battleRef = () => ref(realtimeDatabase, "battle");
type StoredBattle = Battle & { voters?: Record<string, number> };
export const slots: Slot[] = ["first", "second"];
export function isReady(battle: Battle) {
  return slots.every((slot) => battle.participants[slot].name.trim() && battle.participants[slot].photo.trim());
}
export function subscribeToBattle(receive: (battle: Battle) => void, error: (error: Error) => void) {
  return onValue(battleRef(), (snapshot) => {
    const value = snapshot.val() as StoredBattle | null;
    receive(value ? { title: typeof value.title === "string" && value.title.trim() ? value.title.trim() : emptyBattle.title, enabled: value.enabled === true, participants: value.participants ?? emptyBattle.participants } : emptyBattle);
  }, error);
}
export async function saveBattleTitle(title: string) {
  const trimmedTitle = title.trim();
  if (!trimmedTitle || trimmedTitle.length > 100) {
    throw new Error("El título debe tener entre 1 y 100 caracteres.");
  }
  const result = await runTransaction(battleRef(), (value: StoredBattle | null) => ({
    ...(value ?? emptyBattle), title: trimmedTitle,
  }), { applyLocally: false });
  if (!result.committed) throw new Error("No se pudo guardar el título de la batalla.");
}
export async function saveParticipants(participants: Battle["participants"]) {
  const result = await runTransaction(battleRef(), (value: StoredBattle | null) => {
    const current = value ?? emptyBattle;
    return { ...current, participants: Object.fromEntries(slots.map((slot) => [slot, {
      name: participants[slot].name.trim(), photo: participants[slot].photo.trim(),
      score: current.participants[slot].score,
    }])) };
  }, { applyLocally: false });
  if (!result.committed) throw new Error("No se pudieron guardar los participantes.");
}
export async function setVoting(enabled: boolean) {
  const result = await runTransaction(battleRef(), (value: StoredBattle | null) => {
    if (!value || (enabled && !isReady(value))) return;
    return { ...value, enabled };
  }, { applyLocally: false });
  if (!result.committed) throw new Error("Guarda primero el nombre y la foto de ambos participantes.");
}
export async function clearBattle(removeParticipants = false) {
  const result = await runTransaction(battleRef(), (value: StoredBattle | null) => {
    if (removeParticipants) return emptyBattle;
    const current = value ?? emptyBattle;
    return { ...current, enabled: false, participants: {
      first: { ...current.participants.first, score: 0 },
      second: { ...current.participants.second, score: 0 },
    } };
  }, { applyLocally: false });
  if (!result.committed) throw new Error("No se pudo limpiar la batalla.");
}
export async function vote(slot: Slot, voterId: string) {
  const result = await runTransaction(battleRef(), (value: StoredBattle | null) => {
    if (!value?.enabled || !isReady(value)) return;
    const now = Date.now();
    if (now - (value.voters?.[voterId] ?? 0) < 2000) return;
    return { ...value, participants: { ...value.participants, [slot]: {
      ...value.participants[slot], score: value.participants[slot].score + 1,
    } }, voters: { ...value.voters, [voterId]: now } };
  }, { applyLocally: false });
  if (!result.committed) throw new Error("Voto no registrado. La votación está pausada o debes esperar 2 segundos.");
}
