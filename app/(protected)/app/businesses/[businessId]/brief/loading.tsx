export default function BriefLoading() {
  return (
    <section className="ex-brief" aria-label="Loading business brief" aria-busy="true">
      <header className="ex-pathbar">Business brief</header>
      <div className="ex-toolbar">
        <h1>Loading records…</h1>
      </div>
      {Array.from({ length: 10 }, (_, index) => (
        <div key={index} className="ex-skeleton" />
      ))}
    </section>
  );
}
