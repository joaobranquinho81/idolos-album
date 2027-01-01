// ---- Libraries kept beside the page, loaded only when needed ----
const libs = {};
function loadScript(src, name) {
  if (window[name]) return Promise.resolve(window[name]);
  return libs[src] ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => (window[name] ? ok(window[name]) : fail(new Error("not loaded")));
    s.onerror = () => { delete libs[src]; s.remove(); fail(new Error("not loaded")); };
    document.head.appendChild(s);
  });
}
const qrDrawTokens = new WeakMap();
const cancelQrDraw = (box) => qrDrawTokens.set(box, {});
async function drawQr(text, box, caption, stillValid = () => true) {
  const token = {}; qrDrawTokens.set(box, token);
  const current = () => qrDrawTokens.get(box) === token && stillValid();
  try {
    const qrcode = await loadScript("lib/qrcode.js", "qrcode");
    if (!current()) return;
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    const q = qrcode(0, "L");
    q.addData(text, "Byte");
    q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 4, scalable: true }) + "<p>" + esc(caption) + "</p>";
  } catch (e) {
    if (current()) box.innerHTML = L("<p>Não foi possível criar o código QR aqui. Usa Copiar.</p>");
  }
}
let qrShown = false, mineShown = false;
function renderQr() {
  const payload = qrShown || mineShown ? packList() : null;
  const unavailable = L("A disponibilidade para troca está por confirmar. O código QR não está disponível até ser possível ler as cartas prometidas.");
  const message = (box, text) => { cancelQrDraw(box); box.innerHTML = "<p>" + esc(text) + "</p>"; };
  const displays = [[qrShown, "qr", "qrbtn", L("código QR")], [mineShown, "qr2", "showmine", L("o meu código QR")]];
  const showUnavailable = () => {
    // A fresh read can fail after render() has finished, while the QR library loads.
    // Update these status surfaces directly: render() would start another QR draw.
    for (const [on, box] of displays) if (on) message($(box), unavailable);
    if (typeof renderTop === "function") renderTop();
    $("swap").value = swapText(); $("wa").href = waLink($("swap").value);
    renderPromises();
  };
  if (payload === null && (qrShown || mineShown)) showUnavailable();
  for (const [on, box, btn, label] of displays) {
    $(box).classList.toggle("on", on);
    $(btn).textContent = (on ? L("Esconder ") : L("Mostrar ")) + label;
    $(btn).setAttribute("aria-expanded", String(on));
    if (!on) { cancelQrDraw($(box)); continue; }
    if (payload === null) continue;
    drawQr(payload, $(box), plainQr ? L("Lê com a câmara do telemóvel, ou com a página do álbum, para ver esta lista de trocas.") : L("No outro telemóvel: abre esta coleção, toca em Trocar e em Ler o código QR do outro."), () => {
      const latest = packList();
      if (latest === payload) return true;
      if (latest === null) showUnavailable();
      else message($(box), L("A lista mudou. Fecha e volta a mostrar o código QR."));
      return false;
    });
  }
}

// ---- Reading a QR code from a photo ----
async function imageCanvas(file, maxSide) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) {
    src = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error(L("Não foi possível abrir esta fotografia."))); i.src = URL.createObjectURL(file); });
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  const k = maxSide ? Math.min(1, maxSide / Math.max(w, h)) : 1;
  const c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(src, 0, 0, c.width, c.height);
  if (src.close) src.close();
  return c;
}
// Text from the other phone, scanned or pasted: a swap receipt fills the deal, anything else is a list.
function takeText(text) {
  const other = otherCollection(text);
  if (other) { $("qrstatus").textContent = other; return; }
  text = unpackList(text);
  const rc = readReceipt(text);
  if (rc?.refuse) { $("qrstatus").textContent = rc.refuse; return; }
  if (rc && swapDone(rc)) {
    clearDeal();
    $("qrstatus").textContent = L("Esta troca já está no teu álbum. Não é preciso fazer mais nada.");
  } else if (rc) {
    clearDeal(); setDeal("get", rc.get); setDeal("give", rc.give);
    $("qrstatus").textContent = L("É uma troca vinda do outro telemóvel. Confirma abaixo e toca em Fazer a troca.");
  } else if (!readCodes(text).codes.length) {
    $("qrstatus").textContent = W("Este código QR não tem uma lista de cartas nem uma troca."); return;
  } else {
    state.friend = text; $("friend").value = text; $("pastebox").open = true;
    $("qrstatus").textContent = W("Lista lida. Toca nas cartas que combinaram, ou põe-nas todas na troca.");
  }
  dealChanged();
}
async function scanQr(file) {
  $("qrstatus").textContent = L("A ler o código QR…");
  try {
    const jsQR = await loadScript("lib/jsQR.js", "jsQR");
    let text = null;
    for (const side of [1400, 900, 2400]) {
      const c = await imageCanvas(file, side);
      const img = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      const r = jsQR(img.data, c.width, c.height, { inversionAttempts: "attemptBoth" });
      c.width = 0; c.height = 0;
      if (r && r.data) { text = r.data; break; }
    }
    if (!text) { $("qrstatus").textContent = L("Não encontrei nenhum código QR nesta fotografia. Aproxima o telemóvel para o código ocupar quase toda a fotografia, ou cola a lista."); return; }
    takeText(text);
  } catch (e) {
    $("qrstatus").textContent = L("Não foi possível ler o código QR aqui. Cola a lista.");
  }
}
$("qrfile").addEventListener("change", () => { const f = $("qrfile").files[0]; if (f) scanQr(f); $("qrfile").value = ""; });
$("showmine").addEventListener("click", () => { mineShown = !mineShown; renderQr(); });
$("qrbtn").addEventListener("click", () => { qrShown = !qrShown; renderQr(); });
