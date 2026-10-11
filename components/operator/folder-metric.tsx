import type { ReactNode } from "react";

export function FolderMetric({
  label,
  value,
  detail,
  tone,
  action,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "mint" | "blue" | "coral";
  action?: ReactNode;
}) {
  return (
    <article className={"op-folder op-folder-" + tone}>
      <div className="op-folder-content">
        <div className="op-folder-label">
          <h2>{label}</h2>
          {action}
        </div>
        <strong>{value}</strong>
        <p>{detail}</p>
      </div>
    </article>
  );
}
