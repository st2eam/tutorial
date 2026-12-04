import { ArrowDown, ArrowLeft, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Card } from '../beui/components/motion/card'
import type { Roadmap } from './schema'
import { scrollToRoadmapSection, type RoadmapLinks } from './roadmapNavigation'

function goToLevel(number: number) {
  scrollToRoadmapSection(`roadmap-level-${number}`)
}

export function RoadmapOverview({ roadmap, links }: { roadmap: Roadmap; links: RoadmapLinks }) {
  let total = 0
  const stages = roadmap.stages.map((stage) => {
    const start = total
    total += stage.levels.length
    return { ...stage, start, end: total - 1 }
  })
  const first = stages[0].levels[0]
  const range = (start: number, end: number) => start === end ? String(start) : `${start}–${end}`
  return <article className="example-roadmap">
    <header className="example-hero">
      <div className="example-hero-copy">
        <ButtonLink className="example-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 返回我的路线</ButtonLink>
        <h1 id="page-heading">{roadmap.title}</h1>
        <p>{roadmap.goal}</p>
        <div className="example-hero-actions">
          <Button variant="primary" type="button" onClick={() => goToLevel(0)}>探索学习路线 <ArrowDown size={16} aria-hidden="true" /></Button>
          <ButtonLink variant="secondary" href={links.level(first.id, 0)}>从第一级开始 <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink>
        </div>
      </div>
      <Card className="example-overview" role="complementary" aria-label="路线阶段概览">
        <h2>学习路线概览</h2><p>{total} 个等级 · {stages.length} 个阶段</p>
        <ol>{stages.map((stage, index) => <li key={stage.id} className={`roadmap-tone-${index}`}><span className="example-dot" /><strong>{stage.title}</strong><span>Level {range(stage.start, stage.end)}</span></li>)}</ol>
      </Card>
    </header>
    <section className="example-guide" aria-labelledby="example-guide-title"><div><h2 id="example-guide-title">按照自己的节奏，一步一步来。</h2><p>从适合自己的起点开始，逐级建立知识，并通过实践巩固。</p></div><div className="example-guide-items"><p><strong>找到起点</strong><span>从你当前的知识水平开始。</span></p><p><strong>专注一关</strong><span>按顺序掌握每个阶段的主题。</span></p><p><strong>动手实践</strong><span>将学到的知识应用于实际项目。</span></p></div></section>
    <section className="example-map" aria-labelledby="example-map-title">
      <div className="example-map-heading"><div><h2 id="example-map-title">{total} 个等级，一条完整路线。</h2><p>按顺序探索从基础知识到工程实践的各个阶段。</p></div><span>LEVEL 0 — {total - 1}</span></div>
      <nav className="example-level-nav" aria-label="跳转到路线等级">{stages.flatMap((stage, index) => stage.levels.map((level, offset) => {
        const number = stage.start + offset
        return <Button key={level.id} className={`roadmap-tone-${index}`} type="button" onClick={() => goToLevel(number)} aria-label={`跳转到 Level ${number}: ${level.title}`}>{number}</Button>
      }))}</nav>
      <div className="example-legend">{stages.map((stage, index) => <span key={stage.id} className={`roadmap-tone-${index}`}><i />{stage.title}</span>)}</div>
      <div className="example-stages">{stages.map((stage, index) => <section className={`example-stage roadmap-tone-${index}`} key={stage.id} aria-labelledby={`roadmap-stage-${index}`}>
        <div className="example-stage-label"><h3 id={`roadmap-stage-${index}`}>{stage.title}</h3><p>LEVEL {range(stage.start, stage.end)}</p></div>
        <div className="example-level-list">{stage.levels.map((level, offset) => {
          const number = stage.start + offset
          return <div className="example-level" id={`roadmap-level-${number}`} key={level.id}>
            <span className="example-level-number" aria-hidden="true">{number}</span>
            <details className="example-level-card"><summary><span className="example-level-content"><small>LEVEL {number}{level.optional ? ' · 选修' : ''}</small><strong>{level.title}</strong><span>{level.outcome}</span><span className="example-level-meta">查看本级学习内容</span></span><ChevronDown className="example-chevron" size={20} aria-hidden="true" /></summary><div className="example-level-extra"><p>查看本级的学习主题与动手练习。</p><ButtonLink className="route-back" href={links.level(level.id, number)}>查看本级详情 <ArrowUpRight size={15} aria-hidden="true" /></ButtonLink></div></details>
          </div>
        })}</div>
      </section>)}</div>
    </section>
    <footer className="example-footer"><strong>准备开始自己的学习路线？</strong><p>选择一个目标，生成适合自己的学习阶段。</p><ButtonLink variant="primary" href="#/">创建我的路线 <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink></footer>
  </article>
}
