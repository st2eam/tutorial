import { quality, type ClarificationQuestion, type GenerationCheckpoint } from './generationContracts'
import type { SearchCall } from './client'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight, Download, Guitar, Music2, Pencil, RefreshCw, Route, Trash2, Upload, X } from 'lucide-react'
import { COURSES_VISIBLE } from '../courseVisibility'
import { Button, ButtonLink } from '../beui/Button'
import { Notice } from '../beui/Notice'
import { Card } from '../beui/components/motion/card'
import { PromptInput } from '../beui/components/prompt-input'
import { RoadmapEditorDialog } from './RoadmapEditor'
import { localCourseLinks } from './localCourses'
import { TOPIC_LIMIT, TopicSchema, type GenerationFailure, type Roadmap, type SavedRoadmap } from './schema'
import { downloadRoadmap, downloadRoadmaps, parseRoadmapBackup } from './backup'
import { RoadmapOverview } from './ExampleRoadmapPage'
import { RoadmapLevelPage } from './ExampleLevelZero'
import { openSettings, savedRoadmapLinks, settingsLink } from './roadmapNavigation'
import { previewKey, type LevelPreview, type RoadmapPreview } from './deepSeekStream'
import { modelIssueLocation } from './roadmapDiagnostics'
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

function HomeLink({ href, title, detail, icon }: { href: string; title: string; detail?: string; icon: ReactNode }) {
  return <li>
    <ButtonLink className="home-link" href={href}>
      <span className="home-link-icon" aria-hidden="true">{icon}</span>
      <span className="home-link-title">{title}</span>
      {detail && <small>{detail}</small>}
      <ChevronRight className="home-link-arrow" size={17} aria-hidden="true" />
    </ButtonLink>
  </li>
}

