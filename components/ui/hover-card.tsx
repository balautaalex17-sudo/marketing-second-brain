"use client";

import { HoverCard as Primitive } from "radix-ui";
import type { ComponentProps } from "react";

export function HoverCard(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="hover-card" {...props} />;
}
export function HoverCardTrigger(props: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger data-slot="hover-card-trigger" {...props} />;
}
export function HoverCardContent({
  sideOffset = 8,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content data-slot="hover-card-content" sideOffset={sideOffset} {...props} />
    </Primitive.Portal>
  );
}
