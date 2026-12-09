import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PlacedNode } from "@/lib/graph-layout";
import type { GraphLink } from "@/lib/knowledge-graph";

/**
 * The whole map is three draw calls: every node in one THREE.Points, every edge in one
 * THREE.LineSegments, labels as plain HTML on top. Positions come pre-settled from the build,
 * a focus or search change only rewrites color buffers, and frames are drawn only while
 * something moves.
 */

export type Style = {
  dark: boolean;
  /** Whether a node is lit (selected neighborhood or search hit) */
  isLit: (id: string) => boolean;
  /** Whether an edge is lit */
  isLinkLit: (l: GraphLink) => boolean;
  /** Something is selected or searched, so unlit things recede */
  dimmed: boolean;
  /** Nodes that always carry a label */
  labelled: (n: PlacedNode) => boolean;
  /** Also label doc nodes near the camera */
  labelNearby: boolean;
};

type Callbacks = {
  onSelect: (n: PlacedNode) => void;
  onBackground: () => void;
  /** Zoom bar position, 0 = farthest, 1 = closest */
  onZoom: (z: number) => void;
};

// Zoom bar maps camera distance on a log scale
const MIN_DIST = 25;
const MAX_DIST = 4000;
const LOG_SPAN = Math.log(MAX_DIST) - Math.log(MIN_DIST);
const distToZoom = (d: number) => Math.min(1, Math.max(0, (Math.log(MAX_DIST) - Math.log(d)) / LOG_SPAN));
const zoomToDist = (z: number) => Math.exp(Math.log(MAX_DIST) - Math.min(1, Math.max(0, z)) * LOG_SPAN);

export const REFERENCE_COLOR = { dark: "#f5c26b", light: "#975a16" } as const; // light value doubles as label text, so ≥4.5:1
const BG = { dark: "#070a0e", light: "#f3f4f0" } as const;
// The category palette (lib/knowledge.ts) is pastel, made to glow on black; on a light background
// those wash out, so light mode swaps each for a deeper tone of the same hue
const LIGHT_TONES: Record<string, string> = {
  "#5eead4": "#0d9488",
  "#a78bfa": "#7c3aed",
  "#fbbf24": "#d97706",
  "#f472b6": "#db2777",
  "#86efac": "#16a34a",
  "#f87171": "#dc2626",
  "#7dd3fc": "#0284c7",
  "#c4b5fd": "#a855f7",
  "#cbd5e1": "#64748b",
  "#67e8f9": "#0891b2",
  "#fda4af": "#e11d48",
  "#bef264": "#65a30d",
  "#fcd34d": "#ca8a04",
};
export const toneFor = (color: string, dark: boolean) => (dark ? color : (LIGHT_TONES[color.toLowerCase()] ?? color));
// Edge colors; in light mode folder and same-tag edges take their category's tone instead of gray, and
// all lines stay faint, so dense overlaps build up color rather than graying out
const REFERENCE_EDGE = { dark: REFERENCE_COLOR.dark, light: "#d97706" } as const;
const DARK_RELATED_EDGE = "#5b6b7d";
const DARK_MEMBER_EDGE = "#3a4a5a";
const FONT = "IBM Plex Sans KR, Apple SD Gothic Neo, sans-serif";
const FOV = 50;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
// Doc labels show for notes this close to the camera, nearest first
const LABEL_NEAR = 220;
const MAX_NEAR_LABELS = 40;
const CURVE_SEGMENTS = 8;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const POINT_VERTEX = /* glsl */ `
  attribute float size;
  attribute vec4 rgba;
  uniform float uScale;
  uniform float uSprite;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec4 vColor;
  varying float vFog;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vColor = rgba;
    vFog = smoothstep(uFogNear, uFogFar, -mv.z);
    // size is a world-space radius; the sprite is wider than the disc to leave room for the glow
    gl_PointSize = max(2.0, size * 2.0 * uSprite * uScale / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  uniform float uSprite;
  uniform float uGlow;
  uniform vec3 uFogColor;
  varying vec4 vColor;
  varying float vFog;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0 * uSprite; // 1.0 at the disc's edge
    float disc = 1.0 - smoothstep(0.86, 1.0, d);
    float glow = uGlow > 0.0 && d >= 1.0 ? uGlow * pow(max(0.0, 1.0 - (d - 1.0) / (uSprite - 1.0)), 2.0) : 0.0;
    float a = (disc + glow * 0.45) * vColor.a * (1.0 - vFog * 0.85);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(vColor.rgb, uFogColor, vFog * 0.6), a);
    #include <colorspace_fragment>
  }
`;

