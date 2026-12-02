import { forwardRef } from 'react'
import { Button as BeButton, ButtonLink as BeButtonLink, type ButtonProps, type ButtonLinkProps } from './components/motion/button/base'

/** Keeps the application's existing button variants while using beUI's button. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant, ...props }, ref) {
  const style = variant ?? (className?.includes('button--primary') ? 'primary'
    : className?.includes('button--secondary') || className?.includes('button--plain') ? 'secondary' : 'ghost')
  const contentHeight = !className?.split(/\s+/).includes('button') && !props.size
  const classes = [contentHeight && 'h-auto', `beui-control--${style}`, className].filter(Boolean).join(' ')
  return <BeButton ref={ref} variant={style} className={classes} {...props} />
})

export const ButtonLink = forwardRef<HTMLAnchorElement, ButtonLinkProps>(function ButtonLink({ className, variant, ...props }, ref) {
  const style = variant ?? (className?.includes('button--primary') ? 'primary'
    : className?.includes('button--secondary') || className?.includes('button--plain') ? 'secondary' : 'ghost')
  return <BeButtonLink ref={ref} variant={style} className={[`beui-control--${style}`, className].filter(Boolean).join(' ')} {...props} />
})
