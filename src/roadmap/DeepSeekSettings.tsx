import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Dialog } from '../beui/Dialog'
import { Notice } from '../beui/Notice'
import { Card } from '../beui/components/motion/card'
import { Input } from '../beui/components/motion/input'
import { API_KEY_LIMIT, DeepSeekKeySchema } from './credentials'

export function DeepSeekSettings({ hasKey, onKey, setup, onSaved }: {
  hasKey: boolean
  onKey: (key?: string) => boolean
  setup: boolean
  onSaved: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const pendingFocus = useRef<'input' | 'change' | 'remove'>()
  const [editingKey, setEditingKey] = useState(setup)
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [invalidKey, setInvalidKey] = useState(false)
  const [keyValue, setKeyValue] = useState('')
  const editing = editingKey || !hasKey

  useEffect(() => {
    const target = pendingFocus.current
    const control = target === 'input' ? input.current : target === 'change' ? changeButton.current : target === 'remove' ? removeButton.current : null
    if (control) {
      pendingFocus.current = undefined
      control.focus()
    }
  }, [editing, confirmRemoval])

  function resetForm() {
    setKeyValue('')
    setError('')
    setInvalidKey(false)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const key = DeepSeekKeySchema.safeParse(keyValue)
    if (!key.success) {
      setError('请输入有效格式的 API 密钥，密钥中间不能有空格。')
      setInvalidKey(true)
      input.current?.focus()
      return
    }
    if (!onKey(key.data)) {
      setError('无法保存密钥。请允许此网站存储数据后重试。')
      return
    }
    resetForm()
    setMessage(hasKey ? '已更新密钥，下次生成时使用。' : '已保存密钥，可以生成路线。')
    setEditingKey(false)
    pendingFocus.current = 'change'
    onSaved()
  }

  function cancelEdit() {
    resetForm()
    setEditingKey(false)
    pendingFocus.current = 'change'
  }

  function closeRemoval() {
    setConfirmRemoval(false)
    pendingFocus.current = 'remove'
  }

  function clearKey() {
    if (!onKey()) {
      setError('无法移除此浏览器中的密钥。请检查网站存储权限。')
      closeRemoval()
      return
    }
    resetForm()
    setConfirmRemoval(false)
    setMessage('已从此浏览器移除密钥。')
    pendingFocus.current = 'input'
  }

  return <Card className="settings-panel deepseek-settings" role="region" aria-labelledby="deepseek-heading">
    <div className="settings-panel-heading">
      <h2 id="deepseek-heading">DeepSeek API 密钥</h2>
      {hasKey && <span className="settings-configured"><Check size={15} aria-hidden="true" /> 已配置</span>}
    </div>
    {editing ? <form method="post" autoComplete="off" noValidate onSubmit={submit}>
      <div className="deepseek-field-heading">
        <label htmlFor="deepseek-api-key">{hasKey ? '新密钥' : 'API 密钥'}</label>
        <ButtonLink className="route-back" href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">获取密钥 <ArrowUpRight size={15} aria-hidden="true" /></ButtonLink>
      </div>
      <Input ref={input} id="deepseek-api-key" name="apiKey" type="password" autoFocus={setup} autoComplete="new-password" autoCapitalize="none" spellCheck={false} required maxLength={API_KEY_LIMIT} aria-describedby={error ? 'deepseek-help deepseek-error' : 'deepseek-help'} error={invalidKey} value={keyValue} onChange={(value) => { setKeyValue(value); setError(''); setInvalidKey(false) }} classNames={{ field: 'beui-text-input' }} />
      <p id="deepseek-help" className="settings-description">密钥保存在当前浏览器，有权限的浏览器扩展可能读取。搜索和生成由 DeepSeek 计费。</p>
      {error && <div id="deepseek-error"><Notice role="alert" tone="destructive">{error}</Notice></div>}
      <div className="settings-actions">
        <Button className="button button--primary" type="submit" disabled={!keyValue.trim()}>{setup ? '保存并返回' : '保存密钥'}</Button>
        {hasKey && <Button className="button button--plain" type="button" onClick={cancelEdit}>取消编辑</Button>}
      </div>
    </form> : <>
      <p className="settings-description">下次生成路线时使用此浏览器保存的密钥。</p>
      <div className="settings-actions">
        <Button ref={changeButton} className="button button--plain" type="button" onClick={() => { setMessage(''); setError(''); setEditingKey(true); pendingFocus.current = 'input' }}>更换密钥</Button>
        <Button ref={removeButton} className="button settings-danger" type="button" onClick={() => { setMessage(''); setError(''); setConfirmRemoval(true) }}>移除密钥</Button>
      </div>
      {error && <Notice role="alert" tone="destructive">{error}</Notice>}
    </>}
    {message && <Notice tone="success" role="status">{message}</Notice>}
    {confirmRemoval && <Dialog labelledBy="remove-key-heading" describedBy="remove-key-description" onDismiss={closeRemoval}>
      <h2 id="remove-key-heading">移除此浏览器中的密钥？</h2>
      <p id="remove-key-description">下次生成路线前需要重新配置。</p>
      <div className="settings-actions">
        <Button className="button button--plain" type="button" onClick={closeRemoval}>取消</Button>
        <Button className="button settings-confirm-danger" type="button" onClick={clearKey}>移除密钥</Button>
      </div>
    </Dialog>}
  </Card>
}
