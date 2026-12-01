import { z } from 'zod'

export const CREDENTIALS_PATH = '/api/roadmaps/credentials'
export const API_KEY_LIMIT = 256
export const DeepSeekKeySchema = z.string().trim().min(1).max(API_KEY_LIMIT).regex(/^[\x21-\x7e]+$/)
export const CredentialRequestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('status') }),
  z.strictObject({ action: z.literal('set'), key: DeepSeekKeySchema }),
  z.strictObject({ action: z.literal('clear') }),
])
export const CredentialStatusSchema = z.strictObject({ source: z.enum(['none', 'session', 'environment']) })
export type CredentialRequest = z.infer<typeof CredentialRequestSchema>
export type CredentialStatus = z.infer<typeof CredentialStatusSchema>