/** A node with its position and label, kept together so per-node data cannot drift out of step. */
type NodeEntry = { node: PlacedNode; pos: THREE.Vector3; label: HTMLSpanElement };
type LinkEnds = { link: GraphLink; source: NodeEntry; target: NodeEntry };
/** A drawn link and the run of vertices it owns in the line buffer. */
type Edge = LinkEnds & { start: number; count: number };

type PointUniforms = {
  uScale: THREE.IUniform<number>;
  uSprite: THREE.IUniform<number>;
  uGlow: THREE.IUniform<number>;
  uFogNear: THREE.IUniform<number>;
  uFogFar: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
};

/** One point per node; per-node color is written later by setStyle. */
function createPoints(nodes: PlacedNode[]): {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  uniforms: PointUniforms;
} {
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(nodes.flatMap((n) => [n.x, n.y, n.z]), 3));
  pg.setAttribute("size", new THREE.Float32BufferAttribute(nodes.map((n) => n.size), 1));
  pg.setAttribute("rgba", new THREE.Float32BufferAttribute(new Float32Array(nodes.length * 4), 4));
  // The material keeps this very object (Material.setValues assigns it), so writes through it reach the shader
  const uniforms: PointUniforms = {
    uScale: { value: 1 },
    uSprite: { value: 1 },
    uGlow: { value: 0 },
    uFogNear: { value: 0 },
    uFogFar: { value: 1 },
    uFogColor: { value: new THREE.Color() },
  };
  const points = new THREE.Points(
    pg,
    new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms,
    }),
  );
  return { points, uniforms };
}

/**
 * Line-segment vertices for every link, and where each link's vertices start and how many it has.
 * Reference links bow outward from the center as a curve; the rest are straight.
 */
function tessellateLinks(links: LinkEnds[]): { positions: number[]; edges: Edge[] } {
  const positions: number[] = [];
  const edges: Edge[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const curve = new THREE.QuadraticBezierCurve3(a, c, b);
  for (const ends of links) {
    a.copy(ends.source.pos);
    b.copy(ends.target.pos);
    const start = positions.length / 3;
    if (ends.link.kind === "reference") {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const out = mid.lengthSq() > 1 ? mid.clone().normalize() : new THREE.Vector3(0, 1, 0);
      c.copy(mid).addScaledVector(out, a.distanceTo(b) * 0.18);
      let prev: THREE.Vector3 | undefined;
      for (const p of curve.getPoints(CURVE_SEGMENTS)) {
        if (prev) positions.push(...prev.toArray(), ...p.toArray());
        prev = p;
      }
    } else {
      positions.push(...a.toArray(), ...b.toArray());
    }
    edges.push({ ...ends, start, count: positions.length / 3 - start });
  }
  return { positions, edges };
}

/** Edge mesh over pre-tessellated vertices; per-vertex color is written later by setStyle. */
function createLines(positions: number[]): THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> {
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  lg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 4), 4));
  return new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}

/** A hidden label span; placeLabels shows and positions the visible ones. */
function createLabel(n: PlacedNode): HTMLSpanElement {
  const s = document.createElement("span");
  s.textContent = n.name;
  Object.assign(s.style, {
    position: "absolute",
    left: "0",
    top: "0",
    display: "none",
    whiteSpace: "nowrap",
    font: `${n.kind === "doc" ? 500 : 700} ${n.kind === "doc" ? 11 : 13}px ${FONT}`,
    padding: n.kind === "doc" ? "1px 4px" : "0",
    borderRadius: "3px",
    willChange: "transform",
  });
  return s;
}

export class MindMapScene {
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private scene = new THREE.Scene();
  private points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private uniforms: PointUniforms;
  private lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private labelLayer = document.createElement("div");
  private shown = new Set<NodeEntry>();
  /** In node order, which is also the order of the point buffer */
  private entries: NodeEntry[];
  private edges: Edge[];
  private byId: Map<string, NodeEntry>;
  private style: Style | null = null;
  private frame = 0;
  private flight: { from: THREE.Vector3; to: THREE.Vector3; fromT: THREE.Vector3; toT: THREE.Vector3; t0: number; ms: number } | null = null;
  private lastZoom = -1;
  private down: { id: number; x: number; y: number } | null = null;
  private pointers = new Set<number>();
  private lastTick = 0;
  private fitted = false;
  private hovered: NodeEntry | null = null;
  private ro: ResizeObserver;
  private projected = new THREE.Vector3();

