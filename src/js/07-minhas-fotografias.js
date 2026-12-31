// ---- My own photographs of the cards: kept in this phone's browser and in the full copy, never sent anywhere ----
// They live in the browser's database (the space used for the album is too small for pictures), one JPEG per card.
const PHOTO_W = 430, PHOTO_H = 600;
const myPhotos = new Map();                                 // code -> address of the picture, for the open collection only
const photoKey = (c) => COL.store + "|" + c;
ownPicture = (c) => (VIEW ? "" : myPhotos.get(c) || "");
let photoBase = null;
function photoStore(mode, act) {                            // one transaction on the saved photographs: all of it happens, or nothing
  photoBase ??= new Promise((ok, fail) => {
    const r = indexedDB.open("colecoes-fotografias", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos");
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); photoBase = null; }; ok(r.result); };
    r.onerror = r.onblocked = () => fail(r.error || new Error("no database"));
  }).catch((e) => { photoBase = null; throw e; });
  return photoBase.then((db) => new Promise((ok, fail) => {
    const t = db.transaction("fotos", mode), r = act(t.objectStore("fotos"));
    t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => fail(t.error || new Error("not saved"));
  }));
}
const startingWith = (text) => IDBKeyRange.bound(text, text + "\uffff");
async function photosUnder(start) {                          // [what follows `start` in the key, picture]
  let keys, files;
  await photoStore("readonly", (s) => { const k = s.getAllKeys(startingWith(start)), v = s.getAll(startingWith(start)); k.onsuccess = () => { keys = k.result; }; v.onsuccess = () => { files = v.result; }; });
  return keys.map((k, i) => [k.slice(start.length), files[i]]);
}
async function loadMyPhotos() {
  if (!CONFIG.photos) return;
  let found;
  try { await withPhotoLock(settlePhotos); found = await photosUnder(photoKey("")); } catch (e) { return; }
  for (const [c, file] of found) if (ORDER.has(c) && file instanceof Blob && !myPhotos.has(c)) myPhotos.set(c, URL.createObjectURL(file));
  if (myPhotos.size) refreshPicturePresentation();
}
function setMyPhoto(c, file) {
  if (myPhotos.has(c)) URL.revokeObjectURL(myPhotos.get(c));
  if (file) myPhotos.set(c, URL.createObjectURL(file)); else myPhotos.delete(c);
  refreshPicturePresentation();
}

// ---- Photographs inside the full copy ----
// Restoring puts the photographs first, in one transaction, beside a note of what was there. The note counts only once the
// quantities are written too (its id is then in BEFORE_KEY). settlePhotos() compares the two, so an interrupted
// restore, a refused one and "Desfazer" all end the same way: with the photographs that were there before.
const PHOTO_NOTE = "\u0000antes|";
const withPhotoLock = (fn) => (navigator.locks ? navigator.locks.request("colecoes-fotografias", fn) : fn());
const photoText = (file) => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => fail(r.error); r.readAsDataURL(file); });
const photoFile = (text) => new Blob([Uint8Array.from(atob(text), (x) => x.charCodeAt(0))], { type: "image/jpeg" });
// A whole JPEG: it starts and ends as one, with nothing else in the text.
const photoTextOk = (x) => typeof x === "string" && x.length > 16 && x.length < 4e6 && x.length % 4 === 0 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(x) && atob(x.slice(-8)).endsWith("\xff\xd9");
async function photosToCopy() {                              // { collection: { code: text } }
  const all = {};
  if (!CONFIG.photos) return all;
  for (const c of collections()) {
    const known = codesOf(c), mine = {};
    for (const [code, file] of await photosUnder(c.store + "|")) if (known.has(code) && file instanceof Blob) mine[code] = await photoText(file);
    if (Object.keys(mine).length) all[c.id] = mine;
  }
  return all;
}
async function bringPhotos(parts) {                          // gives the id of the note, or "" when there are no photographs
  const files = CONFIG.photos ? parts.flatMap((p) => Object.entries(p.photos || {}).map(([c, text]) => [p.c.store + "|" + c, photoFile(text)])) : [];
  if (!files.length) return "";
  const note = { id: newId(), follows: readJson(BEFORE_KEY, null)?.photos || "", was: [] };
  await photoStore("readwrite", (s) => {
    for (const [key, file] of files) {
      const r = s.get(key);
      r.onsuccess = () => {
        note.was.push([key, r.result instanceof Blob ? r.result : null, file.size]); s.put(file, key);
        if (note.was.length === files.length) s.put(note, PHOTO_NOTE + note.id);
      };
    }
  });
  return note.id;
}
async function settlePhotos() {
  const notes = (await photosUnder(PHOTO_NOTE)).map(([, note]) => note), current = readJson(BEFORE_KEY, null)?.photos || "", kept = notes.find((x) => x.id === current);
  const old = notes.filter((x) => x !== kept);
  if (!old.length) return;
  await photoStore("readwrite", (s) => {
    for (const note of old) {
      s.delete(PHOTO_NOTE + note.id);
      if (kept?.follows === note.id) continue;               // a later restore took its place
      for (const [key, before, size] of note.was) {
        const r = s.get(key);
        r.onsuccess = () => {
          if (r.result && r.result.size !== size) return;     // changed by hand since then: it stays
          if (before) s.put(before, key); else s.delete(key);
        };
      }
    }
  });
}

