"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="ct-toaster"
      toastOptions={{ className: "ct-toast" }}
      {...props}
    />
  );
}
