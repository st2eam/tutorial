import { ArrowDown, ArrowLeft, ArrowUpRight, ChevronDown } from 'lucide-react'
import { exampleStages } from './exampleRoadmap'

function goToLevel(number: number) {
  document.getElementById(`example-level-${number}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}

export function ExampleRoadmap() {
  return <article className="example-roadmap">
    <header className="example-hero">
      <div className="example-hero-copy">
        <a className="example-back" href="#/"><ArrowLeft size={16} /> 返回我的路线</a>
        <h1 id="page-heading">从基础到生产环境，一步步掌握 AI 工程。</h1>
        <p>从软件工程基础出发，经过大语言模型、检索、智能体和生产部署，探索一条完整的 AI 工程学习路线。</p>
        <div className="example-hero-actions"><button type="button" onClick={() => goToLevel(0)}>探索学习路线 <ArrowDown size={16} /></button><a href="#/example-level/0">从第一级开始 <ArrowUpRight size={16} /></a></div>
      </div>
      <aside className="example-overview" aria-label="路线阶段概览">
        <h2>学习路线概览</h2><p>16 个等级 · 7 个阶段</p>
        <ol>{exampleStages.map((stage, index) => <li key={stage.title} className={`roadmap-tone-${index}`}><span className="example-dot" /><strong>{stage.title}</strong><span>Level {stage.levels[0].number}–{stage.levels[stage.levels.length - 1].number}</span></li>)}</ol>
      </aside>
    </header>
    <section className="example-guide" aria-labelledby="example-guide-title"><div><h2 id="example-guide-title">按照自己的节奏，一步一步来。</h2><p>从适合自己的起点开始，逐级建立知识，并通过实践巩固。</p></div><div className="example-guide-items"><p><strong>找到起点</strong><span>从你当前的知识水平开始。</span></p><p><strong>专注一关</strong><span>按顺序掌握每个阶段的主题。</span></p><p><strong>动手实践</strong><span>将学到的知识应用于实际项目。</span></p></div></section>
    <section className="example-map" aria-labelledby="example-map-title">
      <div className="example-map-heading"><div><h2 id="example-map-title">16 个等级，一条完整路线。</h2><p>按顺序探索从基础知识到工程实践的各个阶段。</p></div><span>LEVEL 0 — 15</span></div>
      <nav className="example-level-nav" aria-label="跳转到路线等级">{exampleStages.flatMap((stage, index) => stage.levels.map((level) => <button key={level.number} className={`roadmap-tone-${index}`} type="button" onClick={() => goToLevel(level.number)} aria-label={`跳转到 Level ${level.number}: ${level.title}`}>{level.number}</button>))}</nav>
      <div className="example-legend">{exampleStages.map((stage, index) => <span key={stage.title} className={`roadmap-tone-${index}`}><i />{stage.title}</span>)}</div>
      <div className="example-stages">{exampleStages.map((stage, index) => <section className={`example-stage roadmap-tone-${index}`} key={stage.title} aria-labelledby={`example-stage-${index}`}>
        <div className="example-stage-label"><h3 id={`example-stage-${index}`}>{stage.title}</h3><p>LEVEL {stage.levels[0].number}–{stage.levels[stage.levels.length - 1].number}</p></div>
        <div className="example-level-list">{stage.levels.map((level) => <div className="example-level" id={`example-level-${level.number}`} key={level.number}>
          <span className="example-level-number" aria-hidden="true">{level.number}</span>
          <details className="example-level-card"><summary><span className="example-level-content"><small>LEVEL {level.number}</small><strong>{level.title}</strong><span>{level.description}</span><span className="example-level-meta">查看本级学习内容</span></span><ChevronDown className="example-chevron" size={20} aria-hidden="true" /></summary><div className="example-level-extra"><p>查看本级的学习主题与动手练习。</p><a href={`#/example-level/${level.number}`}>查看本级详情 <ArrowUpRight size={15} /></a></div></details>
        </div>)}</div>
      </section>)}</div>
    </section>
    <footer className="example-footer"><strong>准备开始自己的学习路线？</strong><p>选择一个目标，生成适合自己的学习阶段。</p><a href="#/">创建我的路线 <ArrowUpRight size={16} /></a></footer>
  </article>
}
