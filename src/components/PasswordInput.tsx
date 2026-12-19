"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import styles from "./AuthForm.module.css";

/** Password field with a show/hide toggle, sized for thumbs and friendly to password managers. */
export function PasswordInput({
  label,
  name,
  autoComplete,
  minLength,
  hint,
  aside,
  value,
  onChange,
}: {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  hint?: string;
  aside?: ReactNode;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.passwordWrap}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={minLength}
          maxLength={128}
          required
          aria-describedby={hintId}
          // Safari uses this when it suggests a strong password.
          {...(autoComplete === "new-password" && minLength ? { passwordrules: `minlength: ${minLength};` } : {})}
          {...(onChange ? { value: value ?? "", onChange: (event) => onChange(event.target.value) } : {})}
        />
        <button
          className={styles.reveal}
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
        </button>
      </div>
      {hint && <small id={hintId}>{hint}</small>}
      {/* After the field so Tab goes email, password, then this link. */}
      {aside && <div className={styles.fieldAside}>{aside}</div>}
    </div>
  );
}
