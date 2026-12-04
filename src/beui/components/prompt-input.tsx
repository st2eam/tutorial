// Adapted from beUI Prompt Input (https://beui.dev/r/prompt-input.json), MIT.
// Keep the measured textarea and composer; callers provide their own form actions.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEventHandler, type ReactNode, type RefObject, type TextareaHTMLAttributes } from 'react'

const LINE_HEIGHT = 24

type PromptFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children' | 'className' | 'defaultValue' | 'onChange' | 'onSubmit' | 'rows' | 'value'> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  inputRef?: RefObject<HTMLTextAreaElement>
  className?: string
  minRows?: number
  maxRows?: number
}

type PromptInputProps = Omit<PromptFieldProps, 'className'> & {
  children: ReactNode
  onSubmit: FormEventHandler<HTMLFormElement>
  className?: string
}

export function PromptField({ value, defaultValue = '', onValueChange, inputRef, className, minRows = 3, maxRows = 8, ...textareaProps }: PromptFieldProps) {
  const localRef = useRef<HTMLTextAreaElement>(null)
  const ref = inputRef ?? localRef
  const measurementRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(defaultValue)
  const text = value ?? draft
  const resizeTextarea = useCallback(() => {
    const textarea = ref.current
    const measurement = measurementRef.current
    if (!textarea || !measurement) return
    const height = `${Math.min(Math.max(measurement.scrollHeight, minRows * LINE_HEIGHT), maxRows * LINE_HEIGHT)}px`
    if (textarea.style.height !== height) textarea.style.height = height
  }, [ref, minRows, maxRows])

  useLayoutEffect(() => { resizeTextarea() }, [resizeTextarea, text])
  useEffect(() => {
    const measurement = measurementRef.current
    if (!measurement || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(resizeTextarea)
    observer.observe(measurement)
    return () => observer.disconnect()
  }, [resizeTextarea])

  return <div className={className}>
    <div className="relative">
      <div ref={measurementRef} className="prompt-input__measure" aria-hidden="true">{`${text}​`}</div>
      <textarea {...textareaProps} ref={ref} value={text} rows={minRows} className="prompt-input__textarea" onChange={(event) => {
        const nextValue = event.target.value
        if (value === undefined) setDraft(nextValue)
        onValueChange?.(nextValue)
      }} />
    </div>
  </div>
}

export function PromptInput({ children, onSubmit, className, ...fieldProps }: PromptInputProps) {
  return <form className={className} onSubmit={onSubmit}>
    <PromptField {...fieldProps} />
    {children}
  </form>
}
