"use client";
// Research-specific composition adapted from the Vercel AI Elements prompt-input,
// confirmation, sources and checkpoint patterns. Apache-2.0: https://github.com/vercel/ai-elements
import { Send, Paperclip, RotateCcw, Check, X, ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/operator/research/studio/primitives";
export function PromptInput({ children, ...props }: ComponentProps<"form">) {
  return (
    <form className="st-prompt-input" {...props}>
      {children}
    </form>
  );
}
export function PromptInputTextarea(props: ComponentProps<"textarea">) {
  return <textarea rows={3} {...props} />;
}
export function PromptInputSubmit({ disabled }: { disabled: boolean }) {
  return (
    <Button primary type="submit" disabled={disabled} aria-label="Send to Research Copilot">
      <Send size={14} />
    </Button>
  );
}
export function PromptInputAttachment({ onFiles }: { onFiles: (files: FileList | null) => void }) {
  return (
    <label className="st-attach" title="Attach context">
      <Paperclip size={14} />
      <input
        aria-label="Attach Copilot context"
        type="file"
        multiple
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
export function Confirmation({
  children,
  apply,
  reject,
  disabled,
}: {
  children: ReactNode;
  apply: () => void;
  reject: () => void;
  disabled: boolean;
}) {
  return (
    <div className="st-confirmation">
      {children}
      <footer>
        <Button primary disabled={disabled} onClick={apply}>
          <Check size={13} />
          Apply
        </Button>
        <Button onClick={reject}>
          <X size={13} />
          Reject
        </Button>
      </footer>
    </div>
  );
}
export function Checkpoint({ label, restore }: { label: string; restore: () => void }) {
  return (
    <button className="st-checkpoint" onClick={restore}>
      <RotateCcw size={13} />
      <span>{label}</span>
      <span>Restore</span>
    </button>
  );
}
export function Sources({ children, count }: { children: ReactNode; count: number }) {
  return (
    <details className="st-chat-sources">
      <summary>
        {count} context sources
        <ChevronDown size={12} />
      </summary>
      {children}
    </details>
  );
}
