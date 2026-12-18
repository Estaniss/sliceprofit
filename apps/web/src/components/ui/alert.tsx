import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("rounded-md border px-3 py-2 text-sm", {
  variants: {
    variant: {
      destructive: "border-destructive/40 bg-destructive/10 text-destructive",
      success: "border-primary/40 bg-primary/10 text-foreground",
    },
  },
  defaultVariants: { variant: "destructive" },
});

type AlertProps = React.ComponentProps<"div"> & VariantProps<typeof alertVariants>;

function Alert({ className, variant, role, ...props }: AlertProps) {
  const defaultRole = variant === "success" ? "status" : "alert";
  return (
    <div
      role={role ?? defaultRole}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Alert };
