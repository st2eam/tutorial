import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Circle, Download, Guitar, Music2, X } from 'lucide-react'
import { localCourseLinks } from './localCourses'
import { TOPIC_LIMIT, TopicSchema, type GenerationFailure, type Roadmap, type RoadmapNode, type SavedRoadmap } from './schema'
import { downloadRoadmap } from './storage'
import type { GenerationStage } from './useRoadmaps'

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

export function RoadmapHome({ topic, onTopic, onStart, enabled, online, busy, entries, readError, hasStarted }: {
  topic: string; onTopic: (topic: string) => void; onStart: () => void; enabled: boolean; online: boolean; busy: boolean;
  entries: SavedRoadmap[]; readError: boolean; hasStarted: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (TopicSchema.safeParse(topic).success && !busy && online) onStart()
  }
  return <div className="roadmap-home">
    {enabled ? <section className="roadmap-intro">
      <h1 className="roadmap-heading" id="page-heading">你想学什么？</h1>
      <form className="topic-form" onSubmit={submit}>
        <div className="topic-composer">
          <textarea ref={input} aria-labelledby="page-heading" placeholder="例如：从零开始学摄影，能拍好人像" name="topic" rows={3} maxLength={TOPIC_LIMIT} value={topic} onChange={(event) => onTopic(event.target.value)} required />
          <div className="topic-actions">
            {!online && <span role="status">离线时无法生成</span>}
            {busy ? <a className="button button--primary" href="#/generate">查看生成进度 <ArrowRight size={17} aria-hidden="true" /></a>
              : <button className="button button--primary" type="submit" disabled={!online || !TopicSchema.safeParse(topic).success}>生成路线 <ArrowRight size={17} aria-hidden="true" /></button>}
          </div>
        </div>
        <div className="topic-examples" aria-label="学习目标示例">
          {examples.map((example) => <button key={example} type="button" onClick={() => { onTopic(example); input.current?.focus() }}>{example}</button>)}
        </div>
      </form>
    </section> : <section className="roadmap-intro roadmap-intro--static">
      <h1 className="roadmap-heading" id="page-heading">今天，学一点什么？</h1>
      <p>路线生成仅在本机版开放。</p>
    </section>}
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
    <section className="roadmap-home-section" aria-labelledby="home-courses">
      <div className="roadmap-section-head"><h2 id="home-courses">课程</h2><a href={hasStarted ? '#/today' : '#/skills'}>{hasStarted ? '继续学习' : '浏览课程'} <ArrowRight size={16} aria-hidden="true" /></a></div>
      <ul className="home-courses">{courses.map(({ title, description, href, Icon }) => <li key={href}>
        <a href={href}><Icon size={25} strokeWidth={1.45} aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span><ArrowUpRight size={18} aria-hidden="true" /></a>
      </li>)}</ul>
    </section>
  </div>
}

const stages = [
  { id: 'searching', label: '搜索学习资料' },
  { id: 'planning', label: '编排学习路线' },
  { id: 'saving', label: '保存到此浏览器' },
] as const

const failures: Record<GenerationFailure, string> = {
  unconfigured: 'DeepSeek 密钥缺失或无效。配置密钥后再试。',
  bad_request: '无法读取这个学习目标，请修改后再试。',
  busy: '有一条路线正在生成，稍后再试。',
  search: '没有找到可引用的学习资料。可以把目标描述得更具体，再试一次。',
  refusal: '这项请求无法生成学习路线。可以修改目标后再试。',
  invalid_result: '路线数据没有通过校验，请重试。',
  timeout: '生成超时。请重试，或缩小学习范围。',
  unavailable: '暂时无法完成生成。请检查本机服务、API 凭据和网络。',
}