// ---- In the card's window: choose a photograph, fit the card to the frame, keep it ----
// The frame is the picture that will be kept: what is seen is what is saved.
let shot = null;                                            // { image, x, y, zoom, turned } while a photograph is being fitted
const fingers = new Map();
function drawShot() {
  const { image, turned } = shot, g = $("vcrop").getContext("2d");
  const w = turned % 2 ? image.height : image.width, h = turned % 2 ? image.width : image.height, k = Math.max(PHOTO_W / w, PHOTO_H / h) * shot.zoom;
  const mx = (w * k - PHOTO_W) / 2, my = (h * k - PHOTO_H) / 2;               // the photograph always covers the frame
  shot.x = Math.min(mx, Math.max(-mx, shot.x)); shot.y = Math.min(my, Math.max(-my, shot.y));
  g.setTransform(1, 0, 0, 1, PHOTO_W / 2 + shot.x, PHOTO_H / 2 + shot.y);
  g.rotate(turned * Math.PI / 2); g.scale(k, k); g.imageSmoothingQuality = "high";
  g.drawImage(image, -image.width / 2, -image.height / 2);
}
function zoomShot(z) {
  const next = Math.min(5, Math.max(1, z)), k = next / shot.zoom;
  shot.zoom = next; shot.x *= k; shot.y *= k; $("vzoom").value = Math.round(next * 100); drawShot();
}
function showShot() {
  $("vfit").hidden = !shot; $("viewer").classList.toggle("fitting", !!shot);
  if (!shot) { fingers.clear(); showPicture(pictureOf(vcode)); viewPhotoButtons(); }
}
function endShot() { if (shot) { shot.image.width = 0; shot = null; } }
const nextWithoutPicture = () => { const from = ALL.indexOf(vcode); return [...ALL.slice(from + 1), ...ALL.slice(0, from)].find((c) => held(c) > 0 && !pictureOf(c)); };
function viewPhotoButtons(offerNext) {
  const next = offerNext && nextWithoutPicture();
  $("vphoto").hidden = !!VIEW || !CONFIG.photos;
  $("vphoto").textContent = myPhotos.has(vcode) ? L("Mudar foto") : L("Pôr a minha fotografia");
  $("vunphoto").hidden = !myPhotos.has(vcode);
  $("vnext").hidden = !next; $("vnext").dataset.next = next || ""; $("vnext").textContent = next ? L("Fotografar ") + next : "";
}
$("vphoto").addEventListener("click", () => $("vfile").click());
$("vnext").addEventListener("click", () => { openViewer($("vnext").dataset.next, tileOf($("vnext").dataset.next)); $("vfile").click(); });
$("vfile").addEventListener("change", async () => {
  const file = $("vfile").files[0], c = vcode; $("vfile").value = "";          // emptied, so the same photograph can be chosen again
  if (!file) return;
  let image;
  try { image = await imageCanvas(file, 1800); } catch (e) { $("vstat").textContent = L("Não foi possível abrir esta fotografia."); return; }
  if ($("viewer").hidden || vcode !== c) return;                              // the window was closed meanwhile
  endShot(); shot = { image, x: 0, y: 0, zoom: 1, turned: 0 }; $("vstat").textContent = ""; $("vzoom").value = 100;
  drawShot(); showShot();
});
$("vzoom").addEventListener("input", () => zoomShot($("vzoom").value / 100));
$("vturn").addEventListener("click", () => { shot.turned = (shot.turned + 1) % 4; shot.x = shot.y = 0; drawShot(); });
$("vcancel").addEventListener("click", () => { endShot(); showShot(); });
$("vkeep").addEventListener("click", async () => {
  const c = vcode; $("vkeep").disabled = true;
  try {
    const file = await new Promise((ok) => $("vcrop").toBlob(ok, "image/jpeg", .82));
    await photoStore("readwrite", (s) => s.put(file, photoKey(c)));
    navigator.storage?.persist?.().catch(() => {});
    endShot(); setMyPhoto(c, file);
    if (vcode === c) { showShot(); viewPhotoButtons(true); $("vstat").textContent = L("Fotografia guardada neste telemóvel.") + (held(c) ? "" : L(" Se já tens, toca em +.")); }
  } catch (e) { $("vstat").textContent = L("A fotografia não ficou guardada. O telemóvel pode estar sem espaço."); }
  $("vkeep").disabled = false;
});
$("vunphoto").addEventListener("click", async () => {
  const c = vcode;
  try { await photoStore("readwrite", (s) => s.delete(photoKey(c))); } catch (e) { $("vstat").textContent = L("Não foi possível tirar. Tenta outra vez."); return; }
  setMyPhoto(c, null); if (vcode === c) { showPicture(pictureOf(c)); viewPhotoButtons(); $("vstat").textContent = L("Fotografia tirada."); }
});
// One finger moves the photograph, two make it bigger or smaller.
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
$("vcrop").addEventListener("pointerdown", (e) => { $("vcrop").setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
$("vcrop").addEventListener("pointermove", (e) => {
  const was = fingers.get(e.pointerId); if (!was || !shot) return;
  const scale = PHOTO_W / $("vcrop").clientWidth / fingers.size, before = fingers.size === 2 ? spread() : 0;
  shot.x += (e.clientX - was.x) * scale; shot.y += (e.clientY - was.y) * scale;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (before) zoomShot(shot.zoom * spread() / before); else drawShot();
});
for (const ev of ["pointerup", "pointercancel"]) $("vcrop").addEventListener(ev, (e) => fingers.delete(e.pointerId));
if (!CONFIG.photos) for (const x of document.querySelectorAll(".own-photos")) x.hidden = true;
