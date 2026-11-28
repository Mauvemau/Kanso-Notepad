export function ToolbarIcon({ src }: { src: string }) {
  return (
    <span
      className="material-symbol-icon"
      aria-hidden="true"
      style={{ maskImage: `url("${src}")`, WebkitMaskImage: `url("${src}")` }}
    />
  );
}
