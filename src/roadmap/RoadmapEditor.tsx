import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../beui/Button'
import { Dialog } from '../beui/Dialog'
import { Notice } from '../beui/Notice'
import { Input } from '../beui/components/motion/input'
import { PromptField } from '../beui/components/prompt-input'
import { RoadmapRevision, type EditRoadmap, type ReviseModule } from './RoadmapRevision'
import { RoadmapDraftLevelSchema, RoadmapDraftSchema, type Roadmap, type RoadmapLevel } from './schema'

export type RoadmapEditorAction = { kind: 'route' | 'delete' } | { kind: 'level'; level: RoadmapLevel }

const routeFields = RoadmapDraftSchema.shape
const stageTitle = routeFields.stages.element.shape.title
const levelFields = RoadmapDraftLevelSchema.shape

export function RoadmapEditor({ action, roadmap, hasKey, online, onClose, onEdit, onRevise, onDelete }: {
  action: RoadmapEditorAction; roadmap: Roadmap; onClose: () => void;
  hasKey: boolean; online: boolean; onEdit: EditRoadmap; onRevise: ReviseModule; onDelete: () => Promise<boolean>;
}) {
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'manual' | 'ai'>('manual')
  const [error, setError] = useState('')
  const [baseline] = useState(roadmap)
  const deleting = action.kind === 'delete'
  const level = action.kind === 'level' ? action.level : undefined
  const canRevise = !deleting && (level
    ? level.modules.length > 0
    : roadmap.stages.some((stage) => stage.levels.some((item) => item.modules.length > 0)))
  const revising = canRevise && mode === 'ai'
  const title = deleting ? '删除路线？' : level ? '编辑等级' : '编辑路线'
  const fields = deleting ? [] : level ? [
    { name: 'title', label: '等级名称', value: level.title, limit: levelFields.title.maxLength },
    { name: 'outcome', label: '学习成果', value: level.outcome, limit: levelFields.outcome.maxLength, multiline: true },
    { name: 'exercise', label: '练习', value: level.exercise, limit: levelFields.exercise.maxLength, multiline: true },
    { name: 'success', label: '完成标准', value: level.success, limit: levelFields.success.maxLength, multiline: true },
    { name: 'review', label: '复习', value: level.review, limit: levelFields.review.maxLength, multiline: true },
  ].filter(({ value }) => value !== undefined) : [
    { name: 'title', label: '路线名称', value: baseline.title, limit: routeFields.title.maxLength },
    { name: 'goal', label: '学习目标', value: baseline.goal, limit: routeFields.goal.maxLength, multiline: true },
    ...baseline.stages.map((stage, index) => ({ name: `stage-${stage.id}`, label: `第 ${index + 1} 阶段名称`, value: stage.title, limit: stageTitle.maxLength })),
  ]

  function dismiss() {
    if (!saving.current) onClose()
  }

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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current) return
    const form = new FormData(event.currentTarget)
    const values = fields.map(({ name, value }) => ({ name, previous: value, value: String(form.get(name) ?? '').trim() }))
    if (values.some(({ value }) => !value)) {
      setError('请填写所有字段。')
      return
    }
    const changes = Object.fromEntries(values.filter(({ previous, value }) => previous !== value).map(({ name, value }) => [name, value]))
    setError('')
    const success = await save(() => deleting ? onDelete() : onEdit((stored) => {
      if (level) return {
        ...stored,
        stages: stored.stages.map((stage) => ({
          ...stage, levels: stage.levels.map((item) => item.id === level.id ? { ...item, ...changes } : item),
        })),
      }
      return {
        ...stored,
        title: changes.title ?? stored.title,
        goal: changes.goal ?? stored.goal,
        stages: stored.stages.map((stage) => ({ ...stage, title: changes[`stage-${stage.id}`] ?? stage.title })),
      }
    }))
    if (!success) setError(deleting ? '未能删除路线，请重试。' : '未能保存修改，请重试。')
  }

  return <Dialog labelledBy="roadmap-editor-title" describedBy={deleting ? 'roadmap-delete-description' : undefined} onDismiss={dismiss}>
    <h2 id="roadmap-editor-title">{title}</h2>
    {deleting && <p id="roadmap-delete-description">「{roadmap.title}」及其学习进度将从此浏览器删除，操作无法撤销。</p>}
    {canRevise && <div className="roadmap-editor-modes" role="group" aria-label="编辑方式">
      <Button className="button button--plain" type="button" aria-pressed={!revising} aria-controls="roadmap-manual-edit" disabled={busy} onClick={() => setMode('manual')}>手动编辑</Button>
      <Button className="button button--plain" type="button" aria-pressed={revising} aria-controls="roadmap-ai-edit" disabled={busy} onClick={() => setMode('ai')}>AI 修正模块</Button>
    </div>}
    <form id="roadmap-manual-edit" hidden={revising} onSubmit={(event) => void submit(event)}>
      {!deleting && <fieldset className="roadmap-editor-fields" disabled={busy} aria-label={title}>
        {fields.map(({ name, label, value, limit, multiline }, index) => multiline
          ? <div key={name} className="roadmap-editor-field">
            <label htmlFor={`roadmap-editor-${name}`}>{label}</label>
            <PromptField className="beui-field" id={`roadmap-editor-${name}`} name={name} defaultValue={value} maxLength={limit ?? undefined} required />
          </div>
          : <Input key={name} label={label} name={name} defaultValue={value} maxLength={limit ?? undefined} required autoFocus={index === 0} classNames={{ field: 'beui-text-input' }} />)}
      </fieldset>}
      {error && <Notice className="roadmap-editor-error" tone="destructive" role="alert">{error}</Notice>}
      <div className="roadmap-editor-actions">
        <Button className="button button--plain" type="button" disabled={busy} autoFocus={deleting} onClick={dismiss}>取消</Button>
        <Button className={`button ${deleting ? 'roadmap-delete-confirm' : 'button--primary'}`} type="submit" disabled={busy}>
          {deleting ? busy ? '正在删除…' : '删除路线' : busy ? '正在保存…' : '保存修改'}
        </Button>
      </div>
    </form>
    {canRevise && <div id="roadmap-ai-edit" hidden={!revising}>
      <RoadmapRevision roadmap={roadmap} levelId={level?.id} hasKey={hasKey} online={online} saving={busy}
        onRequest={onRevise} onEdit={(change) => save(() => onEdit(change))} onClose={dismiss} />
    </div>}
  </Dialog>
}
