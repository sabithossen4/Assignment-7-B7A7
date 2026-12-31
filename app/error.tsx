"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap py-20">
      <h1>This view could not load</h1>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
