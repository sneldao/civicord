/**
 * Kenya 2027 map engine — Land (real geography) ⇄ People (equal packed
 * circles) with phyllotaxis voter dots. Pure geometry helpers are exported
 * for tests; KenyaMap binds a canvas + SVG shapes.
 */

export interface County {
  code: number;
  name: string;
  slug: string;
  registered2022: number;
  voted2022: number;
  didNotVote2022: number;
  registered2026: number;
  young2026: number;
  new2026: number;
  internet2019: number;
  path: string;
  cx: number;
  cy: number;
  px: number;
  py: number;
  r: number;
}

export type View = "land" | "people";
export type Lens = "l2022" | "today" | "young" | "new" | "online";

export interface LensSpec {
  /** number of dots for a county */
  n: (c: County) => number;
  /** highlighted (outer-ring) dots — ignored for the online lens */
  red: (c: County) => number;
}

export const DOT = 5000;
const GOLDEN = 2.399963; // golden angle, radians

export const LENSES: Record<Exclude<Lens, "online">, LensSpec> = {
  l2022: { n: (c) => c.registered2022, red: (c) => c.didNotVote2022 },
  today: { n: (c) => c.registered2026, red: (c) => c.registered2026 - c.registered2022 },
  young: { n: (c) => c.registered2026, red: (c) => c.young2026 },
  new: { n: (c) => c.registered2026, red: (c) => c.new2026 },
};

/** dots + highlighted count for a county under a lens (clamped to n) */
export function dotsFor(c: County, lens: Exclude<Lens, "online">): { n: number; red: number } {
  const spec = LENSES[lens];
  const n = Math.round(spec.n(c) / DOT);
  const red = Math.min(n, Math.round(spec.red(c) / DOT));
  return { n, red };
}

/**
 * Phyllotaxis point i of n inside a disc of radius R. Highlighted dots are
 * the OUTER ones: callers treat i >= n - red as highlighted.
 */
