"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <section className="kh-empty" role="alert">
      <h1>Knowledge could not load</h1>
      <p>Please try again to reconnect to your business information.</p>
      <button onClick={reset}>Retry loading</button>
    </section>
  );
}
