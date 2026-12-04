import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Layers3 } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Card } from '../beui/components/motion/card'
import type { Roadmap } from './schema'
import { scrollToRoadmapSection, type RoadmapLinks } from './roadmapNavigation'

type ContentTopic = { label: string; content: ReactNode }

function ModuleDisclosure({ title, number, topics }: { title: string; number: number; topics: ContentTopic[] }) {
  return <details className="level-zero-module" open>
    <summary><span className="level-zero-module-number">{String(number).padStart(2, '0')}</span><span className="level-zero-module-heading"><small>模块 {number}</small><strong>{title}</strong><span>{topics.length} 个主题</span></span><ChevronDown className="level-zero-chevron" size={20} aria-hidden="true" /></summary>
    <div className="level-zero-topics">{topics.map(({ label, content }, index) => <details className="level-zero-topic" key={index} open><summary><span>{label}</span><ChevronDown size={16} aria-hidden="true" /></summary>{content}</details>)}</div>
  </details>
}

export function RoadmapLevelPage({ roadmap, levelId, links, online, label = '学习路线', toolbar, notice }: {
  roadmap: Roadmap; levelId: string; links: RoadmapLinks; online: boolean; label?: string; toolbar?: ReactNode; notice?: ReactNode;
}) {
  const levels = roadmap.stages.flatMap(({ levels }) => levels)
  const number = levels.findIndex(({ id }) => id === levelId)
  if (number === -1) return <article className="level-zero"><h1 id="page-heading">找不到这个等级</h1><ButtonLink className="route-back" href={links.overview}>返回路线总览</ButtonLink></article>
  const level = levels[number]
  const next = levels[number + 1]
  const supplemental: ContentTopic[] = []
  if (level.prerequisites.length) supplemental.push({ label: '先学', content: <ul>{level.prerequisites.map((id) => {
    const priorNumber = levels.findIndex((item) => item.id === id)
    return <li key={id}><a href={links.level(id, priorNumber)}>{levels[priorNumber].title} <ArrowUpRight size={14} aria-hidden="true" /></a></li>
  })}</ul> })
  for (const [label, detail] of [['练习', level.exercise], ['完成标准', level.success], ['复习', level.review]] as const) {
    if (detail) supplemental.push({ label, content: <p>{detail}</p> })
  }
  if (level.resources.length) {
    const sources = new Map(roadmap.sources.map((source) => [source.id, source]))
    supplemental.push({ label: '学习资料', content: <>
      <ul>{level.resources.map(({ sourceId, use }) => {
        const source = sources.get(sourceId)
        if (!source) return null
        return <li key={sourceId}>{online ? <a href={source.url} target="_blank" rel="noreferrer">{source.title} <ArrowUpRight size={14} aria-hidden="true" /></a> : <strong>{source.title}</strong>}<p>{use}</p></li>
      })}</ul>
      {!online && <p>联网后可打开来源。</p>}
    </> })
  }
  const moduleCount = level.modules.length + Number(supplemental.length > 0)
  return <article className="level-zero">
    <div className="roadmap-top-bar">
      <nav className="level-zero-breadcrumb" aria-label="面包屑"><ButtonLink className="route-back" href={links.overview}><ArrowLeft size={15} aria-hidden="true" /> 返回路线总览</ButtonLink><span aria-hidden="true">/</span><span>Level {number}</span></nav>
      {toolbar}
    </div>
    {notice}
    <nav className="level-zero-levels" aria-label="路线等级"><span>等级</span>{levels.map(({ id }, n) => n === number ? <span key={id} className="is-current" aria-current="page">{n}</span> : <ButtonLink key={id} href={links.level(id, n)} aria-label={`查看第 ${n} 级`}>{n}</ButtonLink>)}</nav>
    <header className="level-zero-hero"><div><span className="level-zero-label">{label} · LEVEL {number}</span><h1 id="page-heading">{level.title}</h1><p>{level.outcome}</p><div className="level-zero-facts"><span><Layers3 size={16} />{moduleCount} 个模块</span><span>学习内容可按自己的节奏安排</span></div><Button variant="primary" type="button" onClick={() => scrollToRoadmapSection('level-modules')}>浏览学习内容 <ArrowDown size={16} aria-hidden="true" /></Button></div><Card className="level-zero-overview" role="complementary" aria-label="当前等级进度"><span>学习路线</span><strong>{number}<span> / {levels.length - 1}</span></strong><p>沿着路线逐步积累，用实践检验所学。</p><div className="level-zero-progress" aria-hidden="true"><i style={{ width: `${(number + 1) / levels.length * 100}%` }} /></div><small>当前处于第 {number + 1} 个等级，共 {levels.length} 个等级</small></Card></header>
    <section id="level-modules" className="level-zero-section"><div className="level-zero-heading"><div><span>学习内容</span><h2>从理解到动手实践。</h2></div><span>{moduleCount} 个模块</span></div>
      <div className="level-zero-modules">{level.modules.map((module, index) => <ModuleDisclosure key={module.id} title={module.title} number={index + 1} topics={module.topics.map(({ label, detail }) => ({ label, content: <p>{detail}</p> }))} />)}
        {supplemental.length > 0 && <ModuleDisclosure title="练习与资料" number={moduleCount} topics={supplemental} />}
      </div>
    </section>
    <footer className="level-zero-footer"><ButtonLink className="route-back" href={links.overview}><ArrowLeft size={16} aria-hidden="true" /> 返回完整路线</ButtonLink>{next && <ButtonLink className="route-back" href={links.level(next.id, number + 1)}>下一个等级：{next.title} <ArrowRight size={16} aria-hidden="true" /></ButtonLink>}</footer>
  </article>
}
