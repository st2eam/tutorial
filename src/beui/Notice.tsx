import type { ReactNode } from 'react'
import { Alert, AlertContent, AlertIcon, type AlertVariant } from './components/motion/alert'

export function Notice({ children, tone = 'info', className, role }: {
  children: ReactNode; tone?: AlertVariant; className?: string; role?: 'status' | 'alert' | 'group';
}) {
  return <Alert variant={tone} role={role} className={['beui-notice', className].filter(Boolean).join(' ')}>
    <AlertIcon />
    <AlertContent>{children}</AlertContent>
  </Alert>
}
