import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/features/ranking-admin/services/ranking-admin-points-service.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function setup() {
  let database = {
    users: { preserved: true },
    rankingEntries: {
      first: { userId: "a", participant: "Ana", score: 4, ticketType: "leon", ticketNumber: 1 },
      second: { userId: "b", participant: "Luis", score: 9 },
      third: { userId: "c", participant: "Diana", score: 20 },
    },
    pointTransactions: { previous: { points: 4 } },
  };
  let counter = 0;
  const firebase = {
    ref: () => ({}),
    push: () => ({ key: `transaction_${++counter}` }),
    runTransaction: async (_, update) => {
      assert.equal(update(null), null, "An empty SDK cache must not reject the operation");
      const next = update(structuredClone(database));
      // Firebase may rerun the callback after concurrent changes.
      const retried = update(structuredClone(database));
      assert.deepEqual(next, retried);
      database = next;
      return { committed: true, snapshot: { exists: () => true } };
    },
  };
  const serviceModule = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (name) => name === "firebase/database" ? firebase : { realtimeDatabase: {} },
    serviceModule,
    serviceModule.exports,
  );
  return { add: serviceModule.exports.addPointsToParticipants, reset: serviceModule.exports.resetAllRankingPoints, database: () => database };
}

test("adds points to one participant and preserves ticket data and other scores", async () => {
  const app = setup();
  assert.equal(await app.add(["a"], 10), 1);
  const db = app.database();
  assert.equal(db.rankingEntries.first.score, 14);
  assert.equal(db.rankingEntries.first.ticketNumber, 1);
  assert.equal(db.rankingEntries.second.score, 9);
  assert.deepEqual(db.users, { preserved: true });
  assert.equal(Object.keys(db.pointTransactions).length, 2);
  assert.equal(db.pointTransactions.transaction_1.type, "MANUAL");
});

test("adds the same amount to each distinct search result", async () => {
  const app = setup();
  assert.equal(await app.add(["a", "b", "a"], 7), 2);
  assert.equal(app.database().rankingEntries.first.score, 11);
  assert.equal(app.database().rankingEntries.second.score, 16);
  assert.equal(app.database().rankingEntries.third.score, 20);
  assert.equal(Object.keys(app.database().pointTransactions).length, 3);
});

test("rejects invalid amounts and empty results without changes", async () => {
  const app = setup();
  const before = structuredClone(app.database());
  for (const amount of [0, -1, 1.5, NaN, Infinity]) {
    await assert.rejects(app.add(["a"], amount));
  }
  await assert.rejects(app.add([], 5));
  assert.deepEqual(app.database(), before);
});

test("missing participants prevent the entire assignment", async () => {
  const app = setup();
  const before = structuredClone(app.database());
  await assert.rejects(app.add(["a", "missing"], 5));
  assert.deepEqual(app.database(), before);
});

test("an invalid resulting score prevents the entire assignment", async () => {
  const app = setup();
  app.database().rankingEntries.second.score = Number.MAX_SAFE_INTEGER;
  const before = structuredClone(app.database());
  await assert.rejects(app.add(["a", "b"], 5));
  assert.deepEqual(app.database(), before);
});

test("resets all scores and records compensating adjustments without removing data", async () => {
  const app = setup();
  app.database().rankingEntries.second.score = -9;
  app.database().rankingEntries.third.score = 0;
  app.database().pointTransactionUniqueKeys = { preserved: "previous" };
  assert.equal(await app.reset(), 2);
  const db = app.database();
  assert.ok(Object.values(db.rankingEntries).every(entry => entry.score === 0));
  assert.equal(db.rankingEntries.first.ticketNumber, 1);
  assert.deepEqual(db.users, { preserved: true });
  assert.deepEqual(db.pointTransactions.previous, { points: 4 });
  assert.deepEqual(db.pointTransactionUniqueKeys, { preserved: "previous" });
  assert.equal(db.pointTransactions.transaction_1.points, -4);
  assert.equal(db.pointTransactions.transaction_2.points, 9);
  assert.equal(Object.keys(db.pointTransactions).length, 3);
  assert.equal(await app.reset(), 0);
  assert.equal(Object.keys(app.database().pointTransactions).length, 3);
});

test("invalid records prevent a partial reset", async () => {
  const app = setup();
  app.database().rankingEntries.second.score = NaN;
  const before = structuredClone(app.database());
  await assert.rejects(app.reset());
  assert.deepEqual(app.database(), before);
});
