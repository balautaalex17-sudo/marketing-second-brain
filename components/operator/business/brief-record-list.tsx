import type { BriefRecord } from "@/lib/operator/brief-explorer";
import { OperatorIcon } from "../operator-icon";

export function BriefRecordList({
  records,
  selectedId,
  onSelect,
}: {
  records: readonly BriefRecord[];
  selectedId: string | null;
  onSelect: (id: string, full?: boolean) => void;
}) {
  return (
    <table className="ex-table">
      <caption className="ex-sr">
        Business brief records. Select a record to preview, or press Enter to open.
      </caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">State</th>
        </tr>
      </thead>
      <tbody>
        {records.map((record) => (
          <BriefRecordRow
            key={record.id}
            record={record}
            selected={record.id === selectedId}
            onSelect={onSelect}
          />
        ))}
      </tbody>
    </table>
  );
}
function BriefRecordRow({
  record,
  selected,
  onSelect,
}: {
  record: BriefRecord;
  selected: boolean;
  onSelect: (id: string, full?: boolean) => void;
}) {
  return (
    <tr data-selected={selected || undefined} onClick={() => onSelect(record.id)}>
      <td>
        <button
          type="button"
          data-record={record.id}
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(record.id);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSelect(record.id, true);
            }
          }}
        >
          <OperatorIcon name="business" />
          <span title={record.title}>{record.title}</span>
          <span className="ex-mobile-state">
            {record.conflict ? "Conflicting evidence" : record.state}
          </span>
        </button>
      </td>
      <td>
        <span
          className={`ex-state ${record.conflict ? "ex-warning" : record.kind === "FACT" ? "ex-confirmed" : ""}`}
        >
          {record.conflict ? `${record.state} · Conflict` : record.state}
        </span>
      </td>
    </tr>
  );
}
