import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Download, Guitar, Music2, Pencil, RefreshCw, Trash2, X } from 'lucide-react'
import { COURSES_VISIBLE } from '../courseVisibility'
import { Button, ButtonLink } from '../beui/Button'
import { Notice } from '../beui/Notice'
import { Card } from '../beui/components/motion/card'
import { PromptInput } from '../beui/components/prompt-input'
import { RoadmapEditor, type RoadmapEditorAction } from './RoadmapEditor'
import { localCourseLinks } from './localCourses'
import { TOPIC_LIMIT, TopicSchema, type GenerationFailure, type Roadmap, type SavedRoadmap } from './schema'
import { downloadRoadmap } from './storage'
import { RoadmapOverview } from './ExampleRoadmapPage'
import { RoadmapLevelPage } from './ExampleLevelZero'
import { savedRoadmapLinks } from './roadmapNavigation'
import { previewKey, type LevelPreview, type RoadmapPreview } from './deepSeekStream'
import type { GenerationProgress, GenerationStage } from './useRoadmaps'
import { initialTopicPresets, pickTopicPresets, rememberTopicPresets } from './topicPresets'

const courses = [
  { title: '尤克里里', description: '指弹、弹唱与曲谱练习', href: '#/skill/ukulele', Icon: Guitar },
  { title: '半音阶口琴', description: '《天空之城》开头乐句', href: '#/skill/chromatic-harmonica', Icon: Music2 },
]

function requiredProgress(roadmap: Roadmap, completedIds: ReadonlySet<string>) {
  const required = roadmap.stages.flatMap(({ levels }) => levels.filter(({ optional }) => !optional))
  const done = required.filter(({ id }) => completedIds.has(id)).length
  return { required, done, label: done === required.length ? '必修已完成' : `必修 ${done}/${required.length}` }
}

export function RoadmapHome({ topic, onTopic, onStart, hasKey, online, busy, entries, readError, hasStarted }: {
  topic: string; onTopic: (topic: string) => void; onStart: () => void; hasKey: boolean; online: boolean; busy: boolean;
  entries: SavedRoadmap[]; readError: boolean; hasStarted: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const [examples, setExamples] = useState(initialTopicPresets)
  useEffect(() => { rememberTopicPresets(examples) }, [examples])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (TopicSchema.safeParse(topic).success && !busy && online) onStart()
  }
  return <div className="roadmap-home">
    <section className="roadmap-intro">
      <h1 className="roadmap-heading" id="page-heading">你想学什么？</h1>
      <div className="topic-form">
        <PromptInput className="topic-composer" inputRef={input} aria-labelledby="page-heading" placeholder="例如：从零开始学摄影，能拍好人像" name="topic" maxLength={TOPIC_LIMIT} value={topic} onValueChange={onTopic} onSubmit={submit} required>
          <div className="topic-actions">
            {busy ? <ButtonLink className="button button--primary" href="#/generate">查看生成进度 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
              : !hasKey ? <ButtonLink className="button button--primary" href="#/settings">配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
                : <Button className="button button--primary" type="submit" disabled={!online || !TopicSchema.safeParse(topic).success}>生成路线 <ArrowRight size={17} aria-hidden="true" /></Button>}
          </div>
        </PromptInput>
        {!online && <Notice tone="warning" role="status" className="topic-notice">离线时无法生成路线。</Notice>}
        <div className="topic-examples" role="group" aria-label="学习目标示例">
          {examples.map((example) => <Button key={example} type="button" onClick={() => { onTopic(example); input.current?.focus() }}>{example}</Button>)}
          <Button type="button" onClick={() => setExamples(pickTopicPresets(examples))}><RefreshCw size={14} aria-hidden="true" /> 换一批</Button>
        </div>
      </div>
    </section>
    <Card className="example-entry" variant="muted">
      <ButtonLink className="example-entry-link" href="#/example">
        <span><small>探索示例路线</small><strong>AI 工程师学习路线</strong><span>从基础到生产环境，探索 16 个等级。</span></span>
        <ArrowRight size={21} aria-hidden="true" />
      </ButtonLink>
    </Card>
    {entries.length > 0 || readError ? <section className="roadmap-home-section" aria-labelledby="saved-roadmaps">
      <div className="roadmap-section-head"><h2 id="saved-roadmaps">我的路线</h2></div>
      {readError && <Notice tone="warning" role="status">暂时无法读取此浏览器中的路线。</Notice>}
      {entries.length > 0 && <ul className="saved-roadmaps">{entries.map((entry) => {
        const { label } = requiredProgress(entry.roadmap, new Set(entry.completed))
        return <li key={entry.id}><ButtonLink href={`#/roadmap/${entry.id}`}>
          <span>{entry.roadmap.title}</span><small>{label}</small><ChevronRight size={17} aria-hidden="true" />
        </ButtonLink></li>
      })}</ul>}
    </section> : null}
    {COURSES_VISIBLE && <section className="roadmap-home-section" aria-labelledby="home-courses">
      <div className="roadmap-section-head"><h2 id="home-courses">课程</h2><a href={hasStarted ? '#/today' : '#/skills'}>{hasStarted ? '继续学习' : '浏览课程'} <ArrowRight size={16} aria-hidden="true" /></a></div>
      <ul className="home-courses">{courses.map(({ title, description, href, Icon }) => <li key={href}>
        <a href={href}><Icon size={25} strokeWidth={1.45} aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span><ArrowUpRight size={18} aria-hidden="true" /></a>
      </li>)}</ul>
    </section>}
  </div>
}

