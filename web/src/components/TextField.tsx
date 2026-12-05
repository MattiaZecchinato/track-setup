import { useId, type InputHTMLAttributes, type ReactNode } from "react";

type TextFieldProps = { label: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;

export default function TextField({ label, hint, ...input }: TextFieldProps) {
  const hintId = useId();
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-mist">{label}</span>
      <input {...input} aria-describedby={hint ? hintId : undefined} className="field w-full text-base" />
      {hint && (
        <span id={hintId} className="text-mist">
          {hint}
        </span>
      )}
    </label>
  );
}
