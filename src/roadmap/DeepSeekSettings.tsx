import { useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { API_KEY_LIMIT, DeepSeekKeySchema } from './credentials'

export function DeepSeekSettings({ hasKey, onKey }: { hasKey: boolean; onKey: (key?: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.current) return
    const key = DeepSeekKeySchema.safeParse(input.current.value)
    if (!key.success) {
      setError('请输入不含空格的 DeepSeek API 密钥。')
      input.current.focus()
      return
    }
    onKey(key.data)
    input.current.value = ''
    setError('')
  }

  return <section className="deepseek-settings" aria-labelledby="deepseek-heading">
    <div className="deepseek-heading-row">
      <h2 id="deepseek-heading">DeepSeek</h2>
      <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">获取密钥 <ArrowUpRight size={15} aria-hidden="true" /></a>
    </div>
    <p id="deepseek-key-help">浏览器直连 DeepSeek，搜索和生成会计费。密钥仅保留在当前页面，刷新后需重新输入。请只在信任的站点填写；有权限的浏览器扩展或页面脚本可能访问密钥。</p>
    <form method="post" autoComplete="off" onSubmit={submit}>
      <label htmlFor="deepseek-api-key">API 密钥</label>
      <div className="deepseek-key-controls">
        <input ref={input} id="deepseek-api-key" type="password" autoComplete="new-password" autoCapitalize="none" spellCheck={false} required maxLength={API_KEY_LIMIT} aria-describedby="deepseek-key-help" />
        <button className="button button--primary" type="submit">使用密钥</button>
        {hasKey && <button className="button button--plain" type="button" onClick={() => { onKey(); setError(''); input.current?.focus() }}>清除密钥</button>}
      </div>
    </form>
    <p className="deepseek-status" role="status">{error || (hasKey ? '已设置密钥，下次生成时使用。' : '尚未配置密钥。')}</p>
  </section>
}