export function spiralPoint(i: number, n: number, R: number): { x: number; y: number } {
  const rr = R * Math.sqrt((i + 0.5) / n);
  const a = i * GOLDEN;
  return { x: rr * Math.cos(a), y: rr * Math.sin(a) };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** county circle radius for a lens: r is packed for registered2026 */
export function countyRadius(c: County, lens: Exclude<Lens, "online">): number {
  const n = dotsFor(c, lens).n;
  const n26 = Math.max(1, Math.round(c.registered2026 / DOT));
  return c.r * Math.sqrt(Math.max(1, n) / n26);
}

export interface MapData {
  dotSpacing: number;
  viewBox: [number, number];
  national: Record<string, number>;
  registration?: { from: string; to: string };
  counties: County[];
}

export interface KenyaMapOptions {
  canvas: HTMLCanvasElement;
  /** container holding the server-rendered county <svg> shapes */
  frame: HTMLElement;
  data: MapData;
  onSelect: (slug: string) => void;
  /** called with the active lens so captions can cross-fade */
  onLens?: (lens: Lens) => void;
  /** called whenever the view flips (user tap or the one-shot auto-morph) */
  onView?: (view: View) => void;
  reduced: () => boolean;
}

const INK = "rgb(44, 51, 66)";
const RED = "#b4361e";
const ease = easeInOut;

/** ms after the intro starts before the one-shot Land → People auto-morph */
const AUTO_MORPH_AT = 2600;

/** sequential shade for internet2019, paper-deep → ink (floored so the
 *  palest county is still visible) */
function netShade(t: number): string {
  const u = 0.22 + 0.78 * t;
  const a = [240, 234, 217]; // paper-deep-ish
  const b = [28, 36, 52]; // ink
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * u));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export class KenyaMap {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private frame: HTMLElement;
  private data: MapData;
  private onSelect: (slug: string) => void;
  private onLens?: (lens: Lens) => void;
  private onView?: (view: View) => void;
  private reduced: () => boolean;

  view: View = "land";
  lens: Lens = "l2022";
  selected: string | null = null;

  private morph = 0; // 0 land → 1 people
  private morphFrom = 0;
  private morphTo = 0;
  private morphStart = 0;
  private lensAlpha = 1; // cross-fade on lens change
  private lensFade = 0; // phase: 0 idle, else start time
  private pendingLens: Lens | null = null;
  private introStart = 0; // dots fade in, then red sweeps
  private introDone = false;
  private autoDone = false; // one-shot auto-morph fired
  private autoCancel = false; // user touched the map/toggle first
  private netT = new Map<string, number>();
  private paths = new Map<string, Path2D>();
  /** precomputed spiral offsets per lens+county so morph frames don't re-derive them */
  private spirals = new Map<string, { pts: { x: number; y: number }[]; red: number }>();
  private raf = 0;
  private dpr = 1;

  constructor(o: KenyaMapOptions) {
    this.canvas = o.canvas;
    this.frame = o.frame;
    this.data = o.data;
    this.onSelect = o.onSelect;
    this.onLens = o.onLens;
    this.onView = o.onView;
    this.reduced = o.reduced;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    this.ctx = ctx;
    for (const c of this.data.counties) {
      this.paths.set(c.slug, new Path2D(c.path));
    }
    for (const lens of Object.keys(LENSES) as (keyof typeof LENSES)[]) {
      for (const c of this.data.counties) {
        const { n, red } = dotsFor(c, lens);
        const R = countyRadius(c, lens);
        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i < n; i++) pts.push(spiralPoint(i, n, R));
        this.spirals.set(`${lens}|${c.slug}`, { pts, red });
      }
    }
    const nets = this.data.counties.map((c) => c.internet2019);
    const lo = Math.min(...nets);
    const hi = Math.max(...nets);
    for (const c of this.data.counties) {
      this.netT.set(c.slug, hi === lo ? 0.5 : (c.internet2019 - lo) / (hi - lo));
    }
    this.resize();
    this.canvas.addEventListener("click", (e) => this.click(e));
  }

  /** begin the intro (dots appear, red sweep, then a one-shot morph to
   *  People — reduced motion starts there directly) */
  start() {
    if (this.reduced()) {
      this.view = "people";
      this.morph = 1;
      this.morphTo = 1;
      this.autoDone = true;
      this.frame.classList.add("is-people");
      this.onView?.("people");
    } else {
      window.setTimeout(() => {
        if (!this.autoCancel && !this.autoDone && this.view === "land") {
          this.autoDone = true;
          this.setView("people");
        }
      }, AUTO_MORPH_AT);
    }
    this.kick();
  }

  /** user tapped the view toggle — cancels the pending auto-morph */
  setUserView(v: View) {
    this.autoCancel = true;
    this.setView(v);
  }

  /** user touched the map — cancels the pending auto-morph */
  cancelAutoMorph() {
    this.autoCancel = true;
  }

  private setView(v: View) {
    if (v === this.view) return;
    this.view = v;
    this.morphFrom = this.morph;
    this.morphTo = v === "people" ? 1 : 0;
    this.morphStart = this.reduced() ? 0 : performance.now();
    if (this.reduced()) this.morph = this.morphTo;
    this.frame.classList.toggle("is-people", v === "people");
    this.onView?.(v);
    this.kick();
  }

  setLens(l: Lens) {
    if (l === this.lens) return;
    this.onLens?.(l);
    if (this.reduced()) {
      this.lens = l;
      this.lensAlpha = 1;
      this.draw();
      return;
    }
    this.pendingLens = l;
    this.lensFade = performance.now();
    this.kick();
  }

  select(slug: string | null) {
    this.selected = slug;
    this.frame.querySelectorAll(".ke-shape.is-selected").forEach((p) => p.classList.remove("is-selected"));
    if (slug) this.frame.querySelector(`.ke-shape[data-slug="${slug}"]`)?.classList.add("is-selected");
    this.draw();
  }

  /** fit the whole map inside the frame's parent box — letterboxed, never cropped */
  resize() {
    const host = this.frame.parentElement;
    const pw = host?.clientWidth || this.frame.clientWidth || 300;
    const ph = host?.clientHeight || (pw * this.data.viewBox[1]) / this.data.viewBox[0];
    const [vw, vh] = this.data.viewBox;
    const scale = Math.min(pw / vw, ph / vh);
    const w = vw * scale;
    const h = vh * scale;
    this.frame.style.width = `${w}px`;
    this.frame.style.height = `${h}px`;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.draw();
  }

  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  private tick(now: number) {
    this.raf = 0;
    let animating = false;

    if (!this.introStart) this.introStart = now;
    if (!this.introDone) animating = true;

    if (this.morph !== this.morphTo) {
      const t = Math.min(1, (now - this.morphStart) / 700);
      this.morph = this.morphFrom + (this.morphTo - this.morphFrom) * ease(t);
      if (t >= 1) this.morph = this.morphTo;
      else animating = true;
    }

    if (this.lensFade) {
      const t = (now - this.lensFade) / 480;
      if (t >= 1) {
        this.lensFade = 0;
        this.lensAlpha = 1;
      } else if (t < 0.5) {
        this.lensAlpha = 1 - t * 2;
        animating = true;
      } else {
        if (this.pendingLens) {
          this.lens = this.pendingLens;
          this.pendingLens = null;
        }
        this.lensAlpha = (t - 0.5) * 2;
        animating = true;
      }
    }

    if (this.introStart && !this.introDone && now - this.introStart > 1400) this.introDone = true;

    this.draw(now);

    if (animating) this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  private draw(now = performance.now()) {
    const { ctx, data } = this;
    const scale = this.canvas.width / data.viewBox[0];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, data.viewBox[0], data.viewBox[1]);

    if (this.lens === "online") {
      this.drawOnline();
      return;
    }

    const lens = this.lens as Exclude<Lens, "online">;
    const m = this.morph;
    const intro = this.introDone ? 1 : this.introStart ? Math.min(1, (now - this.introStart) / 1400) : 1;
    // dots fade in over first 45% of intro; red sweep across the next 55%
    const appear = Math.min(1, intro / 0.45);
    const redT = Math.max(0, Math.min(1, (intro - 0.45) / 0.55));
    const dotR = data.dotSpacing * (0.36 + 0.09 * m); // 3.4 → 4.3

    ctx.globalAlpha = this.lensAlpha * (this.reduced() ? 1 : appear);

    for (const c of data.counties) {
      const sp = this.spirals.get(`${lens}|${c.slug}`);
      if (!sp || !sp.pts.length) continue;
      const { pts, red } = sp;
      const n = pts.length;
      const R = countyRadius(c, lens);
      const x0 = c.cx + (c.px - c.cx) * m;
      const y0 = c.cy + (c.py - c.cy) * m;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const isRed = i >= n - red;
        if (isRed) {
          const rt = this.reduced() ? 1 : Math.max(0, Math.min(1, redT * 1.4 - i / Math.max(1, n) * 0.4));
          ctx.fillStyle = rt >= 1 ? RED : this.mixRed(rt);
        } else {
          ctx.fillStyle = INK;
        }
        ctx.beginPath();
        ctx.arc(x0 + p.x, y0 + p.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.selected === c.slug) {
        ctx.strokeStyle = "#1c2434";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x0, y0, R + data.dotSpacing * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  private mixRed(t: number): string {
    const a = [44, 51, 66];
    const b = [180, 54, 30];
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  private drawOnline() {
    const { ctx, data } = this;
    const m = this.morph;
    const dotR = data.dotSpacing * 0.45;
    ctx.globalAlpha = this.lensAlpha;
    for (const c of data.counties) {
      const t = this.netT.get(c.slug) ?? 0.5;
      const R = countyRadius(c, "today");
      const x0 = c.cx + (c.px - c.cx) * m;
      const y0 = c.cy + (c.py - c.cy) * m;
      ctx.fillStyle = netShade(t);
      ctx.beginPath();
      ctx.arc(x0, y0, R * (0.55 + 0.45 * m) + dotR * m * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(44, 51, 66, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (this.selected === c.slug) {
        ctx.strokeStyle = "#1c2434";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  private click(e: MouseEvent) {
    this.cancelAutoMorph();
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.data.viewBox[0];
    const y = ((e.clientY - rect.top) / rect.width) * this.data.viewBox[0];
    if (this.morph > 0.5 || this.lens === "online") {
      // nearest packed circle
      let best: County | null = null;
      let bestD = Infinity;
      for (const c of this.data.counties) {
        const R = this.lens === "online" ? countyRadius(c, "today") : countyRadius(c, this.lens as Exclude<Lens, "online">);
        const d = Math.hypot(x - c.px, y - c.py);
        if (d < Math.max(R, this.data.dotSpacing * 2) && d < bestD) {
          best = c;
          bestD = d;
        }
      }
      if (best) this.onSelect(best.slug);
      return;
    }
    const scale = this.canvas.width / this.data.viewBox[0];
    for (const c of this.data.counties) {
      const p = this.paths.get(c.slug);
      if (p && this.ctx.isPointInPath(p, x * scale, y * scale)) {
        this.onSelect(c.slug);
        return;
      }
    }
  }
}
