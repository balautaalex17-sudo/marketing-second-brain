export default function Loading() {
  return (
    <section className="kh-loading" aria-label="Loading knowledge hub" aria-busy="true">
      <h1>Knowledge hub</h1>
      <p>Loading your business knowledge…</p>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} />
      ))}
    </section>
  );
}
