import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Circle, Download, Guitar, Music2, Pencil, Trash2, X } from 'lucide-react'
import { COURSES_VISIBLE } from '../courseVisibility'
import { Button, ButtonLink } from '../beui/Button'
import { RoadmapEditor, type RoadmapEditorAction } from './RoadmapEditor'
import { localCourseLinks } from './localCourses'
import { TOPIC_LIMIT, TopicSchema, type GenerationFailure, type Roadmap, type RoadmapNode, type SavedRoadmap } from './schema'
import { downloadRoadmap } from './storage'
import { previewKey, type NodePreview, type RoadmapPreview } from './deepSeekStream'
import type { GenerationProgress, GenerationStage } from './useRoadmaps'

const courses = [
  { title: '尤克里里', description: '指弹、弹唱与曲谱练习', href: '#/skill/ukulele', Icon: Guitar },
  { title: '半音阶口琴', description: '《天空之城》开头乐句', href: '#/skill/chromatic-harmonica', Icon: Music2 },
]

const examples = ['零基础学前端，做一个个人网站', '学尤克里里指弹']

function requiredProgress(roadmap: Roadmap, completedIds: ReadonlySet<string>) {
  const required = roadmap.stages.flatMap(({ nodes }) => nodes.filter(({ optional }) => !optional))
  const done = required.filter(({ id }) => completedIds.has(id)).length
  return { required, done, label: done === required.length ? '必修已完成' : `必修 ${done}/${required.length}` }
}

