"use client";
// beui.dev/components/motion/input

import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { EASE_OUT } from "../../lib/ease";
import { cn } from "../../lib/utils";

export type InputClassNames = {
  /** Classes for the outer wrapper. */
  root?: string;
  /** Classes for the label above the field. */
  label?: string;
  /** Classes for the bordered box around the input and icons. */
  field?: string;
  /** Classes for the input element. */
  input?: string;
  /** Classes for the wrapper of the icon before the text. */
  leftIcon?: string;
  /** Classes for the wrapper of the icon after the text. */
  rightIcon?: string;
  /** Classes for the check mark shown while `success` is set. */
  successIcon?: string;
  /** Classes for the error message under the field. */
  errorMessage?: string;
};

type FieldOptions = {
  id?: string;
  disabled?: boolean;
  /** Text shown above the field and tied to it as its label. */
  label?: string;
  /** The field text, for controlled use. */
  value?: string;
  /** The initial field text when uncontrolled. */
  defaultValue?: string;
  /** Called with the new text on every edit. */
  onChange?: (value: string) => void;
  /** Truthy error triggers a shake, red border and (if a string) a message. */
  error?: string | boolean;
  /** Reserve one message line so validation does not shift nearby content. */
  reserveErrorLine?: boolean;
  /** Shows a green check in place of `rightIcon`. */
  success?: boolean;
  /** Icon inside the field, before the text. */
  leftIcon?: ReactNode;
  /** Icon inside the field, after the text. Hidden while `success` is set. */
  rightIcon?: ReactNode;
  /** Classes merged onto the root element. */
  className?: string;
  /** Classes for the root, label, field, input, icons and error message. */
  classNames?: InputClassNames;
};

export type InputProps = FieldOptions & Omit<InputHTMLAttributes<HTMLInputElement>, keyof FieldOptions>;
export type TextareaProps = FieldOptions & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, keyof FieldOptions>;

type ControlProps = {
  id: string;
  value: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  className: string;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
};

function splitFieldProps<T extends FieldOptions>({
  id, disabled, label, value, defaultValue, onChange, error, reserveErrorLine,
  success, leftIcon, rightIcon, className, classNames, ...nativeProps
}: T) {
  return {
    field: { id, disabled, label, value, defaultValue, onChange, error, reserveErrorLine, success, leftIcon, rightIcon, className, classNames },
    nativeProps,
  };
}

function InputField({
  label, value: valueProp, defaultValue, onChange, error, reserveErrorLine = false,
  success, leftIcon, rightIcon, className, classNames, disabled, id: idProp, multiline,
  children,
}: FieldOptions & {
  multiline?: boolean;
  children: (props: ControlProps, setFocused: (focused: boolean) => void) => ReactNode;
}) {
  const reactId = useId();
  const id = idProp ?? reactId;
  const reduce = useReducedMotion();

  const controlled = valueProp !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const value = controlled ? (valueProp ?? "") : internal;

  const [focused, setFocused] = useState(false);

  const fieldRef = useRef<HTMLDivElement>(null);

  const hasError = Boolean(error);
  const errorMessage = typeof error === "string" ? error : null;

  // Right edge shows the success check, otherwise the caller's right icon.
  const rightSlot = success ? null : rightIcon;

  // Shake the field when an error appears.
  useEffect(() => {
    if (!fieldRef.current || reduce || !hasError) return;
    animate(
      fieldRef.current,
      { x: [0, -6, 6, -4, 4, -2, 0] },
      { duration: 0.45 },
    );
  }, [hasError, reduce]);

  const handleChange = (next: string) => {
    if (!controlled) setInternal(next);
    onChange?.(next);
  };

  return (
    <div
      className={cn("flex flex-col gap-1.5", className, classNames?.root)}
    >
      {label ? (
        <label
          htmlFor={id}
          className={cn(
            "px-1 text-sm font-medium text-foreground",
            classNames?.label,
          )}
        >
          {label}
        </label>
      ) : null}

      <div
        ref={fieldRef}
        data-state={
          hasError
            ? "error"
            : success
              ? "success"
              : focused
                ? "focused"
                : "idle"
        }
        className={cn(
          "relative border border-border transition-colors duration-200",
          multiline ? "rounded-xl" : "h-11 overflow-hidden rounded-full",
          focused && !hasError && "border-foreground/40 ring-2 ring-ring/40",
          hasError && "border-destructive ring-2 ring-destructive/25",
          disabled && "opacity-60",
          classNames?.field,
        )}
      >
        {leftIcon ? (
          <span
            className={cn(
              "pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center text-muted-foreground [&_svg]:h-4 [&_svg]:w-4",
              classNames?.leftIcon,
            )}
          >
            {leftIcon}
          </span>
        ) : null}

        {children({
          id,
          value,
          disabled,
          "aria-invalid": hasError || undefined,
          "aria-describedby": errorMessage ? `${id}-error` : undefined,
          onChange: (event) => handleChange(event.target.value),
          className: cn(
            "peer w-full bg-transparent text-base leading-6 text-foreground caret-foreground outline-none",
            multiline ? "block resize-y py-2" : "h-full",
            "placeholder:text-muted-foreground/60",
            leftIcon ? "pl-10" : "pl-3.5",
            rightSlot || success ? "pr-10" : "pr-3.5",
            disabled && "cursor-not-allowed",
            classNames?.input,
          ),
        }, setFocused)}

        {success ? (
          <motion.svg
            viewBox="0 0 24 24"
            fill="none"
            className={cn(
              "absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-(--color-success)",
              classNames?.successIcon,
            )}
          >
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            />
          </motion.svg>
        ) : rightSlot ? (
          <span
            className={cn(
              "absolute right-0 top-0 flex h-full items-center text-muted-foreground [&_button]:grid [&_button]:size-11 [&_button]:place-items-center [&_svg]:h-4 [&_svg]:w-4",
              classNames?.rightIcon,
            )}
          >
            {rightSlot}
          </span>
        ) : null}
      </div>

      <div className={reserveErrorLine ? "min-h-4" : "contents"}>
        <AnimatePresence initial={false}>
          {errorMessage ? (
            <motion.p
              id={`${id}-error`}
              role="alert"
              initial={
                reduce
                  ? { opacity: 0 }
                  : { opacity: 0, y: -4, filter: "blur(4px)" }
              }
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={
                reduce
                  ? { opacity: 0 }
                  : { opacity: 0, y: -4, filter: "blur(4px)" }
              }
              transition={{ duration: 0.2 }}
              className={cn(
                "px-1 text-xs text-destructive",
                classNames?.errorMessage,
              )}
            >
              {errorMessage}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(props, ref) {
  const { field, nativeProps: { onFocus, onBlur, ...nativeProps } } = splitFieldProps(props);
  return <InputField {...field}>{(controlProps, setFocused) => (
    <input {...controlProps} {...nativeProps} ref={ref}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
    />
  )}</InputField>;
});

// Local multiline adaptation of the same beUI field, retaining native textarea behavior.
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(props, ref) {
  const { field, nativeProps: { onFocus, onBlur, ...nativeProps } } = splitFieldProps(props);
  return <InputField {...field} multiline>{(controlProps, setFocused) => (
    <textarea {...controlProps} {...nativeProps} ref={ref}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
    />
  )}</InputField>;
});
