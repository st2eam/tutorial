import { z } from 'zod'

export const API_KEY_LIMIT = 256
export const DeepSeekKeySchema = z.string().trim().min(1).max(API_KEY_LIMIT).regex(/^[\x21-\x7e]+$/)