const stages = [
  { id: 'searching', label: '搜索学习资料' },
  { id: 'planning', label: '编排学习路线' },
  { id: 'saving', label: '保存学习路线' },
] as const

const failures: Record<GenerationFailure, string> = {
  unconfigured: 'DeepSeek 密钥缺失或无效。配置密钥后再试。',
  bad_request: '无法读取这个学习目标，请修改后再试。',
  rate_limit: 'DeepSeek 请求过于频繁。请稍后再试。',
  balance: 'DeepSeek 余额不足。请检查账户余额后再试。',
  search: '没有找到可引用的学习资料。可以把目标描述得更具体，再试一次。',
  refusal: '这项请求无法生成学习路线。可以修改目标后再试。',
  invalid_result: '路线数据没有通过校验，请重试。',
  timeout: '生成超时。请重试，或缩小学习范围。',
  unavailable: '暂时无法连接 DeepSeek 或生成已中断。请检查网络后再试。',
}

const summaryFields = [
  { field: 'outcome', label: '学会' },
  { field: 'exercise', label: '练习' },
  { field: 'success', label: '达标' },
] as const

function previewText(item?: RoadmapPreview) {
  return item?.kind === 'level' ? undefined : item?.text
}

function GenerationLevel({ item, stageTitle }: { item: LevelPreview; stageTitle?: string }) {
  const { fields } = item
  return <>
    <div className="generation-node-heading">
      <span>{item.complete ? <Check size={15} aria-hidden="true" /> : null}{item.complete ? '已生成' : '正在生成'}</span>
      {stageTitle && <span>{stageTitle}</span>}
    </div>
    <h3>{fields.title || '学习等级'}</h3>
    {summaryFields.some(({ field }) => fields[field]) && <dl>
      {summaryFields.map(({ field, label }) => fields[field] && <div key={field}>
        <dt>{label}</dt><dd>{fields[field]}</dd>
      </div>)}
    </dl>}
  </>
}

