export function ResearchLoading() {
  return (
    <section className="research-design-scope rd-engine ri-loading" role="status" aria-busy="true">
      <h2>Restoring research context</h2>
      <p>Retrieving the saved mission, evidence and opportunity versions.</p>
      <ol aria-label="Research context loading">
        <li>Mission and scope</li>
        <li>Evidence snapshot</li>
        <li>Decision context</li>
      </ol>
      <div className="ri-loading-rule" aria-hidden="true" />
    </section>
  );
}
