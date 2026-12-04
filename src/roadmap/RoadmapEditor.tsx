import { useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronRight, Sparkles } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Dialog } from '../beui/Dialog'
import { Notice } from '../beui/Notice'
import { Input } from '../beui/components/motion/input'
import { PromptField } from '../beui/components/prompt-input'
import { downloadRoadmap } from './backup'
import {
  applyRoadmapEdits, editSectionKey, emptyEditDraft, removeDraftFields, roadmapEditModel, RoadmapEditIssue,
  setDraftField, validateDraft, type EditField,
} from './roadmapEditDraft'
import { savedRoadmapLinks } from './roadmapNavigation'
import { RoadmapRevision, type EditRoadmap, type ReviseModule } from './RoadmapRevision'
import type { Roadmap, SavedRoadmap } from './schema'
import { useRoadmapDraft, type RoadmapDraftStore } from './useRoadmapEditDraft'

type EditSessionProps = { entry: SavedRoadmap; store: RoadmapDraftStore; onEdit: EditRoadmap; provisional: boolean }

function useRoadmapEditSession({ entry, store, onEdit, provisional }: EditSessionProps) {
  const { draft, status } = useRoadmapDraft(store, entry.id)
  const model = useMemo(() => roadmapEditModel(entry.roadmap), [entry.roadmap])
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)

  function update(field: EditField, raw: string) {
    if (saving.current) return
    store.update(entry.id, (current) => {
      const next = setDraftField(current, model, field, raw)
      return provisional && !next.provisional ? { ...next, provisional: entry } : next
    })
  }

  async function save(keys: readonly string[]): Promise<RoadmapEditIssue | string | undefined> {
    if (saving.current) return '正在保存，请稍候。'
    const current = store.get(entry.id).draft
    try { validateDraft(model, current, keys) } catch (cause) {
      if (cause instanceof RoadmapEditIssue) return cause
      throw cause
    }
    saving.current = true
    setBusy(true)
    let issue: RoadmapEditIssue | undefined
    try {
      const saved = await onEdit((roadmap) => {
        try { return applyRoadmapEdits(roadmap, current, keys) } catch (cause) {
          if (cause instanceof RoadmapEditIssue) issue = cause
          throw cause
        }
      })
      if (!saved) return issue ?? '未能保存路线。你的输入仍在，可以重试。'
      store.update(entry.id, (latest) => ({
        ...removeDraftFields(latest, keys.filter((key) => latest.changes[key] === current.changes[key])), provisional: undefined,
      }))
      return undefined
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return { draft, status, model, busy, update, save }
}

type EditSession = ReturnType<typeof useRoadmapEditSession>

function FieldInput({ field, session, error, onChange }: {
  field: EditField; session: EditSession; error?: string; onChange: (value: string) => void;
}) {
  const id = useId()
  const value = session.draft.changes[field.key]?.raw ?? field.value
  const common = { id, 'data-edit-field': field.key, value, maxLength: field.limit, required: !field.optional }
  if (!field.multiline) return <Input {...common} label={field.label} error={error} onChange={onChange} classNames={{ field: 'beui-text-input' }} />
  return <div className="roadmap-editor-field">
    <label htmlFor={id}>{field.label}</label>
    <PromptField {...common} className="beui-field" minRows={2} onValueChange={onChange}
      aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
    {error && <p className="roadmap-field-error" id={`${id}-error`}>{error}</p>}
  </div>
}

function draftStatus(status: EditSession['status'], dirty: boolean) {
  if (!dirty) return '没有未保存的修改'
  if (status === 'collision') return '另一个标签页更新了草稿。当前输入仅保留在此页面。'
  if (status === 'unavailable') return '草稿未能保留。刷新或关闭前请先保存。'
  return '有未保存的修改 · 草稿已保留在此浏览器'
}

function SaveIssue({ issue, onDiscard }: { issue: string | RoadmapEditIssue; onDiscard?: () => void }) {
  return <Notice className="roadmap-editor-error" tone="destructive" role="alert">
    {typeof issue === 'string' ? issue : issue.message}
    {onDiscard && <> 可先复制这项草稿，再放弃它并刷新查看最新路线。 <Button className="button button--plain" type="button" onClick={onDiscard}>放弃这项草稿</Button></>}
  </Notice>
}

export function RoadmapEditorPage({ entry, store, onEdit, initialLevel, provisional, hasKey, online, onRevise }: EditSessionProps & {
  initialLevel?: string; hasKey: boolean; online: boolean; onRevise: ReviseModule;
}) {
  const session = useRoadmapEditSession({ entry, store, onEdit, provisional })
  const { draft, status, model, busy } = session
  const [selected, setSelected] = useState(() => model.sections.has(`level/${initialLevel}`) ? `level/${initialLevel}` : 'route')
  const [showForm, setShowForm] = useState(() => model.sections.has(`level/${initialLevel}`))
  const [issue, setIssue] = useState<string | RoadmapEditIssue>()
  const [savedHere, setSavedHere] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [revising, setRevising] = useState<{ levelId?: string }>()
  const heading = useRef<HTMLHeadingElement>(null)
  const layout = useRef<HTMLDivElement>(null)
  const focusTarget = useRef<string>()
  const links = savedRoadmapLinks(entry.id)
  const returnHref = initialLevel && model.sections.has(`level/${initialLevel}`) ? links.level(initialLevel) : links.overview
  const section = model.sections.get(selected) ?? model.sections.get('route')!
  const levels = entry.roadmap.stages.flatMap(({ levels }) => levels)
  const level = levels.find(({ id }) => selected === `level/${id}`)
  const canRevise = levels.some(({ modules }) => modules.length > 0)
  const keys = Object.keys(draft.changes)
  const dirty = new Set(keys.map(editSectionKey))
  const issueField = issue instanceof RoadmapEditIssue ? issue.field : undefined
  const orphanedIssue = issueField && !model.fields.has(issueField)
  const invalid = (field: EditField) => issueField === field.key && issue instanceof RoadmapEditIssue ? issue.message : undefined

  useLayoutEffect(() => {
    const target = focusTarget.current
    if (!target) return
    focusTarget.current = undefined
    const element = target === 'heading' ? heading.current
      : layout.current?.querySelector<HTMLElement>(`[data-edit-${target === 'list' ? 'choice' : 'field'}="${target === 'list' ? selected : target}"]`)
    const disclosure = element?.closest('details')
    if (disclosure) disclosure.open = true
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  })

  function select(key: string) {
    if (key === selected && showForm) {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      return
    }
    focusTarget.current = 'heading'
    setSelected(key)
    setShowForm(true)
  }

  function choice(key: string, label: string, number?: number) {
    const active = selected === key
    return <Button data-edit-choice={key} className="roadmap-edit-choice" type="button" aria-current={active ? 'true' : undefined} disabled={busy} onClick={() => select(key)}>
      {number !== undefined && <span className="roadmap-edit-number">{number}</span>}
      <span>{label}</span>
      {dirty.has(key) && <span className="roadmap-edit-dirty">未保存</span>}
      <ChevronRight size={16} aria-hidden="true" />
    </Button>
  }

  function renderField(field: EditField) {
    return <FieldInput key={field.key} field={field} session={session} error={invalid(field)} onChange={(value) => {
      session.update(field, value)
      if (issueField === field.key && issue instanceof RoadmapEditIssue && !issue.conflict) setIssue(undefined)
      setSavedHere(false)
    }} />
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!keys.length && !provisional || busy) return
    setIssue(undefined)
    setDiscarding(false)
    const error = await session.save(keys)
    if (error instanceof RoadmapEditIssue && model.fields.has(error.field)) {
      focusTarget.current = error.field
      setSelected(editSectionKey(error.field))
      setShowForm(true)
    }
    setIssue(error)
    setSavedHere(!error)
  }

  function discard(keys: readonly string[]) {
    store.update(entry.id, (current) => removeDraftFields(current, keys))
    setIssue(undefined)
    setDiscarding(false)
  }

  let levelNumber = 0
  return <section className="roadmap-edit-page">
    <header className="roadmap-edit-header">
      <div className="roadmap-top-bar">
        <ButtonLink className="route-back" href={returnHref}><ArrowLeft size={16} aria-hidden="true" /> {initialLevel && returnHref !== links.overview ? '返回等级' : '返回路线总览'}</ButtonLink>
        {canRevise && <Button className="button button--plain" type="button" disabled={busy} onClick={() => setRevising({ levelId: level?.modules.length ? level.id : undefined })}>
          <Sparkles size={16} aria-hidden="true" /> AI 修正模块
        </Button>}
      </div>
      <h1 className="roadmap-heading" id="page-heading">编辑路线</h1>
      <p>{draft.changes['route/title']?.raw.trim() || entry.roadmap.title}</p>
    </header>
    <form noValidate onSubmit={(event) => void save(event)}>
      <div className="roadmap-edit-layout" ref={layout} data-show-form={showForm}>
        <aside className="roadmap-edit-index" aria-label="路线目录">
          <h2>路线目录</h2>
          {choice('route', '路线信息')}
          {entry.roadmap.stages.map(({ id, title, levels }) => <div className="roadmap-edit-stage" key={id}>
            {choice(`stage/${id}`, draft.changes[`stage/${id}/title`]?.raw.trim() || title)}
            <ul>{levels.map(({ id, title }) => <li key={id}>{choice(`level/${id}`, draft.changes[`level/${id}/title`]?.raw.trim() || title, levelNumber++)}</li>)}</ul>
          </div>)}
        </aside>
        <section className="roadmap-edit-panel" aria-labelledby="roadmap-edit-section-heading">
          <Button className="route-back roadmap-edit-index-back" type="button" onClick={() => {
            focusTarget.current = 'list'
            setShowForm(false)
          }}><ArrowLeft size={16} aria-hidden="true" /> 返回目录</Button>
          <h2 tabIndex={-1} ref={heading} id="roadmap-edit-section-heading">{level ? `${section.label} · ${section.title}` : section.key === 'route' ? section.label : `阶段 · ${section.title}`}</h2>
          <fieldset className="roadmap-editor-fields" disabled={busy} aria-labelledby="roadmap-edit-section-heading">
            {section.fields.filter((field) => !field.key.includes('/module/')).map(renderField)}
            {level?.modules.map((module, index) => <details className="roadmap-edit-module" key={`${level.id}/${module.id}`}>
              <summary>模块 {index + 1} · {draft.changes[`${section.key}/module/${module.id}/title`]?.raw.trim() || module.title}</summary>
              <div className="roadmap-editor-fields">{section.fields.filter(({ key }) => key.startsWith(`${section.key}/module/${module.id}/`)).map(renderField)}</div>
            </details>)}
          </fieldset>
        </section>
      </div>
      {provisional && <Notice className="roadmap-editor-error" tone="warning">原路线还未保存。可在这里重试保存，或先 <Button className="button button--plain" type="button" onClick={() => downloadRoadmap(entry)}>下载原路线</Button></Notice>}
      {issue && (typeof issue === 'string' || issue.conflict || orphanedIssue) && <SaveIssue issue={issue}
        onDiscard={issue instanceof RoadmapEditIssue && issue.conflict ? () => discard([issue.field]) : undefined} />}
      <div className="roadmap-edit-footer">
        <p role="status">{savedHere && !keys.length ? '路线已保存到此浏览器' : draftStatus(status, keys.length > 0)}</p>
        <div className="roadmap-edit-footer-actions">
          {keys.length > 0 && !discarding && <Button className="button button--plain" disabled={busy} type="button" onClick={() => setDiscarding(true)}>放弃草稿</Button>}
          <ButtonLink className="button button--plain" href={returnHref}>{keys.length && status === 'stored' ? '保留草稿并退出' : '退出编辑'}</ButtonLink>
          <Button className="button button--primary" type="submit" disabled={busy || (!keys.length && !provisional)}>{busy ? '正在保存…' : '保存修改'}</Button>
        </div>
        {discarding && <div className="roadmap-edit-discard" role="group" aria-label="放弃草稿确认">
          <span>放弃全部未保存修改？</span>
          <Button className="button button--plain" type="button" onClick={() => setDiscarding(false)}>继续编辑</Button>
          <Button className="button button--plain roadmap-delete" type="button" onClick={() => discard(keys)}>放弃修改</Button>
        </div>}
      </div>
    </form>
    {revising && <RoadmapEditorDialog roadmap={entry.roadmap} onClose={() => setRevising(undefined)}
      action={{ kind: 'ai', levelId: revising.levelId, hasKey, online, onEdit, onRevise }} />}
  </section>
}