function GenerationPreview({ items }: { items: Record<string, RoadmapPreview> }) {
  const title = previewText(items.title)
  const goal = previewText(items.goal)
  const levels = Object.values(items).filter((item): item is LevelPreview => item.kind === 'level')
  const last = levels[levels.length - 1]
  const active = last && !last.complete ? last : undefined
  const completed = levels.filter((item) => item.complete).reverse()
  const latest = completed[0]
  const stageTitle = (stage: number) => previewText(items[`stage-${stage}`])

  return <Card className="generation-preview" role="region" aria-labelledby="preview-heading">
    <div className="generation-preview-heading">
      <h2 id="preview-heading">路线草稿</h2>
      {latest && <span>{completed.length} 个等级已生成</span>}
    </div>
    <span className="visually-hidden" role="status">
      {latest ? `已生成 ${completed.length} 个等级。最近完成：${latest.fields.title}。` : ''}
    </span>
    {title && <p className="generation-preview-title">{title}</p>}
    {goal && <p>{goal}</p>}
    {active && <div className="generation-node generation-node--active" key={previewKey(active)}>
      <GenerationLevel item={active} stageTitle={stageTitle(active.stage)} />
    </div>}
    {latest && <ul className="generation-node-list" aria-label="已生成的等级，最新在前" role="list">
      {completed.map((item) => <li className="generation-node generation-node--complete" key={previewKey(item)}>
        <GenerationLevel item={item} stageTitle={stageTitle(item.stage)} />
      </li>)}
    </ul>}
  </Card>
}

