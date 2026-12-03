import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  MathUtils,
  NearestFilter,
  SRGBColorSpace,
  Spherical,
  Vector3,
  type Group,
} from "three";
import { easeInOut, easeOut } from "../../lib/motion";
import type { TrackModel } from "../../lib/types";

export type ScenePose = "home" | "top";
export type ViewRequest = { pose: ScenePose; id: number };
export type SceneColors = { sectors: [string, string, string]; line: string; mist: string };
// Curve consecutive con lo stesso nome arrivano già raggruppate ("2–4")
export type CornerMark = { numbers: string; name: string | null; fraction: number };

type Props = {
  model: TrackModel;
  // Fine S1 e S2 come frazione del giro
  sectorFractions: [number, number];
  corners: CornerMark[];
  exaggeration: number;
  view: ViewRequest | null;
  reducedMotion: boolean;
  colors: SceneColors;
  // Il 3D ha preso il posto del 2D: parte l'inclinazione
  revealed: boolean;
  // Chiusura: si torna dall'alto e piatti, poi onLeft
  leaving: boolean;
  onReady: () => void;
  onLeft: () => void;
};

const FOV = 35;
// Il tratto dell'SVG è 16/1000 del lato lungo: un po' più sottile, perché inclinato sembrerebbe un'autostrada
const TRACK_WIDTH_RATIO = 0.012;
const SAMPLES_PER_POINT = 4;
// Quasi zero e non zero: a polare 0 la camera non sa dove guardare
const TOP_POLAR = 1e-4;
const HOME_POLAR = 0.95;
const HOME_AZIMUTH = -0.4;
const HOME_RADIUS = 0.92;
// L'inclinazione parte a dissolvenza 2D → 3D già avviata, così i due movimenti si legano
const INTRO_DELAY_MS = 150;
const INTRO_MS = 1600;
const LEAVE_MS = 1000;
// Altezze a zero: scala quasi nulla, non nulla, o la matrice del gruppo non è invertibile
const FLAT = 1e-4;
const VIEW_MS = 700;
const SCALE_MS = 250;

type Pose = { radius: number; polar: number; azimuth: number; target: Vector3 };
type Track = ReturnType<typeof buildTrack>;
// L'ordine dell'elenco è la priorità: quando due etichette si sovrappongono resta la prima
type Label = { position: [number, number, number]; content: ReactNode; shortStem?: boolean };
type Tween<T> = { from: T; to: T; start: number; duration: number; ease: (t: number) => number };

