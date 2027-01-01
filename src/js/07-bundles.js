// Optional, same-site JPEG bundles. This source supplies pictures only: it never
// reads or writes an album, a player name, a personal photo or a collection code.
function createBundlePictures(config, sections, onChange, isVisible = () => true, environment = {}) {
  const request = environment.fetch || ((...args) => fetch(...args));
  const later = environment.setTimeout || setTimeout, cancel = environment.clearTimeout || clearTimeout;
  const Abort = environment.AbortController || AbortController, decode = environment.atob || atob;
  const MAX_BODY = 4 * 1024 * 1024, MAX_IMAGE = 262144, ATTEMPTS = 3;
  if (!config || !/^[A-Za-z0-9_-]+$/.test(config.collection || "") ||
      typeof config.version !== "string" || !config.version || config.version.length > 80 ||
      !/^assets\/(?:[A-Za-z0-9_-]+\/)+$/.test(config.base || "")) throw new Error("Invalid picture source");
  const groups = new Map(), groupOf = new Map(), images = new Map();
  for (const section of sections) {
    if (!/^[A-Za-z0-9_-]+$/.test(section.id) || groups.has(section.id) ||
        !Array.isArray(section.codes) || !section.codes.length) throw new Error("Invalid picture section");
    const codes = section.codes.slice();
    for (const code of codes) {
      if (typeof code !== "string" || !code || groupOf.has(code)) throw new Error("Invalid picture code");
      groupOf.set(code, section.id);
    }
    groups.set(section.id, { id: section.id, codes, status: "idle", attempts: 0,
      generation: 0, promise: null, timer: null, reload: false });
  }
  const invalid = () => Object.assign(new Error("Invalid picture bundle"), { permanent: true });
  function jpeg(value) {
    if (typeof value !== "string" || value.length <= 16 || value.length > MAX_IMAGE ||
        value.length % 4 || !value.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
    try { const bytes = decode(value); return bytes.startsWith("\xff\xd8\xff") && bytes.endsWith("\xff\xd9"); }
    catch (e) { return false; }
  }
  async function read(response, state) {
    if (!response.ok) throw Object.assign(new Error("Picture request failed"), { permanent: response.status === 404 });
    if (!/^application\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(response.headers.get("Content-Type") || "") ||
        Number(response.headers.get("Content-Length") || 0) > MAX_BODY) throw invalid();
    let text;
    if (response.body?.getReader) {
      const reader = response.body.getReader(), chunks = []; let size = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > MAX_BODY) { await reader.cancel(); throw invalid(); }
          chunks.push(part.value);
        }
      } finally { reader.releaseLock(); }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      text = new TextDecoder().decode(bytes);
    } else text = await response.text();
    if (text.length > MAX_BODY) throw invalid();
    let data;
    try { data = JSON.parse(text); } catch (e) { throw invalid(); }
    if (!data || data.schema !== (config.schema || "wc26.front-bundle/1") || data.collection !== config.collection ||
        data.version !== config.version || data.section !== state.id || !data.images ||
        typeof data.images !== "object" || Array.isArray(data.images) ||
        !(config.partial ? Object.keys(data.images).every((code) => state.codes.includes(code) && jpeg(data.images[code])) :
          Object.keys(data.images).length === state.codes.length && state.codes.every((code) => Object.hasOwn(data.images, code) && jpeg(data.images[code])))) throw invalid();
    return data.images;
  }
  function load(state) {
    if (!state || state.promise || state.timer || state.attempts >= ATTEMPTS ||
        !["idle", "paused"].includes(state.status)) return;
    const generation = state.generation, current = () => state.generation === generation;
    const controller = new Abort(); let timeout;
    state.status = "loading"; state.attempts++;
    const expired = new Promise((resolve, reject) => {
      timeout = later(() => { controller.abort(); reject(new Error("Picture request timed out")); }, 15000);
    });
    // The race also covers a stalled response body. A late server response cannot
    // replace a later recovery, even when a test/fetch implementation ignores abort.
    const pending = Promise.resolve().then(() => request(config.base + state.id + ".json", {
      signal: controller.signal, cache: state.reload ? "reload" : "default"
    })).then((response) => read(response, state));
    state.promise = Promise.race([pending, expired]).then((data) => {
      if (!current()) return;
      for (const code of state.codes) if (Object.hasOwn(data, code)) images.set(code, "data:image/jpeg;base64," + data[code]);
      state.status = "ready"; state.reload = false;
      if (isVisible(state.id)) onChange();
    }, (error) => {
      if (!current()) return;
      state.status = "failed"; state.reload = true;
      if (error.permanent || state.attempts >= ATTEMPTS) return;
      if (!isVisible(state.id)) { state.status = "paused"; return; }
      state.timer = later(() => {
        state.timer = null;
        if (!current()) return;
        state.status = "paused";
        if (isVisible(state.id)) load(state);
      }, 500 * state.attempts);
    }).finally(() => {
      cancel(timeout);
      if (current()) state.promise = null;
    });
  }
  return {
    picture(code) {
      const state = groups.get(groupOf.get(code));
      if (!state) return "";
      if (!images.has(code)) load(state);
      return images.get(code) || "";
    },
    failed(code, source) {
      const state = groups.get(groupOf.get(code));
      if (!state || !source || images.get(code) !== source) return;
      images.delete(code); state.status = "damaged"; state.reload = true;
    },
    retry() {
      let changed = false;
      for (const state of groups.values()) {
        if (state.promise || !["failed", "paused", "damaged"].includes(state.status)) continue;
        if (state.timer) cancel(state.timer);
        state.timer = null; state.generation++; state.attempts = 0; state.status = "idle";
        for (const code of state.codes) images.delete(code);
        changed = true;
      }
      if (changed) onChange();
    }
  };
}
