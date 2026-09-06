import Image from "next/image";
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
      <Image
        src={"/fieldwork/folder-" + tone + ".svg"}
        alt=""
        fill
        unoptimized
        className="op-folder-art"
        sizes="(max-width:600px) 100vw, 33vw"
      />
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
