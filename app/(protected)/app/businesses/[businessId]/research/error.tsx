"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <section className="sp-error" role="alert">
      <h1>Research could not load</h1>
      <p>Your saved records have not changed. Try loading the workspace again.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
