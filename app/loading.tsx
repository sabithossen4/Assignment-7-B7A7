export default function Loading() {
  return (
    <div className="wrap py-12 motion-safe:animate-pulse" role="status">
      <span className="sr-only">Loading records</span>
      {[40, 90, 75, 95, 85].map((w) => (
        <div
          key={w}
          className="rounded-lg bg-stone-200 h-12 mb-4"
          style={{ width: w + "%" }}
        />
      ))}
    </div>
  );
}
