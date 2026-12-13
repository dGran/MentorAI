"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadSearchWith } = require("./buscador-sitio.js");

const TIMEOUT_MS = 1000;

const { Search } = loadSearchWith({ tutorials: [] }).MentorAI;
const LOADER = Search.ESTADOS_DE_CARGA;

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

function fakeIndex() {
  const attempts = [];
  const timers = new Map();
  const changes = [];
  let isLoaded = false;
  let nextTimer = 0;

  const loader = Search.crearCargador({
    cargarIndice: () => {
      const attempt = deferred();

      attempts.push(attempt);

      return attempt.promise;
    },
    estaCargado: () => isLoaded,
    programar: (callback, delay) => {
      nextTimer += 1;
      timers.set(nextTimer, { callback, delay });

      return nextTimer;
    },
    cancelar: (timer) => timers.delete(timer),
    plazoMs: TIMEOUT_MS,
    alCambiar: () => changes.push(loader.estado()),
  });

  const settleAttempt = async (index, { isSuccessful }) => {
    isLoaded = isSuccessful;
    attempts[index].resolve();
    await new Promise(setImmediate);
  };

  const expireTimers = () => {
    for (const [timer, { callback }] of [...timers]) {
      timers.delete(timer);
      callback();
    }
  };

  return { loader, attempts, timers, changes, settleAttempt, expireTimers };
}

test("the index is not requested until the palette asks for it", () => {
  const { loader, attempts } = fakeIndex();

  assert.equal(loader.estado(), LOADER.SIN_PEDIR);
  assert.equal(attempts.length, 0);
});

test("a request loads the index once and ends ready when it arrives", async () => {
  const { loader, attempts, changes, settleAttempt } = fakeIndex();

  loader.pedir();
  loader.pedir();

  assert.equal(attempts.length, 1);
  assert.equal(loader.estado(), LOADER.CARGANDO);

  await settleAttempt(0, { isSuccessful: true });

  assert.equal(loader.estado(), LOADER.LISTO);
  assert.deepEqual(changes, [LOADER.CARGANDO, LOADER.LISTO]);
});

test("a failed load ends failed and further requests do not reload it on every key", async () => {
  const { loader, attempts, settleAttempt } = fakeIndex();

  loader.pedir();
  await settleAttempt(0, { isSuccessful: false });
  loader.pedir();
  loader.pedir();

  assert.equal(loader.estado(), LOADER.FALLIDO);
  assert.equal(attempts.length, 1);
});

test("retrying after a failure loads the index again", async () => {
  const { loader, attempts, settleAttempt } = fakeIndex();

  loader.pedir();
  await settleAttempt(0, { isSuccessful: false });
  loader.reintentar();

  assert.equal(loader.estado(), LOADER.CARGANDO);
  assert.equal(attempts.length, 2);

  await settleAttempt(1, { isSuccessful: true });

  assert.equal(loader.estado(), LOADER.LISTO);
});

test("a load that never answers ends failed after the timeout instead of searching forever", () => {
  const { loader, timers, expireTimers } = fakeIndex();

  loader.pedir();

  assert.equal([...timers.values()][0].delay, TIMEOUT_MS);

  expireTimers();

  assert.equal(loader.estado(), LOADER.FALLIDO);
});

test("an index that arrives after the timeout still turns the search ready", async () => {
  const { loader, expireTimers, settleAttempt } = fakeIndex();

  loader.pedir();
  expireTimers();
  await settleAttempt(0, { isSuccessful: true });

  assert.equal(loader.estado(), LOADER.LISTO);
});

test("a load that arrives in time cancels its timeout", async () => {
  const { loader, timers, settleAttempt } = fakeIndex();

  loader.pedir();
  await settleAttempt(0, { isSuccessful: true });

  assert.equal(timers.size, 0);
});
