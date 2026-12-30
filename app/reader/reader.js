var IdolosReader = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __esmMin = (fn, res, err) => () => {
		if (err) throw err[0];
		try {
			return fn && (res = fn(fn = 0)), res;
		} catch (e) {
			throw err = [e], e;
		}
	};
	var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
	var __exportAll = (all, flags) => {
		let target = Object.setPrototypeOf({}, null);
		for (var name in all) __defProp(target, name, {
			get: all[name],
			enumerable: true
		});
		if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
		return flags & 2 ? target : Object.preventExtensions(target);
	};
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") {
			for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
		return to;
	};
	var __toCommonJS = (mod) => __hasOwnProp.call(mod, "module.exports") ? mod["module.exports"] : __copyProps(__defProp({}, "__esModule", { value: true }), mod);
	// ../wt-id/src/core/codeParser.ts
	var TO_LETTER = {
		"0": ["O", "D"],
		"1": ["I", "L"],
		"2": ["Z"],
		"5": ["S"],
		"6": ["G"],
		"8": ["B"],
		"4": ["A"],
		"7": ["T"]
	};
	var TO_DIGIT = {
		O: "0",
		Q: "0",
		D: "0",
		I: "1",
		L: "1",
		"|": "1",
		Z: "2",
		S: "5",
		G: "6",
		B: "8",
		T: "7",
		A: "4"
	};
	/**
	* Letter look-alikes seen in practice on reverse-side codes (e.g. a straight-armed
	* Y read as V). At most one such swap is tried per reading, and only the
	* catalogue can make it valid.
	*/
	var LETTER_LOOKALIKE = {
		V: ["Y", "U"],
		Y: ["V"],
		U: ["V", "O"],
		O: [
			"Q",
			"D",
			"C"
		],
		Q: ["O"],
		D: ["O"],
		C: ["G", "O"],
		G: ["C"],
		I: ["L", "T"],
		L: ["I"],
		T: ["I"],
		E: ["F"],
		F: ["E"],
		H: ["N"],
		N: ["H", "M"],
		M: ["N"],
		K: ["X"],
		X: ["K"],
		P: ["R"],
		R: ["P"],
		B: ["R"]
	};
	/** Penalty multiplier applied per repaired character. */
	var SUBSTITUTION_PENALTY = .8;
	function union(a, b) {
		return {
			x0: Math.min(a.x0, b.x0),
			y0: Math.min(a.y0, b.y0),
			x1: Math.max(a.x1, b.x1),
			y1: Math.max(a.y1, b.y1)
		};
	}
	function height(b) {
		return Math.max(1, b.y1 - b.y0);
	}
	function sameLine(a, b) {
		return Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > .5 * Math.min(height(a), height(b));
	}
	function adjacent(a, b) {
		const gap = b.x0 - a.x1;
		return sameLine(a, b) && gap > -.2 * height(a) && gap < 1.6 * Math.max(height(a), height(b));
	}
	/**
	* Position-aware repair of a raw token into "PREFIX NUMBER" or "NUMBER" forms.
	* Returns every plausible reading; the catalogue decides which exist.
	*/
	function repairReadings(raw) {
		const s = raw.toUpperCase().replace(/[^A-Z0-9|]/g, "");
		if (!s || s.length > 7) return [];
		const out = /* @__PURE__ */ new Map();
		const consider = (code, subs) => {
			const prev = out.get(code);
			if (prev === void 0 || subs < prev) out.set(code, subs);
		};
		for (let p = 1; p <= Math.min(4, s.length - 1); p++) {
			const pre = s.slice(0, p);
			const num = s.slice(p);
			if (num.length < 1 || num.length > 3) continue;
			let prefixes = [{
				text: "",
				subs: 0
			}];
			for (const ch of pre) {
				const opts = /[A-Z]/.test(ch) ? [ch] : TO_LETTER[ch] ?? [];
				const sub = /[A-Z]/.test(ch) ? 0 : 1;
				prefixes = prefixes.flatMap((p) => opts.map((o) => ({
					text: p.text + o,
					subs: p.subs + sub
				})));
			}
			if (!prefixes.length) continue;
			let subs = 0;
			let ok = true;
			let digits = "";
			for (const ch of num) if (/[0-9]/.test(ch)) digits += ch;
			else if (TO_DIGIT[ch]) {
				digits += TO_DIGIT[ch];
				subs++;
			} else ok = false;
			if (!ok) continue;
			for (const { text: prefix, subs: psubs } of prefixes) {
				consider(`${prefix} ${digits}`, subs + psubs);
				for (let i = 0; i < prefix.length; i++) for (const alt of LETTER_LOOKALIKE[prefix[i]] ?? []) consider(`${prefix.slice(0, i)}${alt}${prefix.slice(i + 1)} ${digits}`, subs + psubs + 1);
			}
		}
		if (s.length <= 3) {
			let subs = 0;
			let ok = true;
			let digits = "";
			for (const ch of s) if (/[0-9]/.test(ch)) digits += ch;
			else if (TO_DIGIT[ch]) {
				digits += TO_DIGIT[ch];
				subs++;
			} else ok = false;
			if (ok) consider(digits, subs);
		}
		return [...out.entries()].map(([code, substitutions]) => ({
			code,
			substitutions
		}));
	}
	/**
	* Is the marker printed among these words, as whole words? It may be read
	* as its own words in order ("ED", "BR"), as one word ("EDBR", "ED-BR"), or
	* split by the reader at another place ("E", "DBR"), but always starting
	* and ending at word boundaries: the end of one word and the start of the
	* next ("RESERVED" above "BRV 5") are never taken for it.
	*/
	function containsMarker(words, marker) {
		const flat = words.map((w) => w.text.toUpperCase().replace(/[^A-Z0-9]/g, "")).filter(Boolean);
		const target = marker.toUpperCase().replace(/[^A-Z0-9]/g, "");
		if (!target) return false;
		for (let i = 0; i < flat.length; i++) {
			let joined = "";
			for (let j = i; j < flat.length && joined.length < target.length; j++) {
				joined += flat[j];
				if (joined === target) return true;
			}
		}
		return false;
	}
	/**
	* Every catalogue-valid reading of every word and adjacent word pair, without
	* de-duplication. Batch scanning clusters these spatially; single-sticker
	* parsing keeps the best per printed code.
	*/
	/** Character confidence stands in for word confidence when higher, slightly discounted. */
	var CHAR_CONFIDENCE_WEIGHT = .95;
	/** Score multiplier for a suspect reading: followed by a digit-like fragment, or glued from unequal fragments. */
	var TRUNCATION_PENALTY = .6;
	/** Words joined into one code should be about the same height (printed in one type size). */
	var MIN_JOIN_HEIGHT_RATIO = .8;
	function wordConfidence(w) {
		return Math.max(w.confidence, CHAR_CONFIDENCE_WEIGHT * (w.charConfidence ?? 0));
	}
	var DIGIT_LIKE = /^[0-9OQDILZSGBTA|]/;
	/** How far (in reading heights) a glyph may sit before or after a reading and still count as part of it. */
	var STRAY_REACH = 1;
	/** ...and at most this margin on any side: a badge is fitted to its code. */
	var BADGE_MAX_MARGIN = 1.5;
	/** Horizontal text is at least this wide per character read, as a share of its height. */
	var MIN_CHAR_WIDTH = .35;
	/** Does the image show the reading made of words first..last in its badge? (See CodeCandidate.inBadge.) */
	function readInBadge(words, first, last, box, charsRead) {
		const panel = words[first].panel;
		if (!panel) return false;
		for (let k = first + 1; k <= last; k++) {
			const p = words[k].panel;
			if (!p || p.x0 !== panel.x0 || p.y0 !== panel.y0 || p.x1 !== panel.x1 || p.y1 !== panel.y1) return false;
		}
		const h = height(box);
		const sides = [
			box.x0 - panel.x0,
			panel.x1 - box.x1,
			box.y0 - panel.y0,
			panel.y1 - box.y1
		];
		const [left, right, top, bottom] = sides;
		const inside = sides.every((d) => d >= 0);
		const margin = Math.max(left, right) >= .2 * h && Math.max(top, bottom) >= .2 * h;
		const fitted = sides.every((d) => d <= BADGE_MAX_MARGIN * h);
		const horizontal = box.x1 - box.x0 >= MIN_CHAR_WIDTH * charsRead * h;
		return inside && margin && fitted && horizontal;
	}
	/** With one shape per character: does any digit look wider than the letters allow? */
	function wideDigit(inside, code) {
		const chars = code.replace(/ /g, "");
		if (inside.length !== chars.length) return false;
		const width = (b) => b.x1 - b.x0;
		const letters = inside.filter((_, i) => /[A-Z]/.test(chars[i])).map(width).sort((a, b) => a - b);
		if (letters.length < 2) return false;
		const median = letters[Math.floor(letters.length / 2)];
		return inside.some((b, i) => /[0-9]/.test(chars[i]) && width(b) > 1.1 * median);
	}
	/**
	* Compares the image's ink shapes with a reading made of words first..last.
	* Shapes are pooled from the words' own measurements (overlapping windows
	* find the same shape twice, so near-identical centres are merged).
	*/
	function glyphEvidence(words, first, last, box) {
		const gh = height(box);
		const pooled = [];
		for (let k = first; k <= last; k++) {
			const ink = words[k].ink;
			if (!ink) return {
				inside: null,
				stray: false
			};
			for (const b of ink) {
				const cx = (b.x0 + b.x1) / 2;
				const cy = (b.y0 + b.y1) / 2;
				if (!pooled.some((p) => Math.abs((p.x0 + p.x1) / 2 - cx) < .3 * gh && Math.abs((p.y0 + p.y1) / 2 - cy) < .3 * gh)) pooled.push(b);
			}
		}
		const prev = words[first - 1];
		const next = words[last + 1];
		const explainedBefore = Boolean(prev && adjacent(prev.bbox, words[first].bbox));
		const explainedAfter = Boolean(next && adjacent(words[last].bbox, next.bbox));
		const inside = [];
		let stray = false;
		for (const b of pooled) {
			const cx = (b.x0 + b.x1) / 2;
			const cy = (b.y0 + b.y1) / 2;
			if (cy < box.y0 || cy > box.y1) continue;
			if (cx >= box.x0 && cx <= box.x1) inside.push(b);
			else if (cx > box.x1 && cx <= box.x1 + STRAY_REACH * gh && !explainedAfter) stray = true;
			else if (cx < box.x0 && cx >= box.x0 - STRAY_REACH * gh && !explainedBefore) stray = true;
		}
		return {
			inside: inside.sort((a, b) => a.x0 - b.x0),
			stray
		};
	}
	/**
	* Another word right before or after the reading made of words first..last,
	* on its line, other than a second reading of the same print: the reading
	* may be part of longer print.
	*/
	function joinedOnLine(words, first, last) {
		const a = words[first].bbox;
		const b = words[last].bbox;
		const own = union(a, b);
		return words.some((x, k) => (k < first || k > last) && /[A-Za-z0-9|]/.test(x.text) && bboxContainment(x.bbox, own) < .5 && (adjacent(x.bbox, a) || adjacent(b, x.bbox)));
	}
	function extractCandidates(words, catalogue) {
		const clean = words.filter((w) => w.text.trim().length > 0);
		const cornerCode = catalogue.def.back?.code === "corner";
		const maxH = (cornerCode ? clean.filter((w) => w.corner) : clean).reduce((m, w) => Math.max(m, height(w.bbox)), 1);
		const groups = [];
		for (let i = 0; i < clean.length; i++) {
			let raw = "";
			let conf = 100;
			let bbox = null;
			let minH = 1e400;
			let maxHg = 0;
			for (let j = i; j < Math.min(clean.length, i + 3); j++) {
				const w = clean[j];
				if (bbox && !adjacent(clean[j - 1].bbox, w.bbox)) break;
				raw += w.text;
				conf = Math.min(conf, wordConfidence(w));
				bbox = bbox ? union(bbox, w.bbox) : { ...w.bbox };
				minH = Math.min(minH, height(w.bbox));
				maxHg = Math.max(maxHg, height(w.bbox));
				const next = clean[j + 1];
				const truncated = Boolean(next && adjacent(w.bbox, next.bbox) && DIGIT_LIKE.test(next.text.trim()));
				groups.push({
					raw,
					conf,
					bbox,
					truncated,
					irregular: minH / maxHg < MIN_JOIN_HEIGHT_RATIO,
					first: i,
					last: j
				});
			}
		}
		const out = [];
		for (const g of groups) {
			const inCorner = clean.slice(g.first, g.last + 1).every((x) => x.corner === true) && !joinedOnLine(clean, g.first, g.last);
			if (cornerCode && !inCorner) continue;
			if (cornerCode && !/^[0-9](?:.*[0-9])?$/.test(g.raw.replace(/[^A-Za-z0-9|]/g, ""))) continue;
			let evidence;
			for (const r of repairReadings(g.raw)) {
				const matches = catalogue.lookupPrinted(r.code);
				if (!matches.length) continue;
				const longerCodes = cornerCode ? catalogue.longerCodes(r.code).filter((c) => /^[0-9]+$/.test(c)) : catalogue.longerCodes(r.code);
				evidence ?? (evidence = glyphEvidence(clean, g.first, g.last, g.bbox));
				const charsRead = g.raw.replace(/[^A-Za-z0-9|]/g, "").length;
				const glyphsSeen = evidence.inside ? evidence.inside.length : null;
				const wideGlyph = evidence.inside ? wideDigit(evidence.inside, r.code) : false;
				const glyphsDisagree = glyphsSeen !== null && (glyphsSeen !== charsRead || evidence.stray || wideGlyph);
				const compact = r.code.replace(/ /g, "");
				const continuesAfter = longerCodes.some((c) => c.replace(/ /g, "").startsWith(compact));
				const continuesBefore = longerCodes.some((c) => c.replace(/ /g, "").endsWith(compact));
				const atImageEdge = Boolean(clean[g.first].cut?.before && continuesBefore || clean[g.last].cut?.after && continuesAfter);
				const lengthUnconfirmed = longerCodes.length > 0 && (glyphsSeen === null || glyphsDisagree || atImageEdge);
				const prominence = Math.min(1, height(g.bbox) / maxH);
				const ocr = Math.max(0, Math.min(1, g.conf / 100));
				const promFactor = cornerCode ? 1 : /^[0-9]+$/.test(r.code) ? prominence ** 2 : Math.sqrt(prominence);
				const score = ocr * SUBSTITUTION_PENALTY ** r.substitutions * promFactor * (g.truncated || g.irregular ? TRUNCATION_PENALTY : 1);
				out.push({
					printedCode: r.code,
					matches,
					score,
					ocrConfidence: ocr,
					substitutions: r.substitutions,
					prominence,
					raw: g.raw,
					bbox: g.bbox,
					truncated: g.truncated,
					irregular: g.irregular,
					charsRead,
					glyphsSeen,
					strayGlyph: evidence.stray,
					wideGlyph,
					atImageEdge,
					longerCodes,
					glyphsDisagree,
					lengthUnconfirmed,
					inBadge: readInBadge(clean, g.first, g.last, g.bbox, charsRead),
					turned: clean.slice(g.first, g.last + 1).some((x) => x.turned === true),
					inCorner
				});
			}
		}
		return out;
	}
	/** Edition and variant marker text present among these words. */
	function findMarkers(words, catalogue) {
		const clean = words.filter((w) => w.text.trim().length > 0);
		const editionMarkers = catalogue.editionMarkers().filter((m) => containsMarker(clean, m.marker)).map((m) => m.editionId);
		const variantMarkers = /* @__PURE__ */ new Set();
		for (const it of catalogue.def.items) for (const v of it.variants) if (v.backMarker && containsMarker(clean, v.backMarker)) variantMarkers.add(v.id);
		return {
			editionMarkers,
			variantMarkers: [...variantMarkers]
		};
	}
	/** Keep the best candidate per printed code, strongest first. */
	function dedupeByCode(cands) {
		const best = /* @__PURE__ */ new Map();
		for (const c of cands) {
			const prev = best.get(c.printedCode);
			if (!prev || c.score > prev.score) best.set(c.printedCode, c);
		}
		return [...best.values()].sort((a, b) => b.score - a.score);
	}
	/** Fraction of the smaller box covered by the intersection. */
	function bboxContainment(a, b) {
		const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
		const iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
		const area = (x) => Math.max(1e-9, (x.x1 - x.x0) * (x.y1 - x.y0));
		return ix * iy / Math.min(area(a), area(b));
	}
	// ../wt-id/src/core/hash.ts
	/**
	* Deterministic hashing used for idempotency keys and event identifiers.
	*
	* A synchronous SHA-256 is implemented here (FIPS 180-4) so that event IDs can be
	* derived identically on every device, in the browser and in Node, without
	* waiting on WebCrypto. It is verified against the standard test vectors in
	* tests/hash.test.ts. For large binary inputs (photos) prefer sha256HexAsync,
	* which uses WebCrypto when it is available.
	*/
	var K = new Uint32Array([
		0x428a2f98,
		0x71374491,
		0xb5c0fbcf,
		0xe9b5dba5,
		961987163,
		0x59f111f1,
		0x923f82a4,
		0xab1c5ed5,
		0xd807aa98,
		310598401,
		607225278,
		0x550c7dc3,
		0x72be5d74,
		0x80deb1fe,
		0x9bdc06a7,
		0xc19bf174,
		0xe49b69c1,
		0xefbe4786,
		0xfc19dc6,
		604807628,
		770255983,
		0x4a7484aa,
		0x5cb0a9dc,
		0x76f988da,
		0x983e5152,
		0xa831c66d,
		0xb00327c8,
		0xbf597fc7,
		0xc6e00bf3,
		0xd5a79147,
		0x6ca6351,
		338241895,
		666307205,
		773529912,
		0x4d2c6dfc,
		0x53380d13,
		0x650a7354,
		0x766a0abb,
		0x81c2c92e,
		0x92722c85,
		0xa2bfe8a1,
		0xa81a664b,
		0xc24b8b70,
		0xc76c51a3,
		0xd192e819,
		0xd6990624,
		0xf40e3585,
		275423344,
		430227734,
		506948616,
		659060556,
		883997877,
		958139571,
		0x4ed8aa4a,
		0x5b9cca4f,
		0x682e6ff3,
		0x748f82ee,
		0x78a5636f,
		0x84c87814,
		0x8cc70208,
		0x90befffa,
		0xa4506ceb,
		0xbef9a3f7,
		0xc67178f2
	]);
	function rotr(x, n) {
		return x >>> n | x << 32 - n;
	}
	function sha256Bytes(data) {
		const bitLen = data.length * 8;
		const padLen = data.length + 9 + 63 >> 6 << 6;
		const buf = new Uint8Array(padLen);
		buf.set(data);
		buf[data.length] = 128;
		const view = new DataView(buf.buffer);
		view.setUint32(padLen - 8, Math.floor(bitLen / 4294967296), false);
		view.setUint32(padLen - 4, bitLen >>> 0, false);
		const h = new Uint32Array([
			0x6a09e667,
			0xbb67ae85,
			0x3c6ef372,
			0xa54ff53a,
			0x510e527f,
			0x9b05688c,
			528734635,
			0x5be0cd19
		]);
		const w = /* @__PURE__ */ new Uint32Array(64);
		for (let off = 0; off < padLen; off += 64) {
			for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
			for (let i = 16; i < 64; i++) {
				const w15 = w[i - 15];
				const w2 = w[i - 2];
				const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ w15 >>> 3;
				const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ w2 >>> 10;
				w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
			}
			let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
			for (let i = 0; i < 64; i++) {
				const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
				const ch = e & f ^ ~e & g;
				const t1 = hh + S1 + ch + K[i] + w[i] >>> 0;
				const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
				hh = g;
				g = f;
				f = e;
				e = d + t1 >>> 0;
				d = c;
				c = b;
				b = a;
				a = t1 + t2 >>> 0;
			}
			h[0] = h[0] + a >>> 0;
			h[1] = h[1] + b >>> 0;
			h[2] = h[2] + c >>> 0;
			h[3] = h[3] + d >>> 0;
			h[4] = h[4] + e >>> 0;
			h[5] = h[5] + f >>> 0;
			h[6] = h[6] + g >>> 0;
			h[7] = h[7] + hh >>> 0;
		}
		const out = /* @__PURE__ */ new Uint8Array(32);
		const ov = new DataView(out.buffer);
		for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i], false);
		return out;
	}
	function toHex(bytes) {
		let s = "";
		for (const b of bytes) s += b.toString(16).padStart(2, "0");
		return s;
	}
	var encoder = new TextEncoder();
	function sha256Hex(input) {
		return toHex(sha256Bytes(typeof input === "string" ? encoder.encode(input) : input));
	}
	/**
	* Canonical JSON: object keys sorted recursively, no whitespace. Two payloads
	* that are semantically equal always serialise identically, so an idempotency
	* key collision with a different payload can be detected reliably.
	*/
	function canonicalJson(value) {
		if (value === null || typeof value !== "object") {
			if (typeof value === "number" && !Number.isFinite(value)) throw new Error("canonicalJson: non-finite number");
			return JSON.stringify(value) ?? "null";
		}
		if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
		const obj = value;
		return `{${Object.keys(obj).filter((k) => obj[k] !== void 0).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
	}
	/** Short, URL-safe deterministic identifier derived from a namespace and parts. */
	function deterministicId(namespace, ...parts) {
		return `${namespace}_${sha256Hex(canonicalJson([namespace, ...parts])).slice(0, 32)}`;
	}
	// ../wt-id/src/core/resolve.ts
	var DEFAULT_THRESHOLDS = {
		accept: .72,
		reject: .3,
		competitorMargin: .15
	};
	function optionsFor(items, catalogue, variantFilter) {
		const out = [];
		for (const it of items) {
			const variants = variantFilter.length ? it.variants.filter((v) => variantFilter.includes(v.id)) : it.variants;
			for (const v of variants.length ? variants : it.variants) out.push({
				itemId: catalogue.itemId(it.editionId, it.key, v.id),
				editionId: it.editionId,
				key: it.key,
				variant: v.id,
				printedCode: it.printedCode
			});
		}
		return out;
	}
	function resolveDetection(parse, ctx) {
		const t = ctx.thresholds ?? DEFAULT_THRESHOLDS;
		const top = parse.candidates[0];
		const catalogue = ctx.catalogue.ref;
		if (!top) return {
			status: "reject",
			score: 0,
			options: [],
			reasons: ["no-code"],
			editionAssumed: false,
			catalogue
		};
		const reasons = /* @__PURE__ */ new Set();
		let editionAssumed = false;
		let editionBasis;
		let matches = top.matches;
		if (parse.editionMarkers.length) {
			const marked = matches.filter((m) => parse.editionMarkers.includes(m.editionId));
			if (marked.length) {
				matches = marked;
				editionBasis = "marker";
			} else reasons.add("marker-mismatch");
		} else {
			const inActive = matches.filter((m) => m.editionId === ctx.activeEdition);
			const others = matches.filter((m) => m.editionId !== ctx.activeEdition);
			if (inActive.length && !others.length) editionBasis = "single-edition";
			else if (inActive.length) {
				const fits = (m) => ctx.catalogue.isInterchangeable(m.key, m.editionId, ctx.activeEdition);
				const declaredAway = (m) => ctx.packEditions !== void 0 && !ctx.packEditions.includes(m.editionId);
				const open = others.filter((m) => !fits(m) && !declaredAway(m));
				if (open.length) matches = [...inActive, ...open];
				else {
					editionAssumed = true;
					editionBasis = others.every(fits) ? "interchangeable" : "declared-packs";
					matches = inActive;
				}
			}
		}
		if (!matches.some((m) => m.editionId === ctx.activeEdition)) reasons.add("foreign-edition");
		if (new Set(matches.map((m) => `${m.editionId}/${m.key}`)).size > 1) reasons.add("edition-ambiguous");
		const variantFilter = parse.variantMarkers;
		let options = optionsFor(matches, ctx.catalogue, variantFilter);
		if (new Set(options.map((o) => `${o.editionId}/${o.key}`)).size === 1 && options.length > 1) reasons.add("variant-indistinguishable");
		const competitors = parse.candidates.slice(1).filter((c) => c.printedCode !== top.printedCode && c.score >= top.score - t.competitorMargin);
		if (competitors.length) {
			reasons.add("competing-codes");
			for (const c of competitors) {
				const cm = c.matches.filter((m) => m.editionId === ctx.activeEdition);
				options = options.concat(optionsFor(cm.length ? cm : c.matches, ctx.catalogue, variantFilter));
			}
		}
		if (top.glyphsDisagree && !top.lengthUnconfirmed) reasons.add("glyphs-disagree");
		if (!(ctx.catalogue.def.back?.code === "corner" ? top.inCorner : top.inBadge)) reasons.add("no-badge");
		if (top.turned) reasons.add("turned-code");
		if (top.lengthUnconfirmed) {
			reasons.add("possible-missing-character");
			const seen = new Set(options.map((o) => o.itemId));
			for (const code of top.longerCodes) {
				const all = ctx.catalogue.lookupPrinted(code);
				const own = all.filter((m) => m.editionId === ctx.activeEdition);
				for (const o of optionsFor(own.length ? own : all, ctx.catalogue, variantFilter)) if (!seen.has(o.itemId)) {
					seen.add(o.itemId);
					options.push(o);
				}
			}
		}
		for (const o of options) {
			const block = ctx.catalogue.autoAddBlock(o.editionId, ctx.recognizer);
			if (block) reasons.add(block);
		}
		if (top.score < t.reject) return {
			status: "reject",
			score: top.score,
			printedCode: top.printedCode,
			options,
			reasons: ["low-score"],
			editionAssumed,
			editionBasis,
			catalogue,
			bbox: top.bbox
		};
		if (top.score < t.accept) reasons.add("low-score");
		const unique = options.length === 1 ? options[0] : void 0;
		return {
			status: reasons.size === 0 && unique ? "accept" : "review",
			score: top.score,
			printedCode: top.printedCode,
			itemId: unique?.itemId,
			options,
			reasons: [...reasons],
			editionAssumed,
			editionBasis,
			catalogue,
			bbox: top.bbox
		};
	}
	// ../wt-id/src/core/batch.ts
	function centre(b) {
		return {
			x: (b.x0 + b.x1) / 2,
			y: (b.y0 + b.y1) / 2
		};
	}
	function clusterCandidates(cands) {
		const sorted = [...cands].sort((a, b) => b.score - a.score);
		const clusters = [];
		for (const c of sorted) {
			const hit = clusters.find((k) => bboxContainment(k.bbox, c.bbox) > .5);
			if (hit) {
				hit.members.push(c);
				hit.bbox = union(hit.bbox, c.bbox);
			} else clusters.push({
				bbox: { ...c.bbox },
				members: [c]
			});
		}
		return clusters;
	}
	/** Readings of this code in one cluster that do not overlap each other: the cluster may hold several copies. */
	function mergedSeparateReadings(k, code) {
		const same = k.members.filter((m) => m.printedCode === code);
		for (let i = 0; i < same.length; i++) for (let j = i + 1; j < same.length; j++) if (bboxContainment(same[i].bbox, same[j].bbox) < .5) return true;
		return false;
	}
	function uncertainQuantity(d) {
		if (d.status === "reject" || d.reasons.includes("uncertain-quantity")) return d;
		return {
			...d,
			status: "review",
			reasons: [...d.reasons, "uncertain-quantity"]
		};
	}
	/** Row-major reading order with a row tolerance of half the code height. */
	function readingOrder$1(a, b) {
		const ca = centre(a.bbox);
		const cb = centre(b.bbox);
		const tol = .5 * Math.max(a.bbox.y1 - a.bbox.y0, b.bbox.y1 - b.bbox.y0);
		if (Math.abs(ca.y - cb.y) > tol) return ca.y - cb.y;
		return ca.x - cb.x;
	}
	function processBatch(words, opt) {
		const clusters = clusterCandidates(extractCandidates(words, opt.catalogue)).sort(readingOrder$1);
		const ordinals = /* @__PURE__ */ new Map();
		const detections = [];
		for (const k of clusters) {
			const cands = dedupeByCode(k.members);
			const top = cands[0];
			const n = (ordinals.get(top.printedCode) ?? 0) + 1;
			ordinals.set(top.printedCode, n);
			const region = `${top.printedCode}#${n}`;
			const h = Math.max(1, k.bbox.y1 - k.bbox.y0);
			const r = (opt.markerRadius ?? 4) * h;
			let detection = resolveDetection({
				candidates: cands,
				...findMarkers(words.filter((w) => {
					const c = centre(w.bbox);
					const kc = centre(k.bbox);
					return Math.abs(c.x - kc.x) <= r && Math.abs(c.y - kc.y) <= r;
				}), opt.catalogue)
			}, {
				catalogue: opt.catalogue,
				activeEdition: opt.activeEdition,
				packEditions: opt.packEditions,
				thresholds: opt.thresholds,
				recognizer: opt.provenance
			});
			if (mergedSeparateReadings(k, top.printedCode)) detection = uncertainQuantity(detection);
			detections.push({
				detectionId: deterministicId("det", opt.photoSha256, region),
				region,
				bbox: k.bbox,
				detection: opt.provenance ? {
					...detection,
					provenance: opt.provenance
				} : detection
			});
		}
		for (let i = 0; i < detections.length; i++) for (let j = i + 1; j < detections.length; j++) {
			const a = detections[i];
			const b = detections[j];
			if (a.detection.printedCode !== b.detection.printedCode || bboxContainment(a.bbox, b.bbox) === 0) continue;
			a.detection = uncertainQuantity(a.detection);
			b.detection = uncertainQuantity(b.detection);
		}
		const count = (s) => detections.filter((d) => d.detection.status === s).length;
		const result = {
			photoSha256: opt.photoSha256,
			detections,
			accepted: count("accept"),
			review: count("review"),
			rejected: count("reject")
		};
		if (opt.expectedCount !== void 0) {
			result.expected = opt.expectedCount;
			const found = detections.filter((d) => d.detection.status !== "reject").length;
			result.missing = Math.max(0, opt.expectedCount - found);
		}
		return result;
	}
	var SEGMENT = /^[a-z0-9][a-z0-9-]{0,31}$/;
	var CANONICAL_KEY = /^[A-Z0-9][A-Z0-9-]{0,15}$/;
	var VARIANT = /^[a-z][a-z0-9-]{0,23}$/;
	var InvalidItemIdError = class extends Error {
		constructor(message) {
			super(message);
			this.name = "InvalidItemIdError";
		}
	};
	function check(ref) {
		if (!SEGMENT.test(ref.collection)) throw new InvalidItemIdError(`bad collection "${ref.collection}"`);
		if (ref.edition !== "*" && !SEGMENT.test(ref.edition)) throw new InvalidItemIdError(`bad edition "${ref.edition}"`);
		if (!CANONICAL_KEY.test(ref.key)) throw new InvalidItemIdError(`bad canonical key "${ref.key}"`);
		if (!VARIANT.test(ref.variant)) throw new InvalidItemIdError(`bad variant "${ref.variant}"`);
	}
	function formatItemId(ref) {
		check(ref);
		return `cg1:${ref.collection}/${ref.edition}/${ref.key}/${ref.variant}`;
	}
	function parseItemId(id) {
		const m = /^cg1:([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(id);
		if (!m) throw new InvalidItemIdError(`not a cg1 item id: "${id}"`);
		const ref = {
			collection: m[1],
			edition: m[2],
			key: m[3],
			variant: m[4]
		};
		check(ref);
		return ref;
	}
	/** Edition-independent identity of an item, used for cross-edition comparison. */
	function canonicalItemId(idOrRef) {
		return formatItemId({
			...typeof idOrRef === "string" ? parseItemId(idOrRef) : idOrRef,
			edition: "*"
		});
	}
	// ../wt-id/src/core/recognitionAcceptance.ts
	/**
	* The least a record must show (docs/ACCEPTANCE_BENCHMARK.md, adopted by the
	* owner on 19 December 2026): the interim sample size and accuracy bound.
	* The owner may ask for more; never less. Wrong automatic additions and
	* inventory loss must be zero.
	*/
	var ACCEPTANCE_FLOOR = {
		presentations: 1200,
		accuracyLowerBound: .95
	};
	var isObj = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
	var text = (x) => typeof x === "string" && x.trim().length > 0;
	var count = (x) => typeof x === "number" && Number.isInteger(x) && x >= 0;
	function isDate(x) {
		if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
		const d = /* @__PURE__ */ new Date(`${x}T00:00:00Z`);
		return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x;
	}
	/** What is wrong with a record; empty when it meets every gate. */
	function acceptanceProblems(a) {
		if (!isObj(a)) return ["not a record"];
		const out = [];
		if (a.schema !== "cromo.recognition-acceptance/1") out.push("unknown record format");
		if (!text(a.collection)) out.push("no collection");
		if (!text(a.edition)) out.push("no edition");
		const c = a.catalogue;
		if (!isObj(c) || !text(c.version) || typeof c.digest !== "string" || !/^[0-9a-f]{16}$/.test(c.digest)) out.push("catalogue version or digest missing or malformed");
		const r = a.recognizer;
		if (!isObj(r) || ![
			"engine",
			"engineVersion",
			"model",
			"modelVersion",
			"pipeline"
		].every((k) => text(r[k]))) out.push("reader not fully named");
		const m = a.measured;
		if (!isObj(m)) out.push("no measurement");
		else {
			if (m.stickers !== "real") out.push("not measured on real stickers");
			if (!count(m.presentations) || m.presentations < ACCEPTANCE_FLOOR.presentations) out.push(`fewer than ${ACCEPTANCE_FLOOR.presentations} presentations`);
			if (typeof m.accuracyLowerBound !== "number" || !(m.accuracyLowerBound >= ACCEPTANCE_FLOOR.accuracyLowerBound && m.accuracyLowerBound <= 1)) out.push("accuracy lower bound under 95% or not a share");
			if (m.wrongAutoAdds !== 0) out.push("wrong automatic additions are not zero");
			if (m.inventoryLoss !== 0) out.push("inventory loss is not zero");
			if (!text(m.measuredBy)) out.push("no one named as having measured it");
			if (!text(m.report)) out.push("no report");
		}
		const ap = a.approved;
		if (!isObj(ap) || ap.by !== "owner") out.push("not approved by the owner");
		if (!isObj(ap) || !isDate(ap.on)) out.push("no valid approval date");
		return out;
	}
	/** Does a valid record cover a reading in `edition` of catalogue `ref`, from `reader`? */
	function acceptanceCovers(a, ref, edition, reader) {
		if (!reader) return false;
		const r = a.recognizer;
		return a.collection === ref.id && a.edition === edition && a.catalogue.digest === ref.digest && a.catalogue.version === ref.version && r.engine === reader.engine && r.engineVersion === reader.engineVersion && r.model === reader.model && r.modelVersion === reader.modelVersion && r.pipeline === reader.pipeline;
	}
	// \0@oxc-project+runtime@0.163.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.163.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, e) {
		if ("object" != _typeof(t) || !t) return t;
		var r;
		if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
			var i = r.call(t, e || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === e ? String : Number)(t);
	}
	// \0@oxc-project+runtime@0.163.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.163.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// ../wt-id/src/core/catalogue.ts
	/**
	* Collection catalogues: the data that turns a printed reverse-side code into
	* an item identity.
	*
	* Nothing about a particular publisher or edition is hard-coded. A collection
	* definition lists canonical items and their physical variants, and each
	* regional edition declares which items it contains, its edition-only extras,
	* any printed-code differences, an optional reverse-side marker, and which
	* other editions' stickers physically fit its album.
	*/
	var CatalogueError = class extends Error {
		constructor(message) {
			super(message);
			this.name = "CatalogueError";
		}
	};
	/**
	* Normalise a printed code to "PREFIX NUMBER", "NUMBER" or "NUMBERLETTER".
	* "alf7", "ALF-7", "ALF  7" -> "ALF 7"; "00" -> "00"; "1p", "1 P" -> "1P"
	* (a parallel marked after its number). Leading zeros are kept: "00" and
	* "0" are different stickers in many collections.
	*/
	function normalizePrintedCode(raw) {
		const s = raw.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
		const m = /^([A-Z]{1,4})\s*([0-9]{1,3})$/.exec(s);
		if (m) return `${m[1]} ${m[2]}`;
		const n = /^([0-9]{1,3})$/.exec(s);
		if (n) return n[1];
		const p = /^([0-9]{1,3})\s*([A-Z])$/.exec(s);
		if (p) return `${p[1]}${p[2]}`;
		return null;
	}
	function defaultPrintedCode(key) {
		return key.replace("-", " ");
	}
	var Catalogue = class Catalogue {
		constructor(def, options = {}) {
			_defineProperty(this, "def", void 0);
			_defineProperty(
				this,
				/** Which catalogue, and exactly which content of it, resolved a reading. */
				"ref",
				void 0
			);
			_defineProperty(this, "byEdition", /* @__PURE__ */ new Map());
			_defineProperty(this, "printedIndex", /* @__PURE__ */ new Map());
			_defineProperty(this, "editionById", /* @__PURE__ */ new Map());
			_defineProperty(
				this,
				/** Valid recognition acceptances given to this catalogue (they may cover other catalogues). */
				"acceptances",
				void 0
			);
			_defineProperty(
				this,
				/** Acceptances refused as invalid, with why: they count for nothing. */
				"rejectedAcceptances",
				void 0
			);
			_defineProperty(this, "longerIndex", null);
			this.def = def;
			Catalogue.validate(def);
			this.ref = {
				id: def.id,
				version: def.version ?? "unversioned",
				digest: sha256Hex(canonicalJson(def)).slice(0, 16)
			};
			const good = [];
			const bad = [];
			for (const record of options.acceptances ?? []) {
				const problems = acceptanceProblems(record);
				if (problems.length) bad.push({
					record,
					problems
				});
				else good.push(record);
			}
			this.acceptances = good;
			this.rejectedAcceptances = bad;
			const baseByKey = new Map(def.items.map((i) => [i.key, i]));
			for (const ed of def.editions) {
				this.editionById.set(ed.id, ed);
				const items = /* @__PURE__ */ new Map();
				const baseKeys = ed.includes === "all" ? def.items.map((i) => i.key) : ed.includes;
				const add = (item, exclusive) => {
					const printedCode = normalizePrintedCode(ed.printedCodes?.[item.key] ?? defaultPrintedCode(item.key));
					if (!printedCode) throw new CatalogueError(`edition ${ed.id}: unprintable code for ${item.key}`);
					const entry = {
						editionId: ed.id,
						key: item.key,
						section: item.section,
						printedCode,
						variants: item.variants,
						exclusive
					};
					items.set(item.key, entry);
					const list = this.printedIndex.get(printedCode) ?? [];
					list.push(entry);
					this.printedIndex.set(printedCode, list);
				};
				for (const k of baseKeys) add(baseByKey.get(k), false);
				for (const x of ed.exclusives ?? []) add(x, true);
				this.byEdition.set(ed.id, items);
			}
		}
		static validate(def) {
			if (def.schema !== "cromo.collection/1") throw new CatalogueError(`unsupported schema ${String(def.schema)}`);
			const okStatus = (x) => x === void 0 || x === "provisional" || x === "verified";
			if (!okStatus(def.status)) throw new CatalogueError(`unknown status ${String(def.status)}`);
			for (const ed of def.editions) if (!okStatus(ed.status)) throw new CatalogueError(`edition ${ed.id}: unknown status ${String(ed.status)}`);
			const keys = /* @__PURE__ */ new Set();
			const checkItem = (i, where) => {
				if (!i.variants.length) throw new CatalogueError(`${where}: item ${i.key} has no variants`);
				const vids = /* @__PURE__ */ new Set();
				for (const v of i.variants) {
					if (vids.has(v.id)) throw new CatalogueError(`${where}: item ${i.key} repeats variant ${v.id}`);
					vids.add(v.id);
				}
				formatItemId({
					collection: def.id,
					edition: "*",
					key: i.key,
					variant: i.variants[0].id
				});
			};
			for (const i of def.items) {
				if (keys.has(i.key)) throw new CatalogueError(`duplicate canonical key ${i.key}`);
				keys.add(i.key);
				checkItem(i, "items");
			}
			const editionIds = new Set(def.editions.map((e) => e.id));
			if (editionIds.size !== def.editions.length) throw new CatalogueError("duplicate edition id");
			for (const ed of def.editions) {
				const printed = /* @__PURE__ */ new Map();
				const edKeys = new Set(ed.includes === "all" ? keys : ed.includes);
				for (const k of edKeys) if (!keys.has(k)) throw new CatalogueError(`edition ${ed.id} includes unknown ${k}`);
				for (const x of ed.exclusives ?? []) {
					if (keys.has(x.key) || edKeys.has(x.key)) throw new CatalogueError(`edition ${ed.id}: exclusive ${x.key} collides`);
					checkItem(x, `edition ${ed.id}`);
					edKeys.add(x.key);
				}
				for (const k of edKeys) {
					const code = normalizePrintedCode(ed.printedCodes?.[k] ?? defaultPrintedCode(k));
					if (!code) throw new CatalogueError(`edition ${ed.id}: bad printed code for ${k}`);
					const prev = printed.get(code);
					if (prev) throw new CatalogueError(`edition ${ed.id}: printed code "${code}" used by ${prev} and ${k}`);
					printed.set(code, k);
				}
				for (const other of ed.interchangeableWith ?? []) if (!editionIds.has(other)) throw new CatalogueError(`edition ${ed.id}: unknown interchangeable edition ${other}`);
			}
			const sections = new Set([...def.items, ...def.editions.flatMap((e) => e.exclusives ?? [])].map((i) => i.section));
			for (const x of def.apart ?? []) if (!sections.has(x)) throw new CatalogueError(`apart: unknown section ${x}`);
			if (def.goals) {
				if (!def.goals.length) throw new CatalogueError("goals: none listed");
				const goalIds = /* @__PURE__ */ new Set();
				for (const g of def.goals) {
					if (goalIds.has(g.id)) throw new CatalogueError(`goals: ${g.id} twice`);
					goalIds.add(g.id);
					if (!g.sections.length) throw new CatalogueError(`goal ${g.id}: no sections`);
					for (const x of g.sections) if (!sections.has(x)) throw new CatalogueError(`goal ${g.id}: unknown section ${x}`);
				}
			}
		}
		/**
		* Which cards may pay for which in a swap: '' for most, the section's own
		* id for a section kept apart (CollectionDef.apart). Unknown keys: ''.
		*/
		swapGroup(key) {
			const apart = this.def.apart;
			if (!apart?.length) return "";
			const item = this.def.items.find((i) => i.key === key) ?? this.def.editions.flatMap((e) => e.exclusives ?? []).find((i) => i.key === key);
			return item && apart.includes(item.section) ? item.section : "";
		}
		/** The goal with this id, else the default (the first); null when the collection has none. */
		goal(id) {
			const goals = this.def.goals;
			if (!goals?.length) return null;
			return goals.find((g) => g.id === id) ?? goals[0];
		}
		get id() {
			return this.def.id;
		}
		/**
		* May a reading in this edition, from `reader`, be added without the
		* collector's tap? Never when the collection or edition is marked
		* provisional. Synthetic test collections are the project's own, so they
		* need nothing more. A real collection needs both marked verified, and a
		* recognition acceptance for exactly this catalogue, edition and reader.
		*/
		autoAddBlock(editionId, reader) {
			const ed = this.editionById.get(editionId);
			if (!ed || this.def.status === "provisional" || ed.status === "provisional") return "catalogue-unverified";
			if (this.def.synthetic) return null;
			if (this.def.status !== "verified" || ed.status !== "verified") return "catalogue-unverified";
			return this.acceptances.some((a) => acceptanceCovers(a, this.ref, editionId, reader)) ? null : "recognition-unaccepted";
		}
		autoAddAllowed(editionId, reader) {
			return this.autoAddBlock(editionId, reader) === null;
		}
		editions() {
			return this.def.editions;
		}
		edition(id) {
			const ed = this.editionById.get(id);
			if (!ed) throw new CatalogueError(`unknown edition ${id}`);
			return ed;
		}
		itemsInEdition(editionId) {
			const m = this.byEdition.get(editionId);
			if (!m) throw new CatalogueError(`unknown edition ${editionId}`);
			return [...m.values()];
		}
		item(editionId, key) {
			return this.byEdition.get(editionId)?.get(key);
		}
		/** Every edition item whose reverse carries this printed code. */
		lookupPrinted(printedCode) {
			const norm = normalizePrintedCode(printedCode);
			return norm ? this.printedIndex.get(norm) ?? [] : [];
		}
		/**
		* Printed codes (any edition) that turn into this code when one character is
		* lost: "BRV 1" for "BRV 10".."BRV 18", and "BRV 2" for "BRV 12". A reading of
		* such a code may be a longer code the camera did not fully see.
		*/
		longerCodes(printedCode) {
			const norm = normalizePrintedCode(printedCode);
			if (!norm) return [];
			if (!this.longerIndex) {
				const compact = (c) => c.replace(/ /g, "");
				const byCompact = /* @__PURE__ */ new Map();
				for (const code of this.printedIndex.keys()) byCompact.set(compact(code), code);
				const index = /* @__PURE__ */ new Map();
				for (const code of this.printedIndex.keys()) {
					const c = compact(code);
					for (let i = 0; i < c.length; i++) {
						const shorter = byCompact.get(c.slice(0, i) + c.slice(i + 1));
						if (!shorter || shorter === code) continue;
						const set = index.get(shorter) ?? /* @__PURE__ */ new Set();
						set.add(code);
						index.set(shorter, set);
					}
				}
				this.longerIndex = new Map([...index].map(([k, v]) => [k, [...v].sort((a, b) => a.localeCompare(b, "en", { numeric: true }))]));
			}
			return this.longerIndex.get(norm) ?? [];
		}
		/** Back markers present in the catalogue, used by the parser to spot edition text. */
		editionMarkers() {
			return this.def.editions.filter((e) => e.backMarker).map((e) => ({
				editionId: e.id,
				marker: e.backMarker
			}));
		}
		itemId(editionId, key, variant) {
			const item = this.item(editionId, key);
			if (!item) throw new CatalogueError(`${key} is not in edition ${editionId}`);
			if (!item.variants.some((v) => v.id === variant)) throw new CatalogueError(`${key} has no variant ${variant} in edition ${editionId}`);
			return formatItemId({
				collection: this.def.id,
				edition: editionId,
				key,
				variant
			});
		}
		/**
		* Can a physical sticker printed for `from` be pasted into an album of `to`?
		* Only when the editions are the same, or `to` declares `from` interchangeable
		* and the item exists in both. Edition-only extras never cross over implicitly.
		*/
		isInterchangeable(key, from, to) {
			if (from === to) return this.item(from, key) !== void 0;
			if (!(this.edition(to).interchangeableWith ?? []).includes(from)) return false;
			const a = this.item(from, key);
			const b = this.item(to, key);
			return Boolean(a && b && !a.exclusive && !b.exclusive);
		}
		canonicalOf(itemId) {
			return canonicalItemId(itemId);
		}
	};
	var IDOLOS_SECTION = "CARDS";
	var run = (from, to, key) => Array.from({ length: to - from + 1 }, (_, k) => key(from + k));
	/** Every card's key, by section, in album order. */
	var IDOLOS_SECTIONS = [
		{
			id: IDOLOS_SECTION,
			keys: run(1, 252, String)
		},
		{
			id: "SPECIAL",
			keys: [
				"F-1",
				...run(1, 9, (n) => `S-${n}`),
				...run(1, 3, (n) => `BV-${n}`)
			]
		},
		{
			id: "POWER",
			keys: [...run(1, 18, (n) => `${n}P`), ...run(208, 225, (n) => `${n}P`)]
		},
		{
			id: "AUTOGRAPH",
			keys: run(1, 13, (n) => `AU-${n}`)
		}
	];
	/** Autographs are swapped only for autographs. */
	var IDOLOS_APART = ["AUTOGRAPH"];
	/** The four progress goals: 252, 265, 301 and 314 cards. The first is the default. */
	var IDOLOS_GOALS = [
		{
			id: "numbered",
			sections: [IDOLOS_SECTION]
		},
		{
			id: "specials",
			sections: [IDOLOS_SECTION, "SPECIAL"]
		},
		{
			id: "no-autographs",
			sections: [
				IDOLOS_SECTION,
				"SPECIAL",
				"POWER"
			]
		},
		{
			id: "all",
			sections: [
				IDOLOS_SECTION,
				"SPECIAL",
				"POWER",
				"AUTOGRAPH"
			]
		}
	];
	var IDOLOS_NOTICE = "Unofficial; not affiliated with Panini, Liga Portugal, the Sindicato dos Jogadores or any club or player.";
	/** A standard trading card is 63 x 88 mm. */
	var IDOLOS_ASPECT = .716;
	var items = () => IDOLOS_SECTIONS.flatMap((s) => s.keys.map((key) => ({
		key,
		section: s.id,
		variants: [{ id: "base" }]
	})));
	var idolosCollection = {
		schema: "cromo.collection/1",
		id: "idolospt2627",
		version: "2026.12.1-candidate",
		name: "Ídolos trading cards 2026-27 (unofficial outline)",
		synthetic: false,
		status: "provisional",
		rights: {
			source: "Card codes only. 1 to 252: the count stated in the owner's binder. Specials, Power and autographs: the code ranges of the count reconciliation relayed in #26, from secondary indexes (ranges only, nothing else copied). Docs: docs/catalogue/IDOLOS_TEST.md. To be checked against the printed guide in the starter pack",
			licence: "Outline project-owned",
			note: IDOLOS_NOTICE
		},
		items: items(),
		editions: [{
			id: "pt",
			countries: ["PT"],
			defaultLocale: "pt-PT",
			includes: "all",
			interchangeableWith: [],
			status: "provisional"
		}],
		back: {
			code: "corner",
			aspect: IDOLOS_ASPECT
		},
		goals: IDOLOS_GOALS.map((g) => ({
			id: g.id,
			sections: [...g.sections]
		})),
		apart: [...IDOLOS_APART]
	};
	// ../wt-id/src/ocr/preprocess.ts
	var DEFAULT_PREPROCESS = {
		binarize: true,
		invert: false,
		lowPercentile: .02,
		highPercentile: .98
	};
	function toLuma(p) {
		const out = new Uint8ClampedArray(p.width * p.height);
		for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = p.data[i] * 77 + p.data[i + 1] * 150 + p.data[i + 2] * 29 >> 8;
		return out;
	}
	function histogram(l) {
		const h = /* @__PURE__ */ new Uint32Array(256);
		for (const v of l) h[v]++;
		return h;
	}
	function percentile(h, total, q) {
		const target = q * total;
		let acc = 0;
		for (let v = 0; v < 256; v++) {
			acc += h[v];
			if (acc >= target) return v;
		}
		return 255;
	}
	/** Otsu's method: threshold maximising between-class variance. */
	function otsu(h, total) {
		let sum = 0;
		for (let v = 0; v < 256; v++) sum += v * h[v];
		let sumB = 0;
		let wB = 0;
		let best = 0;
		let threshold = 127;
		for (let v = 0; v < 256; v++) {
			wB += h[v];
			if (wB === 0) continue;
			const wF = total - wB;
			if (wF === 0) break;
			sumB += v * h[v];
			const mB = sumB / wB;
			const mF = (sum - sumB) / wF;
			const between = wB * wF * (mB - mF) ** 2;
			if (between > best) {
				best = between;
				threshold = v;
			}
		}
		return threshold;
	}
	/**
	* Text skew in degrees (projection-profile method on horizontal edges).
	* Positive means lines descend to the right (canvas y points down); rotate
	* the image by the negative angle to straighten it. Returns 0 when there is
	* too little structure to tell.
	*/
	function estimateSkew(l, w, h, maxDeg = 15) {
		const pts = [];
		for (let y = 1; y < h - 1; y += 2) for (let x = 0; x < w; x += 2) if (Math.abs(l[(y + 1) * w + x] - l[(y - 1) * w + x]) > 48) pts.push(x, y);
		if (pts.length < 80) return 0;
		const bins = new Float64Array(h + 2 * w + 2);
		const score = (deg) => {
			const t = deg * Math.PI / 180;
			const sn = Math.sin(t);
			const cs = Math.cos(t);
			bins.fill(0);
			for (let i = 0; i < pts.length; i += 2) bins[Math.round(pts[i + 1] * cs - pts[i] * sn) + w + 1]++;
			let ss = 0;
			for (const b of bins) ss += b * b;
			return ss;
		};
		let best = 0;
		let bestScore = score(0);
		for (let d = -maxDeg; d <= maxDeg; d += 1) {
			const sc = score(d);
			if (sc > bestScore * 1.0001) {
				best = d;
				bestScore = sc;
			}
		}
		const coarse = best;
		for (let d = coarse - .75; d <= coarse + .75; d += .25) {
			const sc = score(d);
			if (sc > bestScore) {
				best = d;
				bestScore = sc;
			}
		}
		return best;
	}
	function findDarkPanels(l, w, h, threshold = otsu(histogram(l), l.length), minHeightFraction = .12) {
		const C = 4;
		const gw = Math.floor(w / C);
		const gh = Math.floor(h / C);
		if (gw < 4 || gh < 4) return [];
		const dark = new Uint8Array(gw * gh);
		for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
			let n = 0;
			for (let y = gy * C; y < gy * C + C; y++) for (let x = gx * C; x < gx * C + C; x++) if (l[y * w + x] <= threshold) n++;
			dark[gy * gw + gx] = n >= 8 ? 1 : 0;
		}
		const label = new Int32Array(gw * gh).fill(-1);
		const out = [];
		const stack = [];
		for (let start = 0; start < dark.length; start++) {
			if (!dark[start] || label[start] >= 0) continue;
			let x0 = gw;
			let y0 = gh;
			let x1 = -1;
			let y1 = -1;
			let count = 0;
			let border = false;
			stack.push(start);
			label[start] = start;
			while (stack.length) {
				const i = stack.pop();
				const x = i % gw;
				const y = (i - x) / gw;
				count++;
				if (x === 0 || y === 0 || x === gw - 1 || y === gh - 1) border = true;
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
				for (const j of [
					x > 0 ? i - 1 : -1,
					x < gw - 1 ? i + 1 : -1,
					y > 0 ? i - gw : -1,
					y < gh - 1 ? i + gw : -1
				]) if (j >= 0 && dark[j] && label[j] < 0) {
					label[j] = start;
					stack.push(j);
				}
			}
			const bw = x1 - x0 + 1;
			const bh = y1 - y0 + 1;
			if (!border && bh >= Math.max(4, gh * minHeightFraction) && bw >= bh && count / (bw * bh) >= .45 && bw * bh <= gw * gh * .6) out.push({
				x0: x0 * C,
				y0: y0 * C,
				x1: Math.min(w, (x1 + 1) * C),
				y1: Math.min(h, (y1 + 1) * C)
			});
		}
		return out;
	}
	function borderMean(l, w, h) {
		let s = 0;
		let n = 0;
		const band = Math.max(1, Math.round(Math.min(w, h) * .06));
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < band || y < band || x >= w - band || y >= h - band) {
			s += l[y * w + x];
			n++;
		}
		return n ? s / n : 255;
	}
	function sharpness(l, w, h) {
		let s = 0;
		let n = 0;
		for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
			const lap = 4 * l[y * w + x] - l[y * w + x - 1] - l[y * w + x + 1] - l[(y - 1) * w + x] - l[(y + 1) * w + x];
			s += Math.abs(lap);
			n++;
		}
		return n ? s / n : 0;
	}
	/** Returns a new RGBA buffer ready for OCR, plus quality indicators. */
	function preprocess(p, opt = {}) {
		const o = {
			...DEFAULT_PREPROCESS,
			...opt
		};
		const { width: w, height: h } = p;
		const l = toLuma(p);
		const total = l.length;
		let glareCount = 0;
		let sumL = 0;
		for (const v of l) {
			if (v >= 250) glareCount++;
			sumL += v;
		}
		const inverted = o.invert === "auto" ? borderMean(l, w, h) < 110 : o.invert;
		if (inverted) for (let i = 0; i < total; i++) l[i] = 255 - l[i];
		const hist = histogram(l);
		const lo = percentile(hist, total, o.lowPercentile);
		const scale = 255 / (Math.max(lo + 1, percentile(hist, total, o.highPercentile)) - lo);
		for (let i = 0; i < total; i++) l[i] = Math.max(0, Math.min(255, Math.round((l[i] - lo) * scale)));
		let threshold = null;
		if (o.binarize) {
			threshold = otsu(histogram(l), total);
			for (let i = 0; i < total; i++) l[i] = l[i] > threshold ? 255 : 0;
		}
		const data = new Uint8ClampedArray(total * 4);
		for (let i = 0, j = 0; j < total; i += 4, j++) {
			data[i] = data[i + 1] = data[i + 2] = l[j];
			data[i + 3] = 255;
		}
		return {
			pixels: {
				data,
				width: w,
				height: h
			},
			report: {
				inverted,
				threshold,
				meanLuma: sumL / total,
				glare: glareCount / total,
				sharpness: sharpness(toLuma(p), w, h)
			}
		};
	}
	// ../wt-id/src/ocr/cards.ts
	/**
	* Finding trading cards in a photo. A card prints its number small in its own
	* bottom-right corner (ocr/corner.ts), so the number can be read only once
	* the card itself is framed: in the owner's photos (29 December 2026) a card
	* filled about half the photo, and the photo's corner was the table.
	*
	* Card backs are light, laid on a darker surface. On a small copy of the
	* photo, the light parts are joined into shapes; a shape is a card when it is
	* card-sized, card-shaped (allowing a few degrees of turn), solid once the
	* print and picture inside it are filled in, and wholly inside the photo. A
	* shape that runs off the photo is not taken: a cloth or a table edge does,
	* and so does a card that fills the frame, which the scanner then reads as
	* the whole photo, as before.
	*
	* Cards laid touching are one shape and are not split: the one whose corner
	* is the shape's corner is read, and the other is not (missed, never read
	* wrong). Lay cards with a gap between them.
	*/
	/** The small copy's longer side, in pixels: enough to find cards of a sixth of the photo's height. */
	var FIND_SIDE = 320;
	/** A card's width over its height: 0.716 upright. Turned up to about 12°, its box lies between these. */
	var RATIO = {
		min: .55,
		max: .92
	};
	/** A card covers at least this share of the photo: up to about a dozen cards in one photo. */
	var MIN_AREA = .02;
	/** Filled in, a card covers at least this share of its box (a card turned 12° covers about 0.7). */
	var MIN_SOLID = .68;
	/** Margin added round each card found, as a share of its size, so its border and corner are kept. */
	var MARGIN = .025;
	/**
	* The cards in a photo of light card backs on a darker surface, in reading
	* order (top row first, left to right), as boxes in the photo's pixels with
	* a small margin. None when no shape is a card wholly inside the photo.
	*/
	function findCards(l, w, h) {
		const step = Math.max(1, Math.ceil(Math.max(w, h) / FIND_SIDE));
		const sw = Math.floor(w / step);
		const sh = Math.floor(h / step);
		if (sw < 8 || sh < 8) return [];
		const small = new Uint8ClampedArray(sw * sh);
		for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
			let sum = 0;
			for (let dy = 0; dy < step; dy++) {
				const row = (y * step + dy) * w + x * step;
				for (let dx = 0; dx < step; dx++) sum += l[row + dx];
			}
			small[y * sw + x] = Math.round(sum / (step * step));
		}
		const hist = histogram(small);
		const split = otsu(hist, small.length);
		const lightest = percentile(hist, small.length, .995);
		if (lightest - split < 40) return [];
		const cut = (split + lightest) / 2;
		const light = new Uint8Array(sw * sh);
		for (let k = 0; k < small.length; k++) light[k] = small[k] >= cut ? 1 : 0;
		const label = new Int32Array(sw * sh);
		const shapes = [];
		const stack = [];
		for (let k0 = 0; k0 < light.length; k0++) {
			if (!light[k0] || label[k0]) continue;
			const s = {
				x0: sw,
				y0: sh,
				x1: -1,
				y1: -1,
				edge: false,
				label: shapes.length + 1
			};
			label[k0] = s.label;
			stack.push(k0);
			while (stack.length) {
				const k = stack.pop();
				const x = k % sw;
				const y = (k - x) / sw;
				if (x < s.x0) s.x0 = x;
				if (x > s.x1) s.x1 = x;
				if (y < s.y0) s.y0 = y;
				if (y > s.y1) s.y1 = y;
				if (x === 0 || y === 0 || x === sw - 1 || y === sh - 1) s.edge = true;
				if (x > 0 && light[k - 1] && !label[k - 1]) label[k - 1] = s.label, stack.push(k - 1);
				if (x < sw - 1 && light[k + 1] && !label[k + 1]) label[k + 1] = s.label, stack.push(k + 1);
				if (y > 0 && light[k - sw] && !label[k - sw]) label[k - sw] = s.label, stack.push(k - sw);
				if (y < sh - 1 && light[k + sw] && !label[k + sw]) label[k + sw] = s.label, stack.push(k + sw);
			}
			shapes.push(s);
		}
		const found = [];
		for (const s of shapes) {
			if (s.edge) continue;
			const bw = s.x1 - s.x0 + 1;
			const bh = s.y1 - s.y0 + 1;
			if (bw * bh < MIN_AREA * sw * sh) continue;
			const r = bw / bh;
			if (!(r >= RATIO.min && r <= RATIO.max || 1 / r >= RATIO.min && 1 / r <= RATIO.max)) continue;
			if (solidity(label, sw, s) < MIN_SOLID) continue;
			const mx = Math.round(MARGIN * bw * step);
			const my = Math.round(MARGIN * bh * step);
			found.push({
				x0: Math.max(0, s.x0 * step - mx),
				y0: Math.max(0, s.y0 * step - my),
				x1: Math.min(w, (s.x1 + 1) * step + mx),
				y1: Math.min(h, (s.y1 + 1) * step + my)
			});
		}
		return readingOrder(found);
	}
	/**
	* The share of a shape's box that the shape covers once its holes (the print
	* and picture on a card back) are filled in: the box less what can be reached
	* from the box's border without crossing the shape.
	*/
	function solidity(label, sw, s) {
		const bw = s.x1 - s.x0 + 1;
		const bh = s.y1 - s.y0 + 1;
		const outside = new Uint8Array(bw * bh);
		const stack = [];
		const seed = (x, y) => {
			const k = y * bw + x;
			if (!outside[k] && label[(s.y0 + y) * sw + s.x0 + x] !== s.label) outside[k] = 1, stack.push(k);
		};
		for (let x = 0; x < bw; x++) seed(x, 0), seed(x, bh - 1);
		for (let y = 0; y < bh; y++) seed(0, y), seed(bw - 1, y);
		let reached = 0;
		while (stack.length) {
			const k = stack.pop();
			reached++;
			const x = k % bw;
			const y = (k - x) / bw;
			if (x > 0) seed(x - 1, y);
			if (x < bw - 1) seed(x + 1, y);
			if (y > 0) seed(x, y - 1);
			if (y < bh - 1) seed(x, y + 1);
		}
		return 1 - reached / (bw * bh);
	}
	/** Top row first, left to right: boxes whose middles lie within half a card's height of each other share a row. */
	function readingOrder(boxes) {
		const mid = (b) => ({
			x: (b.x0 + b.x1) / 2,
			y: (b.y0 + b.y1) / 2,
			h: b.y1 - b.y0
		});
		const byY = [...boxes].sort((a, b) => mid(a).y - mid(b).y);
		const rows = [];
		for (const b of byY) {
			const row = rows[rows.length - 1];
			if (row && Math.abs(mid(b).y - mid(row[0]).y) < mid(row[0]).h / 2) row.push(b);
			else rows.push([b]);
		}
		return rows.flatMap((row) => row.sort((a, b) => mid(a).x - mid(b).x));
	}
	// ../wt-id/src/ocr/corner.ts
	/** The corner: a word's middle lies right of x and below y (fractions of the image). */
	var CORNER = {
		x: .7,
		y: .75
	};
	/** The part of the image the review picture shows for such a card: a little more than the corner, nothing above it. */
	var CORNER_VIEW = {
		x: .6,
		y: .72
	};
	function markCorner(words, w, h) {
		return words.map((wd) => {
			const cx = (wd.bbox.x0 + wd.bbox.x1) / 2;
			const cy = (wd.bbox.y0 + wd.bbox.y1) / 2;
			return cx > CORNER.x * w && cy > CORNER.y * h ? {
				...wd,
				corner: true
			} : wd;
		});
	}
	/** Print in the corner is this tall, as a share of the image's height: smaller is dust, larger a picture or logo. */
	var TEXT_HEIGHT = {
		min: .008,
		max: .05
	};
	/** A card number (up to three digits and a letter) is at most this wide, in heights: longer print is a word. */
	var MAX_TEXT_WIDTH = 3.6;
	/** Ink this much darker than the card, at least, is print. */
	var MIN_CONTRAST = 50;
	/** At most this many prints are read again, the one furthest into the corner first. */
	var MAX_FOUND = 2;
	/** Print fills at least this share of its box; a thin ruled line bent round the number (an L, a frame corner) fills far less. */
	var MIN_INK_FILL = .18;
	/** A shape standing alone narrower than this, in heights, is a piece of a ruled line, not a digit (a card's lone 1 is wider). */
	var MIN_LONE_WIDTH = .3;
	/** A shape standing alone wider than this, in heights, is a dash of a ruled line lying flat (two digits touching are narrower). */
	var MAX_LONE_WIDTH = 1.6;
	/** Characters on one line: the shorter is at least this share of the taller, and their middles are within this share of it. */
	var SAME_LINE = {
		height: .6,
		middle: .35
	};
	/**
	* Where print sits in the corner of the image (CORNER_VIEW): the boxes of
	* short runs of glyph-sized ink shapes on one line, as a card number is
	* printed, the one furthest into the corner first. The engine misses a lone
	* small digit in the whole picture, but reads it in a tight crop read as one
	* line; the pipeline reads each box found here so (step 7).
	*
	* Shapes that run off the corner (the card's border, the table beyond it,
	* ruled lines) are not print; nor are shapes too small (dust) or too large (a
	* picture, a logo), nor a run longer than a card number (a word), nor a thin
	* ruled line bent round the number or a piece or dash of one standing alone,
	* and a dash beside the number, shorter than its digits, does not join it. The
	* table beyond a framed card's edge is set aside before the level that tells
	* print from card is chosen.
	*/
	/**
	* The level at or below which the corner's luma is print (CORNER_VIEW), or null when the corner holds nothing but what
	* lies beyond the card. A card framed in a photo (ocr/cards.ts) shows the dark table beyond its edge here, and its
	* number may be grey. The table runs in from the corner's edge: it is set aside, so the level is taken on the card
	* alone (with the table counted, grey digits fell on the card's side of it and only slivers were found).
	*/
	function cornerInkLevel(l, w, h) {
		const rx = Math.round(CORNER_VIEW.x * w);
		const ry = Math.round(CORNER_VIEW.y * h);
		const rw = w - rx;
		const rh = h - ry;
		if (rw < 2 || rh < 2) return null;
		const all = /* @__PURE__ */ new Uint32Array(256);
		for (let y = ry; y < h; y++) for (let x = rx; x < w; x++) all[l[y * w + x]]++;
		const first = otsu(all, rw * rh);
		const beyond = new Uint8Array(rw * rh);
		const fill = [];
		const reach = (x, y) => {
			const k = y * rw + x;
			if (!beyond[k] && l[(ry + y) * w + rx + x] <= first) beyond[k] = 1, fill.push(k);
		};
		for (let x = 0; x < rw; x++) reach(x, 0), reach(x, rh - 1);
		for (let y = 0; y < rh; y++) reach(0, y), reach(rw - 1, y);
		while (fill.length) {
			const k = fill.pop();
			const x = k % rw;
			const y = (k - x) / rw;
			if (x > 0) reach(x - 1, y);
			if (x < rw - 1) reach(x + 1, y);
			if (y > 0) reach(x, y - 1);
			if (y < rh - 1) reach(x, y + 1);
		}
		const hist = /* @__PURE__ */ new Uint32Array(256);
		let total = 0;
		for (let k = 0; k < rw * rh; k++) {
			if (beyond[k]) continue;
			hist[l[(ry + Math.floor(k / rw)) * w + rx + k % rw]]++;
			total++;
		}
		if (total === 0) return null;
		return Math.min(otsu(hist, total), percentile(hist, total, .95) - MIN_CONTRAST);
	}
	function findCornerText(l, w, h) {
		const rx = Math.round(CORNER_VIEW.x * w);
		const ry = Math.round(CORNER_VIEW.y * h);
		const rw = w - rx;
		const rh = h - ry;
		if (rw < 2 || rh < 2) return [];
		const dark = cornerInkLevel(l, w, h);
		if (dark === null) return [];
		const seen = new Uint8Array(rw * rh);
		const shapes = [];
		const stack = [];
		for (let start = 0; start < rw * rh; start++) {
			if (seen[start] || l[(ry + Math.floor(start / rw)) * w + rx + start % rw] > dark) continue;
			seen[start] = 1;
			stack.push(start);
			let ink = 0;
			let x0 = rw;
			let y0 = rh;
			let x1 = -1;
			let y1 = -1;
			while (stack.length) {
				const i = stack.pop();
				ink++;
				const x = i % rw;
				const y = Math.floor(i / rw);
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
				for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
					const nx = x + dx;
					const ny = y + dy;
					if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
					const k = ny * rw + nx;
					if (seen[k] || l[(ry + ny) * w + rx + nx] > dark) continue;
					seen[k] = 1;
					stack.push(k);
				}
			}
			const offCorner = x0 === 0 || y0 === 0 || x1 === rw - 1 || y1 === rh - 1;
			const tall = y1 - y0 + 1;
			if (offCorner || tall < TEXT_HEIGHT.min * h || tall > TEXT_HEIGHT.max * h || x1 - x0 + 1 > MAX_TEXT_WIDTH * tall) continue;
			if (ink < MIN_INK_FILL * (x1 - x0 + 1) * tall) continue;
			shapes.push({
				x0: rx + x0,
				y0: ry + y0,
				x1: rx + x1 + 1,
				y1: ry + y1 + 1
			});
		}
		shapes.sort((a, b) => a.x0 - b.x0);
		const runs = [];
		const used = new Array(shapes.length).fill(false);
		for (let i = 0; i < shapes.length; i++) {
			if (used[i]) continue;
			used[i] = true;
			const seed = shapes[i];
			const seedH = seed.y1 - seed.y0;
			let run = { ...seed };
			let joined = 1;
			for (let j = i + 1; j < shapes.length; j++) {
				const s = shapes[j];
				if (used[j]) continue;
				const sH = s.y1 - s.y0;
				const lineH = Math.max(seedH, sH);
				const sameHeight = Math.min(seedH, sH) >= SAME_LINE.height * lineH;
				const sameMiddle = Math.abs(s.y0 + s.y1 - seed.y0 - seed.y1) / 2 <= SAME_LINE.middle * lineH;
				if (sameHeight && sameMiddle && s.x0 - run.x1 <= lineH) {
					used[j] = true;
					joined++;
					run = {
						x0: Math.min(run.x0, s.x0),
						y0: Math.min(run.y0, s.y0),
						x1: Math.max(run.x1, s.x1),
						y1: Math.max(run.y1, s.y1)
					};
				}
			}
			const runH = run.y1 - run.y0;
			if (joined === 1 && (run.x1 - run.x0 < MIN_LONE_WIDTH * runH || run.x1 - run.x0 > MAX_LONE_WIDTH * runH)) continue;
			if (run.x1 - run.x0 <= MAX_TEXT_WIDTH * runH && runH <= TEXT_HEIGHT.max * h) runs.push(run);
		}
		return runs.sort((a, b) => b.x1 / w + b.y1 / h - (a.x1 / w + a.y1 / h)).slice(0, MAX_FOUND);
	}
	// ../wt-id/src/ocr/deskew.ts
	/**
	* Straighten a tilted crop before OCR. A hand-held phone is rarely level, and
	* the recogniser loses whole lines beyond a few degrees of tilt (measured by
	* the synthetic benchmark), so every frame is deskewed first.
	*/
	/** Returns the crop rotated so its text lines are horizontal, and the angle removed. */
	function deskew(src, out = document.createElement("canvas"), minDeg = .75) {
		const w = src.width;
		const h = src.height;
		const img = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
		const skew = estimateSkew(toLuma({
			data: img.data,
			width: w,
			height: h
		}), w, h);
		if (Math.abs(skew) < minDeg) return {
			canvas: src,
			skew
		};
		out.width = w;
		out.height = h;
		const o = out.getContext("2d", { willReadFrequently: true });
		let r = 0;
		let gg = 0;
		let b = 0;
		for (let i = 0; i < img.data.length; i += 64) {
			r += img.data[i];
			gg += img.data[i + 1];
			b += img.data[i + 2];
		}
		const n = img.data.length / 64;
		o.fillStyle = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
		o.fillRect(0, 0, w, h);
		o.save();
		o.translate(w / 2, h / 2);
		o.rotate(-skew * Math.PI / 180);
		o.drawImage(src, -w / 2, -h / 2);
		o.restore();
		return {
			canvas: out,
			skew
		};
	}
	var MIN_HEIGHT = .5;
	var MAX_HEIGHT = 1.35;
	var MAX_WIDTH = 1.2;
	/** Words shorter than this (px) are not measured. */
	var MIN_WORD_HEIGHT = 6;
	/**
	* Sides on which the image ends within the measuring reach of a word (about
	* one character and a gap): a character there may have been cropped off.
	*/
	function edgeCut(w, box) {
		const reach = 1 * Math.max(1, box.y1 - box.y0);
		return {
			before: box.x0 - reach < 0,
			after: box.x1 + reach > w
		};
	}
	/**
	* Ink shapes around one word box (image coordinates), or null when the box
	* is too small to measure.
	*/
	function findGlyphs(l, w, h, box) {
		const bh = box.y1 - box.y0;
		if (bh < MIN_WORD_HEIGHT || box.x1 <= box.x0) return null;
		const x0 = Math.max(0, Math.floor(box.x0 - 1 * bh));
		const x1 = Math.min(w, Math.ceil(box.x1 + 1 * bh));
		const y0 = Math.max(0, Math.floor(box.y0 - .25 * bh));
		const y1 = Math.min(h, Math.ceil(box.y1 + .25 * bh));
		const rw = x1 - x0;
		const rh = y1 - y0;
		if (rw < 3 || rh < 3) return null;
		const hist = /* @__PURE__ */ new Uint32Array(256);
		for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[l[y * w + x]]++;
		const t = otsu(hist, rw * rh);
		const dark = new Uint8Array(rw * rh);
		for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) dark[y * rw + x] = l[(y0 + y) * w + x0 + x] <= t ? 1 : 0;
		const win = {
			x0,
			y0,
			rw,
			rh
		};
		const light = shapes(dark, win, 0, box);
		const darkShapes = shapes(dark, win, 1, box);
		let chosen = light;
		if (darkShapes.length > light.length) chosen = darkShapes;
		else if (darkShapes.length === light.length) {
			let inkDark = 0;
			let n = 0;
			for (let y = Math.max(y0, box.y0); y < Math.min(y1, box.y1); y++) for (let x = Math.max(x0, box.x0); x < Math.min(x1, box.x1); x++) {
				inkDark += dark[(y - y0) * rw + (x - x0)];
				n++;
			}
			chosen = inkDark * 2 < n ? darkShapes : light;
		}
		return chosen.sort((a, b) => a.x0 - b.x0);
	}
	/** Letter-sized connected shapes of one class (8-connected) that do not touch the window border. */
	function shapes(dark, win, inkValue, box) {
		const { x0, y0, rw, rh } = win;
		const bh = box.y1 - box.y0;
		const seen = new Uint8Array(rw * rh);
		const out = [];
		const stack = [];
		for (let start = 0; start < rw * rh; start++) {
			if (seen[start] || dark[start] !== inkValue) continue;
			seen[start] = 1;
			stack.push(start);
			let bx0 = rw;
			let by0 = rh;
			let bx1 = -1;
			let by1 = -1;
			let touches = false;
			while (stack.length) {
				const i = stack.pop();
				const x = i % rw;
				const y = (i - x) / rw;
				if (x < bx0) bx0 = x;
				if (x > bx1) bx1 = x;
				if (y < by0) by0 = y;
				if (y > by1) by1 = y;
				if (x === 0 || y === 0 || x === rw - 1 || y === rh - 1) touches = true;
				for (let dy = -1; dy <= 1; dy++) {
					const ny = y + dy;
					if (ny < 0 || ny >= rh) continue;
					for (let dx = -1; dx <= 1; dx++) {
						const nx = x + dx;
						if (nx < 0 || nx >= rw) continue;
						const j = ny * rw + nx;
						if (!seen[j] && dark[j] === inkValue) {
							seen[j] = 1;
							stack.push(j);
						}
					}
				}
			}
			if (touches) continue;
			const gh = by1 - by0 + 1;
			const gw = bx1 - bx0 + 1;
			const cy = y0 + (by0 + by1 + 1) / 2;
			if (gh < MIN_HEIGHT * bh || gh > MAX_HEIGHT * bh || gw > MAX_WIDTH * bh) continue;
			if (cy < box.y0 || cy > box.y1) continue;
			out.push({
				x0: x0 + bx0,
				y0: y0 + by0,
				x1: x0 + bx1 + 1,
				y1: y0 + by1 + 1
			});
		}
		return out;
	}
	// ../wt-id/src/ocr/panels.ts
	function area(b) {
		return Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
	}
	function holds(p, b) {
		return p.x0 <= b.x0 && p.y0 <= b.y0 && p.x1 >= b.x1 && p.y1 >= b.y1;
	}
	/**
	* Each word with `panel` set to the smallest panel that holds the whole word.
	* A dark patch inside the word (binarised, the gap between two letters can
	* be one) is smaller than the word, so it is never chosen over the badge
	* round it. A word that no panel holds whole gets the smallest panel holding
	* its centre, and the parser then sees that it runs past that panel. Words in
	* none are returned unchanged.
	*/
	function markPanels(words, panels) {
		if (!panels.length) return words;
		return words.map((wd) => {
			const cx = (wd.bbox.x0 + wd.bbox.x1) / 2;
			const cy = (wd.bbox.y0 + wd.bbox.y1) / 2;
			let best;
			let bestHolds = false;
			for (const p of panels) {
				if (cx < p.x0 || cx > p.x1 || cy < p.y0 || cy > p.y1) continue;
				const h = holds(p, wd.bbox);
				if (!best || h && !bestHolds || h === bestHolds && area(p) < area(best)) {
					best = p;
					bestHolds = h;
				}
			}
			return best ? {
				...wd,
				panel: {
					x0: best.x0,
					y0: best.y0,
					x1: best.x1,
					y1: best.y1
				}
			} : wd;
		});
	}
	// ../wt-id/src/ocr/turn.ts
	/** The image turned a quarter turn clockwise, anticlockwise, or a half turn. */
	function rotateLuma(l, w, h, turn) {
		const out = new Uint8ClampedArray(w * h);
		if (turn === "180") {
			for (let i = 0; i < l.length; i++) out[l.length - 1 - i] = l[i];
			return {
				l: out,
				w,
				h
			};
		}
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const v = l[y * w + x];
			if (turn === "cw") out[x * h + (h - 1 - y)] = v;
			else out[(w - 1 - x) * h + y] = v;
		}
		return {
			l: out,
			w: h,
			h: w
		};
	}
	/**
	* Code boxes that stand upright on the image, found on the image turned a
	* quarter turn clockwise (where they lie flat), in that turned image's
	* coordinates. The smallest box is judged against the image's height as
	* held, as for a box found as it is.
	*/
	function findTurnedPanels(l, w, h, minHeightFraction) {
		const r = rotateLuma(l, w, h, "cw");
		const panels = findDarkPanels(r.l, r.w, r.h, void 0, minHeightFraction * h / r.h);
		panels.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
		return {
			panels,
			...r
		};
	}
	/** Turn only when no code box lies flat and at least one stands upright. */
	function shouldTurn(upright, turned) {
		return upright.length === 0 && turned.length > 0;
	}
	/** How much a line reading looks like letters and digits read with confidence. */
	function legible(words) {
		let s = 0;
		for (const wd of words) {
			const t = wd.text.trim();
			if (/^[A-Za-z0-9]+$/.test(t)) s += wd.confidence * t.length;
		}
		return s;
	}
	/**
	* Which way the print runs: `cw` if the box read clockwise-turned reads at
	* least as well as read the other way up (anticlockwise-turned), else `ccw`.
	*/
	function chooseTurn(cw, ccw) {
		return legible(ccw) > legible(cw) ? "ccw" : "cw";
	}
	// ../wt-id/src/ocr/pipeline.ts
	/**
	* Version of this read pipeline. Bump it whenever a change here can change
	* what is read, so results stay comparable and traceable.
	*  1: deskew, Otsu, sparse pass, badge pass
	*  2: + glyph evidence (lost or misread characters are never auto-added)
	*  3: + image-edge marks (a code that a crop may have shortened is never auto-added)
	*  4: + badge evidence (a code is auto-added only when the image shows it in its badge)
	*  5: + turned codes (a code printed sideways is read with the image turned, and never auto-added)
	*  6: + corner pass and marks (a card's number, printed plainly in its bottom-right corner, is read again enlarged, and only there)
	*  7: + cards found in a photo (readCards: each card framed, enlarged and read in its own corner, so cards anywhere and several per photo are read)
	*/
	var READ_PIPELINE = "cromo-read/7";
	/** A print found in the corner is enlarged to about this height in pixels for its second read. */
	var CORNER_TEXT_PX = 36;
	/**
	* A short print and a margin round it, contrast-stretched, enlarged to a
	* height the engine reads well, and padded with white: dark on light, as it
	* is printed. Crop coordinates c map back to the image as x0 + c / scale.
	*/
	function textCrop(l, w, h, box, px = CORNER_TEXT_PX) {
		const th = box.y1 - box.y0;
		const mx = Math.round(.5 * th);
		const my = Math.round(.4 * th);
		const sx0 = Math.max(0, box.x0 - mx);
		const sy0 = Math.max(0, box.y0 - my);
		const sx1 = Math.min(w, box.x1 + mx);
		const sy1 = Math.min(h, box.y1 + my);
		const cw = sx1 - sx0;
		const ch = sy1 - sy0;
		const part = new Uint8ClampedArray(cw * ch);
		for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) part[y * cw + x] = l[(sy0 + y) * w + sx0 + x];
		const hist = histogram(part);
		const lo = percentile(hist, part.length, .02);
		const hi = Math.max(lo + 1, percentile(hist, part.length, .98));
		const scale = Math.max(1, Math.min(4, px / Math.max(1, th)));
		const pad = Math.round(.5 * px);
		const small = document.createElement("canvas");
		small.width = cw;
		small.height = ch;
		const data = new Uint8ClampedArray(cw * ch * 4);
		for (let k = 0; k < part.length; k++) {
			const v = Math.max(0, Math.min(255, Math.round((part[k] - lo) * 255 / (hi - lo))));
			data[4 * k] = data[4 * k + 1] = data[4 * k + 2] = v;
			data[4 * k + 3] = 255;
		}
		small.getContext("2d").putImageData(new ImageData(data, cw, ch), 0, 0);
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(cw * scale) + 2 * pad;
		canvas.height = Math.round(ch * scale) + 2 * pad;
		const g = canvas.getContext("2d");
		g.fillStyle = "#ffffff";
		g.fillRect(0, 0, canvas.width, canvas.height);
		g.imageSmoothingEnabled = true;
		g.imageSmoothingQuality = "high";
		g.drawImage(small, pad, pad, Math.round(cw * scale), Math.round(ch * scale));
		return {
			canvas,
			x0: sx0 - pad / scale,
			y0: sy0 - pad / scale,
			scale
		};
	}
	/** The canvas turned a quarter turn clockwise or anticlockwise, or a half turn (as rotateLuma in ocr/turn.ts). */
	function rotateCanvas(src, turn) {
		const c = document.createElement("canvas");
		const half = turn === "180";
		c.width = half ? src.width : src.height;
		c.height = half ? src.height : src.width;
		const g = c.getContext("2d", { willReadFrequently: true });
		if (turn === "cw") g.translate(src.height, 0);
		else if (turn === "ccw") g.translate(0, src.width);
		else g.translate(src.width, src.height);
		g.rotate(turn === "cw" ? Math.PI / 2 : turn === "ccw" ? -Math.PI / 2 : Math.PI);
		g.drawImage(src, 0, 0);
		return c;
	}
	function toCanvas(data, w, h) {
		const c = document.createElement("canvas");
		c.width = w;
		c.height = h;
		c.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
		return c;
	}
	/**
	* The panel's pixels inverted, contrast-stretched and padded with white, so
	* the code reads dark on light. Dark pixels connected to the crop edge are
	* badge-outline remnants (rounded corners, grid slivers), never text, which is
	* set off from the badge edge, so they are cleared.
	*/
	function badgeCrop(l, w, b, inset, pad, binarize) {
		const x0 = b.x0 + inset;
		const y0 = b.y0 + inset;
		const cw = Math.max(1, b.x1 - b.x0 - 2 * inset);
		const ch = Math.max(1, b.y1 - b.y0 - 2 * inset);
		const crop = new Uint8ClampedArray(cw * ch);
		for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) crop[y * cw + x] = 255 - l[(y0 + y) * w + x0 + x];
		const hist = histogram(crop);
		const lo = percentile(hist, crop.length, .02);
		const hi = Math.max(lo + 1, percentile(hist, crop.length, .98));
		const mid = (lo + hi) / 2;
		const cleared = new Uint8Array(cw * ch);
		const stack = [];
		const seed = (i) => {
			if (!cleared[i] && crop[i] <= mid) {
				cleared[i] = 1;
				stack.push(i);
			}
		};
		for (let x = 0; x < cw; x++) {
			seed(x);
			seed((ch - 1) * cw + x);
		}
		for (let y = 0; y < ch; y++) {
			seed(y * cw);
			seed(y * cw + cw - 1);
		}
		while (stack.length) {
			const i = stack.pop();
			const x = i % cw;
			if (x > 0) seed(i - 1);
			if (x < cw - 1) seed(i + 1);
			if (i >= cw) seed(i - cw);
			if (i + cw < cw * ch) seed(i + cw);
		}
		const W = cw + 2 * pad;
		const H = ch + 2 * pad;
		const data = new Uint8ClampedArray(W * H * 4).fill(255);
		let inkTop = -1;
		let inkBottom = -1;
		for (let y = 0; y < ch; y++) {
			let ink = 0;
			for (let x = 0; x < cw; x++) {
				const k = y * cw + x;
				const raw = cleared[k] ? 255 : crop[k];
				if (raw <= mid) ink++;
				const v = binarize ? raw > mid ? 255 : 0 : Math.max(0, Math.min(255, Math.round((raw - lo) * 255 / (hi - lo))));
				const i = ((y + pad) * W + x + pad) * 4;
				data[i] = data[i + 1] = data[i + 2] = v;
			}
			if (ink > 0) {
				if (inkTop < 0) inkTop = y;
				inkBottom = y + 1;
			}
		}
		return {
			canvas: toCanvas(data, W, H),
			inkTop: (inkTop < 0 ? 0 : inkTop) + pad,
			inkBottom: (inkBottom < 0 ? ch : inkBottom) + pad
		};
	}
	async function readImage(engine, input, opt = {}) {
		const t0 = performance.now();
		const ds = opt.deskew === false ? {
			canvas: input,
			skew: 0
		} : deskew(input);
		const src = ds.canvas;
		const w = src.width;
		const h = src.height;
		const img = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
		const { pixels, report } = preprocess(img, { binarize: opt.binarize ?? true });
		const main = toCanvas(pixels.data, w, h);
		const luma = toLuma(img);
		const many = (opt.maxPanels ?? 1) > 1;
		const panels = findDarkPanels(luma, w, h, void 0, many ? 0 : .12);
		panels.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
		const chosen = opt.badgePass === false ? [] : panels.slice(0, opt.maxPanels ?? 1);
		if (opt.turn !== false && panels.length === 0) {
			const turned = findTurnedPanels(luma, w, h, many ? 0 : .12);
			if (shouldTurn(panels, turned.panels)) {
				const b = turned.panels[0];
				const crop = badgeCrop(turned.l, turned.w, b, 3, Math.round((b.y1 - b.y0) * .25), opt.binarize ?? true);
				const prep = performance.now() - t0;
				const cw = await engine.recognize(crop.canvas, { mode: "line" });
				const ccw = await engine.recognize(rotateCanvas(crop.canvas, "180"), { mode: "line" });
				const way = chooseTurn(cw.words, ccw.words);
				const t1 = performance.now();
				const inner = await readImage(engine, rotateCanvas(src, way), {
					...opt,
					turn: false
				});
				const prepMs = prep + (performance.now() - t1 - inner.prepMs - inner.ocrMs) + inner.prepMs;
				const ocrMs = cw.ms + ccw.ms + inner.ocrMs;
				const passes = 2 + inner.passes;
				const round = (x) => Math.round(x * 10) / 10;
				const steps = [
					...opt.deskew === false ? [] : ["deskew"],
					`turned-${way}`,
					...inner.provenance.steps
				];
				const provenance = {
					...engine.info,
					pipeline: READ_PIPELINE,
					steps,
					passes,
					ms: {
						prep: round(prepMs),
						ocr: round(ocrMs)
					}
				};
				const words = inner.words.map((wd) => ({
					...wd,
					turned: true
				}));
				return {
					...inner,
					words,
					ocrMs,
					prepMs,
					passes,
					provenance,
					turned: way
				};
			}
		}
		let prepMs = performance.now() - t0;
		const first = await engine.recognize(main, { mode: "sparse" });
		let ocrMs = first.ms;
		const words = [...first.words];
		let passes = 1;
		for (const b of chosen) {
			const t1 = performance.now();
			const inset = 3;
			const pad = Math.round((b.y1 - b.y0) * .25);
			const crop = badgeCrop(luma, w, b, inset, pad, opt.binarize ?? true);
			prepMs += performance.now() - t1;
			const r = await engine.recognize(crop.canvas, { mode: "line" });
			ocrMs += r.ms;
			passes++;
			const dx = b.x0 + inset - pad;
			const dy = b.y0 + inset - pad;
			for (const wd of r.words) {
				const y0 = Math.max(wd.bbox.y0, crop.inkTop);
				const y1 = Math.min(wd.bbox.y1, crop.inkBottom);
				words.push({
					...wd,
					bbox: {
						x0: wd.bbox.x0 + dx,
						y0: (y1 > y0 ? y0 : wd.bbox.y0) + dy,
						x1: wd.bbox.x1 + dx,
						y1: (y1 > y0 ? y1 : wd.bbox.y1) + dy
					}
				});
			}
		}
		let cornerReads = 0;
		if (opt.cornerPass) for (const box of findCornerText(luma, w, h)) {
			const t1 = performance.now();
			const crop = textCrop(luma, w, h, box, opt.cornerTextPx);
			prepMs += performance.now() - t1;
			const r = await engine.recognize(crop.canvas, { mode: "line" });
			ocrMs += r.ms;
			passes++;
			cornerReads++;
			for (const wd of r.words) {
				const x0 = Math.max(box.x0, crop.x0 + wd.bbox.x0 / crop.scale);
				const x1 = Math.min(box.x1, crop.x0 + wd.bbox.x1 / crop.scale);
				if (x1 > x0) words.push({
					...wd,
					bbox: {
						x0,
						y0: box.y0,
						x1,
						y1: box.y1
					}
				});
			}
		}
		const t2 = performance.now();
		const measured = markCorner(markPanels(words.map((wd) => {
			const ink = findGlyphs(luma, w, h, wd.bbox);
			const cut = edgeCut(w, wd.bbox);
			return {
				...wd,
				...ink ? { ink } : {},
				...cut.before || cut.after ? { cut } : {}
			};
		}), panels), w, h);
		prepMs += performance.now() - t2;
		const binarize = opt.binarize ?? true;
		const steps = [
			...opt.deskew === false ? [] : ["deskew"],
			binarize ? "binarize" : "greyscale",
			"sparse-pass",
			...chosen.length ? ["badge-pass"] : [],
			...cornerReads ? ["corner-pass"] : [],
			"glyph-evidence",
			"badge-evidence",
			"corner-marks"
		];
		const round = (x) => Math.round(x * 10) / 10;
		const provenance = {
			...engine.info,
			pipeline: READ_PIPELINE,
			steps,
			passes,
			ms: {
				prep: round(prepMs),
				ocr: round(ocrMs)
			}
		};
		return {
			words: measured,
			ocrMs,
			prepMs,
			passes,
			skew: ds.skew,
			panels: chosen,
			report,
			image: src,
			provenance
		};
	}
	/**
	* A card found in a photo is framed and drawn at this height in pixels before
	* its corner is read, so its number is about the same size in every photo
	* (measured on the owner's photos, 29 December 2026: see evidence).
	*/
	/**
	* Each card found is drawn this high for its read, and its corner print enlarged to CARD_TEXT_PX. Measured on the
	* owner's eight photos of single cards (29 December 2026): 1300 to 1450 px with corner print at 56 to 72 px all read
	* 6 of 8 (the other two: a card running off the photo, and a 115 read as "1S"), none wrongly; 1000 px read 5, and a
	* card with half as many pixels of its own read 4 at any setting, so Photo batch keeps the photo at full size for
	* cards (views/batch.ts).
	*/
	var CARD_PX = 1300;
	var CARD_TEXT_PX = 64;
	/** Cards are found, and a photo where none lies wholly inside is read, on a copy at most this long: as sticker photos are. */
	var FIND_SIDE_PX = 2e3;
	/** A copy of a canvas drawn k times its size. */
	function scaledCopy(src, k) {
		const c = document.createElement("canvas");
		c.width = Math.max(1, Math.round(src.width * k));
		c.height = Math.max(1, Math.round(src.height * k));
		const g = c.getContext("2d", { willReadFrequently: true });
		g.imageSmoothingEnabled = true;
		g.imageSmoothingQuality = "high";
		g.drawImage(src, 0, 0, c.width, c.height);
		return c;
	}
	/**
	* Read a photo of trading cards: each card is found (ocr/cards.ts) on a copy
	* at most FIND_SIDE_PX long, cut from the photo as given (at full size, so a
	* card among several keeps its own pixels), drawn CARD_PX high and read as a
	* card on its own, its number in its own corner (step 7); the words are
	* mapped back to the copy, keeping their corner marks, for batch clustering.
	* A photo where no card lies wholly inside is read as one card filling it,
	* as a single card is in Scan.
	*
	* Word boxes are mapped as framed, before each card's own deskew: they may
	* sit a few pixels off on a turned card, which only the overlay shows.
	*/
	async function readCards(engine, input, opt = {}) {
		const t0 = performance.now();
		const { cardPx = CARD_PX, ...rest } = opt;
		const k = Math.min(1, FIND_SIDE_PX / Math.max(input.width, input.height));
		const view = k < 1 ? scaledCopy(input, k) : input;
		const cards = findCards(toLuma(view.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, view.width, view.height)), view.width, view.height);
		const findMs = performance.now() - t0;
		if (cards.length === 0) {
			const r = await readImage(engine, view, {
				...rest,
				maxPanels: 1,
				turn: false,
				cornerPass: true
			});
			if (view !== input && r.image !== view) view.width = 0, view.height = 0;
			return {
				cards,
				words: r.words,
				ocrMs: r.ocrMs,
				prepMs: r.prepMs + findMs,
				passes: r.passes,
				image: r.image,
				provenance: r.provenance
			};
		}
		const one = {
			cornerTextPx: CARD_TEXT_PX,
			...rest,
			maxPanels: 1,
			turn: false,
			cornerPass: true
		};
		const words = [];
		let ocrMs = 0;
		let prepMs = findMs;
		let passes = 0;
		let provenance = null;
		for (const b of cards) {
			const s = cardPx / (b.y1 - b.y0);
			const crop = document.createElement("canvas");
			crop.width = Math.max(1, Math.round((b.x1 - b.x0) * s));
			crop.height = cardPx;
			const cg = crop.getContext("2d", { willReadFrequently: true });
			cg.imageSmoothingEnabled = true;
			cg.imageSmoothingQuality = "high";
			cg.drawImage(input, b.x0 / k, b.y0 / k, (b.x1 - b.x0) / k, (b.y1 - b.y0) / k, 0, 0, crop.width, crop.height);
			const r = await readImage(engine, crop, one);
			ocrMs += r.ocrMs;
			prepMs += r.prepMs;
			passes += r.passes;
			provenance ?? (provenance = r.provenance);
			const back = (x) => ({
				x0: b.x0 + x.x0 / s,
				y0: b.y0 + x.y0 / s,
				x1: b.x0 + x.x1 / s,
				y1: b.y0 + x.y1 / s
			});
			for (const wd of r.words) words.push({
				...wd,
				bbox: back(wd.bbox),
				...wd.ink ? { ink: wd.ink.map(back) } : {},
				...wd.panel ? { panel: back(wd.panel) } : {}
			});
			crop.width = 0;
			crop.height = 0;
		}
		return {
			cards,
			words,
			ocrMs,
			prepMs,
			passes,
			image: view,
			provenance: {
				...provenance,
				steps: ["find-cards", ...provenance.steps],
				passes,
				ms: {
					prep: Math.round(prepMs),
					ocr: Math.round(ocrMs)
				}
			}
		};
	}
	// ./node_modules/regenerator-runtime/runtime.js
	var require_runtime = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* Copyright (c) 2014-present, Facebook, Inc.
		*
		* This source code is licensed under the MIT license found in the
		* LICENSE file in the root directory of this source tree.
		*/
		var runtime = function(exports) {
			"use strict";
			var Op = Object.prototype;
			var hasOwn = Op.hasOwnProperty;
			var defineProperty = Object.defineProperty || function(obj, key, desc) {
				obj[key] = desc.value;
			};
			var undefined;
			var $Symbol = typeof Symbol === "function" ? Symbol : {};
			var iteratorSymbol = $Symbol.iterator || "@@iterator";
			var asyncIteratorSymbol = $Symbol.asyncIterator || "@@asyncIterator";
			var toStringTagSymbol = $Symbol.toStringTag || "@@toStringTag";
			function define(obj, key, value) {
				Object.defineProperty(obj, key, {
					value,
					enumerable: true,
					configurable: true,
					writable: true
				});
				return obj[key];
			}
			try {
				define({}, "");
			} catch (err) {
				define = function(obj, key, value) {
					return obj[key] = value;
				};
			}
			function wrap(innerFn, outerFn, self, tryLocsList) {
				var protoGenerator = outerFn && outerFn.prototype instanceof Generator ? outerFn : Generator;
				var generator = Object.create(protoGenerator.prototype);
				defineProperty(generator, "_invoke", { value: makeInvokeMethod(innerFn, self, new Context(tryLocsList || [])) });
				return generator;
			}
			exports.wrap = wrap;
			function tryCatch(fn, obj, arg) {
				try {
					return {
						type: "normal",
						arg: fn.call(obj, arg)
					};
				} catch (err) {
					return {
						type: "throw",
						arg: err
					};
				}
			}
			var GenStateSuspendedStart = "suspendedStart";
			var GenStateSuspendedYield = "suspendedYield";
			var GenStateExecuting = "executing";
			var GenStateCompleted = "completed";
			var ContinueSentinel = {};
			function Generator() {}
			function GeneratorFunction() {}
			function GeneratorFunctionPrototype() {}
			var IteratorPrototype = {};
			define(IteratorPrototype, iteratorSymbol, function() {
				return this;
			});
			var getProto = Object.getPrototypeOf;
			var NativeIteratorPrototype = getProto && getProto(getProto(values([])));
			if (NativeIteratorPrototype && NativeIteratorPrototype !== Op && hasOwn.call(NativeIteratorPrototype, iteratorSymbol)) IteratorPrototype = NativeIteratorPrototype;
			var Gp = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(IteratorPrototype);
			GeneratorFunction.prototype = GeneratorFunctionPrototype;
			defineProperty(Gp, "constructor", {
				value: GeneratorFunctionPrototype,
				configurable: true
			});
			defineProperty(GeneratorFunctionPrototype, "constructor", {
				value: GeneratorFunction,
				configurable: true
			});
			GeneratorFunction.displayName = define(GeneratorFunctionPrototype, toStringTagSymbol, "GeneratorFunction");
			function defineIteratorMethods(prototype) {
				[
					"next",
					"throw",
					"return"
				].forEach(function(method) {
					define(prototype, method, function(arg) {
						return this._invoke(method, arg);
					});
				});
			}
			exports.isGeneratorFunction = function(genFun) {
				var ctor = typeof genFun === "function" && genFun.constructor;
				return ctor ? ctor === GeneratorFunction || (ctor.displayName || ctor.name) === "GeneratorFunction" : false;
			};
			exports.mark = function(genFun) {
				if (Object.setPrototypeOf) Object.setPrototypeOf(genFun, GeneratorFunctionPrototype);
				else {
					genFun.__proto__ = GeneratorFunctionPrototype;
					define(genFun, toStringTagSymbol, "GeneratorFunction");
				}
				genFun.prototype = Object.create(Gp);
				return genFun;
			};
			exports.awrap = function(arg) {
				return { __await: arg };
			};
			function AsyncIterator(generator, PromiseImpl) {
				function invoke(method, arg, resolve, reject) {
					var record = tryCatch(generator[method], generator, arg);
					if (record.type === "throw") reject(record.arg);
					else {
						var result = record.arg;
						var value = result.value;
						if (value && typeof value === "object" && hasOwn.call(value, "__await")) return PromiseImpl.resolve(value.__await).then(function(value) {
							invoke("next", value, resolve, reject);
						}, function(err) {
							invoke("throw", err, resolve, reject);
						});
						return PromiseImpl.resolve(value).then(function(unwrapped) {
							result.value = unwrapped;
							resolve(result);
						}, function(error) {
							return invoke("throw", error, resolve, reject);
						});
					}
				}
				var previousPromise;
				function enqueue(method, arg) {
					function callInvokeWithMethodAndArg() {
						return new PromiseImpl(function(resolve, reject) {
							invoke(method, arg, resolve, reject);
						});
					}
					return previousPromise = previousPromise ? previousPromise.then(callInvokeWithMethodAndArg, callInvokeWithMethodAndArg) : callInvokeWithMethodAndArg();
				}
				defineProperty(this, "_invoke", { value: enqueue });
			}
			defineIteratorMethods(AsyncIterator.prototype);
			define(AsyncIterator.prototype, asyncIteratorSymbol, function() {
				return this;
			});
			exports.AsyncIterator = AsyncIterator;
			exports.async = function(innerFn, outerFn, self, tryLocsList, PromiseImpl) {
				if (PromiseImpl === void 0) PromiseImpl = Promise;
				var iter = new AsyncIterator(wrap(innerFn, outerFn, self, tryLocsList), PromiseImpl);
				return exports.isGeneratorFunction(outerFn) ? iter : iter.next().then(function(result) {
					return result.done ? result.value : iter.next();
				});
			};
			function makeInvokeMethod(innerFn, self, context) {
				var state = GenStateSuspendedStart;
				return function invoke(method, arg) {
					if (state === GenStateExecuting) throw new Error("Generator is already running");
					if (state === GenStateCompleted) {
						if (method === "throw") throw arg;
						return doneResult();
					}
					context.method = method;
					context.arg = arg;
					while (true) {
						var delegate = context.delegate;
						if (delegate) {
							var delegateResult = maybeInvokeDelegate(delegate, context);
							if (delegateResult) {
								if (delegateResult === ContinueSentinel) continue;
								return delegateResult;
							}
						}
						if (context.method === "next") context.sent = context._sent = context.arg;
						else if (context.method === "throw") {
							if (state === GenStateSuspendedStart) {
								state = GenStateCompleted;
								throw context.arg;
							}
							context.dispatchException(context.arg);
						} else if (context.method === "return") context.abrupt("return", context.arg);
						state = GenStateExecuting;
						var record = tryCatch(innerFn, self, context);
						if (record.type === "normal") {
							state = context.done ? GenStateCompleted : GenStateSuspendedYield;
							if (record.arg === ContinueSentinel) continue;
							return {
								value: record.arg,
								done: context.done
							};
						} else if (record.type === "throw") {
							state = GenStateCompleted;
							context.method = "throw";
							context.arg = record.arg;
						}
					}
				};
			}
			function maybeInvokeDelegate(delegate, context) {
				var methodName = context.method;
				var method = delegate.iterator[methodName];
				if (method === undefined) {
					context.delegate = null;
					if (methodName === "throw" && delegate.iterator["return"]) {
						context.method = "return";
						context.arg = undefined;
						maybeInvokeDelegate(delegate, context);
						if (context.method === "throw") return ContinueSentinel;
					}
					if (methodName !== "return") {
						context.method = "throw";
						context.arg = /* @__PURE__ */ new TypeError("The iterator does not provide a '" + methodName + "' method");
					}
					return ContinueSentinel;
				}
				var record = tryCatch(method, delegate.iterator, context.arg);
				if (record.type === "throw") {
					context.method = "throw";
					context.arg = record.arg;
					context.delegate = null;
					return ContinueSentinel;
				}
				var info = record.arg;
				if (!info) {
					context.method = "throw";
					context.arg = /* @__PURE__ */ new TypeError("iterator result is not an object");
					context.delegate = null;
					return ContinueSentinel;
				}
				if (info.done) {
					context[delegate.resultName] = info.value;
					context.next = delegate.nextLoc;
					if (context.method !== "return") {
						context.method = "next";
						context.arg = undefined;
					}
				} else return info;
				context.delegate = null;
				return ContinueSentinel;
			}
			defineIteratorMethods(Gp);
			define(Gp, toStringTagSymbol, "Generator");
			define(Gp, iteratorSymbol, function() {
				return this;
			});
			define(Gp, "toString", function() {
				return "[object Generator]";
			});
			function pushTryEntry(locs) {
				var entry = { tryLoc: locs[0] };
				if (1 in locs) entry.catchLoc = locs[1];
				if (2 in locs) {
					entry.finallyLoc = locs[2];
					entry.afterLoc = locs[3];
				}
				this.tryEntries.push(entry);
			}
			function resetTryEntry(entry) {
				var record = entry.completion || {};
				record.type = "normal";
				delete record.arg;
				entry.completion = record;
			}
			function Context(tryLocsList) {
				this.tryEntries = [{ tryLoc: "root" }];
				tryLocsList.forEach(pushTryEntry, this);
				this.reset(true);
			}
			exports.keys = function(val) {
				var object = Object(val);
				var keys = [];
				for (var key in object) keys.push(key);
				keys.reverse();
				return function next() {
					while (keys.length) {
						var key = keys.pop();
						if (key in object) {
							next.value = key;
							next.done = false;
							return next;
						}
					}
					next.done = true;
					return next;
				};
			};
			function values(iterable) {
				if (iterable) {
					var iteratorMethod = iterable[iteratorSymbol];
					if (iteratorMethod) return iteratorMethod.call(iterable);
					if (typeof iterable.next === "function") return iterable;
					if (!isNaN(iterable.length)) {
						var i = -1, next = function next() {
							while (++i < iterable.length) if (hasOwn.call(iterable, i)) {
								next.value = iterable[i];
								next.done = false;
								return next;
							}
							next.value = undefined;
							next.done = true;
							return next;
						};
						return next.next = next;
					}
				}
				return { next: doneResult };
			}
			exports.values = values;
			function doneResult() {
				return {
					value: undefined,
					done: true
				};
			}
			Context.prototype = {
				constructor: Context,
				reset: function(skipTempReset) {
					this.prev = 0;
					this.next = 0;
					this.sent = this._sent = undefined;
					this.done = false;
					this.delegate = null;
					this.method = "next";
					this.arg = undefined;
					this.tryEntries.forEach(resetTryEntry);
					if (!skipTempReset) {
						for (var name in this) if (name.charAt(0) === "t" && hasOwn.call(this, name) && !isNaN(+name.slice(1))) this[name] = undefined;
					}
				},
				stop: function() {
					this.done = true;
					var rootRecord = this.tryEntries[0].completion;
					if (rootRecord.type === "throw") throw rootRecord.arg;
					return this.rval;
				},
				dispatchException: function(exception) {
					if (this.done) throw exception;
					var context = this;
					function handle(loc, caught) {
						record.type = "throw";
						record.arg = exception;
						context.next = loc;
						if (caught) {
							context.method = "next";
							context.arg = undefined;
						}
						return !!caught;
					}
					for (var i = this.tryEntries.length - 1; i >= 0; --i) {
						var entry = this.tryEntries[i];
						var record = entry.completion;
						if (entry.tryLoc === "root") return handle("end");
						if (entry.tryLoc <= this.prev) {
							var hasCatch = hasOwn.call(entry, "catchLoc");
							var hasFinally = hasOwn.call(entry, "finallyLoc");
							if (hasCatch && hasFinally) {
								if (this.prev < entry.catchLoc) return handle(entry.catchLoc, true);
								else if (this.prev < entry.finallyLoc) return handle(entry.finallyLoc);
							} else if (hasCatch) {
								if (this.prev < entry.catchLoc) return handle(entry.catchLoc, true);
							} else if (hasFinally) {
								if (this.prev < entry.finallyLoc) return handle(entry.finallyLoc);
							} else throw new Error("try statement without catch or finally");
						}
					}
				},
				abrupt: function(type, arg) {
					for (var i = this.tryEntries.length - 1; i >= 0; --i) {
						var entry = this.tryEntries[i];
						if (entry.tryLoc <= this.prev && hasOwn.call(entry, "finallyLoc") && this.prev < entry.finallyLoc) {
							var finallyEntry = entry;
							break;
						}
					}
					if (finallyEntry && (type === "break" || type === "continue") && finallyEntry.tryLoc <= arg && arg <= finallyEntry.finallyLoc) finallyEntry = null;
					var record = finallyEntry ? finallyEntry.completion : {};
					record.type = type;
					record.arg = arg;
					if (finallyEntry) {
						this.method = "next";
						this.next = finallyEntry.finallyLoc;
						return ContinueSentinel;
					}
					return this.complete(record);
				},
				complete: function(record, afterLoc) {
					if (record.type === "throw") throw record.arg;
					if (record.type === "break" || record.type === "continue") this.next = record.arg;
					else if (record.type === "return") {
						this.rval = this.arg = record.arg;
						this.method = "return";
						this.next = "end";
					} else if (record.type === "normal" && afterLoc) this.next = afterLoc;
					return ContinueSentinel;
				},
				finish: function(finallyLoc) {
					for (var i = this.tryEntries.length - 1; i >= 0; --i) {
						var entry = this.tryEntries[i];
						if (entry.finallyLoc === finallyLoc) {
							this.complete(entry.completion, entry.afterLoc);
							resetTryEntry(entry);
							return ContinueSentinel;
						}
					}
				},
				"catch": function(tryLoc) {
					for (var i = this.tryEntries.length - 1; i >= 0; --i) {
						var entry = this.tryEntries[i];
						if (entry.tryLoc === tryLoc) {
							var record = entry.completion;
							if (record.type === "throw") {
								var thrown = record.arg;
								resetTryEntry(entry);
							}
							return thrown;
						}
					}
					throw new Error("illegal catch attempt");
				},
				delegateYield: function(iterable, resultName, nextLoc) {
					this.delegate = {
						iterator: values(iterable),
						resultName,
						nextLoc
					};
					if (this.method === "next") this.arg = undefined;
					return ContinueSentinel;
				}
			};
			return exports;
		}(typeof module === "object" ? module.exports : {});
		try {
			regeneratorRuntime = runtime;
		} catch (accidentalStrictMode) {
			if (typeof globalThis === "object") globalThis.regeneratorRuntime = runtime;
			else Function("r", "regeneratorRuntime = r")(runtime);
		}
	}));
	// ./node_modules/tesseract.js/src/utils/getId.js
	var require_getId = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = (prefix, cnt) => `${prefix}-${cnt}-${Math.random().toString(16).slice(3, 8)}`;
	}));
	// ./node_modules/tesseract.js/src/createJob.js
	var require_createJob = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		var getId = require_getId();
		var jobCounter = 0;
		module.exports = ({ id: _id, action, payload = {} }) => {
			let id = _id;
			if (typeof id === "undefined") {
				id = getId("Job", jobCounter);
				jobCounter += 1;
			}
			return {
				id,
				action,
				payload
			};
		};
	}));
	// ./node_modules/tesseract.js/src/utils/log.js
	var require_log = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
		var logging = false;
		exports.logging = logging;
		exports.setLogging = (_logging) => {
			logging = _logging;
		};
		exports.log = (...args) => logging ? console.log.apply(this$2, args) : null;
	}));
	// ./node_modules/tesseract.js/src/createScheduler.js
	var require_createScheduler = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
		var createJob = require_createJob();
		var { log } = require_log();
		var getId = require_getId();
		var schedulerCounter = 0;
		module.exports = () => {
			const id = getId("Scheduler", schedulerCounter);
			const workers = {};
			const runningWorkers = {};
			let jobQueue = [];
			schedulerCounter += 1;
			const getQueueLen = () => jobQueue.length;
			const getNumWorkers = () => Object.keys(workers).length;
			const dequeue = () => {
				if (jobQueue.length !== 0) {
					const wIds = Object.keys(workers);
					for (let i = 0; i < wIds.length; i += 1) if (typeof runningWorkers[wIds[i]] === "undefined") {
						jobQueue[0](workers[wIds[i]]);
						break;
					}
				}
			};
			const queue = (action, payload) => new Promise((resolve, reject) => {
				const job = createJob({
					action,
					payload
				});
				jobQueue.push(async (w) => {
					jobQueue.shift();
					runningWorkers[w.id] = job;
					try {
						resolve(await w[action].apply(this$1, [...payload, job.id]));
					} catch (err) {
						reject(err);
					} finally {
						delete runningWorkers[w.id];
						dequeue();
					}
				});
				log(`[${id}]: Add ${job.id} to JobQueue`);
				log(`[${id}]: JobQueue length=${jobQueue.length}`);
				dequeue();
			});
			const addWorker = (w) => {
				workers[w.id] = w;
				log(`[${id}]: Add ${w.id}`);
				log(`[${id}]: Number of workers=${getNumWorkers()}`);
				dequeue();
				return w.id;
			};
			const addJob = async (action, ...payload) => {
				if (getNumWorkers() === 0) throw Error(`[${id}]: You need to have at least one worker before adding jobs`);
				return queue(action, payload);
			};
			const terminate = async () => {
				Object.keys(workers).forEach(async (wid) => {
					await workers[wid].terminate();
				});
				jobQueue = [];
			};
			return {
				addWorker,
				addJob,
				terminate,
				getQueueLen,
				getNumWorkers
			};
		};
	}));
	// ./node_modules/tesseract.js/src/utils/getEnvironment.js
	var require_getEnvironment = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = (key) => {
			const env = {};
			if (typeof WorkerGlobalScope !== "undefined") env.type = "webworker";
			else if (typeof document === "object") env.type = "browser";
			else if (typeof process === "object" && typeof require === "function") env.type = "node";
			if (typeof key === "undefined") return env;
			return env[key];
		};
	}));
	// ./node_modules/tesseract.js/src/utils/resolvePaths.js
	var require_resolvePaths = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		var resolveURL = require_getEnvironment()("type") === "browser" ? (s) => new URL(s, window.location.href).href : (s) => s;
		module.exports = (options) => {
			const opts = { ...options };
			[
				"corePath",
				"workerPath",
				"langPath"
			].forEach((key) => {
				if (options[key]) opts[key] = resolveURL(opts[key]);
			});
			return opts;
		};
	}));
	// ./node_modules/tesseract.js/src/constants/OEM.js
	var require_OEM = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = {
			TESSERACT_ONLY: 0,
			LSTM_ONLY: 1,
			TESSERACT_LSTM_COMBINED: 2,
			DEFAULT: 3
		};
	}));
	// ./node_modules/tesseract.js/package.json
	var package_exports = /* @__PURE__ */ __exportAll({
		author: () => "",
		browser: () => browser,
		bugs: () => bugs,
		collective: () => collective,
		contributors: () => contributors,
		default: () => package_default,
		dependencies: () => dependencies,
		description: () => description,
		devDependencies: () => devDependencies,
		homepage: () => homepage,
		jsdelivr: () => jsdelivr,
		license: () => license,
		main: () => main,
		name: () => name,
		overrides: () => overrides,
		repository: () => repository,
		scripts: () => scripts,
		type: () => type,
		types: () => types,
		unpkg: () => unpkg,
		version: () => version
	}), name, version, description, main, type, types, unpkg, jsdelivr, scripts, browser, contributors, license, devDependencies, dependencies, overrides, repository, bugs, homepage, collective, package_default;
	var init_package = __esmMin((() => {
		name = "tesseract.js";
		version = "7.0.0";
		description = "Pure Javascript Multilingual OCR";
		main = "src/index.js";
		type = "commonjs";
		types = "src/index.d.ts";
		unpkg = "dist/tesseract.min.js";
		jsdelivr = "dist/tesseract.min.js";
		scripts = {
			"start": "node scripts/server.js",
			"build": "rimraf dist && webpack --config scripts/webpack.config.prod.js && rollup -c scripts/rollup.esm.mjs",
			"profile:tesseract": "webpack-bundle-analyzer dist/tesseract-stats.json",
			"profile:worker": "webpack-bundle-analyzer dist/worker-stats.json",
			"prepublishOnly": "npm run build",
			"wait": "rimraf dist && wait-on http://localhost:3000/dist/tesseract.min.js",
			"test": "npm-run-all -p -r start test:all",
			"test:all": "npm-run-all wait test:browser test:node:all",
			"test:browser": "karma start karma.conf.js",
			"test:node": "nyc mocha --exit --bail --require ./scripts/test-helper.mjs",
			"test:node:all": "npm run test:node -- ./tests/*.test.mjs",
			"lint": "eslint src",
			"lint:fix": "eslint --fix src",
			"postinstall": "opencollective-postinstall || true"
		};
		browser = { "./src/worker/node/index.js": "./src/worker/browser/index.js" };
		contributors = ["jeromewu"];
		license = "Apache-2.0";
		devDependencies = {
			"@babel/core": "^7.21.4",
			"@babel/eslint-parser": "^7.21.3",
			"@babel/preset-env": "^7.21.4",
			"@rollup/plugin-commonjs": "^24.1.0",
			"acorn": "^8.8.2",
			"babel-loader": "^9.1.2",
			"buffer": "^6.0.3",
			"cors": "^2.8.5",
			"eslint": "^7.32.0",
			"eslint-config-airbnb-base": "^14.2.1",
			"eslint-plugin-import": "^2.27.5",
			"expect.js": "^0.3.1",
			"express": "^4.18.2",
			"mocha": "^10.2.0",
			"npm-run-all": "^4.1.5",
			"karma": "^6.4.2",
			"karma-chrome-launcher": "^3.2.0",
			"karma-firefox-launcher": "^2.1.2",
			"karma-mocha": "^2.0.1",
			"karma-webpack": "^5.0.0",
			"nyc": "^15.1.0",
			"rimraf": "^5.0.0",
			"rollup": "^3.20.7",
			"wait-on": "^7.0.1",
			"webpack": "^5.79.0",
			"webpack-bundle-analyzer": "^4.8.0",
			"webpack-cli": "^5.0.1",
			"webpack-dev-middleware": "^6.0.2",
			"rollup-plugin-sourcemaps": "^0.6.3"
		};
		dependencies = {
			"bmp-js": "^0.1.0",
			"idb-keyval": "^6.2.0",
			"is-url": "^1.2.4",
			"node-fetch": "^2.6.9",
			"opencollective-postinstall": "^2.0.3",
			"regenerator-runtime": "^0.13.3",
			"tesseract.js-core": "^7.0.0",
			"wasm-feature-detect": "^1.8.0",
			"zlibjs": "^0.3.1"
		};
		overrides = { "@rollup/pluginutils": "^5.0.2" };
		repository = {
			"type": "git",
			"url": "https://github.com/naptha/tesseract.js.git"
		};
		bugs = { "url": "https://github.com/naptha/tesseract.js/issues" };
		homepage = "https://github.com/naptha/tesseract.js";
		collective = {
			"type": "opencollective",
			"url": "https://opencollective.com/tesseractjs"
		};
		package_default = {
			name,
			version,
			description,
			main,
			type,
			types,
			unpkg,
			jsdelivr,
			scripts,
			browser,
			author: "",
			contributors,
			license,
			devDependencies,
			dependencies,
			overrides,
			repository,
			bugs,
			homepage,
			collective
		};
	}));
	// ./node_modules/tesseract.js/src/constants/defaultOptions.js
	var require_defaultOptions$1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = {
			workerBlobURL: true,
			logger: () => {}
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/defaultOptions.js
	var require_defaultOptions = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		var version = (init_package(), __toCommonJS(package_exports).default).version;
		module.exports = {
			...require_defaultOptions$1(),
			workerPath: `https://cdn.jsdelivr.net/npm/tesseract.js@v${version}/dist/worker.min.js`
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/spawnWorker.js
	var require_spawnWorker = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* spawnWorker
		*
		* @name spawnWorker
		* @function create a new Worker in browser
		* @access public
		*/
		module.exports = ({ workerPath, workerBlobURL }) => {
			let worker;
			if (Blob && URL && workerBlobURL) {
				const blob = new Blob([`importScripts("${workerPath}");`], { type: "application/javascript" });
				worker = new Worker(URL.createObjectURL(blob));
			} else worker = new Worker(workerPath);
			return worker;
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/terminateWorker.js
	var require_terminateWorker = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* terminateWorker
		*
		* @name terminateWorker
		* @function terminate worker
		* @access public
		*/
		module.exports = (worker) => {
			worker.terminate();
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/onMessage.js
	var require_onMessage = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = (worker, handler) => {
			worker.onmessage = ({ data }) => {
				handler(data);
			};
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/send.js
	var require_send = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* send
		*
		* @name send
		* @function send packet to worker and create a job
		* @access public
		*/
		module.exports = async (worker, packet) => {
			worker.postMessage(packet);
		};
	}));
	// ./node_modules/tesseract.js/src/worker/browser/loadImage.js
	var require_loadImage = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* readFromBlobOrFile
		*
		* @name readFromBlobOrFile
		* @function
		* @access private
		*/
		var readFromBlobOrFile = (blob) => new Promise((resolve, reject) => {
			const fileReader = new FileReader();
			fileReader.onload = () => {
				resolve(fileReader.result);
			};
			fileReader.onerror = ({ target: { error: { code } } }) => {
				reject(Error(`File could not be read! Code=${code}`));
			};
			fileReader.readAsArrayBuffer(blob);
		});
		/**
		* loadImage
		*
		* @name loadImage
		* @function load image from different source
		* @access private
		*/
		var loadImage = async (image) => {
			let data = image;
			if (typeof image === "undefined") return "undefined";
			if (typeof image === "string") {
				if (/data:image\/([a-zA-Z]*);base64,([^"]*)/.test(image)) data = atob(image.split(",")[1]).split("").map((c) => c.charCodeAt(0));
				else data = await (await fetch(image)).arrayBuffer();
			} else if (typeof HTMLElement !== "undefined" && image instanceof HTMLElement) {
				if (image.tagName === "IMG") data = await loadImage(image.src);
				if (image.tagName === "VIDEO") data = await loadImage(image.poster);
				if (image.tagName === "CANVAS") await new Promise((resolve) => {
					image.toBlob(async (blob) => {
						data = await readFromBlobOrFile(blob);
						resolve();
					});
				});
			} else if (typeof OffscreenCanvas !== "undefined" && image instanceof OffscreenCanvas) data = await readFromBlobOrFile(await image.convertToBlob());
			else if (image instanceof File || image instanceof Blob) data = await readFromBlobOrFile(image);
			return new Uint8Array(data);
		};
		module.exports = loadImage;
	}));
	// ./node_modules/tesseract.js/src/worker/browser/index.js
	var require_browser = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = {
			defaultOptions: require_defaultOptions(),
			spawnWorker: require_spawnWorker(),
			terminateWorker: require_terminateWorker(),
			onMessage: require_onMessage(),
			send: require_send(),
			loadImage: require_loadImage()
		};
	}));
	// ./node_modules/tesseract.js/src/createWorker.js
	var require_createWorker = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		var resolvePaths = require_resolvePaths();
		var createJob = require_createJob();
		var { log } = require_log();
		var getId = require_getId();
		var OEM = require_OEM();
		var { defaultOptions, spawnWorker, terminateWorker, onMessage, loadImage, send } = require_browser();
		var workerCounter = 0;
		module.exports = async (langs = "eng", oem = OEM.LSTM_ONLY, _options = {}, config = {}) => {
			const id = getId("Worker", workerCounter);
			const { logger, errorHandler, ...options } = resolvePaths({
				...defaultOptions,
				..._options
			});
			const promises = {};
			const currentLangs = typeof langs === "string" ? langs.split("+") : langs;
			let currentOem = oem;
			let currentConfig = config;
			const lstmOnlyCore = [OEM.DEFAULT, OEM.LSTM_ONLY].includes(oem) && !options.legacyCore;
			let workerResReject;
			let workerResResolve;
			const workerRes = new Promise((resolve, reject) => {
				workerResResolve = resolve;
				workerResReject = reject;
			});
			const workerError = (event) => {
				workerResReject(event.message);
			};
			let worker = spawnWorker(options);
			worker.onerror = workerError;
			workerCounter += 1;
			const startJob = ({ id: jobId, action, payload }) => new Promise((resolve, reject) => {
				log(`[${id}]: Start ${jobId}, action=${action}`);
				const promiseId = `${action}-${jobId}`;
				promises[promiseId] = {
					resolve,
					reject
				};
				send(worker, {
					workerId: id,
					jobId,
					action,
					payload
				});
			});
			const load = () => console.warn("`load` is depreciated and should be removed from code (workers now come pre-loaded)");
			const loadInternal = (jobId) => startJob(createJob({
				id: jobId,
				action: "load",
				payload: { options: {
					lstmOnly: lstmOnlyCore,
					corePath: options.corePath,
					logging: options.logging
				} }
			}));
			const writeText = (path, text, jobId) => startJob(createJob({
				id: jobId,
				action: "FS",
				payload: {
					method: "writeFile",
					args: [path, text]
				}
			}));
			const readText = (path, jobId) => startJob(createJob({
				id: jobId,
				action: "FS",
				payload: {
					method: "readFile",
					args: [path, { encoding: "utf8" }]
				}
			}));
			const removeFile = (path, jobId) => startJob(createJob({
				id: jobId,
				action: "FS",
				payload: {
					method: "unlink",
					args: [path]
				}
			}));
			const FS = (method, args, jobId) => startJob(createJob({
				id: jobId,
				action: "FS",
				payload: {
					method,
					args
				}
			}));
			const loadLanguageInternal = (_langs, jobId) => startJob(createJob({
				id: jobId,
				action: "loadLanguage",
				payload: {
					langs: _langs,
					options: {
						langPath: options.langPath,
						dataPath: options.dataPath,
						cachePath: options.cachePath,
						cacheMethod: options.cacheMethod,
						gzip: options.gzip,
						lstmOnly: [OEM.DEFAULT, OEM.LSTM_ONLY].includes(currentOem) && !options.legacyLang
					}
				}
			}));
			const initializeInternal = (_langs, _oem, _config, jobId) => startJob(createJob({
				id: jobId,
				action: "initialize",
				payload: {
					langs: _langs,
					oem: _oem,
					config: _config
				}
			}));
			const reinitialize = (langs = "eng", oem, config, jobId) => {
				if (lstmOnlyCore && [OEM.TESSERACT_ONLY, OEM.TESSERACT_LSTM_COMBINED].includes(oem)) throw Error("Legacy model requested but code missing.");
				const _oem = oem || currentOem;
				currentOem = _oem;
				const _config = config || currentConfig;
				currentConfig = _config;
				const _langs = (typeof langs === "string" ? langs.split("+") : langs).filter((x) => !currentLangs.includes(x));
				currentLangs.push(..._langs);
				if (_langs.length > 0) return loadLanguageInternal(_langs, jobId).then(() => initializeInternal(langs, _oem, _config, jobId));
				return initializeInternal(langs, _oem, _config, jobId);
			};
			const setParameters = (params = {}, jobId) => startJob(createJob({
				id: jobId,
				action: "setParameters",
				payload: { params }
			}));
			const recognize = async (image, opts = {}, output = { text: true }, jobId) => startJob(createJob({
				id: jobId,
				action: "recognize",
				payload: {
					image: await loadImage(image),
					options: opts,
					output
				}
			}));
			const detect = async (image, jobId) => {
				if (lstmOnlyCore) throw Error("`worker.detect` requires Legacy model, which was not loaded.");
				return startJob(createJob({
					id: jobId,
					action: "detect",
					payload: { image: await loadImage(image) }
				}));
			};
			const terminate = async () => {
				if (worker !== null) {
					terminateWorker(worker);
					worker = null;
				}
				return Promise.resolve();
			};
			onMessage(worker, ({ workerId, jobId, status, action, data }) => {
				const promiseId = `${action}-${jobId}`;
				if (status === "resolve") {
					log(`[${workerId}]: Complete ${jobId}`);
					promises[promiseId].resolve({
						jobId,
						data
					});
					delete promises[promiseId];
				} else if (status === "reject") {
					promises[promiseId].reject(data);
					delete promises[promiseId];
					if (action === "load") workerResReject(data);
					if (errorHandler) errorHandler(data);
					else throw Error(data);
				} else if (status === "progress") logger({
					...data,
					userJobId: jobId
				});
			});
			const resolveObj = {
				id,
				worker,
				load,
				writeText,
				readText,
				removeFile,
				FS,
				reinitialize,
				setParameters,
				recognize,
				detect,
				terminate
			};
			loadInternal().then(() => loadLanguageInternal(langs)).then(() => initializeInternal(langs, oem, config)).then(() => workerResResolve(resolveObj)).catch(() => {});
			return workerRes;
		};
	}));
	// ./node_modules/tesseract.js/src/Tesseract.js
	var require_Tesseract = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		var createWorker = require_createWorker();
		var recognize = async (image, langs, options) => {
			const worker = await createWorker(langs, 1, options);
			return worker.recognize(image).finally(async () => {
				await worker.terminate();
			});
		};
		var detect = async (image, options) => {
			const worker = await createWorker("osd", 0, options);
			return worker.detect(image).finally(async () => {
				await worker.terminate();
			});
		};
		module.exports = {
			recognize,
			detect
		};
	}));
	// ./node_modules/tesseract.js/src/constants/languages.js
	var require_languages = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		* @typedef {object} Languages
		* @property {string} AFR Afrikaans
		* @property {string} AMH Amharic
		* @property {string} ARA Arabic
		* @property {string} ASM Assamese
		* @property {string} AZE Azerbaijani
		* @property {string} AZE_CYRL Azerbaijani - Cyrillic
		* @property {string} BEL Belarusian
		* @property {string} BEN Bengali
		* @property {string} BOD Tibetan
		* @property {string} BOS Bosnian
		* @property {string} BUL Bulgarian
		* @property {string} CAT Catalan; Valencian
		* @property {string} CEB Cebuano
		* @property {string} CES Czech
		* @property {string} CHI_SIM Chinese - Simplified
		* @property {string} CHI_TRA Chinese - Traditional
		* @property {string} CHR Cherokee
		* @property {string} CYM Welsh
		* @property {string} DAN Danish
		* @property {string} DEU German
		* @property {string} DZO Dzongkha
		* @property {string} ELL Greek, Modern (1453-)
		* @property {string} ENG English
		* @property {string} ENM English, Middle (1100-1500)
		* @property {string} EPO Esperanto
		* @property {string} EST Estonian
		* @property {string} EUS Basque
		* @property {string} FAS Persian
		* @property {string} FIN Finnish
		* @property {string} FRA French
		* @property {string} FRK German Fraktur
		* @property {string} FRM French, Middle (ca. 1400-1600)
		* @property {string} GLE Irish
		* @property {string} GLG Galician
		* @property {string} GRC Greek, Ancient (-1453)
		* @property {string} GUJ Gujarati
		* @property {string} HAT Haitian; Haitian Creole
		* @property {string} HEB Hebrew
		* @property {string} HIN Hindi
		* @property {string} HRV Croatian
		* @property {string} HUN Hungarian
		* @property {string} IKU Inuktitut
		* @property {string} IND Indonesian
		* @property {string} ISL Icelandic
		* @property {string} ITA Italian
		* @property {string} ITA_OLD Italian - Old
		* @property {string} JAV Javanese
		* @property {string} JPN Japanese
		* @property {string} KAN Kannada
		* @property {string} KAT Georgian
		* @property {string} KAT_OLD Georgian - Old
		* @property {string} KAZ Kazakh
		* @property {string} KHM Central Khmer
		* @property {string} KIR Kirghiz; Kyrgyz
		* @property {string} KOR Korean
		* @property {string} KUR Kurdish
		* @property {string} LAO Lao
		* @property {string} LAT Latin
		* @property {string} LAV Latvian
		* @property {string} LIT Lithuanian
		* @property {string} MAL Malayalam
		* @property {string} MAR Marathi
		* @property {string} MKD Macedonian
		* @property {string} MLT Maltese
		* @property {string} MSA Malay
		* @property {string} MYA Burmese
		* @property {string} NEP Nepali
		* @property {string} NLD Dutch; Flemish
		* @property {string} NOR Norwegian
		* @property {string} ORI Oriya
		* @property {string} PAN Panjabi; Punjabi
		* @property {string} POL Polish
		* @property {string} POR Portuguese
		* @property {string} PUS Pushto; Pashto
		* @property {string} RON Romanian; Moldavian; Moldovan
		* @property {string} RUS Russian
		* @property {string} SAN Sanskrit
		* @property {string} SIN Sinhala; Sinhalese
		* @property {string} SLK Slovak
		* @property {string} SLV Slovenian
		* @property {string} SPA Spanish; Castilian
		* @property {string} SPA_OLD Spanish; Castilian - Old
		* @property {string} SQI Albanian
		* @property {string} SRP Serbian
		* @property {string} SRP_LATN Serbian - Latin
		* @property {string} SWA Swahili
		* @property {string} SWE Swedish
		* @property {string} SYR Syriac
		* @property {string} TAM Tamil
		* @property {string} TEL Telugu
		* @property {string} TGK Tajik
		* @property {string} TGL Tagalog
		* @property {string} THA Thai
		* @property {string} TIR Tigrinya
		* @property {string} TUR Turkish
		* @property {string} UIG Uighur; Uyghur
		* @property {string} UKR Ukrainian
		* @property {string} URD Urdu
		* @property {string} UZB Uzbek
		* @property {string} UZB_CYRL Uzbek - Cyrillic
		* @property {string} VIE Vietnamese
		* @property {string} YID Yiddish
		*/
		/**
		* @type {Languages}
		*/
		module.exports = {
			AFR: "afr",
			AMH: "amh",
			ARA: "ara",
			ASM: "asm",
			AZE: "aze",
			AZE_CYRL: "aze_cyrl",
			BEL: "bel",
			BEN: "ben",
			BOD: "bod",
			BOS: "bos",
			BUL: "bul",
			CAT: "cat",
			CEB: "ceb",
			CES: "ces",
			CHI_SIM: "chi_sim",
			CHI_TRA: "chi_tra",
			CHR: "chr",
			CYM: "cym",
			DAN: "dan",
			DEU: "deu",
			DZO: "dzo",
			ELL: "ell",
			ENG: "eng",
			ENM: "enm",
			EPO: "epo",
			EST: "est",
			EUS: "eus",
			FAS: "fas",
			FIN: "fin",
			FRA: "fra",
			FRK: "frk",
			FRM: "frm",
			GLE: "gle",
			GLG: "glg",
			GRC: "grc",
			GUJ: "guj",
			HAT: "hat",
			HEB: "heb",
			HIN: "hin",
			HRV: "hrv",
			HUN: "hun",
			IKU: "iku",
			IND: "ind",
			ISL: "isl",
			ITA: "ita",
			ITA_OLD: "ita_old",
			JAV: "jav",
			JPN: "jpn",
			KAN: "kan",
			KAT: "kat",
			KAT_OLD: "kat_old",
			KAZ: "kaz",
			KHM: "khm",
			KIR: "kir",
			KOR: "kor",
			KUR: "kur",
			LAO: "lao",
			LAT: "lat",
			LAV: "lav",
			LIT: "lit",
			MAL: "mal",
			MAR: "mar",
			MKD: "mkd",
			MLT: "mlt",
			MSA: "msa",
			MYA: "mya",
			NEP: "nep",
			NLD: "nld",
			NOR: "nor",
			ORI: "ori",
			PAN: "pan",
			POL: "pol",
			POR: "por",
			PUS: "pus",
			RON: "ron",
			RUS: "rus",
			SAN: "san",
			SIN: "sin",
			SLK: "slk",
			SLV: "slv",
			SPA: "spa",
			SPA_OLD: "spa_old",
			SQI: "sqi",
			SRP: "srp",
			SRP_LATN: "srp_latn",
			SWA: "swa",
			SWE: "swe",
			SYR: "syr",
			TAM: "tam",
			TEL: "tel",
			TGK: "tgk",
			TGL: "tgl",
			THA: "tha",
			TIR: "tir",
			TUR: "tur",
			UIG: "uig",
			UKR: "ukr",
			URD: "urd",
			UZB: "uzb",
			UZB_CYRL: "uzb_cyrl",
			VIE: "vie",
			YID: "yid"
		};
	}));
	// ./node_modules/tesseract.js/src/constants/PSM.js
	var require_PSM = /* @__PURE__ */ __commonJSMin(((exports, module) => {
		module.exports = {
			OSD_ONLY: "0",
			AUTO_OSD: "1",
			AUTO_ONLY: "2",
			AUTO: "3",
			SINGLE_COLUMN: "4",
			SINGLE_BLOCK_VERT_TEXT: "5",
			SINGLE_BLOCK: "6",
			SINGLE_LINE: "7",
			SINGLE_WORD: "8",
			CIRCLE_WORD: "9",
			SINGLE_CHAR: "10",
			SPARSE_TEXT: "11",
			SPARSE_TEXT_OSD: "12",
			RAW_LINE: "13"
		};
	}));
	// ../wt-id/src/ocr/engine.ts
	var import_src = (/* @__PURE__ */ __commonJSMin(((exports, module) => {
		/**
		*
		* Entry point for tesseract.js, should be the entry when bundling.
		*
		* @fileoverview entry point for tesseract.js
		* @author Kevin Kwok <antimatter15@gmail.com>
		* @author Guillermo Webster <gui@mit.edu>
		* @author Jerome Wu <jeromewus@gmail.com>
		*/
		require_runtime();
		var createScheduler = require_createScheduler();
		var createWorker = require_createWorker();
		var Tesseract = require_Tesseract();
		var languages = require_languages();
		var OEM = require_OEM();
		var PSM = require_PSM();
		var { setLogging } = require_log();
		module.exports = {
			languages,
			OEM,
			PSM,
			createScheduler,
			createWorker,
			setLogging,
			...Tesseract
		};
	})))();
	/** Flatten tesseract.js blocks -> paragraphs -> lines -> words. */
	function wordsFromBlocks(blocks) {
		const out = [];
		for (const b of blocks ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) for (const w of l.words ?? []) {
			if (!w.text?.trim()) continue;
			const chars = (w.symbols ?? []).map((x) => x.confidence);
			out.push({
				text: w.text,
				confidence: w.confidence,
				charConfidence: chars.length ? Math.min(...chars) : void 0,
				bbox: { ...w.bbox }
			});
		}
		return out;
	}
	// ../wt-id/src/ocr/bitmap.ts
	/**
	* 8-bit grey binary PGM (P5). A grey pixel keeps its value exactly; a colour
	* one gets the same luma weights as preprocess.ts. Transparency is flattened
	* onto white.
	*/
	function encodePgm({ width, height, data }) {
		const head = new TextEncoder().encode(`P5\n${width} ${height}\n255\n`);
		const out = new Uint8Array(head.length + width * height);
		out.set(head);
		for (let p = 0, i = 0, o = head.length; p < width * height; p++, i += 4, o++) {
			const r = data[i];
			const g = data[i + 1];
			const b = data[i + 2];
			const a = data[i + 3];
			const v = r === g && g === b ? r : r * 77 + g * 150 + b * 29 >> 8;
			out[o] = a === 255 ? v : Math.round((v * a + 255 * (255 - a)) / 255);
		}
		return out;
	}
	/** What to hand the OCR worker: a canvas becomes PGM bytes; anything else goes on unchanged. */
	function pixelsForWorker(image) {
		const c = image;
		if (c && typeof c === "object" && typeof c.getContext === "function") {
			const ctx = c.getContext("2d", { willReadFrequently: true });
			if (ctx) return encodePgm(ctx.getImageData(0, 0, c.width, c.height));
		}
		return image;
	}
	// ../wt-id/src/ocr/tesseractEngine.ts
	/**
	* tesseract.js adapter (Apache-2.0), fully self-hosted: worker, WASM cores
	* and language data are served from ./vendor/tesseract (see
	* scripts/vendor-ocr.mjs). No CDN is contacted, so it works offline and
	* costs nothing to run. Language data is cached by the engine in IndexedDB
	* after the first load.
	*/
	/**
	* Reverse-side codes only use Latin capitals and digits. The space must be in
	* the list: without it the LSTM recogniser merges words ("ALF7") and reports
	* every word with confidence 0 (found by the synthetic benchmark).
	*/
	var CODE_WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ";
	var TesseractEngine = class TesseractEngine {
		constructor(worker, mode) {
			_defineProperty(this, "worker", void 0);
			_defineProperty(this, "mode", void 0);
			_defineProperty(this, "info", {
				engine: "tesseract.js",
				engineVersion: `${{
					"engine": "7.0.0",
					"core": "7.0.0",
					"model": "1.0.0",
					"modelFolder": "4.0.0_best_int"
				}.engine} (core ${{
					"engine": "7.0.0",
					"core": "7.0.0",
					"model": "1.0.0",
					"modelFolder": "4.0.0_best_int"
				}.core}, LSTM)`,
				model: `eng ${{
					"engine": "7.0.0",
					"core": "7.0.0",
					"model": "1.0.0",
					"modelFolder": "4.0.0_best_int"
				}.modelFolder}`,
				modelVersion: `@tesseract.js-data/eng ${{
					"engine": "7.0.0",
					"core": "7.0.0",
					"model": "1.0.0",
					"modelFolder": "4.0.0_best_int"
				}.model}`
			});
			this.worker = worker;
			this.mode = mode;
		}
		static async create(opt = {}) {
			const base = new URL(opt.base ?? "./vendor/tesseract/", document.baseURI).href;
			const worker = await (0, import_src.createWorker)("eng", import_src.OEM.LSTM_ONLY, {
				workerPath: `${base}worker.min.js`,
				corePath: `${base}core/`,
				langPath: `${base}lang`,
				gzip: true,
				workerBlobURL: false,
				logger: (m) => opt.onProgress?.(m.status, m.progress)
			});
			await worker.setParameters({
				tessedit_char_whitelist: CODE_WHITELIST,
				tessedit_pageseg_mode: import_src.PSM.SPARSE_TEXT,
				preserve_interword_spaces: "1"
			});
			return new TesseractEngine(worker, "sparse");
		}
		async recognize(image, opt = {}) {
			const mode = opt.mode ?? "sparse";
			if (mode !== this.mode) {
				await this.worker.setParameters({ tessedit_pageseg_mode: mode === "line" ? import_src.PSM.SINGLE_LINE : import_src.PSM.SPARSE_TEXT });
				this.mode = mode;
			}
			const t0 = performance.now();
			return {
				words: wordsFromBlocks((await this.worker.recognize(pixelsForWorker(image), {}, {
					blocks: true,
					text: false
				})).data.blocks),
				ms: performance.now() - t0
			};
		}
		/** Development probe: per-symbol text, confidence and alternatives. */
		async debugSymbols(image) {
			const res = await this.worker.recognize(image, {}, {
				blocks: true,
				text: false
			});
			const out = [];
			for (const b of res.data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) out.push({
				w: w.text,
				c: Math.round(w.confidence),
				wc: w.choices,
				s: (w.symbols ?? []).map((x) => [
					x.text,
					Math.round(x.confidence),
					x.choices
				])
			});
			return out;
		}
		/** Tuning hook for local benchmarks (e.g. comparing whitelist settings). */
		async configure(params) {
			await this.worker.setParameters(params);
		}
		async terminate() {
			await this.worker.terminate();
		}
	};
	// entry.ts
	var catalogue = new Catalogue(idolosCollection);
	var engine = null;
	function warm(base, onProgress) {
		engine ?? (engine = TesseractEngine.create({
			base,
			onProgress
		}));
		return engine;
	}
	/** Read one photo (a canvas at full size). Each card found: its box in the canvas, the code read and whether it is sure. */
	async function readPhoto(canvas, base) {
		const r = await readCards(await warm(base), canvas, {});
		const b = processBatch(r.words, {
			catalogue,
			activeEdition: "pt",
			packEditions: ["pt"],
			photoSha256: "page",
			provenance: r.provenance
		});
		const k = canvas.width / r.image.width;
		const scale = (x) => ({
			x0: x.x0 * k,
			y0: x.y0 * k,
			x1: x.x1 * k,
			y1: x.y1 * k
		});
		const dets = b.detections.map((d) => ({
			code: d.detection.printedCode ?? null,
			sure: d.detection.status === "accepted",
			options: [...new Set(d.detection.options.map((o) => o.printedCode))],
			bbox: scale(d.bbox)
		}));
		const cards = r.cards.map(scale);
		const out = cards.map((c) => {
			const inside = dets.filter((d) => {
				const cx = (d.bbox.x0 + d.bbox.x1) / 2, cy = (d.bbox.y0 + d.bbox.y1) / 2;
				return cx >= c.x0 && cx <= c.x1 && cy >= c.y0 && cy <= c.y1;
			});
			const best = inside.find((d) => d.sure) ?? inside[0];
			return {
				box: c,
				code: best?.code ?? null,
				sure: !!best?.sure && inside.length === 1,
				options: best?.options ?? []
			};
		});
		if (!cards.length) for (const d of dets) out.push({
			box: {
				x0: 0,
				y0: 0,
				x1: canvas.width,
				y1: canvas.height
			},
			code: d.code,
			sure: d.sure && dets.length === 1,
			options: d.options
		});
		return {
			cards: out,
			pipeline: READ_PIPELINE
		};
	}
	exports.readPhoto = readPhoto;
	exports.warm = warm;
	return exports;
})({});
