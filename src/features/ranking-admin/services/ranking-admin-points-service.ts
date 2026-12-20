import { get, push, ref, runTransaction } from "firebase/database";
import { realtimeDatabase } from "@/lib/firebase/database";
import type { PointTransaction } from "../data/point-transactions";

const POINT_TRANSACTIONS_PATH = "pointTransactions";
const RANKING_PATH = "rankingEntries";

export type AddPointsInput = {
  userId: string;
  participant?: string;
  guild?: string;
  points: number;
  type: PointTransaction["type"];
  reason: PointTransaction["reason"];
  description: string;
  createdBy?: string;
  uniqueKey?: string;
};

export type AddPointsResult =
  | {
      added: true;
      transaction: PointTransaction;
    }
  | {
      added: false;
      existingTransaction: PointTransaction;
    };

type DatabaseRoot = {
  pointTransactions?: Record<string, PointTransaction>;
  pointTransactionUniqueKeys?: Record<string, string>;
  rankingEntries?: Record<string, Record<string, unknown>>;
  [path: string]: unknown;
};

function validateInput(input: AddPointsInput) {
  if (!input.userId.trim()) {
    throw new Error("El usuario es obligatorio para agregar puntos.");
  }

  if (!Number.isFinite(input.points) || input.points === 0) {
    throw new Error("La transaccion debe sumar o restar una cantidad distinta de cero.");
  }

  if (!input.description.trim()) {
    throw new Error("La descripcion de la transaccion es obligatoria.");
  }
}

function getUniqueIndexKey(userId: string, uniqueKey: string) {
  return encodeURIComponent(`${userId}:${uniqueKey}`).replaceAll(".", "%2E");
}

function isPointTransaction(value: unknown): value is PointTransaction {
  if (!value || typeof value !== "object") {
    return false;
  }

  const transaction = value as Record<string, unknown>;

  return (
    typeof transaction.id === "string" &&
    typeof transaction.userId === "string" &&
    typeof transaction.points === "number" &&
    Number.isFinite(transaction.points) &&
    (transaction.type === "MANUAL" || transaction.type === "AUTOMATIC") &&
    typeof transaction.reason === "string" &&
    typeof transaction.description === "string" &&
    typeof transaction.createdAt === "string"
  );
}

export async function addPoints(input: AddPointsInput): Promise<AddPointsResult> {
  validateInput(input);

  const transactionId = push(ref(realtimeDatabase, POINT_TRANSACTIONS_PATH)).key;
  const newRankingEntryKey = push(ref(realtimeDatabase, RANKING_PATH)).key;

  if (!transactionId || !newRankingEntryKey) {
    throw new Error("No fue posible generar los identificadores de Firebase.");
  }

  const transaction: PointTransaction = {
    id: transactionId,
    userId: input.userId,
    points: input.points,
    type: input.type,
    reason: input.reason,
    description: input.description,
    createdAt: new Date().toISOString(),
    ...(input.createdBy ? { createdBy: input.createdBy } : {}),
    ...(input.uniqueKey ? { uniqueKey: input.uniqueKey } : {}),
  };

  let existingTransaction: PointTransaction | undefined;
  const uniqueIndexKey = input.uniqueKey
    ? getUniqueIndexKey(input.userId, input.uniqueKey)
    : undefined;

  const result = await runTransaction(ref(realtimeDatabase), (currentValue) => {
    const database = (currentValue ?? {}) as DatabaseRoot;
    const pointTransactions = database.pointTransactions ?? {};

    if (uniqueIndexKey) {
      const existingTransactionId =
        database.pointTransactionUniqueKeys?.[uniqueIndexKey];
      const indexedTransaction = existingTransactionId
        ? pointTransactions[existingTransactionId]
        : undefined;

      existingTransaction = isPointTransaction(indexedTransaction)
        ? indexedTransaction
        : Object.values(pointTransactions).find(
            (storedTransaction) =>
              isPointTransaction(storedTransaction) &&
              storedTransaction.userId === input.userId &&
              storedTransaction.uniqueKey === input.uniqueKey,
          );

      if (existingTransaction) {
        return;
      }
    }

    const rankingEntries = database.rankingEntries ?? {};
    const storedRankingEntry = Object.entries(rankingEntries).find(
      ([, entry]) => entry.userId === input.userId,
    );
    const rankingEntryKey = storedRankingEntry?.[0] ?? newRankingEntryKey;
    const rankingEntry = storedRankingEntry?.[1];

    if (
      !rankingEntry &&
      (!input.participant?.trim() || !input.guild?.trim())
    ) {
      throw new Error(
        `El participante ${input.userId} no existe. Debes indicar participant y guild para registrarlo.`,
      );
    }

    const currentScore = rankingEntry?.score ?? 0;

    if (typeof currentScore !== "number" || !Number.isFinite(currentScore)) {
      throw new Error(`El puntaje actual de ${input.userId} no es valido.`);
    }

    const nextScore = currentScore + input.points;

    if (!Number.isFinite(nextScore)) {
      throw new Error("El puntaje resultante no es valido.");
    }

    return {
      ...database,
      pointTransactions: {
        ...pointTransactions,
        [transactionId]: transaction,
      },
      ...(uniqueIndexKey
        ? {
            pointTransactionUniqueKeys: {
              ...(database.pointTransactionUniqueKeys ?? {}),
              [uniqueIndexKey]: transactionId,
            },
          }
        : {}),
      rankingEntries: {
        ...rankingEntries,
        [rankingEntryKey]: {
          ...rankingEntry,
          userId: input.userId,
          participant: rankingEntry?.participant ?? input.participant?.trim(),
          guild: rankingEntry?.guild ?? input.guild?.trim(),
          score: nextScore,
        },
      },
    };
  });

  if (!result.committed) {
    if (existingTransaction) {
      return {
        added: false,
        existingTransaction,
      };
    }

    throw new Error("Firebase no confirmo la transaccion de puntos.");
  }

  return {
    added: true,
    transaction,
  };
}