export function RoadmapGeneration({ topic, stage, failure, retry, cancel, enabled, online, latestId }: {
  topic: string; stage: GenerationStage; failure: GenerationFailure; retry: () => void; cancel: () => void;
  enabled: boolean; online: boolean; latestId?: string;
}) {
  const index = stages.findIndex(({ id }) => stage === id)
  const running = stage === 'connecting' || index !== -1
  const status = !enabled ? '路线生成仅在本机版开放。'
    : stage === 'connecting' ? '正在连接本机服务。'
    : stage === 'error' ? failures[failure]
    : stage === 'canceled' ? '已取消生成。'
    : stage === 'idle' ? topic ? '没有正在运行的任务。' : '先输入一个学习目标。'
    : ''
  return <section className="generation-page">
    <a className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 修改目标</a>
    <h1 className="roadmap-heading" id="page-heading">{running ? '正在生成路线' : stage === 'complete' ? '路线已生成' : '生成学习路线'}</h1>
    {topic && <p className="generation-topic">{topic}</p>}
    {running && <ol className="generation-track" aria-label="生成阶段">
      {stages.map(({ id, label }, i) => <li key={id} aria-current={i === index ? 'step' : undefined} className={i < index ? 'is-past' : i === index ? 'is-running' : ''}>
        <span className="generation-step-icon">{i < index ? <Check size={14} aria-hidden="true" /> : <span>{i + 1}</span>}</span><span>{label}</span>
      </li>)}
    </ol>}
    <p className={index !== -1 ? 'visually-hidden' : 'generation-status'} role="status">{index !== -1 ? stages[index].label : status}</p>
    <div className="generation-actions">
      {running && stage !== 'saving' && <button className="button button--plain" type="button" onClick={cancel}>取消生成 <X size={16} aria-hidden="true" /></button>}
      {enabled && stage === 'error' && failure === 'unconfigured' && <a className="button button--primary" href="#/settings">配置 DeepSeek 密钥 <ArrowRight size={17} aria-hidden="true" /></a>}
      {enabled && !running && stage !== 'complete' && TopicSchema.safeParse(topic).success && <button className={`button ${stage === 'error' && failure === 'unconfigured' ? 'button--plain' : 'button--primary'}`} type="button" disabled={!online} onClick={retry}>重新生成 <ArrowRight size={17} aria-hidden="true" /></button>}
      {stage === 'complete' && latestId && <a className="button button--primary" href={`#/roadmap/${latestId}`}>查看路线 <ArrowRight size={17} aria-hidden="true" /></a>}
    </div>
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
  const query = '(min-width: 850px)'
  const [desktop, setDesktop] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const sync = () => setDesktop(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return desktop
}

export function RoadmapDetail({ entry, online, unsaved, onToggle }: { entry: SavedRoadmap; online: boolean; unsaved: boolean; onToggle: (id: string) => void }) {
  const { roadmap, completed } = entry
  const desktop = useDesktopMap()
  const nodes = roadmap.stages.flatMap(({ nodes }) => nodes)
  const completedIds = new Set(completed)
  const { required, done, label } = requiredProgress(roadmap, completedIds)
  const next = required.find((node) => !completedIds.has(node.id) && node.prerequisites.every((id) => completedIds.has(id)))
  const [selected, setSelected] = useState<string | null>(next?.id ?? nodes[0].id)
  const { board, paths } = useConnectors(roadmap, desktop)
  const active = nodes.find(({ id }) => id === selected)
  const sources = new Map(roadmap.sources.map((source) => [source.id, source]))
  const related = localCourseLinks(`${entry.topic} ${roadmap.title}`)
  const chooseNode = (id: string) => {
    setSelected(id)
    document.getElementById(`node-${id}`)?.focus()
  }
  const details = active ? <section className="node-details" id="node-details" aria-labelledby="node-title">
    <div className="node-details-title"><h2 id="node-title" tabIndex={-1}>{active.title}</h2><button className="node-close" type="button" aria-label="收起节点详情" onClick={() => { setSelected(null); document.getElementById(`node-${active.id}`)?.focus() }}><X size={18} aria-hidden="true" /></button></div>
    <p>{active.outcome}</p>
    {active.prerequisites.length > 0 && <div className="node-detail-section"><h3>先学</h3><ul className="node-prereqs">{active.prerequisites.map((id) => <li key={id}><button type="button" onClick={() => chooseNode(id)}>{nodes.find((node) => node.id === id)?.title} <ChevronRight size={14} aria-hidden="true" /></button></li>)}</ul></div>}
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
    <button className={`button node-done ${completedIds.has(active.id) ? 'button--plain' : 'button--primary'}`} type="button" onClick={() => onToggle(active.id)}>
      <Check size={17} aria-hidden="true" /> {completedIds.has(active.id) ? '撤销完成' : '标记完成'}
    </button>
  </section> : null

  return <article className="roadmap-detail">
    <header className="roadmap-detail-header">
      <div className="roadmap-detail-top"><a className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 我的路线</a>
        <button className="button button--plain" type="button" onClick={() => downloadRoadmap(entry)}><Download size={16} aria-hidden="true" /> 下载</button></div>
      <h1 className="roadmap-heading" id="page-heading">{roadmap.title}</h1>
      <p>{roadmap.goal}</p>
      {unsaved && <p className="route-storage-error" role="status">此浏览器未能保存路线或进度。关闭前可下载备份。</p>}
    </header>
    <div className="route-progress">
      <progress max={required.length} value={done} aria-label="必修学习进度" />
      <span aria-live="polite">{label}</span>
      {next && <button type="button" onClick={() => chooseNode(next.id)}>下一步 <ArrowDown size={15} aria-hidden="true" /></button>}
    </div>
    <div className={`route-workspace${desktop ? ' route-workspace--wide' : ''}`}>
      <div className="roadmap-board" ref={board}>
        {desktop && <svg className="roadmap-edges" aria-hidden="true">{paths.map(({ from, to, optional, d }) => <path key={`${from}:${to}`} className={`${optional ? 'is-optional' : ''}${selected === to || selected === from ? ' is-related' : ''}`} d={d} />)}</svg>}
        {roadmap.stages.map((stage, index) => <section className="map-stage" key={stage.id} aria-labelledby={`stage-${stage.id}`}>
          <h2 id={`stage-${stage.id}`}><span>{String(index + 1).padStart(2, '0')}</span>{stage.title}</h2>
          <div className="map-stage-rows">{(desktop ? stageRows(stage.nodes) : [stage.nodes]).map((row, rowIndex) => <ul className="map-row" key={rowIndex}>
            {row.map((node) => <li key={node.id}>
              <button id={`node-${node.id}`} data-node-id={node.id} type="button" className="map-node" aria-expanded={selected === node.id} aria-controls={selected === node.id ? 'node-details' : undefined} onClick={(event) => {
                const open = selected !== node.id
                setSelected(open ? node.id : null)
                if (open && desktop && event.detail === 0) requestAnimationFrame(() => document.getElementById('node-title')?.focus())
              }}>
                {completedIds.has(node.id) ? <Check size={16} aria-hidden="true" /> : <Circle className={node.optional ? 'is-optional' : ''} size={12} aria-hidden="true" />}
                <span>{node.title}</span>{node.optional && <small>选修</small>}
                {completedIds.has(node.id) && <span className="visually-hidden">已完成</span>}
                <ChevronRight className="map-node-arrow" size={15} aria-hidden="true" />
              </button>
              {!desktop && selected === node.id && details}
            </li>)}
          </ul>)}</div>
        </section>)}
      </div>
      {desktop && <div className="route-detail-column">{details}</div>}
    </div>
    {related.length > 0 && <section className="roadmap-home-section roadmap-related"><div className="roadmap-section-head"><h2>站内课程</h2></div><ul className="saved-roadmaps">{related.map(({ title, href }) => <li key={href}><a href={href}><BookOpen size={17} aria-hidden="true" /><span>{title}</span><ChevronRight size={17} aria-hidden="true" /></a></li>)}</ul></section>}
  </article>
}
