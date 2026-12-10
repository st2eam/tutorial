"use client";
// beui.dev/components/motion/switch

import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { SPRING_SWITCH } from "../../lib/ease";
import { useSound } from "../../lib/sound";
import { toggleOffSound, toggleOnSound } from "../../lib/sounds/toggle";
import { cn } from "../../lib/utils";

export interface SwitchProps {
  /** Whether the switch is on. */
  checked: boolean;
  /** Called with the new state when the switch is toggled. */
  onCheckedChange: (checked: boolean) => void;
  /** Dims the switch and stops it from toggling. */
  disabled?: boolean;
  /** Visible text beside the switch, also its accessible name. */
  label?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Play a rising blip on, a falling one off. Off by default; a `SoundProvider` can mute it app-wide. */
  sound?: boolean;
  /** Classes merged onto the root element. */
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  label,
  ariaLabel,
  sound = false,
  className,
}: SwitchProps) {
  const id = useId();
  const reduceMotion = useReducedMotion();
  const playOn = useSound(toggleOnSound, { enabled: sound });
  const playOff = useSound(toggleOffSound, { enabled: sound });
  return (
    <span data-slot="switch" className={cn("inline-flex items-center gap-3", className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        // The switch follows the native checkbox Space-key interaction.
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        onClick={() => {
          if (checked) playOff();
          else playOn();
          onCheckedChange(!checked);
        }}
        data-slot="switch-control"
        data-state={checked ? "checked" : "unchecked"}
        className={cn(
          "inline-flex h-7 w-12 shrink-0 cursor-pointer items-center px-1 rounded-full outline-none",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:cursor-not-allowed disabled:opacity-60",
          checked ? "bg-primary" : "bg-muted-foreground",
        )}
      >
        <motion.span data-slot="switch-thumb" aria-hidden="true" initial={false}
          animate={{ x: checked ? 20 : 0 }} transition={reduceMotion ? { duration: 0 } : SPRING_SWITCH}
          className="pointer-events-none block h-5 w-5 rounded-full bg-background shadow-md" />
      </button>
      {label && (
        <label htmlFor={id} data-slot="switch-label" className={cn("text-sm text-foreground", !disabled && "cursor-pointer")}>
          {label}
        </label>
      )}
    </span>
  );
}
