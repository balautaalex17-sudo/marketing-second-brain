"use client";

// Adapted from Kibo UI Dropzone (MIT), shadcnblocks/kibo/packages/dropzone.
// The root is a region, so its source-preview and attach buttons never nest inside a button.
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { useDropzone, type DropzoneOptions } from "react-dropzone";
import { Button } from "@/components/ui/button";

const DropContext = createContext<{ open: () => void; disabled: boolean } | null>(null);
export function Dropzone({
  children,
  className,
  inputLabel,
  ...options
}: DropzoneOptions & {
  children: ReactNode;
  className?: string;
  inputLabel: string;
}) {
  const { getRootProps, getInputProps, isDragActive, isDragReject, open } = useDropzone({
    noClick: true,
    noKeyboard: true,
    ...options,
  });
  return (
    <DropContext.Provider value={{ open, disabled: !!options.disabled }}>
      <div
        {...getRootProps({ role: "region", "aria-label": "Brief context and attachments" })}
        className={className}
        data-dragging={isDragActive || undefined}
        data-rejected={isDragReject || undefined}
      >
        <input {...getInputProps({ "aria-label": inputLabel })} />
        {children}
        {isDragActive && (
          <div className="rb-drop-feedback" role="status">
            {isDragReject
              ? "Choose a supported document or image, up to 10 MB."
              : "Drop to attach to this brief"}
          </div>
        )}
      </div>
    </DropContext.Provider>
  );
}
export function DropzoneTrigger(props: ComponentProps<typeof Button>) {
  const context = useContext(DropContext);
  if (!context) throw Error("An attachment trigger needs a Dropzone.");
  return (
    <Button
      variant="ghost"
      type="button"
      {...props}
      disabled={context.disabled}
      onClick={context.open}
    />
  );
}
