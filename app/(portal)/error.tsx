"use client";
import { useQueryClient } from "@tanstack/react-query";
export default function Problem({
  reset,
  error,
}: {
  reset: () => void;
  error: Error;
}) {
  const cache = useQueryClient();
  return (
    <div className="panel">
      <h2>Could not load this view</h2>
      <p>{error.message}</p>
      <button
        className="btn"
        onClick={() => {
          cache.removeQueries({ type: "inactive" });
          reset();
        }}
      >
        Retry
      </button>
    </div>
  );
}