  constructor(
    private host: HTMLElement,
    nodes: PlacedNode[],
    links: GraphLink[],
    private cb: Callbacks,
  ) {
    this.entries = nodes.map((node) => ({ node, pos: new THREE.Vector3(node.x, node.y, node.z), label: createLabel(node) }));
    this.byId = new Map(this.entries.map((e) => [e.node.id, e]));

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    host.appendChild(this.renderer.domElement);

    Object.assign(this.labelLayer.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
    host.appendChild(this.labelLayer);

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 20000);
    this.camera.position.set(0, 0, 1200);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = MIN_DIST;
    this.controls.maxDistance = MAX_DIST;
    this.controls.autoRotate = !reducedMotion();
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener("change", this.requestRender);
    this.controls.addEventListener("start", this.stopMotion);

    const { points, uniforms } = createPoints(nodes);
    this.points = points;
    this.uniforms = uniforms;
    this.points.frustumCulled = false;
    this.points.renderOrder = 1; // nodes always over edges, whatever the camera angle
    this.scene.add(this.points);

    // Edges; note-to-note links bow outward as curves, pre-tessellated into short segments
    const visible = links.flatMap((link): LinkEnds[] => {
      const source = this.byId.get(link.source);
      const target = this.byId.get(link.target);
      return link.kind !== "hub" && source && target ? [{ link, source, target }] : [];
    });
    const { positions, edges } = tessellateLinks(visible);
    this.edges = edges;
    this.lines = createLines(positions);
    this.lines.frustumCulled = false;
    this.scene.add(this.lines);

    // Labels: one span per node, only the visible ones get displayed and positioned
    this.labelLayer.append(...this.entries.map((e) => e.label));

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerleave", this.onPointerLeave);
    el.addEventListener("pointercancel", this.onPointerCancel);
    el.style.cursor = "grab";

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ---- public API --------------------------------------------------------------------------

  setStyle(style: Style) {
    const themeChanged = this.style?.dark !== style.dark;
    this.style = style;
    const { dark } = style;
    const theme = dark ? "dark" : "light";
    if (themeChanged) {
      const bg = new THREE.Color(BG[theme]);
      this.renderer.setClearColor(bg);
      const u = this.uniforms;
      u.uFogColor.value.copy(bg);
      // Dark glows additively; light gets a soft halo instead
      u.uGlow.value = dark ? 1 : 0.55;
      u.uSprite.value = dark ? 2.4 : 1.7;
      this.points.material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.points.material.needsUpdate = true;
    }

    // Node colors
    const rgba = this.points.geometry.getAttribute("rgba") as THREE.BufferAttribute;
    const col = new THREE.Color();
    this.entries.forEach(({ node: n }, i) => {
      col.set(toneFor(n.color, dark));
      const lit = style.isLit(n.id);
      rgba.setXYZW(i, col.r, col.g, col.b, lit ? (n.kind === "doc" ? 0.9 : 1) : dark ? 0.12 : 0.15);
    });
    rgba.needsUpdate = true;

    // Edge colors; quiet in the overview, full strength only on the selected note's own links
    const lc = this.lines.geometry.getAttribute("color") as THREE.BufferAttribute;
    const ref = new THREE.Color(REFERENCE_EDGE[theme]);
    const related = new THREE.Color(DARK_RELATED_EDGE);
    for (const { link: l, source, target, start, count } of this.edges) {
      const lit = style.isLinkLit(l);
      let alpha: number;
      if (l.kind === "reference") {
        col.copy(ref);
        alpha = !style.dimmed ? (dark ? 0.4 : 0.16) : lit ? (dark ? 1 : 0.85) : dark ? 0.06 : 0.04;
      } else if (l.kind === "related") {
        // Same-tag links are the densest layer; in light mode they carry their note's tone too
        if (dark) col.copy(related);
        else col.set(toneFor(source.node.color, false));
        alpha = !style.dimmed ? (dark ? 0.18 : 0.06) : lit ? 0.5 : dark ? 0.05 : 0.03;
      } else if (!style.dimmed) {
        col.set(dark ? DARK_MEMBER_EDGE : toneFor(target.node.color, false));
        alpha = dark ? 0.35 : 0.14;
      } else {
        col.set(toneFor(target.node.color, dark));
        alpha = lit ? 0.67 : dark ? 0.05 : 0.03;
      }
      for (let v = 0; v < count; v++) lc.setXYZW(start + v, col.r, col.g, col.b, alpha);
    }
    lc.needsUpdate = true;

    // Label look
    for (const { node: n, label: s } of this.entries) {
      const lit = style.isLit(n.id);
      if (n.kind === "doc") {
        s.style.background = dark ? "rgba(16,22,30,0.82)" : "rgba(255,255,255,0.88)";
        s.style.color = dark ? "#cbd5e1" : "#1f2933";
      } else {
        s.style.color = dark ? n.color : "#1f2933";
        s.style.textShadow = dark ? `0 0 10px ${n.color}66` : "0 0 4px #f3f4f0";
      }
      s.style.opacity = lit ? "1" : "0.25";
    }
    this.requestRender();
  }

  /** Fly to a node, close enough to read its neighborhood. */
  focusOn(n: PlacedNode) {
    const entry = this.byId.get(n.id);
    if (!entry) return;
    this.stopMotion();
    const target = entry.pos;
    const dir = this.viewDir();
    this.flyTo(target.clone().addScaledVector(dir, n.kind === "category" ? 300 : 110), target.clone(), 900);
  }

  /** Frame the given nodes, or the whole map. */
  fit(ids: Set<string> | null, ms = 800) {
    const pts = (ids ? this.entries.filter((e) => ids.has(e.node.id)) : this.entries).map((e) => e.pos);
    if (!pts.length) return;
    const sphere = new THREE.Sphere().setFromPoints(pts);
    const fitAngle = Math.min(THREE.MathUtils.degToRad(FOV / 2), Math.atan(TAN_HALF_FOV * this.camera.aspect));
    const dist = THREE.MathUtils.clamp((Math.max(sphere.radius, 20) / Math.sin(fitAngle)) * 0.9, MIN_DIST, MAX_DIST);
    const dir = this.viewDir();
    this.flyTo(sphere.center.clone().addScaledVector(dir, dist), sphere.center.clone(), ms);
  }

  zoomTo(z: number) {
    this.stopMotion();
    const dir = this.viewDir();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, zoomToDist(z));
    this.controls.update();
    this.requestRender();
  }

