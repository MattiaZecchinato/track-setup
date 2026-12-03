import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type SelectOption<T> = { value: T; label: string };
export type SelectGroup<T> = { key: string; label: ReactNode; options: SelectOption<T>[] };

type SelectProps<T extends string | number> = {
  label: string;
  value: T | null | undefined;
  onChange: (value: T) => void;
  placeholder?: string;
  className?: string;
} & ({ options: SelectOption<T>[]; groups?: never } | { groups: SelectGroup<T>[]; options?: never });

const LIST_MAX_HEIGHT = 320;
const VIEWPORT_MARGIN = 12;
const TYPEAHEAD_MS = 500;

// La <select> nativa non si può stilare (soprattutto le <option>): qui il pattern "select-only combobox" di WAI-ARIA,
// con il focus che resta sempre sul bottone e la voce attiva indicata da aria-activedescendant
export default function Select<T extends string | number>(props: SelectProps<T>) {
  const { label, value, onChange, placeholder = "Scegli…", className = "" } = props;
  const groups: SelectGroup<T>[] = props.groups ?? [{ key: "all", label: null, options: props.options ?? [] }];
  const flat = groups.flatMap((group) => group.options);
  const selectedIndex = flat.findIndex((option) => option.value === value);

  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState({ up: false, maxHeight: LIST_MAX_HEIGHT });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: "", at: 0 });

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = (index: number) => {
    // Sui telefoni o in fondo alla pagina lo spazio sotto può non bastare: in quel caso la lista si apre verso l'alto
    const rect = triggerRef.current!.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - VIEWPORT_MARGIN;
    const above = rect.top - VIEWPORT_MARGIN;
    const up = below < 240 && above > below;
    setPlacement({ up, maxHeight: Math.min(LIST_MAX_HEIGHT, up ? above : below) });
    setActive(Math.max(index, 0));
    setOpen(true);
  };

  const commit = (index: number) => {
    const option = flat[index];
    if (option && option.value !== value) onChange(option.value);
    setOpen(false);
  };

  const typeahead = (char: string, from: number) => {
    const now = Date.now();
    const state = typed.current;
    state.text = now - state.at < TYPEAHEAD_MS ? state.text + char.toLowerCase() : char.toLowerCase();
    state.at = now;
    // Lo stesso tasto ripetuto scorre tra le voci con quell'iniziale, come nelle select native
    const repeating = [...state.text].every((c) => c === state.text[0]);
    const search = repeating ? state.text[0] : state.text;
    const start = repeating ? from + 1 : from;
    for (let i = 0; i < flat.length; i++) {
      const index = (start + i) % flat.length;
      if (flat[index].label.toLowerCase().startsWith(search)) return index;
    }
    return -1;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = flat.length - 1;
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    const typing = Date.now() - typed.current.at < TYPEAHEAD_MS;

    if (!open) {
      const target: Record<string, number> = {
        ArrowDown: selectedIndex,
        ArrowUp: selectedIndex,
        Enter: selectedIndex,
        " ": selectedIndex,
        Home: 0,
        End: last,
      };
      if (event.key in target) {
        event.preventDefault();
        show(target[event.key]);
      } else if (printable) {
        event.preventDefault();
        const match = typeahead(event.key, Math.max(selectedIndex, 0));
        show(match >= 0 ? match : selectedIndex);
      }
      return;
    }

    const move = (index: number) => {
      event.preventDefault();
      setActive(Math.min(Math.max(index, 0), last));
    };
    switch (event.key) {
      case "ArrowDown":
        return move(active + 1);
      case "ArrowUp":
        if (event.altKey) {
          event.preventDefault();
          return commit(active);
        }
        return move(active - 1);
      case "PageDown":
        return move(active + 10);
      case "PageUp":
        return move(active - 10);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "Escape":
        event.preventDefault();
        return setOpen(false);
      case "Tab":
        return commit(active);
      case "Enter":
        event.preventDefault();
        return commit(active);
    }
    // Lo spazio sceglie la voce, a meno che non si stia scrivendo un nome che lo contiene ("Aston Martin")
    if (event.key === " " && !typing) {
      event.preventDefault();
      return commit(active);
    }
    if (printable) {
      event.preventDefault();
      const match = typeahead(event.key, active);
      if (match >= 0) setActive(match);
    }
  };

  let index = -1;
  return (
    <div className={`grid gap-1.5 text-sm ${className}`}>
      <span id={labelId} className="text-mist" onClick={() => triggerRef.current?.focus()}>
        {label}
      </span>
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-labelledby={labelId}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? optionId(active) : undefined}
          onClick={() => (open ? setOpen(false) : show(selectedIndex))}
          onKeyDown={onKeyDown}
          className="field flex min-h-11 w-full items-center justify-between gap-3 text-left text-base aria-expanded:border-white"
        >
          <span className={`truncate ${selectedIndex < 0 ? "text-mist" : ""}`}>{flat[selectedIndex]?.label ?? placeholder}</span>
          <svg
            aria-hidden
            viewBox="0 0 12 8"
            className={`h-2 w-3 shrink-0 text-mist transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          >
            <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
          </svg>
        </button>

        {open && (
          <div
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            // Il focus deve restare sul bottone, altrimenti la tastiera smette di funzionare dopo un clic
            onMouseDown={(event) => event.preventDefault()}
            style={{ maxHeight: placement.maxHeight }}
            className={`absolute left-0 z-30 w-full overflow-y-auto overscroll-contain border border-line bg-night-2 py-1 text-base shadow-xl shadow-black/50 transition-[opacity,translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-reduce:transition-none ${
              placement.up ? "bottom-full mb-1 starting:translate-y-1" : "top-full mt-1 starting:-translate-y-1"
            }`}
          >
            {groups.map((group) => {
              const groupLabelId = `${id}-group-${group.key}`;
              return (
                <div key={group.key} role="group" aria-labelledby={group.label ? groupLabelId : undefined}>
                  {group.label && (
                    <div id={groupLabelId} className="sticky top-0 z-10 bg-night-2 px-3 pt-2.5 pb-1.5">
                      {group.label}
                    </div>
                  )}
                  {group.options.map((option) => {
                    const i = ++index;
                    const selected = i === selectedIndex;
                    return (
                      <div
                        key={option.value}
                        id={optionId(i)}
                        role="option"
                        aria-selected={selected}
                        onPointerMove={(event) => event.pointerType === "mouse" && setActive(i)}
                        onClick={() => commit(i)}
                        className={`relative cursor-pointer px-4 py-2.5 ${group.label ? "scroll-mt-10" : ""} ${
                          selected ? "bg-signal font-semibold" : i === active ? "bg-line" : ""
                        }`}
                      >
                        {/* Barra bianca = voce attiva da tastiera o mouse, rosso = voce scelta: si distinguono anche sovrapposte */}
                        {i === active && <span aria-hidden className="absolute inset-y-0 left-0 w-0.75 bg-white" />}
                        {option.label}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