export function RoadmapHome({ topic, onTopic, onStart, hasKey, online, busy, entries, readError, hasStarted }: {
  topic: string; onTopic: (topic: string) => void; onStart: () => void; hasKey: boolean; online: boolean; busy: boolean;
  entries: SavedRoadmap[]; readError: boolean; hasStarted: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (TopicSchema.safeParse(topic).success && !busy && online) onStart()
  }
  return <div className="roadmap-home">
    <section className="roadmap-intro">
      <h1 className="roadmap-heading" id="page-heading">你想学什么？</h1>
      <form className="topic-form" onSubmit={submit}>
        <div className="topic-composer">
          <textarea ref={input} aria-labelledby="page-heading" placeholder="例如：从零开始学摄影，能拍好人像" name="topic" rows={3} maxLength={TOPIC_LIMIT} value={topic} onChange={(event) => onTopic(event.target.value)} required />
          <div className="topic-actions">
            {!online && <span role="status">离线时无法生成</span>}
            {busy ? <ButtonLink className="button button--primary" href="#/generate">查看生成进度 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
              : !hasKey ? <ButtonLink className="button button--primary" href="#/settings">配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
                : <Button className="button button--primary" type="submit" disabled={!online || !TopicSchema.safeParse(topic).success}>生成路线 <ArrowRight size={17} aria-hidden="true" /></Button>}
          </div>
        </div>
        <div className="topic-examples" aria-label="学习目标示例">
          {examples.map((example) => <Button key={example} type="button" onClick={() => { onTopic(example); input.current?.focus() }}>{example}</Button>)}
        </div>
      </form>
    </section>
    <a className="example-entry" href="#/example"><span><small>探索示例路线</small><strong>AI 工程师学习路线</strong><span>从基础到生产环境，探索 16 个等级。</span></span><ArrowRight size={21} aria-hidden="true" /></a>
    {entries.length > 0 || readError ? <section className="roadmap-home-section" aria-labelledby="saved-roadmaps">
      <div className="roadmap-section-head"><h2 id="saved-roadmaps">我的路线</h2></div>
      {readError && <p role="status">暂时无法读取此浏览器中的路线。</p>}
      <ul className="saved-roadmaps">{entries.map((entry) => {
        const { label } = requiredProgress(entry.roadmap, new Set(entry.completed))
        return <li key={entry.id}><a href={`#/roadmap/${entry.id}`}>
          <span>{entry.roadmap.title}</span><small>{label}</small><ChevronRight size={17} aria-hidden="true" />
        </a></li>
      })}</ul>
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
  return item?.kind === 'node' ? undefined : item?.text
}

function GenerationNode({ item, stageTitle }: { item: NodePreview; stageTitle?: string }) {
  const { fields } = item
  return <>
    <div className="generation-node-heading">
      <span>{item.complete ? <Check size={15} aria-hidden="true" /> : null}{item.complete ? '已生成' : '正在生成'}</span>
      {stageTitle && <span>{stageTitle}</span>}
    </div>
    <h3>{fields.title || '学习节点'}</h3>
    {summaryFields.some(({ field }) => fields[field]) && <dl>
      {summaryFields.map(({ field, label }) => fields[field] && <div key={field}>
        <dt>{label}</dt><dd>{fields[field]}</dd>
      </div>)}
    </dl>}
  </>
}

function GenerationPreview({ items, planning }: { items: Record<string, RoadmapPreview>; planning: boolean }) {
  const title = previewText(items.title)
  const goal = previewText(items.goal)
  const nodes = Object.values(items).filter((item): item is NodePreview => item.kind === 'node')
  const last = nodes[nodes.length - 1]
  const active = planning && last && !last.complete ? last : undefined
  const completed = nodes.filter((item) => item.complete).reverse()
  const latest = completed[0]
  const stageTitle = (stage: number) => previewText(items[`stage-${stage}`])

  return <section className="generation-preview" aria-labelledby="preview-heading">
    <div className="generation-preview-heading">
      <h2 id="preview-heading">{planning ? '路线草稿' : '节点摘要'}</h2>
      {latest && <span>{completed.length} 个节点已生成</span>}
    </div>
    {planning && <span className="visually-hidden" role="status">
      {latest ? `已生成 ${completed.length} 个节点。最近完成：${latest.fields.title}。` : ''}
    </span>}
    {title && <p className="generation-preview-title">{title}</p>}
    {goal && <p>{goal}</p>}
    {active && <div className="generation-node generation-node--active" key={previewKey(active)}>
      <GenerationNode item={active} stageTitle={stageTitle(active.stage)} />
    </div>}
    {latest && <ul className="generation-node-list" aria-label="已生成的节点，最新在前" role="list">
      {completed.map((item) => <li className="generation-node generation-node--complete" key={previewKey(item)}>
        <GenerationNode item={item} stageTitle={stageTitle(item.stage)} />
      </li>)}
    </ul>}
  </section>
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
  const planSummary = plan ? `已编排 ${plan.stages} 个阶段、${plan.nodes} 个节点。${plan.first ? `从「${plan.first}」开始。` : ''}` : ''
  const saveSummary = saved === true ? '已保存到此浏览器。'
    : saved === false ? '未能保存。本次仍可查看路线，并在详情页下载备份。' : ''
  const summaries = [searchSummary, planSummary, saveSummary]
  const status = stage === 'error' ? failures[failure]
    : stage === 'canceled' ? '已取消生成。'
    : stage === 'idle' ? topic ? '没有正在运行的任务。' : '先输入一个学习目标。'
    : stage === 'complete' ? saveSummary
    : [summaries[index - 1], stages[index]?.label].filter(Boolean).join(' ')
  return <section className="generation-page">
    <a className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 修改目标</a>
    <h1 className="roadmap-heading" id="page-heading">{running ? '正在生成路线' : stage === 'complete' ? '路线已生成' : '生成学习路线'}</h1>
    {topic && <p className="generation-topic">{topic}</p>}
    {(running || summaries.some(Boolean)) && <ol className="generation-track" aria-label="生成阶段">
      {stages.map(({ id, label }, i) => {
        const done = Boolean(summaries[i]) && !(id === 'saving' && saved === false)
        return <li key={id} aria-current={i === index ? 'step' : undefined} className={done ? 'is-past' : i === index ? 'is-running' : ''}>
          <span className="generation-step-icon" aria-hidden="true">{done ? <Check size={14} /> : i + 1}</span>
          <div className="generation-step-content"><span>{label}</span>
            {summaries[i] && <p className="generation-stage-summary">{summaries[i]}</p>}
            {id === 'planning' && stage === 'planning' && Object.keys(preview).length === 0 && <p>正在准备第一个学习节点。</p>}
          </div>
        </li>
      })}
    </ol>}
    <p className={running || stage === 'complete' ? 'visually-hidden' : 'generation-status'} role="status">{status}</p>
    <div className="generation-actions">
      {running && stage !== 'saving' && <Button className="button button--plain" type="button" onClick={cancel}>取消生成 <X size={16} aria-hidden="true" /></Button>}
      {!running && stage !== 'complete' && needsKey && <ButtonLink className="button button--primary" href="#/settings">配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
      {!running && stage !== 'complete' && hasKey && TopicSchema.safeParse(topic).success && <Button className={`button ${needsKey ? 'button--plain' : 'button--primary'}`} type="button" disabled={!online} onClick={retry}>重新生成 <ArrowRight size={17} aria-hidden="true" /></Button>}
      {stage === 'complete' && latestId && <ButtonLink className="button button--primary" href={`#/roadmap/${latestId}`}>查看路线 <ArrowRight size={17} aria-hidden="true" /></ButtonLink>}
    </div>
    {Object.keys(preview).length > 0 && <GenerationPreview items={preview} planning={stage === 'planning'} />}
  </section>
}

type Connector = { from: string; to: string; optional: boolean; d: string }
type Link = { from: string; to: string; optional: boolean; start: DOMRect; end: DOMRect }

function portPositions(groups: Map<string, Link[]>, side: 'start' | 'end') {
  const other = side === 'start' ? 'end' : 'start'
  const positions = new Map<Link, number>()
  for (const links of groups.values()) {
    links.sort((a, b) => a[other].left - b[other].left || a[other].top - b[other].top)
    links.forEach((link, index) => {
      const fraction = 0.2 + 0.6 * (index + 1) / (links.length + 1)
      positions.set(link, link[side].left + link[side].width * fraction)
    })
  }
  return positions
}

function measureConnectors(root: HTMLDivElement, buttons: Map<string | undefined, HTMLButtonElement>, roadmap: Roadmap): Connector[] {
  const bounds = root.getBoundingClientRect()
  const left = bounds.left + root.clientLeft
  const top = bounds.top + root.clientTop
  const rectangles = new Map(Array.from(buttons, ([id, button]) => [id, button.getBoundingClientRect()]))
  const rows = new Set(Array.from(rectangles.values(), ({ top }) => top))
  const incoming = new Map<string, Link[]>()
  const outgoing = new Map<string, Link[]>()
  const links: Link[] = []
  for (const { nodes } of roadmap.stages) {
    for (const { id, prerequisites, optional } of nodes) {
      const end = rectangles.get(id)
      if (!end) continue
      for (const from of prerequisites) {
        const start = rectangles.get(from)
        if (!start) continue
        const link = { from, to: id, optional, start, end }
        links.push(link)
        const entering = incoming.get(id) ?? []
        const leaving = outgoing.get(from) ?? []
        entering.push(link)
        leaving.push(link)
        incoming.set(id, entering)
        outgoing.set(from, leaving)
      }
    }
  }
  const starts = portPositions(outgoing, 'start')
  const ends = portPositions(incoming, 'end')
  const longLinks = links.filter(({ start, end }) => [...rows].some((row) => row >= start.bottom && row < end.top))
  const gutters = new Map(longLinks.map((link, index) => [link, root.clientWidth - 4 - 15 * (index + 1) / (longLinks.length + 1)]))

  return links.map((link) => {
    const { from, to, optional, start, end } = link
    const sx = (starts.get(link) ?? start.left + start.width / 2) - left
    const tx = (ends.get(link) ?? end.left + end.width / 2) - left
    const sy = start.bottom - top
    const ty = end.top - top
    const middle = (sy + ty) / 2
    const gutter = gutters.get(link)
    // Adjacent rows connect directly. Links that skip a row run outside the node columns.
    const d = gutter === undefined
      ? `M ${sx} ${sy} C ${sx} ${middle}, ${tx} ${middle}, ${tx} ${ty}`
      : `M ${sx} ${sy} C ${sx} ${sy + 15}, ${gutter} ${sy}, ${gutter} ${sy + 16} V ${ty - 16} C ${gutter} ${ty}, ${tx} ${ty - 15}, ${tx} ${ty}`
    return { from, to, optional, d }
  })
}

function useConnectors(roadmap: Roadmap, desktop: boolean) {
  const board = useRef<HTMLDivElement>(null)
  const [paths, setPaths] = useState<Connector[]>([])
  useLayoutEffect(() => {
    const root = board.current
    if (!root || !desktop) return
    const buttons = new Map(Array.from(root.querySelectorAll<HTMLButtonElement>('[data-node-id]')).map((button) => [button.dataset.nodeId, button]))
    const measure = () => setPaths(measureConnectors(root, buttons, roadmap))
    const resize = new ResizeObserver(measure)
    resize.observe(root)
    for (const button of buttons.values()) resize.observe(button)
    measure()
    return () => resize.disconnect()
  }, [roadmap, desktop])
  return { board, paths }
}

function stageRows(nodes: RoadmapNode[]) {
  const levels = new Map<string, number>()
  const rows: RoadmapNode[][] = []
  for (const node of nodes) {
    const row = Math.max(0, ...node.prerequisites.map((id) => (levels.get(id) ?? -1) + 1))
    levels.set(node.id, row)
    ;(rows[row] ??= []).push(node)
  }
  return rows
}

function useDesktopMap() {
  const query = '(min-width: 900px)'
  const [desktop, setDesktop] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const sync = () => setDesktop(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return desktop
}

export function RoadmapDetail({ entry, online, unsaved, onToggle, onEdit, onDelete }: {
  entry: SavedRoadmap; online: boolean; unsaved: boolean; onToggle: (id: string) => void;
  onEdit: (change: (roadmap: Roadmap) => Roadmap) => Promise<boolean>; onDelete: () => Promise<boolean>;
}) {
  const { roadmap, completed } = entry
  const [editor, setEditor] = useState<RoadmapEditorAction>()
  const desktop = useDesktopMap()
  const nodes = roadmap.stages.flatMap(({ nodes }) => nodes)
  const completedIds = new Set(completed)
  const { required, done, label } = requiredProgress(roadmap, completedIds)
  const next = required.find((node) => !completedIds.has(node.id) && node.prerequisites.every((id) => completedIds.has(id)))
  const [selected, setSelected] = useState<string | null>(next?.id ?? nodes[0].id)
  const { board, paths } = useConnectors(roadmap, desktop)
  const active = nodes.find(({ id }) => id === selected)
  const sources = new Map(roadmap.sources.map((source) => [source.id, source]))
  const related = COURSES_VISIBLE ? localCourseLinks(`${entry.topic} ${roadmap.title}`) : []
  const chooseNode = (id: string) => {
    setSelected(id)
    document.getElementById(`node-${id}`)?.focus()
  }
  const details = active ? <section className="node-details" id="node-details" aria-labelledby="node-title">
    <div className="node-details-title">
      <h2 id="node-title" tabIndex={-1}>{active.title}</h2>
      <div className="node-detail-actions">
        <Button className="node-edit" type="button" onClick={() => setEditor({ kind: 'node', node: active })}><Pencil size={14} aria-hidden="true" /> 编辑节点</Button>
        <Button className="node-close" type="button" aria-label="收起节点详情" onClick={() => { setSelected(null); document.getElementById(`node-${active.id}`)?.focus() }}><X size={18} aria-hidden="true" /></Button>
      </div>
    </div>
    <p>{active.outcome}</p>
    {active.prerequisites.length > 0 && <div className="node-detail-section"><h3>先学</h3><ul className="node-prereqs">{active.prerequisites.map((id) => <li key={id}><Button type="button" onClick={() => chooseNode(id)}>{nodes.find((node) => node.id === id)?.title} <ChevronRight size={14} aria-hidden="true" /></Button></li>)}</ul></div>}
    <div className="node-detail-section"><h3>练习</h3><p>{active.exercise}</p></div>
    <div className="node-detail-section"><h3>完成标准</h3><p>{active.success}</p></div>
    <div className="node-detail-section"><h3>复习</h3><p>{active.review}</p></div>
    <div className="node-detail-section"><h3>学习资料</h3><ul className="node-sources">{active.resources.map(({ sourceId, use }) => {
      const source = sources.get(sourceId)
      return source ? <li key={sourceId}>
        {online ? <a href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight size={14} aria-hidden="true" /></a> : <span>{source.title}</span>}
        <p>{use}</p>
      </li> : null
    })}</ul>{!online && <p className="offline-sources">联网后可打开来源。</p>}</div>
    <Button className={`button node-done ${completedIds.has(active.id) ? 'button--plain' : 'button--primary'}`} type="button" onClick={() => onToggle(active.id)}>
      <Check size={17} aria-hidden="true" /> {completedIds.has(active.id) ? '撤销完成' : '标记完成'}
    </Button>
  </section> : null

  return <article className="roadmap-detail">
    <header className="roadmap-detail-header">
      <div className="roadmap-detail-top">
        <a className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 我的路线</a>
        <div className="roadmap-detail-actions">
          <Button className="button button--plain" type="button" onClick={() => setEditor({ kind: 'route' })}><Pencil size={16} aria-hidden="true" /> 编辑路线</Button>
          <Button className="button button--plain" type="button" onClick={() => downloadRoadmap(entry)}><Download size={16} aria-hidden="true" /> 下载</Button>
          <Button className="button button--plain roadmap-delete" aria-label="删除路线" type="button" onClick={() => setEditor({ kind: 'delete' })}><Trash2 size={16} aria-hidden="true" /> 删除</Button>
        </div>
      </div>
      <h1 className="roadmap-heading" id="page-heading">{roadmap.title}</h1>
      <p>{roadmap.goal}</p>
      {unsaved && <p className="route-storage-error" role="status">此浏览器未能保存路线或进度。关闭前可下载备份。</p>}
    </header>
    <div className="route-progress">
      <progress max={required.length} value={done} aria-label="必修学习进度" />
      <span aria-live="polite">{label}</span>
      {next && <Button type="button" onClick={() => chooseNode(next.id)}>下一步 <ArrowDown size={15} aria-hidden="true" /></Button>}
    </div>
    <nav className="dynamic-stage-nav" aria-label="跳转到路线阶段">{roadmap.stages.map((stage, index) => <Button key={stage.id} type="button" className={`roadmap-tone-${index % 7}`} onClick={() => document.getElementById(`stage-${stage.id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })} aria-label={`跳转到阶段 ${index + 1}：${stage.title}`}>{index + 1}</Button>)}</nav>
    <div className={`route-workspace${desktop ? ' route-workspace--wide' : ''}`}>
      <div className="roadmap-board" ref={board}>
        {desktop && <svg className="roadmap-edges" aria-hidden="true">{paths.map(({ from, to, optional, d }) => <path key={`${from}:${to}`} className={`${optional ? 'is-optional' : ''}${selected === to || selected === from ? ' is-related' : ''}`} d={d} />)}</svg>}
        {roadmap.stages.map((stage, index) => <section className={`map-stage roadmap-tone-${index % 7}`} key={stage.id} aria-labelledby={`stage-${stage.id}`}>
          <h2 id={`stage-${stage.id}`}><span>{String(index + 1).padStart(2, '0')}</span>{stage.title}</h2>
          <div className="map-stage-rows">{(desktop ? stageRows(stage.nodes) : [stage.nodes]).map((row, rowIndex) => <ul className="map-row" key={rowIndex}>
            {row.map((node) => <li key={node.id}>
              <Button id={`node-${node.id}`} data-node-id={node.id} type="button" className="map-node" aria-expanded={selected === node.id} aria-controls={selected === node.id ? 'node-details' : undefined} onClick={(event) => {
                const open = selected !== node.id
                setSelected(open ? node.id : null)
                if (open && desktop && event.detail === 0) requestAnimationFrame(() => document.getElementById('node-title')?.focus())
              }}>
                {completedIds.has(node.id) ? <Check size={16} aria-hidden="true" /> : <Circle className={node.optional ? 'is-optional' : ''} size={12} aria-hidden="true" />}
                <span>{node.title}</span>{node.optional && <small>选修</small>}
                {completedIds.has(node.id) && <span className="visually-hidden">已完成</span>}
                <ChevronRight className="map-node-arrow" size={15} aria-hidden="true" />
              </Button>
              {!desktop && selected === node.id && details}
            </li>)}
          </ul>)}</div>
        </section>)}
      </div>
      {desktop && <div className="route-detail-column">{details}</div>}
    </div>
    {related.length > 0 && <section className="roadmap-home-section roadmap-related"><div className="roadmap-section-head"><h2>站内课程</h2></div><ul className="saved-roadmaps">{related.map(({ title, href }) => <li key={href}><a href={href}><BookOpen size={17} aria-hidden="true" /><span>{title}</span><ChevronRight size={17} aria-hidden="true" /></a></li>)}</ul></section>}
    {editor && <RoadmapEditor action={editor} roadmap={roadmap} onClose={() => setEditor(undefined)} onEdit={onEdit} onDelete={onDelete} />}
  </article>
}