export default function TrackScene(props: Props) {
  const { model, sectorFractions, colors, corners } = props;
  const track = useMemo(() => buildTrack(model, sectorFractions, colors), [model, sectorFractions, colors]);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelSizes = useRef<[number, number][]>([]);

  const labels: Label[] = [
    { position: track.labels.start, content: <span className="display bg-white px-2 py-1 text-base text-night">Start</span> },
    { position: track.labels.s2, content: <span className="display bg-sky px-2 py-1 text-base text-night">S2</span> },
    { position: track.labels.s3, content: <span className="display bg-lmp3 px-2 py-1 text-base text-night">S3</span> },
    ...corners.map((corner) => ({
      position: track.pointAt(corner.fraction),
      shortStem: true,
      content: (
        <span className="flex items-stretch border border-line bg-night/90 text-xs font-semibold">
          <span className="display bg-white px-1.5 py-0.5 text-sm text-night tabular-nums">{corner.numbers}</span>
          {corner.name && <span className="flex items-center px-1.5">{corner.name}</span>}
        </span>
      ),
    })),
    {
      position: track.labels.highest,
      content: <span className="display border border-line bg-night px-2 py-1 text-base">▲ {Math.round(track.maxElevation)} m</span>,
    },
    {
      position: track.labels.lowest,
      content: <span className="display border border-line bg-night px-2 py-1 text-base">▼ {Math.round(track.minElevation)} m</span>,
    },
  ];

  // Le misure servono a nascondere le etichette che si coprono; cambiano solo se cambia l'elenco
  useLayoutEffect(() => {
    labelSizes.current = labelRefs.current.map((el) => (el ? [el.offsetWidth, el.offsetHeight] : [0, 0]));
  }, [labels.length, corners]);

  return (
    <div className="relative h-full w-full">
      {/* flat: niente tone mapping, i colori restano quelli dei token */}
      <Canvas flat frameloop="demand" dpr={[1, 2]} camera={{ fov: FOV, near: 5, far: 200_000 }}>
        <Scene {...props} track={track} labels={labels} labelRefs={labelRefs} labelSizes={labelSizes} />
      </Canvas>
      {/* Etichette DOM normali, spostate a ogni frame da Scene: restano nitide e della stessa misura a ogni zoom */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.map((label, i) => (
          <div
            key={i}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className="invisible absolute top-0 left-0"
          >
            <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center whitespace-nowrap">
              {label.content}
              <span className={`w-px bg-white/70 ${label.shortStem ? "h-3" : "h-6"}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Scene({
  model,
  exaggeration,
  view,
  reducedMotion,
  colors,
  revealed,
  leaving,
  onReady,
  onLeft,
  track,
  labels,
  labelRefs,
  labelSizes,
}: Props & {
  track: Track;
  labels: Label[];
  labelRefs: RefObject<(HTMLDivElement | null)[]>;
  labelSizes: RefObject<[number, number][]>;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const group = useRef<Group>(null);
  const cameraTween = useRef<Tween<Pose> | null>(null);
  const scaleTween = useRef<Tween<number> | null>(null);
  const firstFrame = useRef(true);
  const leaveRequested = useRef(false);
  const projected = useMemo(() => new Vector3(), []);

  // Distanza a cui la cornice dell'SVG riempie la vista dall'alto come l'immagine 2D (object-fit: contain)
  const fit = useMemo(() => {
    const tan = Math.tan(MathUtils.degToRad(FOV) / 2);
    return Math.max(model.frame.height / 2 / tan, model.frame.width / 2 / (tan * (size.width / size.height)));
  }, [model.frame, size.width, size.height]);

  const poses: Record<ScenePose, Pose> = useMemo(
    () => ({
      top: { radius: fit, polar: TOP_POLAR, azimuth: 0, target: new Vector3() },
      home: { radius: fit * HOME_RADIUS, polar: HOME_POLAR, azimuth: HOME_AZIMUTH, target: new Vector3() },
    }),
    [fit],
  );

  function applyPose(pose: Pose) {
    camera.position.setFromSphericalCoords(pose.radius, pose.polar, pose.azimuth).add(pose.target);
    camera.lookAt(pose.target);
    controls.current?.target.copy(pose.target);
  }

  function currentPose(): Pose {
    const target = controls.current?.target.clone() ?? new Vector3();
    const s = new Spherical().setFromVector3(camera.position.clone().sub(target));
    return { radius: s.radius, polar: s.phi, azimuth: s.theta, target };
  }

  // Si parte dall'alto e piatti, identici all'SVG; con reduced motion direttamente dalla vista finale
  useLayoutEffect(() => {
    applyPose(reducedMotion ? poses.home : poses.top);
    group.current?.scale.set(1, reducedMotion ? exaggeration : FLAT, 1);
    // Solo al montaggio: dopo camera e altezze le muovono le animazioni
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!revealed || reducedMotion) return;
    const start = performance.now() + INTRO_DELAY_MS;
    // Le altezze crescono mentre la camera si inclina: dall'alto non si vedrebbero comunque
    cameraTween.current = { from: poses.top, to: poses.home, start, duration: INTRO_MS, ease: easeInOut };
    scaleTween.current = { from: FLAT, to: exaggeration, start, duration: INTRO_MS, ease: easeInOut };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed]);

  useEffect(() => {
    if (!leaving || !revealed) return;
    const start = performance.now();
    const duration = reducedMotion ? 0 : LEAVE_MS;
    cameraTween.current = { from: currentPose(), to: poses.top, start, duration, ease: easeInOut };
    scaleTween.current = { from: group.current?.scale.y ?? exaggeration, to: FLAT, start, duration, ease: easeInOut };
    leaveRequested.current = true;
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const lastView = useRef(view);
  useEffect(() => {
    if (!view || view === lastView.current) return;
    lastView.current = view;
    cameraTween.current = {
      from: currentPose(),
      to: poses[view.pose],
      start: performance.now(),
      duration: reducedMotion ? 0 : VIEW_MS,
      ease: easeInOut,
    };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const lastExaggeration = useRef(exaggeration);
  useEffect(() => {
    if (exaggeration === lastExaggeration.current) return;
    lastExaggeration.current = exaggeration;
    scaleTween.current = {
      from: group.current?.scale.y ?? exaggeration,
      to: exaggeration,
      start: performance.now(),
      duration: reducedMotion ? 0 : SCALE_MS,
      // Risposta a un comando dell'utente: ease-out
      ease: easeOut,
    };
    invalidate();
  }, [exaggeration, reducedMotion, invalidate]);

  useFrame(() => {
    const now = performance.now();
    if (firstFrame.current) {
      firstFrame.current = false;
      // Il frame appena calcolato va a schermo dopo questo callback: si avvisa al giro successivo
      requestAnimationFrame(onReady);
    }

    let animating = false;
    const cam = cameraTween.current;
    if (cam) {
      const t = progress(cam, now);
      applyPose(lerpPose(cam.from, cam.to, cam.ease(t)));
      if (t < 1) animating = true;
      else cameraTween.current = null;
    }
    const scale = scaleTween.current;
    if (scale && group.current) {
      const t = progress(scale, now);
      group.current.scale.y = MathUtils.lerp(scale.from, scale.to, scale.ease(t));
      if (t < 1) animating = true;
      else scaleTween.current = null;
    }
    if (animating) invalidate();
    if (leaveRequested.current && !animating) {
      leaveRequested.current = false;
      onLeft();
    }

    // Dopo aver mosso camera e altezze: le etichette seguono il frame che sta per essere disegnato
    camera.updateMatrixWorld();
    const scaleY = group.current?.scale.y ?? 1;
    const placed: [number, number, number, number][] = [];
    labels.forEach(({ position: [x, y, z] }, i) => {
      const el = labelRefs.current[i];
      if (!el) return;
      projected.set(x, y * scaleY, z).project(camera);
      let visible = projected.z < 1 && Math.abs(projected.x) <= 1.1 && Math.abs(projected.y) <= 1.1;
      if (visible) {
        const left = ((projected.x + 1) / 2) * size.width;
        const top = ((1 - projected.y) / 2) * size.height;
        // Rettangolo occupato: l'etichetta sta sopra il punto, stelo compreso
        const [w, h] = labelSizes.current[i] ?? [0, 0];
        const box: [number, number, number, number] = [left - w / 2 - 2, top - h - 2, left + w / 2 + 2, top];
        visible = !placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        if (visible) {
          placed.push(box);
          el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        }
      }
      el.style.visibility = visible ? "visible" : "hidden";
    });
  });

  // Etichette nuove (curve accese/spente): serve un frame per posizionarle
  useEffect(() => {
    invalidate();
  }, [labels.length, invalidate]);

  const gridSize = Math.ceil((Math.max(model.frame.width, model.frame.height) * 1.6) / 100) * 100;

  return (
    <>
      <OrbitControls
        ref={controls}
        // Durante il ritorno la camera è dell'animazione, che deve arrivare esattamente dall'alto
        enabled={!leaving}
        enableDamping
        dampingFactor={0.08}
        minDistance={fit * 0.05}
        maxDistance={fit * 3}
        maxPolarAngle={1.45}
        // Se l'utente prende la camera durante un'animazione, la camera è sua
        onStart={() => {
          cameraTween.current = null;
        }}
      />
      {/* Quadretti da 100 m: danno la scala */}
      <gridHelper args={[gridSize, gridSize / 100, colors.line, colors.line]} position={[0, -0.5, 0]} />
      <lineLoop geometry={track.footprint}>
        <lineBasicMaterial color={colors.mist} transparent opacity={0.35} />
      </lineLoop>
      <group ref={group}>
        <mesh geometry={track.curtain}>
          <meshBasicMaterial vertexColors transparent side={DoubleSide} depthWrite={false} />
        </mesh>
        <mesh geometry={track.ribbon}>
          <meshBasicMaterial vertexColors side={DoubleSide} />
        </mesh>
        <mesh geometry={track.startLine}>
          <meshBasicMaterial map={track.checker} side={DoubleSide} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-4} />
        </mesh>
        {track.sectorLines.map((geometry, i) => (
          <mesh key={i} geometry={geometry}>
            <meshBasicMaterial color="#ffffff" side={DoubleSide} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-4} />
          </mesh>
        ))}
      </group>
    </>
  );
}

function progress(tween: Tween<unknown>, now: number): number {
  if (tween.duration <= 0) return 1;
  return MathUtils.clamp((now - tween.start) / tween.duration, 0, 1);
}

function lerpPose(a: Pose, b: Pose, t: number): Pose {
  // Azimut per la via più corta, o la camera fa il giro largo
  const turn = MathUtils.euclideanModulo(b.azimuth - a.azimuth + Math.PI, Math.PI * 2) - Math.PI;
  return {
    radius: MathUtils.lerp(a.radius, b.radius, t),
    polar: MathUtils.lerp(a.polar, b.polar, t),
    azimuth: a.azimuth + turn * t,
    target: a.target.clone().lerp(b.target, t),
  };
}

// Coordinate di scena: x = est, y = quota sopra la base, z = sud. Vista dall'alto con il nord in alto, come l'SVG
function buildTrack(model: TrackModel, [f1, f2]: [number, number], colors: SceneColors) {
  const elevations = model.points.map(([, , h]) => h);
  const minElevation = Math.min(...elevations);
  const maxElevation = Math.max(...elevations);
  // La base sta un po' sotto il punto più basso, così anche lì si vede la parete
  const base = minElevation - Math.max(2, (maxElevation - minElevation) * 0.15);

  const curve = new CatmullRomCurve3(
    model.points.map(([x, z, h]) => new Vector3(x, h - base, z)),
    true,
    "centripetal",
  );
  const count = model.points.length * SAMPLES_PER_POINT;
  // Punti equidistanti: l'indice diviso count è la frazione di giro
  const pts = curve.getSpacedPoints(count).slice(0, count);
  const halfWidth = (Math.max(model.frame.width, model.frame.height) * TRACK_WIDTH_RATIO) / 2;

  const tangents = pts.map((_, i) => {
    const prev = pts[(i - 1 + count) % count];
    const next = pts[(i + 1) % count];
    return new Vector3(next.x - prev.x, 0, next.z - prev.z).normalize();
  });
  const laterals = tangents.map((t) => new Vector3(-t.z, 0, t.x));

  const sectorColors = colors.sectors.map((hex) => new Color(hex || "#ffffff"));
  const sectorAt = (i: number) => {
    const f = i / count;
    return f < f1 ? 0 : f < f2 ? 1 : 2;
  };

  const ribbonPos = new Float32Array(count * 2 * 3);
  const ribbonCol = new Float32Array(count * 2 * 3);
  const curtainPos = new Float32Array(count * 2 * 3);
  const curtainCol = new Float32Array(count * 2 * 4);
  const footprintPos = new Float32Array(count * 3);

  pts.forEach((p, i) => {
    const side = laterals[i].clone().multiplyScalar(halfWidth);
    const c = sectorColors[sectorAt(i)];
    ribbonPos.set([p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z], i * 6);
    ribbonCol.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    // Parete dal tracciato alla base: sfuma verso il basso, serve a leggere la quota
    curtainPos.set([p.x, p.y, p.z, p.x, 0, p.z], i * 6);
    curtainCol.set([c.r, c.g, c.b, 0.4, c.r, c.g, c.b, 0], i * 8);
    footprintPos.set([p.x, 0, p.z], i * 3);
  });

  const stripIndex: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2;
    const b = ((i + 1) % count) * 2;
    stripIndex.push(a, b, a + 1, a + 1, b, b + 1);
  }

  const ribbon = new BufferGeometry();
  ribbon.setAttribute("position", new BufferAttribute(ribbonPos, 3));
  ribbon.setAttribute("color", new BufferAttribute(ribbonCol, 3));
  ribbon.setIndex(stripIndex);

  const curtain = new BufferGeometry();
  curtain.setAttribute("position", new BufferAttribute(curtainPos, 3));
  curtain.setAttribute("color", new BufferAttribute(curtainCol, 4));
  curtain.setIndex(stripIndex);

  const footprint = new BufferGeometry();
  footprint.setAttribute("position", new BufferAttribute(footprintPos, 3));

  const i1 = Math.round(f1 * count) % count;
  const i2 = Math.round(f2 * count) % count;
  const across = (i: number, depth: number) => crossQuad(pts[i], tangents[i], laterals[i], halfWidth * 1.3, depth);

  let highest = 0;
  let lowest = 0;
  pts.forEach((p, i) => {
    if (p.y > pts[highest].y) highest = i;
    if (p.y < pts[lowest].y) lowest = i;
  });
  const at = (i: number): [number, number, number] => [pts[i].x, pts[i].y, pts[i].z];

  return {
    ribbon,
    curtain,
    footprint,
    startLine: across(0, halfWidth * 0.5),
    sectorLines: [across(i1, halfWidth * 0.2), across(i2, halfWidth * 0.2)],
    checker: checkerTexture(),
    labels: { start: at(0), s2: at(i1), s3: at(i2), highest: at(highest), lowest: at(lowest) },
    pointAt: (fraction: number) => at(Math.round(MathUtils.euclideanModulo(fraction, 1) * count) % count),
    minElevation,
    maxElevation,
  };
}

// Rettangolo trasversale alla pista (traguardo, confini di settore)
function crossQuad(p: Vector3, tangent: Vector3, lateral: Vector3, halfLength: number, halfDepth: number) {
  const l = lateral.clone().multiplyScalar(halfLength);
  const t = tangent.clone().multiplyScalar(halfDepth);
  const corners = [
    p.clone().add(l).sub(t),
    p.clone().sub(l).sub(t),
    p.clone().sub(l).add(t),
    p.clone().add(l).add(t),
  ];
  const geometry = new BufferGeometry().setFromPoints(corners);
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

function checkerTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 2;
  const ctx = canvas.getContext("2d")!;
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#ffffff" : "#000000";
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
