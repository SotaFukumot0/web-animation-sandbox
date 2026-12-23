export function WorldMapBackButton({
  onBack,
  hide = false,
  className,
}: {
  onBack: () => void;
  hide?: boolean;
  className?: string;
}) {
  if (hide) return null;
  return (
    <button type="button" className={className} onClick={onBack}>
      Back to map overview
    </button>
  );
}
