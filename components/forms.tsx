"use client";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Dialog from "@radix-ui/react-dialog";
import { ReactNode, useState, useId } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
type Values = Record<string, string>;
type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[][];
  initial?: string;
  rule?: z.ZodString | z.ZodType<string, string>;
  optional?: boolean;
};
export const text = (key: string, label: string, initial = ""): Field => ({
  key,
  label,
  initial,
});
export const email: Field = {
  key: "email",
  label: "Email address",
  type: "email",
  rule: z.email().max(254),
};
export const password: Field = {
  key: "password",
  label: "Password",
  type: "password",
  rule: z
    .string()
    .min(10)
    .refine(
      (v) => new TextEncoder().encode(v).length <= 72,
      "Use at most 72 bytes",
    ),
};
export const select = (
  key: string,
  label: string,
  options: string[][],
  initial = "",
): Field => ({
  key,
  label,
  options,
  initial,
  rule: z.string().min(1, "Select an option"),
});
export const num = (
  key: string,
  label: string,
  min: number,
  max: number,
  initial = "",
): Field => ({
  key,
  label,
  initial,
  type: "number",
  rule: z
    .string()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((n) => +n >= min && +n <= max, "Use " + min + " to " + max),
});
export const date = (key: string, label: string, time = true): Field => ({
  key,
  label,
  type: time ? "datetime-local" : "date",
  rule: z.string().min(1, "Choose a date"),
});
export function Form({
  fields,
  label,
  submit,
  check,
  children,
}: {
  fields: Field[];
  label: string;
  submit: (v: Values) => Promise<void>;
  check?: (v: Values) => string;
  children?: ReactNode;
}) {
  const id = useId(),
    shape: Record<string, z.ZodType<string, string>> = {};
  for (const f of fields)
    shape[f.key] = f.rule || z.string().trim().min(2).max(120);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<Values>({
    resolver: zodResolver(z.object(shape)),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.key, f.initial || ""]),
    ),
  });
  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (v) => {
        try {
          const issue = check?.(v);
          if (issue) throw Error(issue);
          await submit(v);
        } catch (e) {
          const message = e instanceof Error ? e.message : "Unable to save";
          setError("root", { message });
          toast.error(message);
        }
      })}
    >
      {children}
      {fields.map((f) => (
        <label key={f.key}>
          {f.label}
          {f.options ? (
            <select {...register(f.key)}>
              <option value="">Select…</option>
              {f.options.map(([v, s]) => (
                <option key={v} value={v}>
                  {s}
                </option>
              ))}
            </select>
          ) : (
            <input
              {...register(f.key)}
              type={f.type || "text"}
              aria-invalid={!!errors[f.key]}
              aria-describedby={id + f.key}
              autoComplete={
                f.type === "password"
                  ? label === "Sign in"
                    ? "current-password"
                    : "new-password"
                  : f.type === "email"
                    ? "email"
                    : "off"
              }
            />
          )}
          <span className="invalid" id={id + f.key}>
            {errors[f.key]?.message}
          </span>
        </label>
      ))}
      <div role="alert" className="invalid">
        {errors.root?.message}
      </div>
      <button className="btn" disabled={isSubmitting}>
        {isSubmitting ? "Please wait…" : label}
      </button>
    </form>
  );
}
type ActionProps = {
  label: string;
  path: string;
  method?: string;
  fields?: Field[];
  map?: (v: Values) => unknown;
  hint?: string;
  after?: (v: Record<string, string>) => void;
  check?: (v: Values) => string;
};
export function Action({
  label,
  path,
  fields = [],
  method = "POST",
  map,
  hint,
  after,
  check,
}: ActionProps) {
  const [open, set] = useState(false),
    cache = useQueryClient();
  return (
    <Dialog.Root open={open} onOpenChange={set}>
      <Dialog.Trigger className="outlinebtn">{label}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.Description>
            {hint || "Review the details before confirming."}
          </Dialog.Description>
          <Dialog.Close className="close" aria-label="Close">
            <X />
          </Dialog.Close>
          <Form
            fields={fields}
            label="Confirm"
            check={check}
            submit={async (v) => {
              const result = await api<Record<string, string>>(
                path,
                method,
                map ? map(v) : v,
              );
              after?.(result);
              set(false);
              toast.success("Changes saved");
              await cache.invalidateQueries();
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