export function RoadmapHome({ topic, onTopic, onStart, hasKey, online, busy, unfinished, entries, readError, hasStarted, onImport }: {
  topic: string; onTopic: (topic: string) => void; onStart: () => void; hasKey: boolean; online: boolean; busy: boolean; unfinished: boolean;
  entries: SavedRoadmap[]; readError: boolean; hasStarted: boolean;
  onImport: (entries: SavedRoadmap[]) => Promise<{ added: number; skipped: number }>;
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [examples, setExamples] = useState(initialTopicPresets)
  const [importing, setImporting] = useState(false)
  const [backupNotice, setBackupNotice] = useState<{ tone: 'success' | 'info' | 'destructive'; text: string }>()
  useEffect(() => { rememberTopicPresets(examples) }, [examples])

  async function importFile(file?: File) {
    if (!file || importing) return
    setImporting(true)
    setBackupNotice(undefined)
    try {
      const text = await file.text()
      const parsed = parseRoadmapBackup(text)
      if (!parsed) {
        setBackupNotice({ tone: 'destructive', text: '无法导入。请选择拾艺导出的学习路线 JSON 文件。' })
        return
      }
      try {
        const { added, skipped } = await onImport(parsed)
        const duplicates = skipped ? `已跳过 ${skipped} 条重复路线。` : ''
        setBackupNotice({ tone: added ? 'success' : 'info', text: added ? `已导入 ${added} 条路线。${duplicates}` : duplicates })
      } catch {
        setBackupNotice({ tone: 'destructive', text: '无法保存导入的路线。请检查浏览器的站点存储权限或剩余空间，再试一次。' })
      }
    } catch {
      setBackupNotice({ tone: 'destructive', text: '无法读取该文件。请重新选择文件。' })
    } finally {
      setImporting(false)
    }
  }

  const validTopic = TopicSchema.safeParse(topic).success
  function submit(event: FormEvent) {
    event.preventDefault()
    if (validTopic && hasKey && !busy && online) onStart()
  }
  return <div className="roadmap-home">
    <section className="roadmap-intro">
      <h1 className="roadmap-heading" id="page-heading">你想学什么？</h1>
      <div className="topic-form">
        <PromptInput className="topic-composer" inputRef={input} aria-labelledby="page-heading" placeholder="写下你的学习目标" name="topic" maxLength={TOPIC_LIMIT} value={topic} onValueChange={onTopic} onSubmit={submit} required>
          <div className="topic-actions">
            {busy ? <ButtonLink className="button button--primary" href="#/generate">查看生成进度 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
              : !hasKey ? <ButtonLink className="button button--primary" href={settingsLink('home')} onClick={(event) => openSettings('home', event)}>配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
                : <Button className="button button--primary" type="submit" disabled={!online || !validTopic}>生成路线 <ArrowRight size={17} aria-hidden="true" /></Button>}
          </div>
        </PromptInput>
        {!busy && hasKey && <p className="generation-assumptions">分阶段生成和审查会多次调用 DeepSeek，按实际用量计费。</p>}
        {unfinished && !busy && <ButtonLink className="route-back" href="#/generate">查看未完成的路线 <ArrowRight size={16} /></ButtonLink>}
        {!online && <Notice tone="warning" role="status" className="topic-notice">离线时无法生成路线。</Notice>}
        <div className="topic-examples" role="group" aria-label="学习目标示例">
          {examples.map((example) => <Button key={example} type="button" onClick={() => { onTopic(example); input.current?.focus() }}>{example}</Button>)}
          <Button className="topic-refresh" type="button" aria-label="换一批学习目标示例" onClick={() => setExamples(pickTopicPresets(examples))}><RefreshCw size={14} aria-hidden="true" /> 换一批</Button>
        </div>
      </div>
    </section>
    <section className="roadmap-home-section" aria-labelledby="home-roadmaps">
      <div className="roadmap-section-head roadmap-library-head">
        <h2 id="home-roadmaps">学习路线</h2>
        <div className="roadmap-backup-actions">
          <Button className="button button--plain" type="button" disabled={importing} onClick={() => fileInput.current?.click()}>
            <Upload size={16} aria-hidden="true" />{importing ? '正在导入…' : '导入路线'}
          </Button>
          <Button className="button button--plain" type="button" disabled={!entries.length} onClick={() => downloadRoadmaps(entries)}>
            <Download size={16} aria-hidden="true" />导出路线
          </Button>
          <input ref={fileInput} hidden type="file" accept=".json,application/json" aria-label="选择学习路线 JSON 文件" onChange={(event) => {
            void importFile(event.currentTarget.files?.[0])
            event.currentTarget.value = ''
          }} />
        </div>
      </div>
      {readError && <Notice tone="warning" role="status">暂时无法读取此浏览器中的路线。</Notice>}
      {backupNotice && <Notice tone={backupNotice.tone} role={backupNotice.tone === 'destructive' ? 'alert' : 'status'}>{backupNotice.text}</Notice>}
      <ul className="home-link-list" role="list">
        {entries.map((entry) => {
          const { label } = requiredProgress(entry.roadmap, new Set(entry.completed))
          return <HomeLink key={entry.id} href={`#/roadmap/${entry.id}`} title={entry.roadmap.title} detail={label} icon={<Route size={19} />} />
        })}
        <HomeLink href="#/example" title="AI 工程师学习路线" detail="示例" icon={<Route size={19} />} />
      </ul>
    </section>
    {COURSES_VISIBLE && <section className="roadmap-home-section" aria-labelledby="home-courses">
      <div className="roadmap-section-head"><h2 id="home-courses">课程</h2><a href={hasStarted ? '#/today' : '#/skills'}>{hasStarted ? '继续学习' : '浏览课程'} <ArrowRight size={16} aria-hidden="true" /></a></div>
      <ul className="home-link-list" role="list">{courses.map(({ title, description, href, Icon }) =>
        <HomeLink key={href} href={href} title={title} detail={description} icon={<Icon size={19} />} />
      )}</ul>
    </section>}
  </div>
}

const stages = [
  { id: 'analyzing', label: '分析需求', active: '正在分析学习目标' },
  { id: 'searching', label: '搜索资料', active: '正在搜索资料' },
  { id: 'planning', label: '编排路线', active: '正在编排路线' },
  { id: 'checking', label: '检查结构', active: '正在检查先修与知识覆盖' },
  { id: 'writing', label: '编写内容', active: '正在编写教学内容' },
  { id: 'reviewing', label: '审查质量', active: '正在核对教学内容、练习与资料' },
  { id: 'saving', label: '保存路线', active: '正在保存路线' },
] as const

const failures: Record<GenerationFailure, string> = {
  quality: '路线仍有待解决的问题，尚未保存。可继续修正或修改学习目标。',
  budget: '本次生成已达到 32 次请求上限。已保留现有内容，请缩小目标后重新开始。',
  unconfigured: 'DeepSeek 密钥缺失或无效。配置密钥后再试。',
  bad_request: '无法读取这个学习目标，请修改后再试。',
  rate_limit: 'DeepSeek 请求过于频繁。请稍后再试。',
  balance: 'DeepSeek 余额不足。请检查账户余额后再试。',
  search: '没有找到可引用的学习资料。可以把目标描述得更具体，再试一次。',
  refusal: '这项请求无法生成学习路线。可以修改目标后再试。',
  invalid_result: 'DeepSeek 的响应格式异常，未能读取路线。请重试。',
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

function GenerationLevel({ item, hasStageTitle }: { item: LevelPreview; hasStageTitle: boolean }) {
  const { fields } = item
  const Heading = hasStageTitle ? 'h4' : 'h3'
  return <>
    {fields.title && <Heading>
      <span className="generation-node-icon">
        {item.complete ? <Check size={15} aria-hidden="true" /> : <span className="generation-current-dot" aria-hidden="true" />}
        <span className="visually-hidden">{item.complete ? '已生成：' : '正在生成：'}</span>
      </span>
      {fields.title}
    </Heading>}
    {summaryFields.some(({ field }) => fields[field]) && <dl>
      {summaryFields.map(({ field, label }) => fields[field] && <div key={field}>
        <dt>{label}</dt><dd>{fields[field]}</dd>
      </div>)}
    </dl>}
  </>
}

function useFollowOutput(update: object | string) {
  const scrollArea = useRef<HTMLDivElement>(null)
  const [following, setFollowing] = useState(true)
  function updateFollowing() {
    const area = scrollArea.current
    if (area && area.clientHeight > 0) {
      setFollowing(area.scrollHeight - area.clientHeight - area.scrollTop <= 24)
    }
  }

  useLayoutEffect(() => {
    const area = scrollArea.current
    if (!area || !following) return
    const frame = requestAnimationFrame(() => {
      if (area.clientHeight === 0) return
      area.scrollTop = area.scrollHeight
      if (area.getBoundingClientRect().bottom > window.innerHeight) area.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [update, following])
  return { scrollArea, following, updateFollowing, followLatest: () => setFollowing(true) }
}

function SearchCallPanel({ search, stage }: { search: SearchCall; stage: GenerationStage }) {
  const { parameters, sources } = search
  const label = sources ? `${sources.length} 条资料`
    : stage === 'searching' ? '请求中' : stage === 'canceled' ? '已取消' : '未获取可用资料'
  return <details className="generation-trace">
    <summary><ChevronDown size={16} aria-hidden="true" /><span>{parameters.query}</span><small>{label}</small></summary>
    <div className="generation-trace-content">
      <code>POST /v1/tools/search</code>
      <pre className="generation-search-parameters" aria-label="搜索请求参数">{JSON.stringify(parameters, null, 2)}</pre>
      {sources && <ul className="generation-search-sources" aria-label="采用的搜索结果" tabIndex={0}>
        {sources.map(({ id, title, url, evidence }) => <li key={id}>
          <a href={url} target="_blank" rel="noreferrer">{title} <ArrowUpRight size={14} aria-hidden="true" /></a>
          <p>{evidence}</p>
        </li>)}
      </ul>}
    </div>
  </details>
}

function ReasoningPanel({ text, truncated, active }: { text: string; truncated?: boolean; active: boolean }) {
  const { scrollArea, following, updateFollowing, followLatest } = useFollowOutput(text)
  return <details className="generation-trace" open={active}>
    <summary><ChevronDown size={16} aria-hidden="true" /><span>思考内容</span></summary>
    <div className="generation-reasoning-scroll" ref={scrollArea} onScroll={updateFollowing} role="region" aria-label="DeepSeek 返回的思考文本" tabIndex={0}>
      <p>{text}</p>
      {truncated && <small>后续思考文本超出显示长度。</small>}
    </div>
    {active && !following && <div className="generation-stream-footer">
      <Button className="button button--plain" type="button" onClick={followLatest}><ArrowDown size={15} aria-hidden="true" /> 跳到最新</Button>
    </div>}
  </details>
}

function GenerationPreview({ items }: { items: Record<string, RoadmapPreview> }) {
  const { scrollArea, following, updateFollowing, followLatest } = useFollowOutput(items)
  const title = previewText(items.title)
  const goal = previewText(items.goal)
  const groups = new Map<number, LevelPreview[]>()
  let completed = 0
  let latest: LevelPreview | undefined
  for (const item of Object.values(items)) {
    if (item.kind !== 'stage' && item.kind !== 'level') continue
    let group = groups.get(item.stage)
    if (!group) {
      group = []
      groups.set(item.stage, group)
    }
    if (item.kind !== 'level') continue
    group.push(item)
    if (item.complete) {
      completed += 1
      latest = item
    }
  }

  return <Card className="generation-preview" role="region" aria-labelledby="generation-preview-heading">
    <h2 id="generation-preview-heading" className="generation-preview-title">{title || '路线草稿'}</h2>
    <span className="visually-hidden" role="status">
      {latest ? `已生成 ${completed} 个等级。最近完成：${latest.fields.title}。` : ''}
    </span>
    <div className="generation-preview-scroll" ref={scrollArea} onScroll={updateFollowing} tabIndex={0} aria-label="流式路线正文">
      {goal && <p>{goal}</p>}
      {[...groups].map(([stage, group]) => {
        const stageTitle = previewText(items[`stage-${stage}`])
        return <div className="generation-preview-stage" key={stage}>
          {stageTitle && <h3>{stageTitle}</h3>}
          {group.length > 0 && <ul className="generation-node-list" role="list">
            {group.map((item) => <li className={`generation-node generation-node--${item.complete ? 'complete' : 'active'}`} key={previewKey(item)}>
              <GenerationLevel item={item} hasStageTitle={Boolean(stageTitle)} />
            </li>)}
          </ul>}
        </div>
      })}
    </div>
    {!following && <div className="generation-stream-footer">
      <Button className="button button--plain" type="button" onClick={followLatest}><ArrowDown size={15} aria-hidden="true" /> 跳到最新</Button>
    </div>}
  </Card>
}

function PlanningTimer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  return <span className="planning-timer">已用时 {Math.max(0, Math.floor((now - startedAt) / 1000))} 秒</span>
}

function EditRoadmapLink({ href, level = false }: { href: string; level?: boolean }) {
  return <ButtonLink className="button button--plain" href={href}><Pencil size={16} aria-hidden="true" /> {level ? '编辑等级' : '编辑路线'}</ButtonLink>
}

function Clarifications({ questions, resume, online }: {
  questions: ClarificationQuestion[]; resume: (answers: string[]) => void; online: boolean
}) {
  const [answers, setAnswers] = useState(() => questions.map(() => ''))
  function choose(index: number, text: string) {
    setAnswers(values => values.map((value, i) => i === index ? text : value))
  }
  return <form className="generation-questions" onSubmit={event => { event.preventDefault(); resume(answers.map(answer => answer.trim())) }}>
    <p>只回答你在意的问题，其他部分会按已有信息安排。</p>
    {questions.map(({ label, options }, index) => <fieldset key={index}>
      <legend>{label}</legend>
      <div>{options.map((text, i) => <Button key={i} type="button" aria-pressed={answers[index] === text}
        onClick={() => choose(index, answers[index] === text ? '' : text)}>{text}</Button>)}</div>
      <input type="text" maxLength={240} value={answers[index]} aria-label={label + ' 自填回答'}
        onChange={event => choose(index, event.target.value)} placeholder="也可以自己填写" />
    </fieldset>)}
    <div className="generation-actions">
      <Button type="submit" className="button button--primary" disabled={!online || !answers.some(value => value.trim())}>继续生成 <ArrowRight size={17} /></Button>
      <Button type="button" className="button button--plain" disabled={!online} onClick={() => resume([])}>跳过全部</Button>
    </div>
  </form>
}

function OutlinePanel({ state }: { state: GenerationCheckpoint }) {
  const { outline, written } = state
  if (!outline) return null
  const levels = new Map(written.map(level => [level.id, level]))
  return <details className="generation-trace" open>
    <summary><ChevronDown size={16} aria-hidden="true" />学习大纲<small>{written.length} / {outline.stages.flatMap(s => s.levels).length} 个等级</small></summary>
    <div className="generation-trace-content generation-outline">
      <p>{outline.goal}</p>
      {outline.stages.map(s => <section key={s.id}>
        <h3>{s.title}</h3>
        {s.levels.map(l => {
          const lesson = levels.get(l.id)
          const ready = lesson && !state.pending.includes(l.id)
          return <details key={l.id}>
            <summary>{l.title}{l.optional && '（选修）'}{ready && <Check size={15} aria-label="已编写" />}</summary>
            <p>{l.outcome}</p>
            {lesson && <>
              {lesson.modules.map(m => <div key={m.id}><strong>{m.title}</strong>
                {m.topics.map((item, i) => <p key={i}>{item.label} · {item.detail}</p>)}</div>)}
              <p><strong>练习</strong>　{lesson.exercise}</p>
              <p><strong>自查</strong>　{lesson.success}</p>
              <p><strong>复习</strong>　{lesson.review}</p>
            </>}
          </details>
        })}
      </section>)}
    </div>
  </details>
}

export function RoadmapGeneration({ topic, stage, generation, failure, retry, resume, cancel, hasKey, online, result }: {
  topic: string; stage: GenerationStage; generation: GenerationProgress; failure: GenerationFailure; retry: () => void; resume: (answers?: string[]) => void; cancel: () => void;
  hasKey: boolean; online: boolean; result?: SavedRoadmap;
}) {
  const completed = stage === 'complete' ? result : undefined
  const completedLinks = completed && savedRoadmapLinks(completed.id)
  const { saved, checkpoint, volatile, stageIndex, reasoning, reasoningTruncated, preview, modelPhase, planningStartedAt, retry: repair, validation } = generation
  const index = stages.findIndex(({ id }) => stage === id)
  const running = index !== -1
  const asking = stage === 'clarifying'
  const needsKey = !hasKey || (stage === 'error' && failure === 'unconfigured')
  const canRetry = TopicSchema.safeParse(topic).success
  const validationFailure = stage === 'error' && failure === 'invalid_result' ? validation : undefined
  const outline = checkpoint?.outline
  const count = outline?.stages.flatMap(s => s.levels).length
  const assessment = checkpoint?.report && quality(checkpoint.report)
  const summaries = [
    checkpoint?.profile && !checkpoint.profile.questions.length ? '目标已明确' : '',
    checkpoint?.sources ? checkpoint.sources.length + ' 条资料' : '',
    outline ? outline.stages.length + ' 个阶段' : '',
    checkpoint?.checked ? '已通过' : '',
    count && checkpoint?.written.length === count && !checkpoint.pending.length ? count + ' 个等级' : '',
    assessment?.passed ? '已通过' : '',
    saved === true ? '已存到浏览器' : '',
  ]
  const stepText = stage === 'writing' && outline && stageIndex !== undefined
    ? '正在编写第 ' + (stageIndex + 1) + ' / ' + outline.stages.length + ' 阶段 · ' + outline.stages[stageIndex].title
    : stages[index]?.active
  const status = stage === 'error' ? validationFailure
    ? '当前步骤已自动修正 ' + (validationFailure.attempts - 1) + ' 次，仍未通过校验。'
    : failures[failure]
    : stage === 'canceled' ? '已取消生成，已完成的步骤会保留在当前标签页。'
    : stage === 'idle' ? checkpoint?.calls === 32 ? failures.budget : checkpoint ? '发现未完成的路线，可从上次完成的步骤继续。' : canRetry ? '' : '先输入一个学习目标。'
    : stage === 'complete' ? saved === false ? '未能保存到浏览器。可在路线详情页下载备份。' : '路线已保存到此浏览器。'
    : asking ? '' : repair ? stepText + ' · 自动修正 ' + repair.current + '/' + repair.max
    : (checkpoint?.rounds ? '第 ' + checkpoint.rounds + ' 轮修正 · ' : '') + stepText
  const resumable = checkpoint && checkpoint.calls < 32 && !(stage === 'error' && failure === 'refusal')
  return <section className="generation-page generation-workbench">
    <div className="generation-topline">
      <ButtonLink className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> {topic ? '修改目标' : '返回学习路线'}</ButtonLink>
      {running && stage !== 'saving' && <Button className="button button--plain" type="button" onClick={cancel}>取消生成 <X size={16} aria-hidden="true" /></Button>}
      {completedLinks && <EditRoadmapLink href={completedLinks.edit()} />}
    </div>
    <h1 className="roadmap-heading" id="page-heading">{asking ? '再了解一下你的目标' : running ? '正在生成路线' : stage === 'complete' ? '路线已生成' : '生成学习路线'}</h1>
    {topic && <p className="generation-topic">{topic}</p>}
    {!asking && (running || summaries.some(Boolean)) && <Card className="generation-process">
      <ol className="generation-track" aria-label="生成阶段" role="list">
        {stages.map(({ id, label }, i) => {
          const done = i !== index && Boolean(summaries[i])
          const current = i === index
          const saveFailed = id === 'saving' && saved === false
          return <li key={id} aria-current={current ? 'step' : undefined} className={done ? 'is-past' : current ? 'is-running' : saveFailed ? 'is-failed' : ''}>
            <span className="generation-step-icon" aria-hidden="true">{done ? <Check size={14} /> : saveFailed ? <X size={14} /> : <span className="generation-current-dot" />}</span>
            <div className="generation-step-content"><strong>{label}</strong>
              {summaries[i] && <p className="generation-stage-summary">{summaries[i]}</p>}
            </div>
          </li>
        })}
      </ol>
      {running && <div className="generation-progress-status"><span>{status}</span>{checkpoint && <span>请求 {checkpoint.calls} / 32</span>}
        {planningStartedAt !== undefined && <PlanningTimer startedAt={planningStartedAt} />}
      </div>}
    </Card>}
    <span className="visually-hidden" role="status">{status}</span>
    {!running && ((stage !== 'complete' && status) || saved === false) && <Notice className="generation-status" role="group" tone={stage === 'error' ? 'destructive' : saved === false ? 'warning' : 'info'}>
      <div>{status}
        {validationFailure && <ul className="generation-validation-issues" aria-label="最后一次校验发现的问题">
          {validationFailure.issues.map(({ path, message }, i) => <li key={i}><strong>{modelIssueLocation(path)}：</strong>{message}</li>)}
        </ul>}
      </div>
    </Notice>}
    {!online && !running && stage !== 'complete' && canRetry && <Notice className="generation-status" tone="warning" role="status">连网后可生成路线。</Notice>}
    {volatile && !completed && <Notice tone="warning">浏览器无法暂存进度。刷新或关闭页面会丢失本次进度。</Notice>}
    {asking && checkpoint?.profile && !needsKey && <Clarifications questions={checkpoint.profile.questions} resume={resume} online={online} />}
    {!running && !completed && <div className="generation-actions">
      {needsKey && canRetry && <ButtonLink className="button button--primary" href={settingsLink('generate')} onClick={event => openSettings('generate', event)}>配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
      {!needsKey && canRetry && !asking && <>
        {resumable && <Button className="button button--primary" type="button" disabled={!online} onClick={() => resume()}>继续生成 <ArrowRight size={17} aria-hidden="true" /></Button>}
        <Button className={resumable ? 'button button--plain' : 'button button--primary'} type="button" disabled={!online} onClick={retry}>{checkpoint ? '重新开始' : '生成路线'}</Button>
      </>}
    </div>}
    {checkpoint && !asking && <>
      {checkpoint.profile?.assumptions.length ? <p className="generation-assumptions">默认安排　{checkpoint.profile.assumptions.join(' · ')}</p> : null}
      {!completed && !!checkpoint.feedback.length && <Notice tone="warning"><ul>{checkpoint.feedback.map((issue, i) => <li key={i}>{issue}</li>)}</ul></Notice>}
      {checkpoint.report && assessment && !assessment.passed && <details className="generation-trace" open={stage === 'error'}>
        <summary><ChevronDown size={16} />待修正的问题<small>{checkpoint.report.issues.length} 项</small></summary>
        <ul className="generation-issues">{checkpoint.report.issues.map((item, i) => <li key={i}>
          <strong>{item.scope === 'outline' ? '整体结构' : item.scope === 'stage' ? outline?.stages.find(s => s.id === item.target)?.title
            : outline?.stages.flatMap(s => s.levels).find(l => l.id === item.target)?.title}</strong>　{item.reason} {item.suggestion}
        </li>)}</ul>
      </details>}
      {!completed && <OutlinePanel state={checkpoint} />}
      {!!checkpoint.searches.length && <details className="generation-trace">
        <summary><ChevronDown size={16} />检索记录<small>{checkpoint.searches.length} 次检索</small></summary>
        <div className="generation-trace-content">{checkpoint.searches.map(search => <SearchCallPanel key={search.parameters.query} search={search} stage={stage} />)}</div>
      </details>}
    </>}
    {reasoning && <ReasoningPanel text={reasoning} truncated={reasoningTruncated} active={running && modelPhase === 'thinking'} />}
    {Object.keys(preview).length > 0 && <GenerationPreview items={preview} />}
    {completed && completedLinks && <RoadmapOverview embedded roadmap={completed.roadmap} links={completedLinks} toolbar={
      <div className="generation-actions">
        <ButtonLink className="button button--primary" href={completedLinks.overview}>查看路线详情 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
      </div>
    } />}
  </section>
}

export function SavedRoadmapPage({ entry, levelId, online, unsaved, onToggle, onDelete }: {
  entry: SavedRoadmap; levelId?: string; online: boolean; unsaved: boolean;
  onToggle: (id: string) => void; onDelete: () => Promise<boolean>;
}) {
  const { roadmap, completed } = entry
  const [deleting, setDeleting] = useState(false)
  const links = savedRoadmapLinks(entry.id)
  const levels = roadmap.stages.flatMap(({ levels }) => levels)
  const completedIds = new Set(completed)
  const { required, done, label } = requiredProgress(roadmap, completedIds)
  const next = required.find((level) => !completedIds.has(level.id) && level.prerequisites.every((id) => completedIds.has(id)))
  const active = levels.find(({ id }) => id === levelId)
  const related = COURSES_VISIBLE ? localCourseLinks(`${entry.topic} ${roadmap.title}`) : []
  const downloadAction = <Button className="button button--plain" type="button" onClick={() => downloadRoadmap(entry)}><Download size={16} aria-hidden="true" /> 下载</Button>
  const saveNotice = unsaved && <Notice tone="warning" role="status">此浏览器未能保存路线或进度。关闭前可下载备份。</Notice>
  return <>
    {levelId === undefined
      ? <RoadmapOverview roadmap={roadmap} links={links} toolbar={
        <div className="roadmap-detail-actions" role="group" aria-label="路线管理">
          <EditRoadmapLink href={links.edit()} />
          <Button className="button button--plain roadmap-delete" type="button" onClick={() => setDeleting(true)}><Trash2 size={16} aria-hidden="true" /> 删除路线</Button>
          {downloadAction}
        </div>
      } />
      : <RoadmapLevelPage roadmap={roadmap} links={links} levelId={levelId} online={online} notice={saveNotice} toolbar={active && (
        <div className="roadmap-detail-actions" role="group" aria-label="等级管理">
          <EditRoadmapLink href={links.edit(active.id)} level />
          <Button className="button button--primary" type="button" onClick={() => onToggle(active.id)} aria-pressed={completedIds.has(active.id)}><Check size={16} aria-hidden="true" /> {completedIds.has(active.id) ? '撤销完成' : '标记完成'}</Button>
          {unsaved && downloadAction}
        </div>
      )} />}
    {levelId === undefined && <Card className="saved-roadmap-controls" size="compact" role="region" aria-label="学习进度">
      {saveNotice}
      <div className="route-progress">
        <progress max={required.length} value={done} aria-label="必修学习进度" />
        <span aria-live="polite">{label}</span>
        {next && <ButtonLink href={links.level(next.id, levels.indexOf(next))}>下一步 <ArrowRight size={15} aria-hidden="true" /></ButtonLink>}
      </div>
    </Card>}
    {levelId === undefined && related.length > 0 && <section className="roadmap-home-section roadmap-related"><div className="roadmap-section-head"><h2>站内课程</h2></div><ul className="saved-roadmaps">{related.map(({ title, href }) => <li key={href}><a href={href}><BookOpen size={17} aria-hidden="true" /><span>{title}</span><ChevronRight size={17} aria-hidden="true" /></a></li>)}</ul></section>}
    {deleting && <RoadmapEditorDialog action={{ kind: 'delete', onDelete }} roadmap={roadmap} onClose={() => setDeleting(false)} />}
  </>
}
