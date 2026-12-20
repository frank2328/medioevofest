import { readFile } from "node:fs/promises";

// Preview: node --use-system-ca --env-file=.env.local scripts/import-ranking-tickets.mjs
// Import: append --apply. Conditional writes preserve concurrent database changes.
const rows = JSON.parse(await readFile(new URL("./data/ranking-tickets.json", import.meta.url), "utf8"));
const allowedTypes = new Set(["leon", "lobo", "kraken", "bosque"]);
const keys = new Set();
for (const [name, type, number] of rows) {
  const key = `${type}_${number}`;
  if (!name?.trim() || !allowedTypes.has(type) || !Number.isSafeInteger(number) || number < 1 || keys.has(key)) {
    throw new Error(`Registro inválido o repetido: ${key}`);
  }
  keys.add(key);
}
const baseUrl = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
if (!baseUrl) throw new Error("Falta NEXT_PUBLIC_FIREBASE_DATABASE_URL");
const url = `${baseUrl.replace(/\/$/, "")}/.json`;
async function request(options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Firebase HTTP ${response.status}; no se confirma la carga.`);
  return response;
}
const response = await request({ headers: { "X-Firebase-ETag": "true" } });
const database = (await response.json()) ?? {};
const etag = response.headers.get("etag");
if (!etag) throw new Error("Firebase no devolvió ETag; se cancela para evitar sobrescrituras.");
const users = { ...database.users };
const rankingEntries = { ...database.rankingEntries };
const now = new Date().toISOString();
let inserted = 0;
let skipped = 0;
for (const [name, ticketType, ticketNumber] of rows) {
  const id = `manual_${ticketType}_${ticketNumber}`;
  const existingUsers = Object.values(users).filter(user => user.ticketType === ticketType && user.ticketNumber === ticketNumber);
  const existingEntries = Object.values(rankingEntries).filter(entry => entry.ticketType === ticketType && entry.ticketNumber === ticketNumber);
  if (users[id] || rankingEntries[id] || existingUsers.length || existingEntries.length) {
    const user = users[id];
    const entry = rankingEntries[id];
    if (!user || !entry || user.name !== name || user.playerName !== name || user.ticketType !== ticketType || user.ticketNumber !== ticketNumber || entry.userId !== id || entry.participant !== name || entry.ticketType !== ticketType || entry.ticketNumber !== ticketNumber || existingUsers.length !== 1 || existingEntries.length !== 1) {
      throw new Error(`Conflicto en ${id}; revisar antes de importar.`);
    }
    skipped++;
    continue;
  }
  users[id] = { id, name, playerName: name, email: "NO aplica", role: "USER", ticketType, ticketNumber, createdAt: now, updatedAt: now };
  rankingEntries[id] = { userId: id, participant: name, guild: "Sin gremio", score: 0, ticketType, ticketNumber };
  inserted++;
}
const summary = { total: rows.length, inserted, skipped, byType: Object.fromEntries([...allowedTypes].map(type => [type, rows.filter(row => row[1] === type).length])) };
if (!process.argv.includes("--apply")) {
  console.log(JSON.stringify({ mode: "preview", ...summary }, null, 2));
} else if (!inserted) {
  console.log(JSON.stringify({ mode: "unchanged", ...summary }, null, 2));
} else {
  await request({ method: "PUT", headers: { "Content-Type": "application/json", "If-Match": etag }, body: JSON.stringify({ ...database, users, rankingEntries }) });
  const verified = await (await request()).json();
  for (const [name, type, number] of rows) {
    const id = `manual_${type}_${number}`;
    if (JSON.stringify(verified.users?.[id]) !== JSON.stringify(users[id]) || JSON.stringify(verified.rankingEntries?.[id]) !== JSON.stringify(rankingEntries[id])) {
      // Firebase may return properties in a different order; compare values individually.
      for (const [path, expected] of [["users", users[id]], ["rankingEntries", rankingEntries[id]]]) {
        if (Object.entries(expected).some(([key, value]) => verified[path]?.[id]?.[key] !== value)) {
          throw new Error(`No se pudo verificar ${id} (${name}).`);
        }
      }
    }
  }
  console.log(JSON.stringify({ mode: "applied-and-verified", ...summary }, null, 2));
}
