import { ArrowDown, ArrowLeft, ArrowRight, ChevronDown, Layers3 } from 'lucide-react'
import { exampleStages } from './exampleRoadmap'
import { levelZeroModules } from './levelZeroData'
import { otherLevelData } from './otherLevelData'

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}

export function ExampleLevelZero({ number }: { number: number }) {
  const level = exampleStages.flatMap(stage => stage.levels).find(item => item.number === number)
  if (!level) return <article className="level-zero"><h1>找不到这个等级</h1><a href="#/example">返回路线总览</a></article>
  const modules = number === 0 ? levelZeroModules : otherLevelData[number] ?? []
  return <article className="level-zero">
    <nav className="level-zero-breadcrumb" aria-label="面包屑"><a href="#/example"><ArrowLeft size={15} /> 返回路线总览</a><span>/</span><span>Level {number}</span></nav>
    <nav className="level-zero-levels" aria-label="路线等级"><span>等级</span>{Array.from({ length: 16 }, (_, n) => n === number ? <span key={n} className="is-current" aria-current="page">{n}</span> : <a key={n} href={`#/example-level/${n}`} aria-label={`查看第 ${n} 级`}>{n}</a>)}</nav>
    <header className="level-zero-hero"><div><span className="level-zero-label">拾艺原创路线 · LEVEL {number}</span><h1 id="page-heading">{level.title}</h1><p>{level.description}</p><div className="level-zero-facts"><span><Layers3 size={16} />{modules.length} 个模块</span><span>学习内容可按自己的节奏安排</span></div><button type="button" onClick={() => scrollToId('level-modules')}>浏览学习内容 <ArrowDown size={16} /></button></div><aside><span>学习路线</span><strong>{number}<span> / 15</span></strong><p>沿着路线逐步积累，用实践检验所学。</p><div className="level-zero-progress" aria-hidden="true"><i style={{ width: `${(number + 1) / 16 * 100}%` }} /></div><small>当前处于第 {number + 1} 个等级，共 16 个等级</small></aside></header>
    <section id="level-modules" className="level-zero-section"><div className="level-zero-heading"><div><span>学习内容</span><h2>从理解到动手实践。</h2><p>展开模块和主题，查看每一步的学习建议。</p></div><span>{modules.length} 个模块</span></div><div className="level-zero-modules">{modules.map((module, index) => <details className="level-zero-module" key={module.id} id={`level-module-${index}`}>
      <summary><span className="level-zero-module-number">{String(index + 1).padStart(2, '0')}</span><span className="level-zero-module-heading"><small>模块 {index + 1}</small><strong>{module.title}</strong><span>{module.topics.length} 个主题</span></span><ChevronDown className="level-zero-chevron" size={20} aria-hidden="true" /></summary>
      <div className="level-zero-topics">{module.topics.map((topic, topicIndex) => <details className="level-zero-topic" key={`${topic.label}-${topicIndex}`}><summary><span>{topic.label}</span><ChevronDown size={16} aria-hidden="true" /></summary><p>{topic.detail}</p></details>)}</div>
    </details>)}</div></section>
    <footer className="level-zero-footer"><a href="#/example"><ArrowLeft size={16} /> 返回完整路线</a>{number < 15 && <a href={`#/example-level/${number + 1}`}>下一个等级：{exampleStages.flatMap(stage => stage.levels)[number + 1].title} <ArrowRight size={16} /></a>}</footer>
  </article>
}
