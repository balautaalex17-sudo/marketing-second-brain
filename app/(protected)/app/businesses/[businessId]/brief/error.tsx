"use client";
export default function BriefError({ reset }: { reset: () => void }) {
  return (
    <section className="ex-empty" role="alert">
      <h1>Business brief could not load</h1>
      <p>Your records have not been changed. Retry loading this collection.</p>
      <button type="button" onClick={reset}>
        Retry loading
      </button>
    </section>
  );
}
