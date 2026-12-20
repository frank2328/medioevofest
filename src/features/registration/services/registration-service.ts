import { push, ref, runTransaction } from "firebase/database";
import { realtimeDatabase } from "@/lib/firebase/database";

export const ticketTypes = ["leon", "lobo", "kraken", "bosque"] as const;

export type RegisterPlayerInput = {
  name: string;
  playerName: string;
  // age: number;
  email: string;
  ticketType: (typeof ticketTypes)[number];
  ticketNumber: number;
};

export type RegisteredPlayer = RegisterPlayerInput & {
  id: string;
  role: "USER";
  createdAt: string;
  updatedAt: string;
};

type DatabaseRoot = {
  users?: Record<string, RegisteredPlayer>;
  rankingEntries?: Record<string, Record<string, unknown>>;
  [path: string]: unknown;
};

export async function registerPlayer(input: RegisterPlayerInput) {
  if (!ticketTypes.includes(input.ticketType)) {
    throw new Error("Selecciona un tipo de boleta válido.");
  }
  if (!Number.isSafeInteger(input.ticketNumber) || input.ticketNumber <= 0) {
    throw new Error("El número de boleta debe ser un entero mayor que cero.");
  }
  const userId = push(ref(realtimeDatabase, "users")).key;
  const rankingEntryId = push(ref(realtimeDatabase, "rankingEntries")).key;

  if (!userId || !rankingEntryId) {
    throw new Error("No fue posible generar los identificadores de Firebase.");
  }

  const now = new Date().toISOString();
  const player: RegisteredPlayer = {
    id: userId,
    name: input.name.trim(),
    playerName: input.playerName.trim(),
    // age: input.age,
    email: input.email.trim().toLowerCase(),
    ticketType: input.ticketType,
    ticketNumber: input.ticketNumber,
    role: "USER",
    createdAt: now,
    updatedAt: now,
  };

  let duplicateTicket = false;
  const result = await runTransaction(ref(realtimeDatabase), (currentValue) => {
    const database = (currentValue ?? {}) as DatabaseRoot;
    const users = database.users ?? {};
    const normalizedPlayerName = player.playerName.toLocaleLowerCase("es");

    duplicateTicket = [...Object.values(users), ...Object.values(database.rankingEntries ?? {})].some(
      (record) => record.ticketType === player.ticketType && record.ticketNumber === player.ticketNumber,
    );
    if (duplicateTicket) return;

    const duplicate = Object.values(users).some(
      (user) =>
        user.email?.toLowerCase() === player.email ||
        user.playerName?.toLocaleLowerCase("es") === normalizedPlayerName,
    );

    if (duplicate) {
      return;
    }

    return {
      ...database,
      users: {
        ...users,
        [userId]: player,
      },
      rankingEntries: {
        ...(database.rankingEntries ?? {}),
        [rankingEntryId]: {
          userId,
          participant: player.playerName,
          guild: "Sin gremio",
          score: 0,
          ticketType: player.ticketType,
          ticketNumber: player.ticketNumber,
        },
      },
    };
  });

  if (!result.committed) {
    if (duplicateTicket) throw new Error("Esta boleta ya está registrada. Revisa el tipo y el número.");
    throw new Error("El correo o el nombre de jugador ya están registrados.");
  }

  return player;
}
