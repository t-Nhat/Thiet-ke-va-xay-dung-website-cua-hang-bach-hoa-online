import * as React from "react";

import { cn } from "@/lib/utils";

export interface FormProps extends React.FormHTMLAttributes<HTMLFormElement> {
  children: React.ReactNode;
}

/**
 * Shared form container providing consistent vertical spacing.
 */
export function Form({ className, children, ...props }: FormProps) {
  return (
    <form className={cn("space-y-4", className)} {...props}>
      {children}
    </form>
  );
}

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Standardized form field wrapper with label, optional required mark, hint, and validation error.
 */
export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-gray-700"
      >
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-[11px] font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export interface FormActionsProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Right-aligned action bar for form submit and cancel buttons.
 */
export function FormActions({ className, children }: FormActionsProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4",
        className
      )}
    >
      {children}
    </div>
  );
}
