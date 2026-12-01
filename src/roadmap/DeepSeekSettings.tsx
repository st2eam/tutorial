import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import {
  API_KEY_LIMIT, CREDENTIALS_PATH, CredentialStatusSchema, DeepSeekKeySchema, type CredentialRequest, type CredentialStatus,
} from './credentials'

async function updateCredentials(input: CredentialRequest, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(8_000)
  const response = await fetch(CREDENTIALS_PATH, {
    method: 'POST',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) throw new Error('Local credential request failed')
  return CredentialStatusSchema.parse(await response.json())
}

const statusText: Record<CredentialStatus['source'], string> = {
  none: '尚未配置密钥。',
  session: '已保存密钥，下次生成时使用。',
  environment: '当前使用服务端环境变量中的密钥。',
}

export function DeepSeekSettings({ online }: { online: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<CredentialStatus['source']>()
  const [loading, setLoading] = useState(online)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    void updateCredentials({ action: 'status' }, controller.signal).then(({ source }) => {
      if (!controller.signal.aborted) setStatus(source)
    }).catch(() => {
      if (!controller.signal.aborted) setError('无法读取密钥状态，请检查本机生成服务。')
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [online])

  async function apply(action: Exclude<CredentialRequest, { action: 'status' }>) {
    setPending(true)
    setError('')
    try {
      setStatus((await updateCredentials(action)).source)
    } catch {
      setError('未能更新密钥，请检查本机生成服务后再试。')
    } finally {
      setPending(false)
    }
  }

  const disabled = !online || loading || pending
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || !input.current) return
    const key = DeepSeekKeySchema.safeParse(input.current.value)
    if (!key.success) {
      setError('请输入不含空格的 DeepSeek API 密钥。')
      input.current.focus()
      return
    }
    input.current.value = ''
    void apply({ action: 'set', key: key.data })
  }

  const message = !online ? '离线时无法更新密钥。' : loading ? '正在读取密钥状态…' : pending ? '正在更新密钥…' : error || (status ? statusText[status] : '')
  return <section className="deepseek-settings" aria-labelledby="deepseek-heading">
    <div className="deepseek-heading-row">
      <h2 id="deepseek-heading">DeepSeek</h2>
      <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">获取密钥 <ArrowUpRight size={15} aria-hidden="true" /></a>
    </div>
    <p id="deepseek-key-help">在这里保存的密钥只保留在本机服务内存，服务重启后需重新输入。</p>
    <form method="post" autoComplete="off" onSubmit={submit}>
      <label htmlFor="deepseek-api-key">API 密钥</label>
      <div className="deepseek-key-controls">
        <input ref={input} id="deepseek-api-key" type="password" autoComplete="new-password" autoCapitalize="none" spellCheck={false} required maxLength={API_KEY_LIMIT} disabled={disabled} aria-describedby="deepseek-key-help" />
        <button className="button button--primary" type="submit" disabled={disabled}>保存密钥</button>
        {status === 'session' && <button className="button button--plain" type="button" disabled={disabled} onClick={() => { if (!disabled) void apply({ action: 'clear' }) }}>清除密钥</button>}
      </div>
    </form>
    <p className="deepseek-status" role="status">{message}</p>
  </section>
}
