import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, ButtonLink } from '../beui/Button'
import { Notice } from '../beui/Notice'
import { PromptField } from '../beui/components/prompt-input'
import type { ModuleRevisionInput } from './client'
import type { ModelPhase } from './deepSeekStream'
import { GenerationError, RevisionFeedbackSchema, type Roadmap, type RoadmapModuleContent } from './schema'

export type ReviseModule = (input: ModuleRevisionInput, signal: AbortSignal, onPhase: (phase: ModelPhase) => void) => Promise<RoadmapModuleContent>
export type EditRoadmap = (change: (roadmap: Roadmap) => Roadmap) => Promise<boolean>

const feedbackLimit = RevisionFeedbackSchema.maxLength ?? undefined
const revisionErrors = {
  quality: '模块未通过检查。',
  budget: '已达到请求次数上限。',
  unconfigured: 'DeepSeek 密钥缺失或无效。请到设置页更新密钥。',
  invalid_result: '返回的模块格式不正确，请调整意见后重试。',
  timeout: '模块修正超时，请缩小修改范围后重试。',
  refusal: '这条修改意见无法应用，请调整后重试。',
  balance: 'DeepSeek 余额不足。请检查账户余额后重试。',
  rate_limit: 'DeepSeek 请求过于频繁，请稍后重试。',
  bad_request: '请确认模块和修改意见后重试。',
  search: '暂时无法重编这个模块，请重试。',
  unavailable: '暂时无法连接 DeepSeek，请检查网络后重试。',
}

export function RoadmapRevision({ roadmap, levelId, hasKey, online, saving, onRequest, onEdit, onClose }: {
  roadmap: Roadmap; levelId?: string; hasKey: boolean; online: boolean; saving: boolean
  onRequest: ReviseModule; onEdit: EditRoadmap; onClose: () => void
}) {
  const levels = roadmap.stages.flatMap(({ levels }) => levels)
    .filter((level) => level.modules.length > 0 && (levelId === undefined || level.id === levelId))
  const options = levels.flatMap((level) => level.modules.map((module) => ({ key: `${level.id}/${module.id}`, level, module })))
  const [choice, setChoice] = useState(options[0]?.key ?? '')
  const [feedback, setFeedback] = useState('')
  const [phase, setPhase] = useState<'waiting' | ModelPhase>()
  const [error, setError] = useState('')
  const [proposal, setProposal] = useState<{ target: typeof options[number]; content: RoadmapModuleContent }>()
  const request = useRef<AbortController>()
  const selected = options.find(({ key }) => key === choice)

  useEffect(() => () => {
    const controller = request.current
    request.current = undefined
    controller?.abort()
  }, [])

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = RevisionFeedbackSchema.safeParse(feedback)
    if (!selected || !parsed.success || !hasKey || !online || request.current || saving) return
    const controller = new AbortController()
    request.current = controller
    const timeout = window.setTimeout(() => controller.abort(new GenerationError('timeout')), 150_000)
    setError('')
    setProposal(undefined)
    setPhase('waiting')
    try {
      const content = await onRequest({ levelId: selected.level.id, moduleId: selected.module.id, feedback: parsed.data },
        controller.signal, (next) => { if (request.current === controller) setPhase(next) })
      if (request.current === controller) setProposal({ target: selected, content })
    } catch (cause) {
      if (request.current !== controller) return
      const failure = controller.signal.aborted ? controller.signal.reason : cause
      setError(revisionErrors[failure instanceof GenerationError ? failure.code : 'unavailable'])
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) {
        request.current = undefined
        setPhase(undefined)
      }
    }
  }

  async function save() {
    if (!proposal || saving) return
    setError('')
    const { target: { level, module }, content } = proposal
    let conflict = false
    const saved = await onEdit((stored) => {
      const previous = stored.stages.flatMap(({ levels }) => levels)
        .find(({ id }) => id === level.id)?.modules.find(({ id }) => id === module.id)
      if (!previous || JSON.stringify(previous) !== JSON.stringify(module)) {
        conflict = true
        throw new Error('Roadmap module changed while the revision was pending')
      }
      return {
        ...stored,
        stages: stored.stages.map((stage) => stage.levels.some(({ id }) => id === level.id) ? {
          ...stage,
          levels: stage.levels.map((item) => item.id === level.id ? {
            ...item,
            modules: item.modules.map((candidate) => candidate.id === module.id ? { ...candidate, ...content } : candidate),
          } : item),
        } : stage),
      }
    })
    if (!saved) setError(conflict ? '模块在修正期间已更新。请关闭此窗口，再基于最新内容修正。' : '未能保存修改。请检查浏览器的存储空间后重试。')
  }

  return <form onSubmit={(event) => void generate(event)}>
    <fieldset className="roadmap-editor-fields" disabled={Boolean(phase) || saving} aria-label="模块修正">
      <div className="roadmap-editor-field">
        <label htmlFor="revision-module">学习模块</label>
        <select className="revision-select" id="revision-module" value={choice} onChange={(event) => {
          setChoice(event.currentTarget.value)
          setProposal(undefined)
          setError('')
        }}>
          {levels.map((level) => <optgroup key={level.id} label={level.title}>
            {level.modules.map((module) => <option key={module.id} value={`${level.id}/${module.id}`}>{module.title}</option>)}
          </optgroup>)}
        </select>
      </div>
      <div className="roadmap-editor-field">
        <label htmlFor="revision-feedback">修改意见</label>
        <PromptField className="beui-field" id="revision-feedback" name="feedback" value={feedback} onValueChange={(value) => {
          setFeedback(value)
          setProposal(undefined)
          setError('')
        }} placeholder="例如，用一个具体案例解释这个模块的主题" maxLength={feedbackLimit} required />
      </div>
    </fieldset>
    {!hasKey && <Notice className="roadmap-editor-error" tone="warning">请先配置 DeepSeek 密钥。 <ButtonLink className="route-back" href="#/settings">打开设置</ButtonLink></Notice>}
    {!online && <Notice className="roadmap-editor-error" tone="warning">联网后可重新生成模块。</Notice>}
    {phase && <p className="revision-status" role="status">{phase === 'thinking' ? '模型正在思考' : phase === 'writing' ? '正在输出修正结果' : '等待模型响应'}</p>}
    {proposal && <section className="revision-proposal" aria-label="修正预览">
      <h3>{proposal.content.title}</h3>
      <ul>{proposal.content.topics.map((topic, index) => <li key={index}><strong>{topic.label}</strong><p>{topic.detail}</p></li>)}</ul>
    </section>}
    {error && <Notice className="roadmap-editor-error" tone="destructive" role="alert">{error}</Notice>}
    <div className="roadmap-editor-actions">
      <Button className="button button--plain" type="button" disabled={saving} onClick={onClose}>取消</Button>
      {proposal ? <Button className="button button--primary" type="button" disabled={saving} onClick={() => void save()}>{saving ? '正在保存…' : '应用到模块'}</Button>
        : <Button className="button button--primary" type="submit" disabled={!selected || !feedback.trim() || !hasKey || !online || Boolean(phase)}>重新生成模块</Button>}
    </div>
  </form>
}