  /** Back to the slow idle spin, unless the viewer prefers less motion. */
  resumeSpin() {
    this.controls.autoRotate = !reducedMotion();
    this.requestRender();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onPointerDown);
    el.removeEventListener("pointerup", this.onPointerUp);
    el.removeEventListener("pointermove", this.onPointerMove);
    el.removeEventListener("pointerleave", this.onPointerLeave);
    el.removeEventListener("pointercancel", this.onPointerCancel);
    this.controls.removeEventListener("change", this.requestRender);
    this.controls.removeEventListener("start", this.stopMotion);
    this.controls.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.lines.geometry.dispose();
    this.lines.material.dispose();
    this.renderer.forceContextLoss();
    this.renderer.dispose();
    el.remove();
    this.labelLayer.remove();
  }

  // ---- internals ---------------------------------------------------------------------------

  /** Unit vector from the orbit target to the camera. */
  private viewDir() {
    return this.camera.position.clone().sub(this.controls.target).normalize();
  }

  private stopMotion = () => {
    this.controls.autoRotate = false;
    this.flight = null;
  };

  private flyTo(position: THREE.Vector3, target: THREE.Vector3, ms: number) {
    if (ms <= 0 || reducedMotion()) {
      this.flight = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
    } else {
      this.flight = {
        from: this.camera.position.clone(),
        to: position,
        fromT: this.controls.target.clone(),
        toT: target,
        t0: performance.now(),
        ms,
      };
    }
    this.requestRender();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Pixels per world unit at distance 1, so point sizes match the world radius
    this.uniforms.uScale.value = (h * this.renderer.getPixelRatio()) / (2 * TAN_HALF_FOV);
    // Frame the map once the real aspect is known
    if (!this.fitted) {
      this.fitted = true;
      this.fit(null, 0);
    }
    this.requestRender();
  }

  private requestRender = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.frame = 0;
    // Spin by elapsed time, not per frame, so 120Hz screens don't spin twice as fast
    const dt = this.lastTick ? Math.min(0.1, (now - this.lastTick) / 1000) : 1 / 60;
    let moving = false;
    if (this.flight) {
      const f = this.flight;
      const t = Math.min(1, (performance.now() - f.t0) / f.ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(f.from, f.to, e);
      this.controls.target.lerpVectors(f.fromT, f.toT, e);
      if (t >= 1) this.flight = null;
      moving = true;
    }
    // update() reports whether damping or auto-rotation moved the camera this frame
    if (this.controls.update(dt)) moving = true;
    this.render();
    const again = moving || this.controls.autoRotate;
    this.lastTick = again ? now : 0;
    if (again) this.requestRender();
  };

  private render() {
    const dist = this.camera.position.distanceTo(this.controls.target);
    const u = this.uniforms;
    // Fade what lies well behind the focus point, like depth fog
    u.uFogNear.value = dist * 0.9;
    u.uFogFar.value = dist * 2.4;
    this.renderer.render(this.scene, this.camera);
    this.placeLabels(dist);

    const z = Math.round(distToZoom(dist) * 1000) / 1000;
    if (z !== this.lastZoom) {
      this.lastZoom = z;
      this.cb.onZoom(z);
    }
  }

  private placeLabels(dist: number) {
    const style = this.style;
    if (!style) return;
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const next = new Set<NodeEntry>();
    const near: { entry: NodeEntry; d: number }[] = [];
    const camPos = this.camera.position;
    const nearLimit = Math.min(LABEL_NEAR, dist * 1.4);

    for (const entry of this.entries) {
      if (style.labelled(entry.node)) next.add(entry);
      else if (style.labelNearby && entry.node.kind === "doc") {
        const d = entry.pos.distanceTo(camPos);
        if (d < nearLimit) near.push({ entry, d });
      }
    }
    near.sort((x, y) => x.d - y.d);
    for (const { entry } of near.slice(0, MAX_NEAR_LABELS)) next.add(entry);

    for (const entry of this.shown) if (!next.has(entry)) entry.label.style.display = "none";
    for (const { node, pos, label: s } of next) {
      const p = this.projected.copy(pos).project(this.camera);
      if (p.z > 1 || p.x < -1.2 || p.x > 1.2 || p.y < -1.2 || p.y > 1.2) {
        s.style.display = "none";
        continue;
      }
      const x = ((p.x + 1) / 2) * w;
      const y = ((1 - p.y) / 2) * h;
      // Lift the label above the disc: the node's on-screen radius plus a small gap
      const r = (node.size * h) / (2 * TAN_HALF_FOV * pos.distanceTo(camPos));
      s.style.display = "block";
      s.style.transform = `translate(${x}px, ${y - r - 3}px) translate(-50%, -100%)`;
    }
    this.shown = next;
  }

  /** Nearest node under the pointer, in screen space: cheaper and steadier than ray-casting tiny points. */
  private pick(clientX: number, clientY: number): NodeEntry | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { width: w, height: h } = rect;
    const k = h / (2 * TAN_HALF_FOV);
    const camPos = this.camera.position;
    let best: NodeEntry | null = null;
    let bestDepth = Infinity;
    for (const entry of this.entries) {
      const p = this.projected.copy(entry.pos).project(this.camera);
      if (p.z > 1) continue;
      const dx = ((p.x + 1) / 2) * w - mx;
      const dy = ((1 - p.y) / 2) * h - my;
      const depth = entry.pos.distanceTo(camPos);
      const r = Math.max(6, (entry.node.size * k) / depth + 3);
      if (dx * dx + dy * dy <= r * r && depth < bestDepth) {
        best = entry;
        bestDepth = depth;
      }
    }
    return best;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.add(e.pointerId);
    // Only a lone primary press can become a click; a second finger makes it a pinch
    this.down = e.button === 0 && this.pointers.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  };

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    const d = this.down;
    if (d?.id !== e.pointerId) return;
    this.down = null;
    // A drag rotates the map; only a near-stationary press counts as a click
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
    const hit = this.pick(e.clientX, e.clientY);
    if (hit) this.cb.onSelect(hit.node);
    else this.cb.onBackground();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const hit = this.pick(e.clientX, e.clientY);
    if (hit !== this.hovered) {
      this.hovered = hit;
      this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    }
  };

  private onPointerLeave = () => {
    this.hovered = null;
    this.renderer.domElement.style.cursor = "grab";
  };

  private onPointerCancel = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    this.down = null;
  };
}
