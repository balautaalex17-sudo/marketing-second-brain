interface ContextBuilderFormProps {
  businessId: string;
}

export function ContextBuilderForm({ businessId }: ContextBuilderFormProps) {
  return (
    <form action={`/app/businesses/${businessId}/memory`} className="card stack" method="get">
      <div>
        <h2>Decision Context</h2>
        <p className="muted">
          Combines this business&apos;s private memory with approved global Professional evidence.
        </p>
      </div>
      <label className="field">
        Task
        <input name="task" required />
      </label>
      <label className="field">
        Query
        <input name="query" required />
      </label>
      <button className="button" type="submit">
        Build decision context
      </button>
    </form>
  );
}
