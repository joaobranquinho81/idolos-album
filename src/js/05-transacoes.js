// ---- Advanced writes: one lock for promises, catalogue changes and complete restores ----
// Ordinary tap saves keep their synchronous path. This lock does not serialize every legacy writer.
const COLLECTION_WRITE_LOCK = "colecoes-write-v1";
const COLLECTION_WRITE_JOURNAL = "colecoes-gravacao-pendente-v1";
const WRITE_NO_LOCKS = "Para usar a cópia completa, importar catálogos, guardar prometidas ou confirmar trocas em segurança, atualiza este navegador. Podes continuar a juntar cartas.";
const WRITE_RECOVERY = "Há uma gravação com recuperação pendente. Fecha os outros separadores e volta a abrir esta página antes de alterar o álbum. Os dados de recuperação foram conservados.";
const WRITE_RELOAD = "A gravação anterior foi recuperada. Volta a abrir esta página para ler as coleções e quantidades recuperadas antes de alterar o álbum.";
const WRITE_FAILED = "Não foi possível guardar: pode faltar espaço neste telemóvel. Nada foi alterado. Tenta outra vez.";
let collectionWriteProblem = "";
let collectionWriteRecovered = false;
const collectionWriteMessage = (fallback = "") => collectionWriteProblem === WRITE_FAILED && fallback ? fallback : collectionWriteProblem || fallback;
function writeProblem(message) {
  collectionWriteProblem = message;
  if (message === WRITE_RECOVERY || message === WRITE_RELOAD) { canSave = false; $("updated").textContent = message === WRITE_RECOVERY ? "recuperação pendente" : "reabrir página"; }
  say(message); return false;
}
const putStoredEntry = (key, value) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);

// Restore only keys this transaction actually changed. A different writer's value is never overwritten.
function rollBackEntries(entries) {
  let complete = true;
  for (const [key, before, after] of entries.slice().reverse()) {
    try {
      const current = localStorage.getItem(key);
      if (current === before) continue;
      if (current !== after) { complete = false; continue; }
      putStoredEntry(key, before);
    } catch (_) { complete = false; }
  }
  return complete;
}
function recoverCollectionWrite() {
  const text = localStorage.getItem(COLLECTION_WRITE_JOURNAL);
  if (text === null) return true;
  let journal;
  try { journal = JSON.parse(text); } catch (_) { return writeProblem(WRITE_RECOVERY); }
  const keys = new Set();
  if (!journal || journal.version !== 1 || !Array.isArray(journal.entries) || !journal.entries.every((entry) => {
    if (!Array.isArray(entry) || entry.length !== 3) return false;
    const [key, before, after] = entry;
    if (typeof key !== "string" || !key || key === COLLECTION_WRITE_JOURNAL || keys.has(key) ||
      ![before, after].every((value) => value === null || typeof value === "string")) return false;
    keys.add(key); return true;
  })) return writeProblem(WRITE_RECOVERY);
  if (!rollBackEntries(journal.entries)) return writeProblem(WRITE_RECOVERY);
  try { localStorage.removeItem(COLLECTION_WRITE_JOURNAL); }
  catch (_) { return writeProblem(WRITE_RECOVERY); }
  collectionWriteRecovered = true;
  return true;
}

// Call inside withCollectionWrite. No awaits: all changed entries either commit or have before-images to recover.
function writeAll(entries) {
  collectionWriteProblem = "";
  let changes = [], changed = [], prepared = false;
  try {
    if (localStorage.getItem(COLLECTION_WRITE_JOURNAL) !== null) return writeProblem(WRITE_RECOVERY);
    changes = Object.entries(entries).map(([key, after]) => {
      if (!key || key === COLLECTION_WRITE_JOURNAL || (after !== null && typeof after !== "string")) throw new Error("invalid storage entry");
      return [key, localStorage.getItem(key), after];
    }).filter(([, before, after]) => before !== after);
    if (!changes.length) return true;
    localStorage.setItem(COLLECTION_WRITE_JOURNAL, JSON.stringify({ version: 1, entries: changes }));
    prepared = true;
    for (const entry of changes) { putStoredEntry(entry[0], entry[2]); changed.push(entry); }
    localStorage.removeItem(COLLECTION_WRITE_JOURNAL);
    return true;
  } catch (_) {
    if (!prepared) return writeProblem(WRITE_FAILED);
    if (!rollBackEntries(changed)) return writeProblem(WRITE_RECOVERY);
    try { localStorage.removeItem(COLLECTION_WRITE_JOURNAL); }
    catch (_) { return writeProblem(WRITE_RECOVERY); }
    return writeProblem(WRITE_FAILED);
  }
}

async function runCollectionWrite(fn, opening) {
  collectionWriteProblem = "";
  if (!navigator.locks || typeof navigator.locks.request !== "function") {
    try { if (localStorage.getItem(COLLECTION_WRITE_JOURNAL) !== null) return writeProblem(WRITE_RECOVERY); }
    catch (_) { return writeProblem(WRITE_RECOVERY); }
    return writeProblem(WRITE_NO_LOCKS);
  }
  try {
    return await navigator.locks.request(COLLECTION_WRITE_LOCK, () => {
      if (!recoverCollectionWrite()) return false;
      // COL/SET and cached moves were resolved before recovery. Never continue an advanced operation with those values.
      if (collectionWriteRecovered && !opening) return writeProblem(WRITE_RELOAD);
      return fn();                         // callers keep fresh reads, validation and writing in this synchronous callback
    });
  } catch (_) {
    try { if (localStorage.getItem(COLLECTION_WRITE_JOURNAL) === null) return writeProblem(WRITE_FAILED); }
    catch (_) { /* unreadable storage cannot prove that recovery is unnecessary */ }
    return writeProblem(WRITE_RECOVERY);
  }
}
const withCollectionWrite = (fn) => runCollectionWrite(fn, false);
// Startup calls this before reading the album. A normal page without a journal needs no Web Locks.
async function recoverPendingCollectionWrite() {
  try { if (localStorage.getItem(COLLECTION_WRITE_JOURNAL) === null) return true; }
  catch (_) { return writeProblem(WRITE_RECOVERY); }
  return runCollectionWrite(() => true, true);
}
