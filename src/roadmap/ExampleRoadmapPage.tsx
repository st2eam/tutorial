import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Card } from '../beui/components/motion/card'
import type { Roadmap } from './schema'
import { scrollToRoadmapSection, type RoadmapLinks } from './roadmapNavigation'

function goToLevel(number: number) {
  scrollToRoadmapSection(`roadmap-level-${number}`)
}

export function RoadmapOverview({ roadmap, links, toolbar, embedded = false }: {
  roadmap: Roadmap; links: RoadmapLinks; toolbar?: ReactNode; embedded?: boolean
}) {
  let total = 0
  const stages = roadmap.stages.map((stage) => {
    const start = total
    total += stage.levels.length
    return { ...stage, start, end: total - 1 }
  })
  const first = stages[0].levels[0]
  const StageTitle = embedded ? 'h4' : 'h3'
  const range = (start: number, end: number) => start === end ? String(start) : `${start}–${end}`
  const backLink = <ButtonLink className="example-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 返回我的路线</ButtonLink>
  return <article className={`example-roadmap${embedded ? ' example-roadmap--embedded' : ''}`} aria-labelledby={embedded ? 'generation-result-title' : undefined}>
    {!embedded && toolbar && <div className="roadmap-top-bar roadmap-overview-toolbar">{backLink}{toolbar}</div>}
    {embedded ? <header className="generation-result-header">
      <h2 id="generation-result-title">{roadmap.title}</h2>
      <p>{roadmap.goal}</p>
      {toolbar}
    </header> : <header className={`example-hero${toolbar ? ' example-hero--managed' : ''}`}>
      <div className="example-hero-copy">
        {!toolbar && backLink}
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
    </header>}
    <section className="example-map" aria-labelledby="example-map-title">
      {embedded ? <h3 className="visually-hidden" id="example-map-title">路线地图</h3> : <>
        <div className="example-map-heading"><div><h2 id="example-map-title">{total} 个等级，一条完整路线。</h2><p>按顺序探索从基础知识到工程实践的各个阶段。</p></div><span>LEVEL 0 — {total - 1}</span></div>
      <nav className="example-level-nav" aria-label="跳转到路线等级">{stages.flatMap((stage, index) => stage.levels.map((level, offset) => {
        const number = stage.start + offset
        return <Button key={level.id} className={`roadmap-tone-${index}`} type="button" onClick={() => goToLevel(number)} aria-label={`跳转到 Level ${number}: ${level.title}`}>{number}</Button>
      }))}</nav>
      <div className="example-legend">{stages.map((stage, index) => <span key={stage.id} className={`roadmap-tone-${index}`}><i />{stage.title}</span>)}</div>
      </>}
      <div className="example-stages">{stages.map((stage, index) => <section className={`example-stage roadmap-tone-${index}`} key={stage.id} aria-labelledby={`roadmap-stage-${index}`}>
        <div className="example-stage-label"><StageTitle id={`roadmap-stage-${index}`}>{stage.title}</StageTitle>{!embedded && <p>LEVEL {range(stage.start, stage.end)}</p>}</div>
        <div className="example-level-list">{stage.levels.map((level, offset) => {
          const number = stage.start + offset
          return <div className="example-level" id={`roadmap-level-${number}`} key={level.id}>
            <span className="example-level-number" aria-hidden="true">{number}</span>
            <details className="example-level-card">
              <summary><span className="example-level-content">{(!embedded || level.optional) && <small>{embedded ? '选修' : `LEVEL ${number}${level.optional ? ' · 选修' : ''}`}</small>}<strong>{level.title}</strong><span>{level.outcome}</span>{!embedded && <span className="example-level-meta">查看本级学习内容</span>}</span><ChevronDown className="example-chevron" size={20} aria-hidden="true" /></summary>
              <div className="example-level-reveal">
                <div className="example-level-extra"><p>查看本级的学习主题与动手练习。</p><ButtonLink className="route-back" href={links.level(level.id, number)}>查看本级详情 <ArrowUpRight size={15} aria-hidden="true" /></ButtonLink></div>
              </div>
            </details>
          </div>
        })}</div>
      </section>)}</div>
    </section>
  </article>
}
