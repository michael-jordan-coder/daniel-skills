// 60fps.js
// Paste the whole file into the browser's javascript tool, in the tab that plays the video.
// It installs window.__wv (the helpers below) and returns what it found about the video.
// Every later step is a one-line call such as `await __wv.overview()`.
// Reloading or leaving the page drops everything: paste this file again.

(() => {
  const W = window;
  if (W.__wv) { try { W.__wv.cleanup(); } catch (e) {} }

  const CANVAS_ID = '__wv_canvas';

  const pickVideo = () => {
    const vids = [...document.querySelectorAll('video')];
    const area = (v) => (v.videoWidth * v.videoHeight) || (v.clientWidth * v.clientHeight);
    return vids.sort((a, b) => area(b) - area(a))[0] || null;
  };

  const fmt = (t) => {
    const m = Math.floor(t / 60);
    const s = (t - m * 60).toFixed(2).padStart(5, '0');
    return m ? `${m}:${s}` : `${(+s).toFixed(2)}s`;
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Seek and wait until the frame at t is ready. Times land 1 ms after the frame boundary,
  // so float rounding never shows the previous frame.
  const seek = (v, t, ms = 8000) => new Promise((res, rej) => {
    t = Math.max(0, Math.min(t, (v.duration || t) - 0.001));
    if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return res();
    const on = () => { clearTimeout(timer); res(); };
    const timer = setTimeout(() => { v.removeEventListener('seeked', on); rej(new Error('seek timeout at ' + t.toFixed(3))); }, ms);
    v.addEventListener('seeked', on, { once: true });
    v.currentTime = t;
  });
  const frameTime = (k, fps) => k / fps + 0.001;

  // The video's own frame rate, or null when it cannot be told. YouTube lists it per format;
  // elsewhere play a moment and take the smallest gap between frames (dropped frames only widen gaps).
  const nativeFps = async (v) => {
    try {
      const f = document.querySelector('#movie_player').getPlayerResponse().streamingData.adaptiveFormats;
      const best = Math.max(...f.map((x) => x.fps || 0));
      if (best > 0) return best;
    } catch (e) {}
    if (!v.requestVideoFrameCallback) return null;
    const times = [];
    let on = true;
    const tick = (_, m) => { times.push(m.mediaTime); if (on) v.requestVideoFrameCallback(tick); };
    v.requestVideoFrameCallback(tick);
    v.play().catch(() => {});
    for (let i = 0; i < 30 && times.length < 25 && !v.ended; i++) await sleep(100);
    on = false;
    v.pause();
    const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 0.004);
    return gaps.length < 8 ? null : Math.round(1 / Math.min(...gaps));
  };

  // Fit the video's own aspect into a box (bw x bh), so 4:3, vertical and square videos are not stretched.
  const fit = (v, bw, bh) => {
    const a = (v.videoWidth && v.videoHeight) ? v.videoHeight / v.videoWidth : bh / bw;
    return a > bh / bw ? [Math.round(bh / a), bh] : [bw, Math.round(bw * a)];
  };
  // Vertical videos (Shorts, phone recordings) get the box turned upright, so they are not tiny.
  const tall = (v) => v.videoHeight > v.videoWidth;
  const box = (v, bw, bh) => (tall(v) ? fit(v, bh, bw) : fit(v, bw, bh));
  const SHEET_HEIGHT = 730; // rows per sheet = as many as fit in this height (13 for 16:9)

  // A fixed canvas over the page, scaled down by CSS to fit the viewport (its pixels stay full size).
  const overlay = (w, h) => {
    let c = document.getElementById(CANVAS_ID);
    if (!c) {
      c = document.createElement('canvas');
      c.id = CANVAS_ID;
      Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: '2147483647', background: '#0b0b0b' });
      document.documentElement.appendChild(c);
    }
    c.style.display = '';
    c.width = w; c.height = h;
    const s = Math.min(innerWidth / w, innerHeight / h, 1);
    c.style.width = Math.floor(w * s) + 'px';
    c.style.height = Math.floor(h * s) + 'px';
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, w, h);
    ctx.font = '12px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'top';
    return { ctx, cssScale: +s.toFixed(3) };
  };

  const wv = {
    v: pickVideo(),
    fps: 60,             // 60, or 30 when setup() finds a source of 30 fps or less
    frames: [],          // ImageBitmaps, index k = frame at k/fps
    cap: null,           // capture state
    mode: 'bitmaps',     // 'bitmaps' or 'screenshots' (fallback)

    info() {
      const v = this.v;
      if (!v) return { ok: false, why: 'no <video> element on this page (inside an iframe? open the iframe src directly)' };
      const yt = document.querySelector('#movie_player');
      return {
        ok: true,
        duration: v.duration,
        fps: this.fps,
        frameCount: Number.isFinite(v.duration) ? Math.floor(v.duration * this.fps) + 1 : null,
        size: [v.videoWidth, v.videoHeight],
        readyState: v.readyState,
        src: (v.currentSrc || '').slice(0, 120),
        drm: !!v.mediaKeys,
        youtubeAd: !!(yt && yt.classList.contains('ad-showing')),
        viewport: [innerWidth, innerHeight],
      };
    },

    // Mute, pause, ask YouTube for its best quality, pick the reading rate, and test whether
    // frames can be drawn. Pass { fps } to force a rate.
    async setup({ fps = null } = {}) {
      const v = this.v;
      if (!v) return this.info();
      v.muted = true;
      v.pause();
      try {
        const p = document.querySelector('#movie_player');
        if (p && p.setPlaybackQualityRange) p.setPlaybackQualityRange('hd1080', 'hd1080');
      } catch (e) {}
      if (!Number.isFinite(v.duration) || v.readyState < 1) {
        for (let i = 0; i < 50 && (!Number.isFinite(v.duration) || v.readyState < 1); i++) await sleep(100);
      }
      const native = await nativeFps(v);
      this.fps = fps || (native && native <= 31 ? 30 : 60);
      v.pause();
      await seek(v, frameTime(0, this.fps)).catch(() => {});
      const probe = this.probe();
      return { ...this.info(), nativeFps: native, ...probe };
    },

    // Can we draw and bitmap a frame? Tainted canvases still draw and still show in screenshots,
    // which is all this method needs. Only DRM (black frames) or a thrown error forces the fallback.
    probe() {
      const v = this.v;
      const c = document.createElement('canvas'); c.width = 16; c.height = 9;
      const ctx = c.getContext('2d');
      try { ctx.drawImage(v, 0, 0, 16, 9); } catch (e) { this.mode = 'screenshots'; return { drawable: false, why: String(e) }; }
      let tainted = false, black = null;
      try {
        const d = ctx.getImageData(0, 0, 16, 9).data;
        let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        black = sum < 16 * 9 * 3 * 4;
      } catch (e) { tainted = true; }
      if (v.mediaKeys) this.mode = 'screenshots';
      return { drawable: true, tainted, firstFrameBlack: black, mode: this.mode };
    },

    // 30 evenly spaced frames, 6 per row at 240x135, a time under each. Then take one screenshot.
    async overview(n = 30) {
      const v = this.v, cols = tall(v) ? 10 : 6, [cw, ch] = box(v, 240, 135), gap = 4, lab = 16;
      const rows = Math.ceil(n / cols);
      const { ctx, cssScale } = overlay(cols * (cw + gap) + gap, rows * (ch + lab + gap) + gap);
      const times = [];
      for (let i = 0; i < n; i++) {
        const t = (v.duration * i) / n;
        await seek(v, t);
        const x = gap + (i % cols) * (cw + gap), y = gap + Math.floor(i / cols) * (ch + lab + gap);
        ctx.drawImage(v, x, y, cw, ch);
        ctx.fillStyle = '#ddd'; ctx.fillText(fmt(t), x, y + ch + 2);
        times.push(+t.toFixed(2));
      }
      return { n, cssScale, times };
    },

    // Start seeking every frame at this.fps into 96x54 bitmaps. Returns at once; the loop keeps
    // running in the page. Poll with `await __wv.progress()`. Optional range in seconds.
    // Frames fit a 96x54 box in the video's own aspect (72x54 for 4:3, 54x96 for vertical).
    capture({ from = 0, to = null } = {}) {
      const v = this.v, fps = this.fps;
      if (this.cap && this.cap.running) return { already: true, ...this.status() };
      const [w, h] = box(v, 96, 54);
      to = to == null ? v.duration : Math.min(to, v.duration);
      const k0 = Math.max(0, Math.floor(from * fps)), k1 = Math.floor(to * fps);
      const oc = new OffscreenCanvas(w, h), octx = oc.getContext('2d');
      const st = this.cap = { running: true, stop: false, k0, k1, done: 0, total: k1 - k0 + 1, missing: [], error: null, t0: performance.now(), t1: null, w, h };
      (async () => {
        for (let k = k0; k <= k1 && !st.stop; k++) {
          try {
            try { await seek(v, frameTime(k, fps)); } catch (e) { await seek(v, frameTime(k, fps)); }
            octx.drawImage(v, 0, 0, w, h);
            if (this.frames[k]) this.frames[k].close();
            this.frames[k] = await createImageBitmap(oc);
          } catch (e) {
            st.missing.push(k);
            if (e && e.name === 'SecurityError') { st.error = String(e); this.mode = 'screenshots'; break; }
          }
          st.done++;
        }
      })().catch((e) => { st.error = String(e); }).finally(() => { st.running = false; st.t1 = performance.now(); });
      return this.status();
    },

    status() {
      const st = this.cap;
      if (!st) return { started: false };
      const secs = ((st.t1 || performance.now()) - st.t0) / 1000;
      return {
        running: st.running, done: st.done, total: st.total,
        framesPerSec: +(st.done / Math.max(secs, 0.001)).toFixed(1),
        elapsed: +secs.toFixed(1), missing: st.missing.length, firstMissing: st.missing.slice(0, 10),
        error: st.error, mode: this.mode,
      };
    },

    // Wait up to `ms` (keep it under the tool's timeout) and report progress.
    async progress(ms = 30000) {
      const end = performance.now() + ms;
      while (this.cap && this.cap.running && performance.now() < end) await sleep(250);
      return this.status();
    },

    rows() {
      const h = this.cap ? this.cap.h : 54;
      return Math.max(4, Math.floor(SHEET_HEIGHT / (h + 2)));
    },

    sheetCount({ perRow = 15, rows = this.rows() } = {}) {
      return Math.ceil(this.frames.length / (perRow * rows));
    },

    // Sheet i: 15 frames per row (1/4 s at 60 fps), 13 rows (3.25 s) for 16:9, fewer for taller
    // videos so a sheet keeps its height. Row start times on the left.
    sheet(i = 0, { perRow = 15, rows = this.rows() } = {}) {
      const FPS = this.fps, per = perRow * rows, w = this.cap ? this.cap.w : 96, h = this.cap ? this.cap.h : 54;
      const gap = 2, left = 62, top = 20;
      const { ctx, cssScale } = overlay(left + perRow * (w + gap), top + rows * (h + gap));
      const k0 = i * per, kEnd = Math.min(this.frames.length, k0 + per) - 1;
      ctx.fillStyle = '#ddd';
      ctx.fillText(`sheet ${i + 1}/${this.sheetCount({ perRow, rows })}   ${fmt(k0 / FPS)} to ${fmt((kEnd + 1) / FPS)}   ${FPS} fps, ${perRow} per row`, 4, 4);
      for (let r = 0; r < rows; r++) {
        const kr = k0 + r * perRow;
        if (kr > kEnd) break;
        const y = top + r * (h + gap);
        ctx.fillStyle = '#ddd'; ctx.fillText(fmt(kr / FPS), 4, y + h / 2 - 6);
        for (let c = 0; c < perRow; c++) {
          const k = kr + c; if (k > kEnd) break;
          const x = left + c * (w + gap);
          const bm = this.frames[k];
          if (bm) ctx.drawImage(bm, x, y);
          else { ctx.fillStyle = '#5a1010'; ctx.fillRect(x, y, w, h); }
        }
      }
      return { sheet: i, of: this.sheetCount({ perRow, rows }), from: +(k0 / FPS).toFixed(2), to: +((kEnd + 1) / FPS).toFixed(2), cssScale };
    },

    // Six chosen moments (seconds) at 480x270, 3 by 2, drawn straight from the video at full quality.
    async detail(times) {
      const v = this.v, cols = tall(v) ? 6 : 3, [cw, ch] = box(v, 480, 270), gap = 4, lab = 16;
      const rows = Math.ceil(times.length / cols);
      const { ctx, cssScale } = overlay(cols * (cw + gap) + gap, rows * (ch + lab + gap) + gap);
      for (let i = 0; i < times.length; i++) {
        await seek(v, times[i]);
        const x = gap + (i % cols) * (cw + gap), y = gap + Math.floor(i / cols) * (ch + lab + gap);
        ctx.drawImage(v, x, y, cw, ch);
        ctx.fillStyle = '#ddd'; ctx.fillText(fmt(times[i]), x, y + ch + 2);
      }
      return { times, cssScale };
    },

    // Fallback (DRM or a draw error): hide the overlay, seek, and return the video's box so a
    // screenshot or a zoom on that region shows the frame. Use a lower rate (5 to 10 fps).
    async show(t) {
      const c = document.getElementById(CANVAS_ID); if (c) c.style.display = 'none';
      await seek(this.v, t);
      const r = this.v.getBoundingClientRect();
      return { t, region: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] };
    },

    hide() { const c = document.getElementById(CANVAS_ID); if (c) c.style.display = 'none'; },

    cleanup() {
      if (this.cap) this.cap.stop = true;
      const c = document.getElementById(CANVAS_ID); if (c) c.remove();
      let closed = 0;
      for (const bm of this.frames) if (bm) { bm.close(); closed++; }
      this.frames = [];
      delete W.__wv;
      return { closed };
    },
  };

  W.__wv = wv;
  return wv.info();
})();
