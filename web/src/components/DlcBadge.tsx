export default function DlcBadge({ pack }: { pack: string }) {
  return (
    <span className="skew inline-block shrink-0 bg-flame px-2 py-0.5 text-xs font-semibold text-night" title={`DLC: ${pack}`}>
      <span>DLC</span>
    </span>
  );
}
