"use client";

import * as React from "react";
import { cn } from "cn";
import { Avatar as AvatarPrimitive } from "radix-ui";

function Avatar({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Root> & {
  size?: "default" | "sm" | "lg";
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      className={cn(
        "sb:group/avatar sb:relative sb:flex sb:size-8 sb:shrink-0 sb:rounded-full sb:select-none sb:after:absolute sb:after:inset-0 sb:after:rounded-full sb:after:border sb:after:border-border sb:after:mix-blend-darken sb:data-[size=lg]:size-10 sb:data-[size=sm]:size-6 sb:dark:after:mix-blend-lighten",
        className,
      )}
      {...props}
    />
  );
}

function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("sb:aspect-square sb:size-full sb:rounded-full sb:object-cover", className)}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "sb:flex sb:size-full sb:items-center sb:justify-center sb:rounded-full sb:bg-muted sb:text-sm sb:text-muted-foreground sb:group-data-[size=sm]/avatar:text-xs",
        className,
      )}
      {...props}
    />
  );
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "sb:absolute sb:right-0 sb:bottom-0 sb:z-10 sb:inline-flex sb:items-center sb:justify-center sb:rounded-full sb:bg-primary sb:text-primary-foreground sb:bg-blend-color sb:ring-2 sb:ring-background sb:select-none",
        "sb:group-data-[size=sm]/avatar:size-2 sb:group-data-[size=sm]/avatar:[&>svg]:hidden",
        "sb:group-data-[size=default]/avatar:size-2.5 sb:group-data-[size=default]/avatar:[&>svg]:size-2",
        "sb:group-data-[size=lg]/avatar:size-3 sb:group-data-[size=lg]/avatar:[&>svg]:size-2",
        className,
      )}
      {...props}
    />
  );
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "sb:group/avatar-group sb:flex sb:-space-x-2 sb:*:data-[slot=avatar]:ring-2 sb:*:data-[slot=avatar]:ring-background",
        className,
      )}
      {...props}
    />
  );
}

function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "sb:relative sb:flex sb:size-8 sb:shrink-0 sb:items-center sb:justify-center sb:rounded-full sb:bg-muted sb:text-sm sb:text-muted-foreground sb:ring-2 sb:ring-background sb:group-has-data-[size=lg]/avatar-group:size-10 sb:group-has-data-[size=sm]/avatar-group:size-6 sb:[&>svg]:size-4 sb:group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 sb:group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
        className,
      )}
      {...props}
    />
  );
}

export { Avatar, AvatarImage, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarBadge };
