// ---- Home screen shortcut and sending the app (always the plain address: never the link to somebody's album) ----
const APP_URL = location.origin + location.pathname;
$("appcopy").addEventListener("click", () => copyText(APP_URL, $("appcopied")));
const dressSend = () => { $("appwa").href = waLink(L("Álbum de cartas e cromos, grátis e sem contas: ") + APP_URL); };
dressSend();
$("insinapp").hidden = !/FBAN|FBAV|Instagram|; wv\)/.test(navigator.userAgent);
let installPrompt = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; $("installgo").hidden = false; });
addEventListener("appinstalled", () => { installPrompt = null; $("installgo").hidden = true; });
$("installgo").addEventListener("click", async () => { if (!installPrompt) return; const p = installPrompt; installPrompt = null; $("installgo").hidden = true; try { await p.prompt(); } catch (e) {} });