export async function addPointsToParticipants(userIds: string[], points: number) {
  const ids = [...new Set(userIds)];
  if (!ids.length || !Number.isSafeInteger(points) || points <= 0) {
    throw new Error("Selecciona participantes e indica una cantidad entera de puntos mayor que cero.");
  }

  const createdAt = new Date().toISOString();
  const transactions = ids.map((userId) => {
    const id = push(ref(realtimeDatabase, POINT_TRANSACTIONS_PATH)).key;
    if (!id) throw new Error("No fue posible generar los identificadores de Firebase.");
    return { id, userId, points, type: "MANUAL" as const, reason: "ADMIN_ADJUSTMENT" as const, createdAt, createdBy: "ranking-admin-table" };
  });

  const result = await runTransaction(ref(realtimeDatabase), (currentValue) => {
    // The SDK may first invoke this callback with an empty local cache.
    if (currentValue === null) return currentValue;
    const database = currentValue as DatabaseRoot;
    const rankingEntries = { ...database.rankingEntries };
    const pointTransactions = { ...database.pointTransactions };

    for (const transaction of transactions) {
      const matches = Object.entries(rankingEntries).filter(([, entry]) => entry.userId === transaction.userId);
      if (matches.length !== 1) throw new Error("Un participante ya no está disponible o tiene registros duplicados. Actualiza la búsqueda.");
      const [key, entry] = matches[0];
      if (typeof entry.score !== "number" || !Number.isSafeInteger(entry.score + points)) {
        throw new Error("El puntaje resultante de un participante no es válido.");
      }
      rankingEntries[key] = { ...entry, score: entry.score + points };
      pointTransactions[transaction.id] = {
        ...transaction,
        description: `Asignación manual de ${points} puntos desde los resultados de búsqueda a ${entry.participant}`,
      };
    }

    return { ...database, rankingEntries, pointTransactions };
  });

  if (!result.committed || !result.snapshot.exists()) {
    throw new Error("No fue posible registrar los puntos. Ningún participante fue modificado.");
  }
  return ids.length;
}

export async function resetAllRankingPoints() {
  const createdAt = new Date().toISOString();
  const transactionIds = new Map<string, string>();
  let resetCount = 0;

  const result = await runTransaction(ref(realtimeDatabase), (currentValue) => {
    resetCount = 0;
    if (currentValue === null) return currentValue;
    const database = currentValue as DatabaseRoot;
    const rankingEntries = { ...database.rankingEntries };
    const pointTransactions = { ...database.pointTransactions };

    for (const [key, entry] of Object.entries(rankingEntries)) {
      if (typeof entry.score !== "number" || !Number.isFinite(entry.score) || typeof entry.userId !== "string" || !entry.userId.trim()) {
        throw new Error("Un participante tiene datos inválidos. No se reiniciaron los puntos.");
      }
      if (entry.score === 0) continue;
      let id = transactionIds.get(key);
      if (!id) {
        id = push(ref(realtimeDatabase, POINT_TRANSACTIONS_PATH)).key ?? undefined;
        if (!id) throw new Error("No fue posible generar los identificadores de Firebase.");
        transactionIds.set(key, id);
      }
      rankingEntries[key] = { ...entry, score: 0 };
      pointTransactions[id] = {
        id,
        userId: entry.userId,
        points: -entry.score,
        type: "MANUAL",
        reason: "ADMIN_ADJUSTMENT",
        description: `Reinicio global de puntos a cero para ${entry.participant ?? entry.userId}`,
        createdBy: "ranking-admin-table",
        createdAt,
      };
      resetCount++;
    }

    return { ...database, rankingEntries, pointTransactions };
  });

  if (!result.committed) throw new Error("No fue posible reiniciar los puntos.");
  return resetCount;
}

export async function getUserTransactionPoints(userId: string) {
  if (!userId.trim()) {
    throw new Error("El usuario es obligatorio para consultar sus puntos.");
  }

  const snapshot = await get(ref(realtimeDatabase, POINT_TRANSACTIONS_PATH));
  const value: unknown = snapshot.val();
  const transactions =
    value && typeof value === "object" ? Object.values(value) : [];

  return transactions
    .filter(
      (transaction): transaction is PointTransaction =>
        isPointTransaction(transaction) && transaction.userId === userId,
    )
    .reduce((total, transaction) => total + transaction.points, 0);
}
