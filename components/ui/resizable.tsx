"use client";
// shadcn/ui's resizable composition, adapted to the incumbent CSS namespace.
import { Group, Panel, Separator } from "react-resizable-panels";
export const ResizablePanelGroup = Group;
export const ResizablePanel = Panel;
export function ResizableHandle(props: React.ComponentProps<typeof Separator>) {
  return <Separator {...props} className={`st-resize-handle ${props.className || ""}`} />;
}