export function RoadmapGeneration({ topic, stage, generation, failure, retry, cancel, hasKey, online, latestId }: {
  topic: string; stage: GenerationStage; generation: GenerationProgress; failure: GenerationFailure; retry: () => void; cancel: () => void;
  hasKey: boolean; online: boolean; latestId?: string;
}) {
  const { search, plan, saved, preview } = generation
  const index = stages.findIndex(({ id }) => stage === id)
  const running = index !== -1
  const needsKey = !hasKey || (stage === 'error' && failure === 'unconfigured')
  const searchSummary = search ? `筛选出 ${search.count} 条可引用资料。${search.titles.length ? `包括：${search.titles.join('、')}。` : ''}` : ''
  const planSummary = plan ? `已编排 ${plan.stages} 个阶段、${plan.levels} 个等级。${plan.first ? `从「${plan.first}」开始。` : ''}` : ''
  const saveSummary = saved === true ? '已保存到此浏览器。'
    : saved === false ? '未能保存。本次仍可查看路线，并在详情页下载备份。' : ''
  const summaries = [searchSummary, planSummary, saveSummary]
  const status = stage === 'error' ? failures[failure]
    : stage === 'canceled' ? '已取消生成。'
    : stage === 'idle' ? topic ? '没有正在运行的任务。' : '先输入一个学习目标。'
    : stage === 'complete' ? saveSummary
    : [summaries[index - 1], stages[index]?.label].filter(Boolean).join(' ')
  return <section className="generation-page">
    <ButtonLink className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 修改目标</ButtonLink>
    <h1 className="roadmap-heading" id="page-heading">{running ? '正在生成路线' : stage === 'complete' ? '路线已生成' : '生成学习路线'}</h1>
    {topic && <p className="generation-topic">{topic}</p>}
    {(running || summaries.some(Boolean)) && <ol className="generation-track" aria-label="生成阶段">
      {stages.map(({ id, label }, i) => {
        const done = Boolean(summaries[i]) && !(id === 'saving' && saved === false)
        return <li key={id} aria-current={i === index ? 'step' : undefined} className={done ? 'is-past' : i === index ? 'is-running' : ''}>
          <span className="generation-step-icon" aria-hidden="true">{done ? <Check size={14} /> : i + 1}</span>
          <div className="generation-step-content"><span>{label}</span>
            {summaries[i] && <p className="generation-stage-summary">{summaries[i]}</p>}
            {id === 'planning' && stage === 'planning' && Object.keys(preview).length === 0 && <p>正在准备第一个学习等级。</p>}
          </div>
        </li>
      })}
    </ol>}
    <span className="visually-hidden" role="status">{status}</span>
    {!running && (stage !== 'complete' || saved === false) && <Notice className="generation-status" role="group" tone={stage === 'error' ? 'destructive' : saved === false ? 'warning' : 'info'}>{status}</Notice>}
    <div className="generation-actions">
      {running && stage !== 'saving' && <Button className="button button--plain" type="button" onClick={cancel}>取消生成 <X size={16} aria-hidden="true" /></Button>}
      {!running && stage !== 'complete' && needsKey && <ButtonLink className="button button--primary" href="#/settings">配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
      {!running && stage !== 'complete' && hasKey && TopicSchema.safeParse(topic).success && <Button className={`button ${needsKey ? 'button--plain' : 'button--primary'}`} type="button" disabled={!online} onClick={retry}>重新生成 <ArrowRight size={17} aria-hidden="true" /></Button>}
      {stage === 'complete' && latestId && <ButtonLink className="button button--primary" href={`#/roadmap/${latestId}`}>查看路线 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
    </div>
    {stage === 'planning' && Object.keys(preview).length > 0 && <GenerationPreview items={preview} />}
  </section>
}

export function SavedRoadmapPage({ entry, levelId, online, unsaved, onToggle, onEdit, onDelete }: {
  entry: SavedRoadmap; levelId?: string; online: boolean; unsaved: boolean; onToggle: (id: string) => void;
  onEdit: (change: (roadmap: Roadmap) => Roadmap) => Promise<boolean>; onDelete: () => Promise<boolean>;
}) {
  const { roadmap, completed } = entry
  const [editor, setEditor] = useState<RoadmapEditorAction>()
  const links = savedRoadmapLinks(entry.id)
  const levels = roadmap.stages.flatMap(({ levels }) => levels)
  const completedIds = new Set(completed)
  const { required, done, label } = requiredProgress(roadmap, completedIds)
  const next = required.find((level) => !completedIds.has(level.id) && level.prerequisites.every((id) => completedIds.has(id)))
  const active = levels.find(({ id }) => id === levelId)
  const related = COURSES_VISIBLE ? localCourseLinks(`${entry.topic} ${roadmap.title}`) : []
  return <>
    {levelId === undefined ? <RoadmapOverview roadmap={roadmap} links={links} /> : <RoadmapLevelPage roadmap={roadmap} links={links} levelId={levelId} online={online} />}
    {(levelId === undefined || active) && <Card className="saved-roadmap-controls" size="compact" role="region" aria-label={active ? '等级管理' : '路线管理'}>
      {unsaved && <Notice tone="warning" role="status">此浏览器未能保存路线或进度。关闭前可下载备份。</Notice>}
      <div className="roadmap-detail-actions">
        {active ? <>
          <Button className="button button--plain" type="button" onClick={() => setEditor({ kind: 'level', level: active })}><Pencil size={16} aria-hidden="true" /> 编辑等级</Button>
          <Button className="button button--primary" type="button" onClick={() => onToggle(active.id)} aria-pressed={completedIds.has(active.id)}><Check size={16} aria-hidden="true" /> {completedIds.has(active.id) ? '撤销完成' : '标记完成'}</Button>
        </> : <>
          <Button className="button button--plain" type="button" onClick={() => setEditor({ kind: 'route' })}><Pencil size={16} aria-hidden="true" /> 编辑路线</Button>
          <Button className="button button--plain roadmap-delete" type="button" onClick={() => setEditor({ kind: 'delete' })}><Trash2 size={16} aria-hidden="true" /> 删除路线</Button>
        </>}
        {(!active || unsaved) && <Button className="button button--plain" type="button" onClick={() => downloadRoadmap(entry)}><Download size={16} aria-hidden="true" /> 下载</Button>}
      </div>
      {!active && <div className="route-progress">
        <progress max={required.length} value={done} aria-label="必修学习进度" />
        <span aria-live="polite">{label}</span>
        {next && <ButtonLink href={links.level(next.id, levels.indexOf(next))}>下一步 <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}
      </div>}
    </Card>}
    {levelId === undefined && related.length > 0 && <section className="roadmap-home-section roadmap-related"><div className="roadmap-section-head"><h2>站内课程</h2></div><ul className="saved-roadmaps">{related.map(({ title, href }) => <li key={href}><a href={href}><BookOpen size={17} aria-hidden="true" /><span>{title}</span><ChevronRight size={17} aria-hidden="true" /></a></li>)}</ul></section>}
    {editor && <RoadmapEditor action={editor} roadmap={roadmap} onClose={() => setEditor(undefined)} onEdit={onEdit} onDelete={onDelete} />}
  </>
}
