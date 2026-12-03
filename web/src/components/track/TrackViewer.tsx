import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatKm } from "../../lib/format";
import { EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from "../../lib/motion";
import type { Corner, Layout, TrackModel } from "../../lib/types";
import type { CornerMark, SceneColors, ScenePose, ViewRequest } from "./TrackScene";

// three.js pesa: si scarica solo quando serve (o al passaggio del mouse sull'immagine)
const loadScene = () => import("./TrackScene");
const TrackScene = lazy(loadScene);
export function preloadTrackScene() {
  void loadScene();
}

const NO_CORNERS: CornerMark[] = [];
const EXAGGERATIONS = [1, 2, 5];
const DEFAULT_EXAGGERATION = 2;
// Apertura volutamente lenta: è il momento in cui il 2D diventa 3D, succede di rado
const OPEN_MS = 700;
const CLOSE_MS = 600;
const CROSSFADE_MS = 300;
const REDUCED_MS = 150;

// Alla chiusura il focus torna al link "Apri in 3D" e il browser ci disegna l'anello anche dopo un uso col mouse:
// va lasciato solo a chi naviga da tastiera
let keyboardInput = false;
addEventListener("pointerdown", () => (keyboardInput = false), true);
addEventListener(
  "keydown",
  (e) => {
    if (!e.altKey && !e.ctrlKey && !e.metaKey) keyboardInput = true;
  },
  true,
);

type Props = {
  open: boolean;
  // Nome del file del tracciato in public/tracks: il circuito, o circuito.layout per i layout non principali
  asset: string;
  name: string;
  layout: Layout & { corners: Corner[] };
  // L'immagine 2D della pagina: la vista parte da lì e ci ritorna
  originRef: RefObject<HTMLImageElement | null>;
  onClose: () => void;
};

// Resta montato durante l'animazione di chiusura, poi si smonta
export default function TrackViewer(props: Props) {
  const [present, setPresent] = useState(props.open);
  if (props.open && !present) setPresent(true);
  if (!present) return null;
  return <ViewerDialog {...props} onExited={() => setPresent(false)} />;
}

function ViewerDialog({ open, asset, name, layout, originRef, onClose, onExited }: Props & { onExited: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLImageElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const growRef = useRef<Animation | null>(null);
  const [reducedMotion] = useState(prefersReducedMotion);
  // Sequenza: il 2D cresce (grown) → il 3D lo sostituisce (revealed) → alla chiusura torna piatto (flattened) → il 2D rimpicciolisce
  const [grown, setGrown] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [flattened, setFlattened] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [exaggeration, setExaggeration] = useState(DEFAULT_EXAGGERATION);
  const [showCorners, setShowCorners] = useState(true);
  const [view, setView] = useState<ViewRequest | null>(null);
  const model = useQuery({ queryKey: ["track-model", asset], queryFn: () => api.trackModel(asset), staleTime: Infinity });

  // Proporzioni del disegno: dall'immagine di partenza se è già caricata, altrimenti dal modello
  const [originAspect] = useState(() => {
    const img = originRef.current;
    return img?.naturalWidth ? img.naturalWidth / img.naturalHeight : null;
  });
  const aspect = originAspect ?? (model.data ? model.data.frame.width / model.data.frame.height : null);

  // Se si chiude prima che il 3D sia comparso, non compare più
  if (grown && sceneReady && open && !revealed) setRevealed(true);

  const colors = useMemo<SceneColors>(() => {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
    return { sectors: [token("signal"), token("sky"), token("lmp3")], line: token("line"), mist: token("mist") };
  }, []);

  // Settori e curve sono in metri dal traguardo: sul disegno vanno come frazione del giro
  const lap = layout.lengthM ?? (model.data ? loopLength(model.data) : 0);

  const sectorFractions = useMemo<[number, number]>(() => {
    if (layout.sector1EndM == null || layout.sector2EndM == null || lap <= 0) return [1 / 3, 2 / 3];
    return [layout.sector1EndM / lap, layout.sector2EndM / lap];
  }, [layout, lap]);

  const cornerMarks = useMemo(() => groupCorners(layout.corners, lap), [layout.corners, lap]);

  // Apertura: l'immagine 2D cresce dalla pagina fino a riempire lo schermo (FLIP), il fondo si scurisce
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const origin = originRef.current;
    if (origin) origin.style.visibility = "hidden";

    const animations: Animation[] = [];
    const frame = frameRef.current;
    const from = origin?.getBoundingClientRect();
    if (!reducedMotion && frame && from && from.width > 0) {
      const grow = frame.animate(
        [{ transform: flipTransform(from, frame.getBoundingClientRect()) }, { transform: "none" }],
        { duration: OPEN_MS, easing: EASE_IN_OUT },
      );
      growRef.current = grow;
      animations.push(grow);
      // cancel() rifiuta la promise: succede solo se l'effetto viene smontato
      grow.finished.then(
        () => setGrown(true),
        () => {},
      );
    } else {
      setGrown(true);
    }
    for (const layer of [backdropRef.current, hudRef.current]) {
      const fadeIn = layer?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: reducedMotion ? REDUCED_MS : OPEN_MS,
        easing: EASE_OUT,
      });
      if (fadeIn) animations.push(fadeIn);
    }

    return () => {
      // In sviluppo StrictMode rilancia l'effetto: senza cancel la seconda misura vedrebbe il 2D ancora rimpicciolito
      animations.forEach((a) => a.cancel());
      dialog.close();
      if (!keyboardInput && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      root.style.overflow = overflow;
      if (origin) origin.style.visibility = "";
    };
    // Solo al montaggio: la chiusura ha il suo effetto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chiusura, al contrario dell'apertura: la scena torna dall'alto e piatta (onLeft → flattened),
  // il 2D la sostituisce, poi rimpicciolisce fino al suo posto nella pagina
  useEffect(() => {
    // Se la scena è andata in errore non arriverà mai onLeft: si chiude dal 2D
    if (open || (revealed && !flattened && !sceneFailed)) return;
    const crossfade = revealed ? (reducedMotion ? REDUCED_MS : CROSSFADE_MS) : 0;
    const timer = setTimeout(() => {
      const frame = frameRef.current;
      const backdrop = backdropRef.current;
      const to = originRef.current?.getBoundingClientRect();
      const options = { duration: reducedMotion ? REDUCED_MS : CLOSE_MS, easing: EASE_IN_OUT, fill: "forwards" } as const;
      const animations: Animation[] = [];
      if (backdrop) {
        const opacity = getComputedStyle(backdrop).opacity;
        animations.push(backdrop.animate([{ opacity }, { opacity: 0 }], { ...options, easing: EASE_OUT }));
      }
      if (frame) {
        // Se l'ingrandimento è ancora in corso si torna indietro da dove è arrivato
        const current = getComputedStyle(frame).transform;
        growRef.current?.cancel();
        animations.push(
          !reducedMotion && to && to.width > 0
            ? frame.animate([{ transform: current }, { transform: flipTransform(to, frame.getBoundingClientRect()) }], options)
            : frame.animate([{ opacity: 1 }, { opacity: 0 }], options),
        );
      }
      void Promise.all(animations.map((a) => a.finished)).finally(onExited);
    }, crossfade);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, flattened, sceneFailed]);

  const closing = !open;
  const show3d = revealed && !flattened && !sceneFailed;
  const fadeMs = reducedMotion ? REDUCED_MS : CROSSFADE_MS;
  const fade = (visible: boolean) => ({ opacity: visible ? 1 : 0, transition: `opacity ${fadeMs}ms ${EASE_OUT}` });
  const requestView = (pose: ScenePose) => setView((v) => ({ pose, id: (v?.id ?? 0) + 1 }));
  const failed = model.isError || sceneFailed;

  return (
    <dialog
      ref={dialogRef}
      aria-label={`${name} in 3D`}
      // Esc: chiude passando dalla navigazione, così il tasto indietro resta coerente
      onCancel={(e) => {
        e.preventDefault();
        if (open) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-transparent p-0 text-white backdrop:bg-transparent"
    >
      <div ref={backdropRef} className="absolute inset-0 bg-night" />

      <div className="absolute inset-0 grid place-items-center">
        {aspect != null && (
          <img
            ref={frameRef}
            src={`/tracks/${asset}.svg`}
            alt=""
            className="max-w-none origin-top-left"
            style={{ aspectRatio: aspect, width: `min(100vw, calc(100dvh * ${aspect}))`, ...fade(!show3d) }}
          />
        )}
      </div>

      {model.data && !sceneFailed && (
        <div className="absolute inset-0" style={fade(show3d)}>
          <SceneBoundary onError={() => setSceneFailed(true)}>
            <Suspense fallback={null}>
              <TrackScene
                model={model.data}
                sectorFractions={sectorFractions}
                corners={showCorners ? cornerMarks : NO_CORNERS}
                exaggeration={exaggeration}
                view={view}
                reducedMotion={reducedMotion}
                colors={colors}
                revealed={revealed}
                leaving={closing}
                onReady={() => setSceneReady(true)}
                onLeft={() => setFlattened(true)}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}

      <div
        ref={hudRef}
        className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between gap-4 p-4 sm:p-6"
        style={fade(!closing)}
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-mist">Vista 3D · {layout.name}</p>
            <h2 className="display display-outline mt-1 text-[clamp(2rem,5vw,4rem)]">{name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto border border-line bg-night px-4 py-2 font-semibold hover:border-white"
          >
            Chiudi <span className="text-mist pointer-coarse:hidden">Esc</span>
          </button>
        </header>

        {failed ? (
          <p role="alert" className="pointer-events-auto self-start border-l-2 border-signal bg-night-2 px-4 py-3">
            Vista 3D non disponibile{model.error ? `: ${model.error.message}` : " su questo browser"}.
          </p>
        ) : (
          <>
            {grown && !sceneReady && !closing && <p className="self-center text-mist">Carico il 3D…</p>}
            {model.data && (
              <footer
                inert={!show3d || closing}
                className="flex flex-wrap items-end justify-between gap-4"
                style={fade(show3d && !closing)}
              >
                <TrackStats model={model.data} layout={layout} />
                <ViewControls
                  exaggeration={exaggeration}
                  onExaggeration={setExaggeration}
                  onView={requestView}
                  showCorners={cornerMarks.length > 0 ? showCorners : null}
                  onShowCorners={setShowCorners}
                />
              </footer>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}

function TrackStats({ model, layout }: { model: TrackModel; layout: Layout }) {
  const elevations = model.points.map(([, , h]) => h);
  const max = Math.max(...elevations);
  const min = Math.min(...elevations);
  const stats: [string, string][] = [
    ["Dislivello", `${Math.round(max - min)} m`],
    ["Quota max", `${Math.round(max)} m`],
    ["Quota min", `${Math.round(min)} m`],
  ];
  if (layout.lengthM != null) stats.push(["Lunghezza", formatKm(layout.lengthM)]);

  return (
    <section className="pointer-events-auto max-w-md border border-line bg-night/90 p-3 sm:p-4">
      <dl className="flex flex-wrap gap-x-5 gap-y-2 sm:gap-x-8 sm:gap-y-3">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-mist">{label}</dt>
            <dd className="display mt-1 text-xl tabular-nums sm:text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {(
          [
            ["S1", "bg-signal"],
            ["S2", "bg-sky"],
            ["S3", "bg-lmp3"],
          ] as const
        ).map(([label, swatch]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={`h-3 w-3 ${swatch}`} />
            {label}
          </li>
        ))}
        {!layout.sectorsVerified && <li className="text-mist">Settori indicativi: terzi del giro</li>}
      </ul>
      <p className="mt-2 text-[11px] text-mist sm:mt-3 sm:text-xs">{model.attribution}</p>
    </section>
  );
}

function ViewControls({
  exaggeration,
  onExaggeration,
  onView,
  showCorners,
  onShowCorners,
}: {
  exaggeration: number;
  onExaggeration: (value: number) => void;
  onView: (pose: ScenePose) => void;
  // null: il layout non ha curve, l'interruttore non serve
  showCorners: boolean | null;
  onShowCorners: (value: boolean) => void;
}) {
  const button = "border border-line bg-night px-3 py-1.5 text-sm font-semibold hover:border-white";
  return (
    <section className="pointer-events-auto grid justify-items-end gap-3 border border-line bg-night/90 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-sm text-mist">Scala altezze</span>
        <div role="group" aria-label="Scala altezze" className="flex">
          {EXAGGERATIONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === exaggeration}
              onClick={() => onExaggeration(value)}
              className={`-ml-px border px-3 py-1.5 text-sm font-semibold tabular-nums first:ml-0 ${
                value === exaggeration ? "z-10 border-signal bg-signal" : "border-line bg-night hover:border-white"
              }`}
            >
              ×{value}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {showCorners != null && (
          <button
            type="button"
            aria-pressed={showCorners}
            onClick={() => onShowCorners(!showCorners)}
            className={`${button} flex items-center gap-2`}
          >
            <span aria-hidden className={`h-3 w-3 border ${showCorners ? "border-signal bg-signal" : "border-mist"}`} />
            Curve
          </button>
        )}
        <button type="button" onClick={() => onView("top")} className={button}>
          Vista dall'alto
        </button>
        <button type="button" onClick={() => onView("home")} className={button}>
          Ripristina vista
        </button>
      </div>
      <p className="text-right text-xs text-mist">
        <span className="pointer-coarse:hidden">
          Trascina per ruotare · rotella per lo zoom · tasto destro per spostare
          <br />
        </span>
        {/* Sul telefono i gesti sono quelli soliti: si risparmia spazio sopra il tracciato */}
        <span className="hidden sm:pointer-coarse:inline">
          Un dito ruota · due dita per zoom e spostamento
          <br />
        </span>
        ×1 = scala reale, le altre esagerano le salite per renderle leggibili
      </p>
    </section>
  );
}

// Se WebGL non parte, resta l'immagine 2D con un messaggio invece di una pagina rotta
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function flipTransform(from: DOMRect, to: DOMRect): string {
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
}

// "Raidillon" su T3 e T4 diventa un'etichetta sola "3–4": sul tracciato sono a pochi metri l'una dall'altra
function groupCorners(corners: Corner[], lap: number): CornerMark[] {
  if (lap <= 0) return NO_CORNERS;
  const marks: (CornerMark & { last: number })[] = [];
  for (const corner of corners) {
    if (corner.distanceM == null) continue;
    const previous = marks.at(-1);
    if (previous && corner.name != null && corner.name === previous.name && corner.number === previous.last + 1) {
      previous.last = corner.number;
      previous.numbers = `${previous.numbers.split("–")[0]}–${corner.number}`;
      continue;
    }
    marks.push({ numbers: String(corner.number), name: corner.name, fraction: corner.distanceM / lap, last: corner.number });
  }
  return marks.map(({ last: _, ...mark }) => mark);
}

function loopLength({ points }: TrackModel): number {
  return points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + Math.hypot(nx - x, nz - z);
  }, 0);
}
