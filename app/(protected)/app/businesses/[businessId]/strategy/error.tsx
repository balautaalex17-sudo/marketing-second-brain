"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <section style={{ padding: 32 }}>
      <h1>Strategy could not load</h1>
      <p>Your saved decisions have not been changed.</p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
