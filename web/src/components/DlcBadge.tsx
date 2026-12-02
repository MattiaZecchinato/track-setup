export default function DlcBadge({ pack }: { pack: string }) {
  return (
    <span className="shrink-0 rounded border border-amber-700/60 px-1.5 py-0.5 text-xs text-amber-300" title={`DLC: ${pack}`}>
      DLC
    </span>
  );
}
