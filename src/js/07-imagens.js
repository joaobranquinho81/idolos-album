// ---- The picture of each card: only what is shown, never part of what is saved ----
// The family copy has catalogue pictures beside the page. Everywhere else, and while a picture is missing,
// the card is drawn as its number on the colours of the club or team: no crest, logo or photograph.
const FRONTS = "assets/idolos-fronts/", FRONTS_OFF = "idolos-fronts-off";
const cardInfo = (c) => SET.cards?.[c] || null;                          // { name, club, file }
const nameOf = (f) => L(f.name);               // only names such as "Emblema" have an English of their own
const cardLabel = (c) => { const f = cardInfo(c); return f ? [nameOf(f), f.club].filter(Boolean).join(" · ") : ""; };
const pictures = new Map();              // code -> { tries, url, failed }, only for pictures that failed at least once
let picturesDown = false;                // this site does not have the pictures; remembered for a day, so the next visits do not ask again
let pictureRound = 0, pictureProbe = null;
const bundlePictures = SET.frontBundles ? createBundlePictures(SET.frontBundles, SET.sections, refreshPicturePresentation, pictureSectionVisible) : null;
if (!bundlePictures) try { picturesDown = Date.now() - Number(localStorage.getItem(FRONTS_OFF) || 0) < 86400000; } catch (e) {}
function pictureSectionVisible(id) {
  if (document.visibilityState === "hidden") return false;
  if (!$("viewer").hidden && SECTION_OF.get(vcode) === id) return true;
  return !!SET.sections.find((s) => s.id === id)?.codes.some((c) => tileOf(c));
}
function refreshPicturePresentation() {
  // Keep the button itself: an image may arrive between pointerdown and click,
  // or while this card has keyboard focus. Only its photograph is replaced.
  for (const tile of $("sections").querySelectorAll(".slot")) {
    const c = tile.dataset.code, media = tile.querySelector(".front-media"), fallback = media?.querySelector(".front-fallback");
    if (!media || !fallback) continue;
    const pic = pictureOf(c);
    let image = media.querySelector("img");
    if (pic) {
      if (!image) {
        image = document.createElement("img");
        image.dataset.cardFront = c; image.alt = ""; image.loading = "lazy"; image.decoding = "async";
        image.width = 143; image.height = 200;
        media.insertBefore(image, fallback);
      }
      image.hidden = false;
      if (image.getAttribute("src") !== pic) image.src = pic;
      fallback.hidden = true;
    } else { image?.remove(); fallback.hidden = false; }
    updateTile(tile);
  }
  refreshViewerPicture(); if (typeof renderHand === "function") renderHand();
}
let ownPicture = () => "";                 // the collector's own photograph, when there is one, comes first
function pictureOf(c) {
  const own = ownPicture(c); if (own) return own;
  if (bundlePictures) return bundlePictures.picture(c);
  const file = cardInfo(c)?.file, state = pictures.get(c);
  return !file || picturesDown || state?.failed ? "" : state?.url || FRONTS + file;
}
// One small request (headers only): is a catalogue picture really a picture? true / false / null = cannot tell.
function probePictures() {
  return pictureProbe ??= fetch(FRONTS + "1.jpg", { method: "HEAD", cache: "no-store" })
    .then((r) => (r.ok ? /^image\//i.test(r.headers.get("Content-Type") || "") : r.status === 404 ? false : null), () => null)
    .finally(() => { setTimeout(() => { pictureProbe = null; }, 5000); });
}
async function checkPicturesExist() {
  if (picturesDown || (await probePictures()) !== false || picturesDown) return;
  picturesDown = true; tryWrite(FRONTS_OFF, Date.now()); render();
}
// A picture that fails is tried twice more; then the drawn card takes its place.
function pictureFailed(image, c, giveUp) {
  const src = image.getAttribute("src") || "", state = pictures.get(c) || { tries: 0 };
  if (!src) return;
  if (src.startsWith("blob:")) { giveUp(); return; }
  if (bundlePictures) {
    const current = bundlePictures.picture(c);
    // Both the grid and viewer may fail the same JPEG. The first removes its
    // shared source; the second must still reveal its own fallback.
    if (current && src !== current) return;
    bundlePictures.failed(c, src); giveUp(); return;
  }
  pictures.set(c, state); checkPicturesExist();
  if (picturesDown || state.tries >= 2) { state.failed = true; giveUp(); return; }
  const n = ++state.tries;
  setTimeout(() => {
    if (!image.isConnected || image.getAttribute("src") !== src) return;      // meanwhile it shows something else
    if (picturesDown) giveUp(); else image.src = FRONTS + cardInfo(c).file + "?front_retry=20261230-" + n;
  }, 450 * n + Math.floor(Math.random() * 250));
}
function pictureLoaded(image, c) {
  if (bundlePictures || image.src.startsWith("blob:")) return;
  if (pictures.has(c) && image.naturalWidth) pictures.set(c, { tries: 0, url: image.getAttribute("src") });
}
// The connection is back, or the app is looked at again: give failed pictures another chance.
async function retryPictures() {
  if (bundlePictures) { bundlePictures.retry(); return; }
  if (picturesDown) {
    if ((await probePictures()) !== true) return;
    picturesDown = false; try { localStorage.removeItem(FRONTS_OFF); } catch (e) {}
  } else if (![...pictures.values()].some((s) => s.failed)) return;
  pictures.clear(); pictureRound++; render();
}
addEventListener("online", retryPictures);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") retryPictures(); });

function cardColours(c) {
  const [club, trim] = (SET.teams?.[SECTION_OF.get(c)]?.colours || CLUB_COLOURS[cardInfo(c)?.club] || "#0e3b2e #f2b705").split(" ");
  return "--club:" + club + ";--trim:" + trim;
}
// A number, or the team above its number.
function drawnCard(c) {
  const [team, number] = c.split(" ");
  if (c.length > 6) return '<i data-long="2">' + esc(c).replace("-", "-<br>") + "</i>";      // "678a-746a": one half above the other
  return number ? "<small>" + esc(team) + "</small><i>" + esc(number) + "</i>" : "<i" + (c.length > 3 ? " data-long" : "") + ">" + esc(c) + "</i>";
}
const longestWord = (name) => Math.max(6, ...name.split(/[\s-]+/).map((w) => w.length));
function cardMarkup(c, n) {
  const f = cardInfo(c), pic = pictureOf(c);
  return '<span class="front-media">' +
    (pic ? '<img data-card-front="' + esc(c) + '" src="' + esc(pic) + '" alt="" loading="lazy" decoding="async" width="143" height="200">' : "") +
    '<span class="front-fallback front-drawn"' + (pic ? " hidden" : "") + ' style="' + cardColours(c) + '" aria-hidden="true">' + drawnCard(c) + "</span></span>" +
    (SET.cards || SET.frontBundles || SET.captions ? '<span class="front-caption"><span class="front-code">' + esc(c) + "</span>" +
      (f ? '<strong class="front-player" style="--len:' + longestWord(nameOf(f)) + '">' + esc(nameOf(f)) + "</strong>" + (f.club ? '<span class="front-club">' + esc(f.club) + "</span>" : "") : "") + "</span>" : "") +
    '<span class="front-state" aria-hidden="true">' + (n ? L("Tenho") : L("Falta")) + "</span>";
}
$("sections").addEventListener("load", (e) => { const c = e.target.dataset?.cardFront; if (c) pictureLoaded(e.target, c); }, true);
$("sections").addEventListener("error", (e) => {
  const image = e.target, c = image.dataset?.cardFront;
  if (c) pictureFailed(image, c, () => { image.hidden = true; image.nextElementSibling.hidden = false; });
}, true);
