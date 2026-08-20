interface ContextBuilderFormProps {
  businessId: string;
}

export function ContextBuilderForm({ businessId }: ContextBuilderFormProps) {
  return (
    <form action={`/app/businesses/${businessId}/memory`} className="card stack" method="get">
      <div>
        <h2>Context Builder</h2>
        <p className="muted">
          Retrieves only stored, authorized records with deterministic ranking.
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
      <label className="field checkbox-field">
        <input name="includeContradictions" type="checkbox" value="true" /> Include contradictions
      </label>
      <button className="button" type="submit">
        Build stored context
      </button>
    </form>
  );
}