export function RoadmapEditorDialog({ action, roadmap, onClose }: {
  action: { kind: 'ai'; levelId?: string; hasKey: boolean; online: boolean; onEdit: EditRoadmap; onRevise: ReviseModule }
    | { kind: 'delete'; onDelete: () => Promise<boolean> };
  roadmap: Roadmap; onClose: () => void;
}) {
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const deleting = action.kind === 'delete'
  function dismiss() { if (!saving.current) onClose() }
  async function save(operation: () => Promise<boolean>) {
    if (saving.current) return false
    saving.current = true
    setBusy(true)
    try {
      const success = await operation()
      if (success) onClose()
      return success
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return <Dialog labelledBy="roadmap-editor-title" describedBy={deleting ? 'roadmap-delete-description' : undefined} onDismiss={dismiss}>
    <h2 id="roadmap-editor-title">{deleting ? '删除路线？' : 'AI 修正模块'}</h2>
    {action.kind === 'ai' ? <RoadmapRevision roadmap={roadmap} levelId={action.levelId} hasKey={action.hasKey} online={action.online} saving={busy}
      onRequest={action.onRevise} onEdit={(change) => save(() => action.onEdit(change))} onClose={dismiss} /> :
      <form onSubmit={(event) => {
        event.preventDefault()
        void save(action.onDelete).then((success) => { if (!success) setError(true) })
      }}>
        <p id="roadmap-delete-description">「{roadmap.title}」及其学习进度将从此浏览器删除，操作无法撤销。</p>
        {error && <Notice className="roadmap-editor-error" tone="destructive" role="alert">未能删除路线，请重试。</Notice>}
        <div className="roadmap-editor-actions">
          <Button className="button button--plain" type="button" disabled={busy} autoFocus onClick={dismiss}>取消</Button>
          <Button className="button roadmap-delete-confirm" type="submit" disabled={busy}>{busy ? '正在删除…' : '删除路线'}</Button>
        </div>
      </form>}
  </Dialog>
}

export function RoadmapDraftRecovery({ id, store, onRecover }: { id: string; store: RoadmapDraftStore; onRecover: (entry: SavedRoadmap) => Promise<boolean> }) {
  const { draft } = useRoadmapDraft(store, id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const original = draft.provisional
  if (!original) return null
  async function recover(entry: SavedRoadmap) {
    setBusy(true)
    setError(undefined)
    try {
      // Save the original as a separate route, and carry even incomplete edits
      // forward as a draft instead of requiring them all to validate here.
      const copy = { ...entry, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
      if (!await onRecover(copy)) { setError('未能恢复副本。可以重试或下载原路线。'); return }
      const result = store.update(copy.id, () => ({ ...draft, provisional: undefined }))
      if (result.status === 'stored') store.update(id, () => emptyEditDraft)
      window.location.replace(savedRoadmapLinks(copy.id).edit())
    } finally { setBusy(false) }
  }
  return <Notice className="roadmap-editor-error" tone="warning">
    原路线未保存，但这台设备保留了草稿。可以恢复为新副本。
    {error && <p role="alert">{error}</p>}
    <div className="roadmap-draft-recovery-actions">
      <Button className="button button--plain" type="button" disabled={busy} onClick={() => downloadRoadmap(original)}>下载原路线</Button>
      <Button className="button button--primary" type="button" disabled={busy} onClick={() => void recover(original)}>{busy ? '正在恢复…' : '恢复为新副本'}</Button>
    </div>
  </Notice>
}
