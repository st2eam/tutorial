import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Button, ButtonLink } from './beui/Button'
import { SPRING_TABS } from './beui/lib/ease'
import { Notice } from './beui/Notice'
import { observeTouchFeedback } from './beui/touchFeedback'
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, CheckCircle2, ChevronRight,
  Clock3, ExternalLink, Github, Guitar, Home, LockKeyhole, Music2,
  Pause, Play, Plus, RotateCcw, Settings, Shapes, Sparkles, Sprout, Volume2, X,
} from 'lucide-react'
import { CHORDS, findSong, findTask, SONGS, STAGES, FINGERSTYLE_STAGES, CASTLE_STAGES, type ChordName, type Song, type SongKind } from './data/course'
import { CATEGORIES, findGuidedCourse, findSkill, GUIDED_COURSES, SKILLS, type GuidedCourse, type GuidedReference } from './data/catalog'
import { COURSE_SCORE_MANIFEST } from './data/score-manifest'
import { ScorePlayer } from './components/ScorePlayer'
import { InteractivePractice } from './components/InteractivePractice'
import { SettingsPage, type InstallPrompt } from './components/SettingsPage'
import { findInteractiveCourse, INTERACTIVE_COURSES } from './data/interactive-course'
import { COURSES_VISIBLE } from './courseVisibility'
import { DeepSeekSettings } from './roadmap/DeepSeekSettings'
import { RoadmapGeneration, RoadmapHome, SavedRoadmapPage } from './roadmap/RoadmapPages'
import { RoadmapDraftRecovery, RoadmapEditorPage } from './roadmap/RoadmapEditor'
import { emptyEditDraft } from './roadmap/roadmapEditDraft'
import { useRoadmapDraftStore } from './roadmap/useRoadmapEditDraft'
import type { EditRoadmap, ReviseModule } from './roadmap/RoadmapRevision'
import type { SavedRoadmap } from './roadmap/schema'
import { RoadmapOverview } from './roadmap/ExampleRoadmapPage'
import { RoadmapLevelPage } from './roadmap/ExampleLevelZero'
import { featuredRoadmap } from './roadmap/exampleRoadmap'
import { exampleLinks, openSettings, type SettingsSource } from './roadmap/roadmapNavigation'
import { useRoadmaps } from './roadmap/useRoadmaps'
import {
  currentGuidedLesson, currentTask, emptyProgress, exportBackup, getGuidedProgress, getSongProgress,
  getInteractiveProgress, updateInteractiveProgress,
  isGuidedCourseCompleted, isSongCompleted, loadProgress, markSongRoute, recordFeedback,
  recordGuidedFeedback, saveProgress, startGuidedCourse, startSong,
  type TaskFeedback, type UserProgress,
} from './lib/progress'

const PAGES = ['home', 'generate', 'roadmap', 'example', 'example-level', 'example-level-0', 'today', 'practice', 'skills', 'skill', 'songs', 'song', 'score', 'lesson', 'workshop', 'guided-course', 'growth', 'settings'] as const
type Page = typeof PAGES[number]
function isAppWindow() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
const NAV_ITEMS = [
  { id: 'today', label: '继续学习', Icon: Home },
  { id: 'skills', label: '课程', Icon: BookOpen },
  { id: 'growth', label: '进度', Icon: Sprout },
] as const
const ROADMAP_NAV = [{ id: 'home', label: '学习路线', Icon: Home }] as const
const SETTINGS_NAV = { id: 'settings', label: '设置', Icon: Settings } as const
const REPOSITORY_URL = 'https://github.com/st2eam/tutorial'
const COURSE_PAGES: Page[] = ['skills', 'skill', 'songs', 'song', 'score', 'lesson', 'workshop', 'guided-course']
const HIDDEN_COURSE_PAGES: Page[] = [...COURSE_PAGES, 'today', 'practice', 'growth']

function setPage(page: Page) {
  window.location.hash = `/${page}`
  window.scrollTo(0, 0)
}

function setRoute(page: Page, id?: string) {
  window.location.hash = `/${page}${id ? `/${encodeURIComponent(id)}` : ''}`
  window.scrollTo(0, 0)
}

function setScoreRoute(songId: string, bar?: number, visit = 1) {
  const suffix = bar ? `?bar=${bar}&visit=${visit}` : ''
  window.location.hash = `/score/${encodeURIComponent(songId)}${suffix}`
  window.scrollTo(0, 0)
}

function setLessonRoute(songId: string, stage: number, bar: number, visit: number) {
  window.location.hash = `/lesson/${encodeURIComponent(songId)}/stage-${stage}?bar=${bar}&visit=${visit}`
  window.scrollTo(0, 0)
}

function Brand() {
  return <span className="brand">
    <img className="brand-mark" src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" />
    <span className="brand-name">拾艺</span>
  </span>
}

function Artwork({ song, large = false }: { song: Song; large?: boolean }) {
  return <div className={`artwork artwork--${song.palette} ${large ? 'artwork--large' : ''}`} aria-hidden="true">
    <span className="artwork-note artwork-note--one">♪</span>
    <span className="artwork-note artwork-note--two">·</span>
    <svg viewBox="0 0 180 120" focusable="false">
      <path className="art-hill art-hill--back" d="M0 94Q35 48 75 81T180 58v62H0z" />
      <path className="art-hill art-hill--front" d="M0 105Q47 77 91 97t89-20v43H0z" />
      <circle className="art-sun" cx="136" cy="30" r="14" />
      <path className="art-line" d="M27 82c17-20 37-28 64-25M107 43c11 3 21 9 29 17" />
    </svg>
    <span className="artwork-caption">{song.mood.split(' · ')[1] ?? '练习曲目'}</span>
  </div>
}

function ChordDiagramGraphic({ name, compact = false }: { name: ChordName; compact?: boolean }) {
  const chord = CHORDS[name]
  const xPositions = compact ? [12, 38, 64, 90] : [30, 58, 86, 114]
  const yStart = compact ? 15 : 31
  const fretGap = compact ? 17 : 22
  const left = compact ? 12 : 30
  const right = compact ? 90 : 114
  const viewBox = compact ? '0 0 102 104' : '0 0 144 150'
  return <svg className={compact ? 'chord-graphic chord-graphic--compact' : 'chord-graphic'} viewBox={viewBox} role="img" aria-label={`${name} 和弦指法图：${chord.hint}`}>
    {xPositions.map((x) => <line key={`s${x}`} x1={x} x2={x} y1={yStart} y2={yStart + fretGap * 4} className="chord-string" />)}
    {[0, 1, 2, 3, 4].map((fret) => <line key={`f${fret}`} x1={left} x2={right} y1={yStart + fret * fretGap} y2={yStart + fret * fretGap} className={fret === 0 ? 'chord-nut' : 'chord-fret'} />)}
    {chord.frets.map((fret, stringIndex) => <text key={`open${stringIndex}`} x={xPositions[stringIndex]} y={compact ? 11 : 22} textAnchor="middle" className="chord-open">{fret === 0 ? '○' : ''}</text>)}
    {chord.frets.map((fret, stringIndex) => fret > 0 ? <g key={`dot${stringIndex}`}>
      <circle cx={xPositions[stringIndex]} cy={yStart + (fret - 0.5) * fretGap} r={compact ? 7 : 7.5} className="chord-dot" />
      <text x={xPositions[stringIndex]} y={yStart + (fret - 0.5) * fretGap + 3} textAnchor="middle" className="chord-finger">{chord.fingers[stringIndex]}</text>
    </g> : null)}
    {['G', 'C', 'E', 'A'].map((stringName, index) => <text key={stringName} x={xPositions[index]} y={compact ? 101 : 139} textAnchor="middle" className="chord-string-name">{stringName}</text>)}
  </svg>
}

function ChordDiagram({ name, onClick, large = false }: { name: ChordName; onClick?: () => void; large?: boolean }) {
  const chord = CHORDS[name]
  const content = <>
    <div className="chord-title"><strong>{name}</strong><span>和弦图</span></div>
    <ChordDiagramGraphic name={name} />
    <p>{chord.hint}</p>
  </>
  if (onClick) return <Button className="chord-card" type="button" onClick={onClick} aria-label={`放大查看 ${name} 和弦指法图`}>
    {content}<span className="chord-zoom-label">点按放大</span>
  </Button>
  return <div className={`chord-card ${large ? 'chord-card--large' : ''}`}>{content}</div>
}

function Metronome({ initialBpm, timeSignature, tempoUnit = 'quarter' }: { initialBpm: number; timeSignature: Song['timeSignature']; tempoUnit?: 'quarter' | 'dotted-quarter' }) {
  const [bpm, setBpm] = useState(initialBpm)
  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState(0)
  const audioRef = useRef<AudioContext | null>(null)
  const beatRef = useRef(0)
  const enabled = typeof window !== 'undefined' && 'AudioContext' in window
  const compoundMeter = timeSignature === '6/8' && tempoUnit === 'dotted-quarter'
  const clickCount = compoundMeter ? 2 : timeSignature === '6/8' ? 6 : Number(timeSignature.split('/')[0])
  const beatCount = timeSignature === '6/8' ? 6 : Number(timeSignature.split('/')[0])
  const accents = compoundMeter ? [0] : timeSignature === '6/8' ? [0, 3] : [0]

  useEffect(() => {
    if (!running || !enabled) return
    const context = audioRef.current ?? new AudioContext()
    audioRef.current = context
    void context.resume()
    const tick = () => {
      const currentBeat = beatRef.current % clickCount
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = accents.includes(currentBeat) ? 1000 : 700
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(accents.includes(currentBeat) ? 0.22 : 0.12, context.currentTime + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.075)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start()
      oscillator.stop(context.currentTime + 0.08)
      beatRef.current += 1
      setBeat(currentBeat)
    }
    tick()
    const timer = window.setInterval(tick, 60000 / bpm)
    return () => window.clearInterval(timer)
  }, [bpm, beatCount, clickCount, compoundMeter, enabled, running])

  return <section className="metronome" aria-label="节拍器">
    <div className="metronome-head"><div><span className="eyebrow">练习工具</span><h3>节拍器</h3>{compoundMeter && <small>6/8 · 每小节 2 个附点四分拍</small>}</div><Volume2 size={19} aria-hidden="true" /></div>
    <div className="beat-dots" aria-label={compoundMeter ? `当前第 ${beat + 1} 个附点四分音符强拍，6/8 每小节两拍` : `当前拍点 ${beat + 1}，${timeSignature}循环`}>{Array.from({ length: beatCount }, (_, item) => <span className={`${running && beat === (compoundMeter ? item / 3 : item) && (!compoundMeter || item % 3 === 0) ? 'beat-dot beat-dot--active' : 'beat-dot'} ${accents.includes(item) || (compoundMeter && item % 3 === 0) ? 'beat-dot--accent' : ''}`} key={item} />)}</div>
    <div className="tempo-control">
      <Button className="icon-button" type="button" aria-label="降低每分钟拍数" onClick={() => setBpm((value) => Math.max(40, value - 2))}><span aria-hidden="true">−</span></Button>
      <div className="tempo-number"><strong>{bpm}</strong><span>BPM</span></div>
      <Button className="icon-button" type="button" aria-label="提高每分钟拍数" onClick={() => setBpm((value) => Math.min(180, value + 2))}><Plus size={17} /></Button>
    </div>
    <Button className="button button--secondary metronome-toggle" type="button" onClick={() => setRunning((value) => !value)} disabled={!enabled}>
      {running ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}{running ? '暂停节拍' : enabled ? '开始节拍' : '此浏览器不支持音频'}
    </Button>
  </section>
}

function SongCard({ song, progress, onClick, featured = false }: { song: Song; progress: UserProgress; onClick: () => void; featured?: boolean }) {
  const item = getSongProgress(progress, song)
  const done = isSongCompleted(song, item)
  const percent = Math.round(item.completedTaskIds.length / song.tasks.length * 100)
  const status = done ? '已完成' : item.completedTaskIds.length ? '进行中' : '待开始'
  return <Button className={`song-card ${featured ? 'song-card--featured' : ''}`} type="button" onClick={onClick}>
    <Artwork song={song} large={featured} />
    <div className="song-card-content">
      <div className="song-title-row"><div><h3>{song.title}</h3><p>{song.artist} <span>·</span> {song.mood}</p></div>{featured && <span className="pill pill--recommend">推荐起点</span>}</div>
      <p className="song-description">{song.intro}</p>
      <div className="chord-chips">{song.kind === 'fingerstyle' ? <span>High-G · 指弹独奏</span> : song.chords.slice(0, 6).map((chord) => <span key={chord}>{chord}</span>)}</div>
      <div className="song-card-foot"><span>{status}</span><span>{item.completedTaskIds.length ? `${percent}% 完成` : song.fit}</span><ChevronRight size={17} aria-hidden="true" /></div>
      <div className="progress-track" aria-label={`${song.title}课程进度 ${percent}%`}><span style={{ width: `${percent}%` }} /></div>
    </div>
  </Button>
}

function App() {
  useEffect(observeTouchFeedback, [])
  const initialRoute = readRoute()
  const [progress, setProgress] = useState<UserProgress>(COURSES_VISIBLE ? loadProgress : emptyProgress)
  const [page, setCurrentPage] = useState<Page>(initialRoute.page)
  const [settingsSource, setSettingsSource] = useState(initialRoute.settingsSource)
  const [selectedSongId, setSelectedSongId] = useState<string | null>(() => ['song', 'score', 'lesson'].includes(initialRoute.page) ? initialRoute.id ?? null : findSong(progress.activeCourseId)?.id ?? null)
  const [lessonStage, setLessonStage] = useState<number | undefined>(initialRoute.lessonStage)
  const [routeBar, setRouteBar] = useState<number | undefined>(initialRoute.bar)
  const [routeVisit, setRouteVisit] = useState<number>(initialRoute.visit ?? 1)
  const [selectedSkillId, setSelectedSkillId] = useState(initialRoute.page === 'skill' ? initialRoute.id ?? 'ukulele' : 'ukulele')
  const [selectedGuidedCourseId, setSelectedGuidedCourseId] = useState<string | null>(() => initialRoute.page === 'guided-course' ? initialRoute.id ?? null : null)
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string | null>(() => initialRoute.page === 'workshop' ? initialRoute.id ?? null : null)
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(initialRoute.page === 'roadmap' ? initialRoute.id : undefined)
  const [selectedRoadmapLevel, setSelectedRoadmapLevel] = useState(initialRoute.levelId)
  const [editingRoadmap, setEditingRoadmap] = useState(initialRoute.roadmapEdit === true)
  const [exampleLevel, setExampleLevel] = useState(initialRoute.page === 'example-level' ? Number(initialRoute.id) : 0)
  const roadmaps = useRoadmaps()
  const roadmapDrafts = useRoadmapDraftStore()
  const latestRoadmap = roadmaps.entries.find(({ id }) => id === roadmaps.latestId)
  const selectedRoadmap = roadmaps.entries.find(({ id }) => id === selectedRoadmapId)
  const roadmapView = editingRoadmap ? `${selectedRoadmapId}/edit/${selectedRoadmapLevel ?? ''}`
    : selectedRoadmapLevel === undefined ? selectedRoadmapId : `${selectedRoadmapId}/level/${selectedRoadmapLevel}`
  const view = `${page}:${page === 'example-level' ? exampleLevel : page === 'settings' ? settingsSource ?? '' : roadmapView ?? ''}`
  const previousView = useRef(view)
  const main = useRef<HTMLElement>(null)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number>()
  const [updateReady, setUpdateReady] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt>()
  const [appInstalled, setAppInstalled] = useState(isAppWindow)
  const [offlineReady, setOfflineReady] = useState(() => Boolean(navigator.serviceWorker?.controller))

  useEffect(() => {
    const sync = () => {
      const route = readRoute()
      setSettingsSource(route.settingsSource)
      if (route.hiddenCourse) window.history.replaceState(window.history.state, '', '#/')
      setCurrentPage(route.page)
      window.scrollTo(0, 0)
      setLessonStage(route.lessonStage)
      setRouteBar(route.bar)
      setRouteVisit(route.visit ?? 1)
      if (route.page === 'song' || route.page === 'score' || route.page === 'lesson') setSelectedSongId(route.id ?? null)
      if (route.page === 'skill') setSelectedSkillId(route.id ?? 'ukulele')
      if (route.page === 'guided-course') setSelectedGuidedCourseId(route.id ?? null)
      if (route.page === 'workshop') setSelectedWorkshopId(route.id ?? null)
      setSelectedRoadmapId(route.page === 'roadmap' ? route.id : undefined)
      setSelectedRoadmapLevel(route.levelId)
      setEditingRoadmap(route.roadmapEdit === true)
      if (route.page === 'example-level') setExampleLevel(Number(route.id))
    }
    if (readRoute().hiddenCourse) sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    if (previousView.current !== view && !(page === 'settings' && settingsSource)) main.current?.focus({ preventScroll: true })
    previousView.current = view
  }, [page, settingsSource, view])

  useEffect(() => {
    const onlineChange = () => setOnline(navigator.onLine)
    let registration: ServiceWorkerRegistration | undefined
    let updateFound: (() => void) | undefined
    window.addEventListener('online', onlineChange)
    window.addEventListener('offline', onlineChange)
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((result) => {
        registration = result
        if (registration.waiting && navigator.serviceWorker.controller) setUpdateReady(true)
        updateFound = () => {
          const worker = registration?.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) setUpdateReady(true)
          })
        }
        registration.addEventListener('updatefound', updateFound)
      }).catch(() => undefined)
    }
    return () => {
      window.removeEventListener('online', onlineChange)
      window.removeEventListener('offline', onlineChange)
      if (registration && updateFound) registration.removeEventListener('updatefound', updateFound)
    }
  }, [])

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)')
    const retainInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPrompt)
    }
    const markInstalled = () => {
      setAppInstalled(true)
      setInstallPrompt(undefined)
    }
    const updateDisplayMode = () => { if (isAppWindow()) markInstalled() }
    const updateOffline = () => setOfflineReady(Boolean(navigator.serviceWorker?.controller))
    window.addEventListener('beforeinstallprompt', retainInstallPrompt)
    window.addEventListener('appinstalled', markInstalled)
    displayMode.addEventListener('change', updateDisplayMode)
    navigator.serviceWorker?.addEventListener('controllerchange', updateOffline)
    updateOffline()
    return () => {
      window.removeEventListener('beforeinstallprompt', retainInstallPrompt)
      window.removeEventListener('appinstalled', markInstalled)
      displayMode.removeEventListener('change', updateDisplayMode)
      navigator.serviceWorker?.removeEventListener('controllerchange', updateOffline)
    }
  }, [])

  useEffect(() => {
    if (COURSES_VISIBLE) saveProgress(progress)
  }, [progress])

  const activeSong = findSong(progress.activeCourseId)
  const activeGuidedCourse = findGuidedCourse(progress.activeCourseId)
  const selectedSong = findSong(selectedSongId)
  const activeSongProgress = activeSong ? getSongProgress(progress, activeSong) : null
  const activeGuidedProgress = activeGuidedCourse ? getGuidedProgress(progress, activeGuidedCourse) : null
  const task = activeSong && activeSongProgress ? currentTask(activeSong, activeSongProgress) : undefined
  const guidedLesson = activeGuidedCourse && activeGuidedProgress ? currentGuidedLesson(activeGuidedCourse, activeGuidedProgress) : undefined
  const selectedGuidedCourse = findGuidedCourse(selectedGuidedCourseId)
  const selectedWorkshop = findInteractiveCourse(selectedWorkshopId)
  const completedSongs = SONGS.filter((song) => {
    const item = getSongProgress(progress, song)
    return isSongCompleted(song, item)
  })
  const masteredChords = useMemo(() => [...new Set(progress.history.filter((entry) => entry.feedback !== 'not_mastered').flatMap((entry) => findSong(entry.courseId)?.tasks.find((lesson) => lesson.id === entry.taskId)?.chords ?? []))], [progress.history])

  function update(mutator: (data: UserProgress) => UserProgress) {
    setProgress((current) => mutator(current))
  }

  function beginSong(song: Song) {
    setSelectedSongId(song.id)
    update((current) => startSong(current, song))
    setPage('today')
  }

  function beginGuidedCourse(course: GuidedCourse) {
    setSelectedGuidedCourseId(course.id)
    update((current) => startGuidedCourse(current, course))
    setPage('today')
  }

  function submitFeedback(value: TaskFeedback) {
    if (activeSong) update((current) => recordFeedback(current, activeSong, value))
    else if (activeGuidedCourse) update((current) => recordGuidedFeedback(current, activeGuidedCourse, value))
    else return
    setFeedbackOpen(false)
    setPage('today')
    const message = value === 'easy' ? '这一步，已经稳稳拿下。' : value === 'hard' ? '已记下，下次先温习这一小步。' : '没关系，我们把这一步再拆小一点。'
    notify(message)
  }

  function notify(message: string) {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }

  function downloadProgress() {
    const blob = new Blob([JSON.stringify(exportBackup(progress), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `shiyi-progress-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function applyCourseProgress(next: UserProgress) {
    if (!saveProgress(next)) return false
    setProgress(next)
    setSelectedSongId(findSong(next.activeCourseId)?.id ?? null)
    return true
  }

  const settingsReturnHref = settingsSource === 'generate' ? '#/generate' : '#/'
  function leaveSettings() {
    if (settingsSource && window.history.state?.shiyiSettingsSource === settingsSource) window.history.back()
    else if (settingsSource) window.location.replace(settingsReturnHref)
    else window.location.hash = settingsReturnHref
  }

  function finishKeySetup() {
    if (!settingsSource) return
    notify('密钥已保存。')
    leaveSettings()
  }

  async function applyUpdate() {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (!registration?.waiting) return
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  }

  const hasStarted = Boolean(activeSong || activeGuidedCourse)
  const onSongCard = (song: Song) => {
    setSelectedSongId(song.id)
    setRoute('song', song.id)
  }
  const onSkill = (skillId: string) => {
    setSelectedSkillId(skillId)
    setRoute('skill', skillId)
  }
  const onGuidedCourse = (course: GuidedCourse) => {
    setSelectedGuidedCourseId(course.id)
    setRoute('guided-course', course.id)
  }

  const isRoadmapPage = page === 'home' || page === 'generate' || page === 'roadmap' || page === 'example' || page === 'example-level-0' || page === 'example-level'
  const generationBusy = ['analyzing', 'searching', 'planning', 'checking', 'writing', 'reviewing', 'saving'].includes(roadmaps.stage)
  const startGeneration = (topic: string) => {
    if (!roadmaps.hasKey) return openSettings(page === 'generate' ? 'generate' : 'home')
    roadmaps.start(topic, () => setPage('generate'))
  }

  async function removeRoadmap(id: string) {
    const removed = await roadmaps.remove(id)
    if (removed) roadmapDrafts.update(id, () => emptyEditDraft)
    const route = readRoute()
    if (removed && route.page === 'roadmap' && route.id === id) {
      window.location.replace('#/')
      notify('已删除路线。')
    }
    return removed
  }

  function roadmapEdits(entry: SavedRoadmap) {
    const onEdit: EditRoadmap = async (change) => {
      const saved = await roadmaps.edit(entry, change)
      if (saved) notify('已保存修改。')
      return saved
    }
    const onRevise: ReviseModule = (input, signal, onPhase) => roadmaps.revise(entry, input, signal, onPhase)
    return { onEdit, onRevise }
  }

  return <div className="app-shell">
    <header className="site-header"><div className="site-nav-wrap">
      <a href="#/" className="site-brand" aria-label="拾艺首页"><Brand /></a>
      <Navigation page={page} />
    </div></header>
    {updateReady && <div className="site-update-banner"><Notice>
      <div className="site-update-notice">
        <span>拾艺有一个小更新，准备好了。</span>
        <Button className="button button--primary" type="button" onClick={() => void applyUpdate()}>现在更新</Button>
      </div>
    </Notice></div>}
    <main className={`site-main site-main--${isRoadmapPage ? 'routes' : 'course'}`} tabIndex={-1} ref={main}>
      <div className="main-column">
        {!isRoadmapPage && <header className="page-topline"><h1>{pageTitle(page, activeSong, selectedSong, selectedGuidedCourse, activeGuidedCourse, lessonStage, findSkill(selectedSkillId)?.title)}</h1></header>}
        {page === 'home' && <RoadmapHome topic={roadmaps.topic} onTopic={roadmaps.setTopic} onStart={() => startGeneration(roadmaps.topic)} hasKey={roadmaps.hasKey} online={online} busy={generationBusy} unfinished={!!roadmaps.generation.checkpoint && roadmaps.stage !== 'complete'} entries={roadmaps.entries} readError={roadmaps.readError} hasStarted={hasStarted} onImport={roadmaps.importEntries} />}
        {page === 'example' && <RoadmapOverview roadmap={featuredRoadmap} links={exampleLinks} />}
        {(page === 'example-level-0' || page === 'example-level') && <RoadmapLevelPage key={view} roadmap={featuredRoadmap} links={exampleLinks} levelId={`level-${page === 'example-level-0' ? 0 : exampleLevel}`} label="拾艺原创路线" online={online} />}
        {page === 'generate' && <RoadmapGeneration topic={roadmaps.generationTopic} stage={roadmaps.stage} generation={roadmaps.generation} failure={roadmaps.failure} hasKey={roadmaps.hasKey} online={online} result={latestRoadmap} retry={() => startGeneration(roadmaps.generationTopic)} resume={roadmaps.resume} cancel={roadmaps.cancel} />}
        {page === 'roadmap' && (selectedRoadmap ? (editingRoadmap
          ? <RoadmapEditorPage key={view} entry={selectedRoadmap} initialLevel={selectedRoadmapLevel} hasKey={roadmaps.hasKey} online={online}
            store={roadmapDrafts} provisional={roadmaps.isProvisional(selectedRoadmap.id)} {...roadmapEdits(selectedRoadmap)} />
          : <SavedRoadmapPage key={view} entry={selectedRoadmap} levelId={selectedRoadmapLevel} online={online}
            unsaved={roadmaps.unsaved.includes(selectedRoadmap.id)} onToggle={(id) => roadmaps.toggle(selectedRoadmap, id)}
            onDelete={() => removeRoadmap(selectedRoadmap.id)} />)
          : <section className="generation-page">
            <ButtonLink className="route-back" href="#/"><ArrowLeft size={16} aria-hidden="true" /> 返回首页</ButtonLink>
            <h1 className="roadmap-heading" id="page-heading">{!roadmaps.loaded ? '正在读取路线' : roadmaps.readError ? '无法读取路线' : '此浏览器中没有这条路线'}</h1>
            {editingRoadmap && selectedRoadmapId && roadmaps.loaded && !roadmaps.readError && <RoadmapDraftRecovery key={selectedRoadmapId}
              id={selectedRoadmapId} store={roadmapDrafts} onRecover={async (entry) => {
                try { return (await roadmaps.importEntries([entry])).added === 1 } catch { return false }
              }} />}
          </section>)}

        {page === 'today' && activeSong && activeSongProgress && task && <><TodayPage song={activeSong} item={activeSongProgress} task={task} onContinue={() => activeSongProgress.completedTaskIds.length >= activeSong.tasks.length ? setRoute('song', activeSong.id) : setPage('practice')} onSongs={() => setPage('skills')} /><InProgressList progress={progress} activeCourseId={activeSong.id} onSong={onSongCard} onGuided={onGuidedCourse} /></>}
        {page === 'today' && activeGuidedCourse && activeGuidedProgress && guidedLesson && <><GuidedTodayPage course={activeGuidedCourse} item={activeGuidedProgress} lesson={guidedLesson} onContinue={() => setPage('practice')} onSkills={() => setPage('skills')} /><InProgressList progress={progress} activeCourseId={activeGuidedCourse.id} onSong={onSongCard} onGuided={onGuidedCourse} /></>}
        {page === 'today' && !hasStarted && <><TodayEmptyPage onSkills={() => setPage('skills')} /><InProgressList progress={progress} activeCourseId={null} onSong={onSongCard} onGuided={onGuidedCourse} /></>}
        {page === 'practice' && activeSong && activeSongProgress && task && <PracticePage song={activeSong} task={task} item={activeSongProgress} onBack={() => setPage('today')} onFinish={() => setFeedbackOpen(true)} onFullScore={() => setRoute('score', activeSong.id)} />}
        {page === 'practice' && activeGuidedCourse && activeGuidedProgress && guidedLesson && <GuidedLessonPage course={activeGuidedCourse} item={activeGuidedProgress} lesson={guidedLesson} onBack={() => setPage('today')} onFinish={() => setFeedbackOpen(true)} />}
        {page === 'practice' && !hasStarted && <TodayEmptyPage onSkills={() => setPage('skills')} />}
        {page === 'skills' && <SkillsPage onSkill={onSkill} />}
        {page === 'skill' && selectedSkillId === 'ukulele' && <><SkillIntro /><InteractiveCourseList onOpen={(id) => setRoute('workshop', id)} /><SongsPage progress={progress} onSong={onSongCard} completedSongs={completedSongs.length} /></>}
        {page === 'skill' && selectedSkillId !== 'ukulele' && <GuidedCoursesPage skill={findSkill(selectedSkillId)} onCourse={onGuidedCourse} />}
        {page === 'songs' && <><InteractiveCourseList onOpen={(id) => setRoute('workshop', id)} /><SongsPage progress={progress} onSong={onSongCard} completedSongs={completedSongs.length} /></>}
        {page === 'workshop' && selectedWorkshop && <InteractivePractice key={selectedWorkshop.id} course={selectedWorkshop} progress={getInteractiveProgress(progress, selectedWorkshop)} onProgress={(patch) => update(current => updateInteractiveProgress(current, selectedWorkshop, patch))} onBack={() => setRoute('skill', 'ukulele')} />}
        {page === 'workshop' && !selectedWorkshop && <InteractiveCourseList onOpen={(id) => setRoute('workshop', id)} />}
        {page === 'song' && selectedSong && <SongPage song={selectedSong} progress={progress} onStart={() => beginSong(selectedSong)} onPractice={() => { beginSong(selectedSong); setPage('practice') }} onFullScore={() => setRoute('score', selectedSong.id)} onRoute={(route) => update((current) => markSongRoute(current, selectedSong, route))} />}
        {page === 'song' && !selectedSong && <SongsPage progress={progress} onSong={onSongCard} completedSongs={completedSongs.length} />}
        {page === 'score' && selectedSong?.id === 'castle-in-the-sky' && <FullScorePage song={selectedSong} initialBar={routeBar} initialVisit={routeVisit} onBack={() => setRoute('song', selectedSong.id)} onPractice={() => { beginSong(selectedSong); setPage('practice') }} onOpenLesson={(stage, bar, visit) => setLessonRoute(selectedSong.id, stage, bar, visit)} />}
        {page === 'score' && selectedSong?.id !== 'castle-in-the-sky' && <SongsPage progress={progress} onSong={onSongCard} completedSongs={completedSongs.length} />}
        {page === 'lesson' && selectedSong?.id === 'castle-in-the-sky' && lessonStage && selectedSong.tasks[lessonStage - 1] && <PracticePage song={selectedSong} task={selectedSong.tasks[lessonStage - 1]} item={getSongProgress(progress, selectedSong)} preview previewBar={routeBar} previewVisit={routeVisit} onBack={() => setScoreRoute(selectedSong.id, routeBar, routeVisit)} onFinish={() => undefined} onFullScore={() => setScoreRoute(selectedSong.id, routeBar, routeVisit)} />}
        {page === 'guided-course' && selectedGuidedCourse && <GuidedCoursePage course={selectedGuidedCourse} progress={progress} onStart={() => beginGuidedCourse(selectedGuidedCourse)} onPractice={() => { beginGuidedCourse(selectedGuidedCourse); setPage('practice') }} />}
        {page === 'guided-course' && !selectedGuidedCourse && <GuidedCoursesPage skill={findSkill(selectedSkillId)} onCourse={onGuidedCourse} />}
        {page === 'growth' && <GrowthPage progress={progress} completedSongs={completedSongs.length} masteredChords={masteredChords} />}
        {page === 'settings' && <SettingsPage key={settingsSource ?? 'direct'} progress={progress}
          deepSeek={<DeepSeekSettings hasKey={roadmaps.hasKey} onKey={roadmaps.setKey} setup={Boolean(settingsSource)} onSaved={finishKeySetup} />}
          returnHref={settingsReturnHref} onBack={leaveSettings} onExport={downloadProgress} onCourseProgress={applyCourseProgress}
          offlineReady={offlineReady} appInstalled={appInstalled} installPrompt={installPrompt}
          onConsumeInstallPrompt={() => setInstallPrompt(undefined)} />}
      </div>
    </main>

    {feedbackOpen && (activeSong || activeGuidedCourse) && <FeedbackDialog onSelect={submitFeedback} onClose={() => setFeedbackOpen(false)} taskTitle={task?.title ?? guidedLesson?.title ?? ''} />}
    <span className="visually-hidden" role="status">{toast}</span>
    {toast && <div className="site-notices" aria-hidden="true"><Notice tone="success" role="group">{toast}</Notice></div>}
  </div>
}

function readRoute(): { page: Page; id?: string; levelId?: string; roadmapEdit?: true; lessonStage?: number; bar?: number; visit?: number; hiddenCourse?: true; settingsSource?: SettingsSource } {
  const [routePath, rawQuery = ''] = window.location.hash.replace(/^#\/?/, '').split('?')
  const [rawPage, rawId, rawStage, rawLevel, ...trailing] = routePath.split('/')
  const page = (PAGES as readonly string[]).includes(rawPage) ? rawPage as Page : 'home'
  if (!COURSES_VISIBLE && HIDDEN_COURSE_PAGES.includes(page)) return { page: 'home', hiddenCourse: true }
  if (page === 'songs') return { page: 'skill', id: 'ukulele' }
  const query = new URLSearchParams(rawQuery)
  if (page === 'settings') {
    const source = query.get('from')
    return { page, settingsSource: source === 'home' || source === 'generate' ? source : undefined }
  }
  let id: string | undefined
  try { id = rawId ? decodeURIComponent(rawId) : undefined } catch { return { page: 'home' } }
  if (page === 'roadmap' && rawStage === 'edit' && rawLevel === undefined) {
    return { page, id, roadmapEdit: true, levelId: query.get('level') ?? undefined }
  }
  if (page === 'roadmap' && rawStage === 'level') {
    let levelId = ''
    try { if (rawLevel && !trailing.length) levelId = decodeURIComponent(rawLevel) } catch { /* An invalid level uses the not-found view. */ }
    return { page, id, levelId }
  }
  const parsedBar = Number(query.get('bar'))
  const parsedVisit = Number(query.get('visit'))
  const bar = Number.isInteger(parsedBar) && parsedBar >= 1 && parsedBar <= 45 ? parsedBar : undefined
  const visit = parsedVisit === 2 ? 2 : 1
  if (page === 'lesson') {
    const stage = Number(rawStage?.match(/^stage-(\d+)$/)?.[1])
    if (id !== 'castle-in-the-sky' || !Number.isInteger(stage) || stage < 1 || stage > 6) return { page: 'today' }
    return { page, id, lessonStage: stage, bar, visit }
  }
  return { page, id, bar, visit }
}

function pageTitle(page: Page, active?: Song, selected?: Song, guided?: GuidedCourse, activeGuided?: GuidedCourse, lessonStage?: number, skill?: string) {
  return ({ home: '', generate: '', roadmap: '', example: '', 'example-level': '', 'example-level-0': '', today: '继续学习', practice: active?.title ?? activeGuided?.title ?? '练习', skills: '课程', skill: skill ?? '课程', songs: '尤克里里', song: selected?.title ?? '歌曲课程', score: selected?.title ?? '完整曲谱', lesson: selected?.tasks[(lessonStage ?? 1) - 1]?.title ?? '教程预览', workshop: '互动练习', 'guided-course': guided?.title ?? '课程', growth: '学习进度', settings: '设置' })[page]
}

function Navigation({ page }: { page: Page }) {
  const items = [...(COURSES_VISIBLE ? NAV_ITEMS : ROADMAP_NAV), SETTINGS_NAV]
  const reduceMotion = useReducedMotion()
  return <nav className="site-nav" aria-label="主导航">
    {items.map(({ id, label, Icon }) => {
      const active = page === id || (id === 'today' && page === 'practice') || (id === 'skills' && COURSE_PAGES.includes(page))
      return <ButtonLink variant="ghost" className="site-nav-link" href={id === 'home' ? '#/' : `#/${id}`} key={id} aria-current={active ? 'page' : undefined}>
        {active && (reduceMotion
          ? <span className="site-nav-indicator" aria-hidden="true" />
          : <motion.span className="site-nav-indicator" aria-hidden="true" layoutId="main-nav-indicator" transition={SPRING_TABS} />)}
        <Icon size={16} strokeWidth={1.7} aria-hidden="true" /><span>{label}</span>
      </ButtonLink>
    })}
    <ButtonLink variant="ghost" className="site-nav-link" href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" aria-label="GitHub 仓库（在新标签页打开）">
      <Github size={16} strokeWidth={1.7} aria-hidden="true" />
      <span>GitHub</span>
    </ButtonLink>
  </nav>
}

function SkillsPage({ onSkill }: { onSkill: (skillId: string) => void }) {
  return <div className="page-content skills-page">
    {CATEGORIES.map((category) => {
      const categorySkills = SKILLS.filter((skill) => skill.categoryId === category.id)
      return <section className="section-block skill-category" key={category.id}>
        <div className="section-heading"><h2>{category.title}</h2></div>
        <div className="skill-grid">{categorySkills.map((skill) => {
          const count = skill.id === 'ukulele' ? SONGS.length : GUIDED_COURSES.filter((course) => course.skill.id === skill.id).length
          return <Button className="skill-card" type="button" key={skill.id} onClick={() => onSkill(skill.id)}>
            <span className="skill-card-icon">{skill.id === 'ukulele' ? <Music2 size={22} /> : <Sparkles size={22} />}</span>
            <span className="skill-card-copy"><strong>{skill.title}</strong><small>{skill.description}</small></span>
            <span className="skill-card-count">{count} 门课程</span><ChevronRight size={18} />
          </Button>
        })}</div>
      </section>
    })}
  </div>
}

function SkillIntro() {
  return <p className="course-intro">先看谱跟练，再挑一首喜欢的曲子。</p>
}

function GuidedCoursesPage({ skill, onCourse }: { skill?: ReturnType<typeof findSkill>; onCourse: (course: GuidedCourse) => void }) {
  const courses = GUIDED_COURSES.filter((course) => course.skill.id === skill?.id)
  return <div className="page-content"><section className="library-intro"><p>{skill?.description ?? '探索这项技能的入门课程。'}</p></section>
    <div className="guided-course-grid">{courses.map((course) => <Button className="guided-course-card" type="button" key={course.id} onClick={() => onCourse(course)}><span className="eyebrow">{course.lessons.length} 个学习步骤</span><strong>{course.title}</strong><span>{course.description}</span><span className="guided-course-link">查看课程 <ArrowRight size={15} /></span></Button>)}</div>
    {!courses.length && <div className="empty-course-note"><Sparkles size={18} /><span>这项技能的课程还在准备中。</span></div>}
  </div>
}

function GuidedCoursePage({ course, progress, onStart, onPractice }: { course: GuidedCourse; progress: UserProgress; onStart: () => void; onPractice: () => void }) {
  const item = getGuidedProgress(progress, course)
  const lesson = currentGuidedLesson(course, item)
  const started = Boolean(progress.courses[course.id])
  const done = isGuidedCourseCompleted(course, item)
  return <div className="page-content guided-detail-page">
    <p className="course-intro">{course.description}</p>
    {course.reference && <GuidedReferenceCard reference={course.reference} />}
    <section className="detail-progress"><div className="detail-progress-head"><div><span className="eyebrow">学习路径</span><h3>从基础开始，逐步完成</h3></div><span>{item.completedTaskIds.length} / {course.lessons.length} 步</span></div><div className="progress-track progress-track--large"><span style={{ width: `${Math.round(item.completedTaskIds.length / course.lessons.length * 100)}%` }} /></div>
      <div className="journey-list">{course.lessons.map((step, index) => { const complete = item.completedTaskIds.includes(step.id); const active = lesson.id === step.id && !complete; return <div key={step.id} className={`journey-item ${complete ? 'is-done' : ''} ${active ? 'is-current' : ''}`}><span className="journey-icon">{complete ? <Check size={15} /> : <span>{String(index + 1).padStart(2, '0')}</span>}</span><div><strong>{step.title}</strong><p>{complete ? '已经完成' : active ? '正在这里' : '接下来学习'}</p></div></div> })}</div>
    </section>
    <div className="detail-actions"><Button className="button button--primary" type="button" onClick={started && !done ? onPractice : onStart}>{done ? '再看一遍当前内容' : started ? '继续这一小步' : '从第一步开始'} <ArrowRight size={16} /></Button><span>学完一步后，可以记录感受并安排复习。</span></div>
  </div>
}

function InteractiveCourseList({ onOpen }: { onOpen: (id: string) => void }) {
  return <section className="section-block interactive-course-list"><div className="section-heading"><div><h2>互动练习</h2></div></div><p>从第一个音或第一个和弦开始。下面两段是原创教学练习，不是《天空之城》或其他歌曲的改编。</p><div className="interactive-course-grid">{INTERACTIVE_COURSES.map(course => <Button key={course.id} type="button" onClick={() => onOpen(course.id)}><span className="eyebrow">{course.style === 'fingerstyle' ? '指弹' : '弹唱'} · {course.barCount} 小节</span><strong>{course.title}</strong><span>{course.description}</span><span>开始互动练习 <ArrowRight size={15} /></span></Button>)}</div></section>
}

function GuidedReferenceCard({ reference }: { reference: GuidedReference }) {
  return <section className="lesson-card guided-reference">
    <h3>{reference.title}</h3>
    <p>{reference.description}</p>
    {reference.tables.map((table) => <div className="guided-table-scroll" key={table.caption} role="region" aria-label={table.caption} tabIndex={0}>
      <table>
        <caption>{table.caption}</caption>
        <thead><tr>{table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{table.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>)}
    <ul>{reference.notes.map((note) => <li key={note}>{note}</li>)}</ul>
    <div className="guided-reference-sources">{reference.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title}<ExternalLink size={14} aria-hidden="true" /></a>)}</div>
  </section>
}

function GuidedTodayPage({ course, item, lesson, onContinue, onSkills }: { course: GuidedCourse; item: ReturnType<typeof getGuidedProgress>; lesson: ReturnType<typeof currentGuidedLesson>; onContinue: () => void; onSkills: () => void }) {
  const percent = Math.round(item.completedTaskIds.length / course.lessons.length * 100)
  return <div className="page-content today-page">
    <section className="today-hero guided-today-hero"><div className="today-hero-top"><span><Sparkles size={15} /> 正在学习</span><span>{percent}% 完成</span></div><div className="guided-continue-copy"><span className="eyebrow">{course.skill.title} · {course.title}</span><h2>{lesson.title}</h2><p>{lesson.why}</p></div><div className="progress-track progress-track--large"><span style={{ width: `${percent}%` }} /></div><div className="today-action"><div className="today-action-copy"><h3>今天只学这一小步</h3><p>{lesson.success}</p></div><Button className="button button--primary" type="button" onClick={onContinue}>继续学习 <ArrowRight size={16} /></Button></div></section>
    <section className="quick-note"><div className="quick-note-icon"><BookOpen size={18} /></div><div><h3>换一项技能</h3><p>每门课程会分别保存学习进度。</p></div><Button className="button button--quiet" type="button" onClick={onSkills}>浏览技能</Button></section>
  </div>
}

function GuidedLessonPage({ course, item, lesson, onBack, onFinish }: { course: GuidedCourse; item: ReturnType<typeof getGuidedProgress>; lesson: ReturnType<typeof currentGuidedLesson>; onBack: () => void; onFinish: () => void }) {
  const simplified = item.simplifiedTaskId === lesson.id
  const steps = simplified ? lesson.simplifiedSteps : lesson.steps
  return <div className="page-content practice-page">
    <Button className="back-button" type="button" onClick={onBack}><ArrowLeft size={16} /> 返回今日</Button>
    <div className="practice-heading guided-practice-heading"><span className="eyebrow">{course.skill.title} · 第 {course.lessons.findIndex((step) => step.id === lesson.id) + 1} 步</span><h2>{lesson.title}</h2><p>{lesson.why}</p></div>
    {simplified && <p className="guided-simplified-note" role="status">这次先练简化版，完成后再回到下一小步。</p>}
    {lesson.practice && <section className="lesson-card guided-practice-cue" aria-label="本步练习提示">
      <span className="eyebrow">{simplified ? '简化练习' : '本步练习'}</span><h3>{lesson.practice.title}</h3>
      {(simplified ? lesson.practice.simplifiedLines : lesson.practice.lines).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
    </section>}
    <section className="lesson-card guided-lesson-card"><h3>现在这样做</h3><ol className="practice-steps">{steps.map((step, index) => <li key={`${index}-${step}`}><span>{String(index + 1).padStart(2, '0')}</span><p>{step}</p></li>)}</ol><div className="lesson-success"><CheckCircle2 size={17} /><span><strong>完成标准</strong>{simplified ? lesson.simplifiedSuccess : lesson.success}</span></div></section>
    {lesson.practice && <Metronome key={`${lesson.id}-${simplified}`} initialBpm={lesson.practice.bpm} timeSignature="4/4" />}
    {course.reference && <details className="guided-reference-details"><summary>查看孔位、完整练习短句与来源</summary><GuidedReferenceCard reference={course.reference} /></details>}
    <div className="practice-footer"><span>完成后记录你的感觉</span><Button className="button button--primary" type="button" onClick={onFinish}>记录这一步 <ArrowRight size={16} /></Button></div>
  </div>
}

function TodayEmptyPage({ onSkills }: { onSkills: () => void }) {
  return <div className="page-content today-page"><section className="today-empty"><span className="today-empty-icon"><Shapes size={27} /></span><span className="eyebrow">拾艺 · 技能学习手册</span><h2>今天，学一点什么？</h2><p>挑一项感兴趣的技能，从适合自己的第一小步开始。</p><Button className="button button--primary" type="button" onClick={onSkills}>浏览技能 <ArrowRight size={16} /></Button></section></div>
}

function InProgressList({ progress, activeCourseId, onSong, onGuided }: { progress: UserProgress; activeCourseId: string | null; onSong: (song: Song) => void; onGuided: (course: GuidedCourse) => void }) {
  const startedSongs = SONGS.filter((song) => song.id !== activeCourseId && Boolean(progress.courses[song.id]))
  const startedGuided = GUIDED_COURSES.filter((course) => course.id !== activeCourseId && Boolean(progress.courses[course.id]))
  const items = [
    ...startedSongs.map((song) => ({ id: song.id, title: song.title, date: progress.courses[song.id].lastStudiedAt, onClick: () => onSong(song) })),
    ...startedGuided.map((course) => ({ id: course.id, title: course.title, date: progress.courses[course.id].lastStudiedAt, onClick: () => onGuided(course) })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  if (!items.length) return null
  return <section className="section-block in-progress-section"><div className="section-heading"><div><span className="eyebrow">继续探索</span><h2>其他进行中的课程</h2></div></div><div className="in-progress-list">{items.map((item) => <Button type="button" key={item.id} onClick={item.onClick}><span><BookOpen size={17} /></span><strong>{item.title}</strong><ChevronRight size={17} /></Button>)}</div></section>
}

function TodayPage({ song, item, task, onContinue, onSongs }: { song: Song; item: ReturnType<typeof getSongProgress>; task: NonNullable<ReturnType<typeof findTask>>; onContinue: () => void; onSongs: () => void }) {
  const percent = Math.round(item.completedTaskIds.length / song.tasks.length * 100)
  const isReview = item.reviewTaskId === task.id
  const simplified = item.simplifiedTaskId === task.id
  return <div className="page-content today-page">
    <section className="today-hero">
      <div className="today-hero-top"><div className="tiny-date"><span className="tiny-sun" /> 给今天留一点旋律</div><span className="session-count"><Clock3 size={14} /> 一小步就好</span></div>
      <div className="continue-card">
        <Artwork song={song} />
        <div className="continue-info"><div className="continue-kicker">{isReview ? '温习一下' : simplified ? '慢一点，再试试' : '正在学'}</div><h2>{song.title}</h2><p>{task.stageName}<span> / </span>{task.title}</p></div>
        <div className="continue-step"><strong>{Math.min(item.completedTaskIds.length + 1, song.tasks.length).toString().padStart(2, '0')}</strong><span>/ {song.tasks.length.toString().padStart(2, '0')} 步</span></div>
      </div>
      <div className="today-action"><div className="today-action-copy"><span className="eyebrow">今天，只学这一小步</span><h3>{task.title}</h3><p>{task.success}</p></div><Button className="button button--primary" type="button" onClick={onContinue}>继续学习 <ArrowRight size={17} /></Button></div>
    </section>

    <section className="section-block">
      <div className="section-heading"><div><span className="eyebrow">正在靠近</span><h2>把《{song.title}》弹出来</h2></div><Button className="text-button" type="button" onClick={onSongs}>换一首 <ArrowRight size={15} /></Button></div>
      <div className="song-progress-panel"><div className="song-progress-main"><div className="song-progress-title"><span>学习进度</span><strong>{percent}%</strong></div><div className="progress-track progress-track--large"><span style={{ width: `${percent}%` }} /></div><div className="song-progress-meta"><span>{item.completedTaskIds.length} 个练习步骤完成</span><span>目标：{song.kind === 'fingerstyle' ? '完整独奏' : '完整弹唱'}</span></div></div><div className="stage-mini-list">{(song.kind === 'fingerstyle' ? FINGERSTYLE_STAGES : STAGES).slice(0, 4).map((stage, index) => <span key={stage} className={index < item.completedTaskIds.length ? 'stage-mini is-done' : index === task.stage - 1 ? 'stage-mini is-current' : 'stage-mini'}><i>{index < item.completedTaskIds.length ? <Check size={10} /> : index + 1}</i>{stage}</span>)}</div></div>
    </section>

    <section className="section-block quick-note"><div className="note-icon"><Sparkles size={17} /></div><div><h3>{item.lastFeedback === 'hard' ? '下次先把刚才那段温习一遍' : item.lastFeedback === 'not_mastered' ? '已经为你把练习拆得更小' : '不用赶进度，手指会慢慢记住'}</h3><p>按自己的节奏练习。每一次拿起琴，都已经让旋律更近了一点。</p></div></section>
  </div>
}

function PracticePage({ song, task, item, onBack, onFinish, onFullScore, preview = false, previewBar, previewVisit = 1 }: { song: Song; task: NonNullable<ReturnType<typeof findTask>>; item: ReturnType<typeof getSongProgress>; onBack: () => void; onFinish: () => void; onFullScore: () => void; preview?: boolean; previewBar?: number; previewVisit?: number }) {
  const [openChord, setOpenChord] = useState<ChordName | null>(null)
  const simplified = !preview && item.simplifiedTaskId === task.id
  const isReview = !preview && item.reviewTaskId === task.id
  const bpm = simplified ? task.tempoSteps[0] : task.bpm
  const visibleSteps = simplified ? task.simplifiedSteps : task.steps
  const visibleChords = simplified ? task.chords.slice(0, 1) : task.chords
  const scoreManifest = COURSE_SCORE_MANIFEST[song.id as keyof typeof COURSE_SCORE_MANIFEST]
  const successText = simplified ? task.simplifiedSuccess : task.success
  useEffect(() => {
    if (!openChord) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpenChord(null) }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openChord])
  return <div className="practice-page">
    <Button className="back-button" type="button" onClick={onBack}><ArrowLeft size={16} /> {preview ? '返回完整谱' : '返回今日'}</Button>
    <div className="practice-heading"><div><span className="eyebrow">{song.title} <span className="eyebrow-separator">/</span> {task.stageName}</span><h2>{task.title}</h2></div><span className="lesson-number">{String(task.stage).padStart(2, '0')} <i /> 08</span></div>
    {preview && <div className="gentle-banner"><BookOpen size={17} /><span>这是只读教程预览{previewBar ? ` · 第 ${previewBar} 小节${previewVisit > 1 ? ` · 第 ${previewVisit} 次` : ''}` : ''}。可以阅读和试听，不会修改课程进度或练习记录。</span></div>}
    {(isReview || simplified) && <div className="gentle-banner"><Sparkles size={17} /><span>{isReview ? '今天先温习刚才的内容，稳稳地来。' : '已为你降慢速度并缩小练习范围。先练一个动作就好。'}</span></div>}
    <article className="lesson-card">
      <div className="lesson-card-top"><span className="lesson-label"><span className="lesson-label-dot" />今天学什么</span><span className="lesson-tag">{task.section}</span></div>
      <h3>{task.title}</h3><p className="lesson-why">{task.why}</p>
      <div className="lesson-map"><div className="lesson-map-focus"><span className="eyebrow">练习焦点</span><strong>{task.focus}</strong></div><p>{task.scoreCue}</p><div className="tempo-ladder"><span>速度阶梯</span>{task.tempoSteps.map((step, index) => <span className={step === bpm ? 'tempo-step is-current' : 'tempo-step'} key={`${step}-${index}`}>{step} BPM</span>)}</div></div>
      <div className="lesson-divider" />
      <div className="lesson-label"><span className="lesson-label-dot lesson-label-dot--clay" />跟着做</div>
      <ol className="practice-steps">{visibleSteps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, '0')}</span><p>{step}</p></li>)}</ol>
      {song.id === 'castle-in-the-sky' && <Button className="button button--secondary score-page-link" type="button" onClick={onFullScore}>{preview ? '返回所选小节' : '打开 45 小节完整谱'} <ArrowRight size={15} /></Button>}
      <ScorePlayer song={song} task={task} bpm={bpm} simplified={simplified} />
      {visibleChords.length > 0 && <div className="lesson-resource"><div className="resource-head"><div><span className="eyebrow">今天会用到</span><h4>和弦指法</h4></div><span className="resource-meta">正对指板，从左到右：G · C · E · A</span></div><div className="chord-grid">{visibleChords.map((chord) => <ChordDiagram name={chord} onClick={() => setOpenChord(chord)} key={chord} />)}</div><p className="chord-legend">圆点数字表示按弦手指：1 食指 · 2 中指 · 3 无名指 · 4 小指；○ 表示空弦。</p></div>}
      <div className="lesson-success"><CheckCircle2 size={18} /><div><strong>完成标准</strong><p>{successText}</p></div></div>
    </article>
    <Metronome initialBpm={bpm} timeSignature={song.timeSignature} tempoUnit={scoreManifest.tempoUnit} />
    {!preview && <div className="practice-footer"><span><LockKeyhole size={14} /> 完成情况由你自己确认</span><Button className="button button--primary button--wide" type="button" onClick={onFinish}>完成本次练习 <Check size={17} /></Button></div>}
    {openChord && <div className="chord-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpenChord(null) }}><section className="chord-modal" role="dialog" aria-modal="true" aria-labelledby="chord-modal-title" tabIndex={-1}>
      <Button className="modal-close icon-button" type="button" aria-label="关闭和弦图" onClick={() => setOpenChord(null)}><X size={18} /></Button>
      <span className="eyebrow">和弦指法参考</span><h3 id="chord-modal-title">{openChord} 怎么按</h3>
      <ChordDiagram name={openChord} large />
      <p className="chord-modal-directions">{CHORDS[openChord].hint}。图中四条竖线从左到右是 G、C、E、A；最靠地面的弦是 A 弦。横格是品，从琴头开始数第 1 品。图上圆点里的数字是左手手指：1 食指、2 中指、3 无名指、4 小指；○ 表示这根弦不用按。按弦时用指尖压在品丝靠琴头的一侧，再逐根拨响四根弦。</p>
      <div className="chord-modal-legend"><span><b>1</b> 食指</span><span><b>2</b> 中指</span><span><b>3</b> 无名指</span><span><b>4</b> 小指</span><span><b>○</b> 空弦</span></div>
    </section></div>}
  </div>
}

function SongsPage({ progress, onSong, completedSongs }: { progress: UserProgress; onSong: (song: Song) => void; completedSongs: number }) {
  const [kind, setKind] = useState<SongKind>('singalong')
  const sorted = SONGS.filter((song) => song.kind === kind).sort((a, b) => {
    const ap = getSongProgress(progress, a); const bp = getSongProgress(progress, b)
    const aRank = ap.completedTaskIds.length ? 0 : 1; const bRank = bp.completedTaskIds.length ? 0 : 1
    return aRank - bRank
  })
  return <div className="page-content">
    <div className="library-intro"><p>挑一首喜欢的曲目，今天只学下一小步。</p><div className="long-goal"><div className="goal-orbit"><Music2 size={18} /></div><div><strong>尤克里里的阶段目标</strong><span>完整学会 5 首曲目（弹唱或独奏）</span></div><div className="goal-count"><strong>{completedSongs}</strong><span>/ 5</span></div></div></div>
    <div className="library-heading"><div><span className="eyebrow">旧版课程 · 内容待逐曲核对</span><h2>{kind === 'singalong' ? '弹唱曲目' : '指弹独奏'}</h2></div><span className="library-total">{sorted.length} 首 <i /> 旧版</span></div>
    <div className="song-kind-tabs" role="tablist" aria-label="筛选曲目类型"><Button type="button" role="tab" aria-selected={kind === 'singalong'} className={kind === 'singalong' ? 'is-active' : ''} onClick={() => setKind('singalong')}>弹唱 · 3 首</Button><Button type="button" role="tab" aria-selected={kind === 'fingerstyle'} className={kind === 'fingerstyle' ? 'is-active' : ''} onClick={() => setKind('fingerstyle')}>指弹 · 4 首</Button></div>
    <div className="library-list">{sorted.map((song, index) => <SongCard key={song.id} song={song} progress={progress} onClick={() => onSong(song)} featured={index === 0 && !completedSongs} />)}</div>
    <p className="library-footnote"><BookOpen size={15} /> 这七首保留旧版入口与进度；旧版自制音型不代表原曲已完成逐音核对。《天空之城》新版完整编配仍待可靠的全曲旋律与时值参考。</p>
  </div>
}

function SongPage({ song, progress, onStart, onPractice, onFullScore, onRoute }: { song: Song; progress: UserProgress; onStart: () => void; onPractice: () => void; onFullScore: () => void; onRoute: (route: 'playing' | 'singing') => void }) {
  const item = getSongProgress(progress, song)
  const current = currentTask(song, item)
  const started = Boolean(progress.courses[song.id])
  const lessonsComplete = song.tasks.every((lesson) => item.completedTaskIds.includes(lesson.id))
  const stages = song.id === 'castle-in-the-sky' ? CASTLE_STAGES : song.kind === 'fingerstyle' ? FINGERSTYLE_STAGES : STAGES
  return <div className="page-content song-detail-page">
    <div className="detail-hero"><Artwork song={song} large /><div className="detail-meta"><span className="pill">音乐 · 尤克里里 · {song.mood}</span><h2>{song.title}</h2><p>{song.artist} <span>·</span> {song.key} <span>·</span> {song.kind === 'fingerstyle' ? 'High-G 标准调弦' : `课程目标 ${song.bpm} BPM`}</p><p className="detail-intro">{song.intro}</p><div className="detail-links">{song.id === 'castle-in-the-sky' ? song.sourceUrl && <a href={song.sourceUrl} target="_blank" rel="noreferrer" className="listen-link">查看作者相关课程 <ExternalLink size={14} /></a> : <>{song.sourceUrl && <a href={song.sourceUrl} target="_blank" rel="noreferrer" className="listen-link">{song.neteaseTrackId ? '去网易云听原曲' : '打开参考示范'} <ExternalLink size={14} /></a>}<a href={song.scoreUrl} target="_blank" rel="noreferrer" className="listen-link">查看参考曲谱 <ExternalLink size={14} /></a></>}</div><p className="detail-course-note">{song.courseNote}</p></div></div>
    {song.id === 'castle-in-the-sky' && <section className="castle-score-entry"><div><span className="eyebrow">旧版转录谱 · 待核对</span><h3>45 小节 MusicXML 转录</h3><p>音符与节奏尚未完成逐项核对，仅供旧版参考；不要将它作为新版完整教学编配。</p></div><Button className="button button--primary" type="button" onClick={onFullScore}>查看旧版转录 <ArrowRight size={16} /></Button></section>}
    <div className="detail-progress"><div className="detail-progress-head"><div><span className="eyebrow">学习路径</span><h3>{song.kind === 'fingerstyle' ? '从看懂 TAB，到完整独奏' : '从一个和弦，到完整弹唱'}</h3></div><span>{item.completedTaskIds.length} / {song.tasks.length} 步</span></div><div className="progress-track progress-track--large"><span style={{ width: `${Math.round(item.completedTaskIds.length / song.tasks.length * 100)}%` }} /></div>
      <div className="journey-list">{stages.map((stage, index) => {
        const done = item.completedTaskIds.includes(song.tasks[index].id)
        const active = current.stage === index + 1 && !done
        const locked = !done && !active && index > current.stage - 1
        return <div key={stage} className={`journey-item ${done ? 'is-done' : ''} ${active ? 'is-current' : ''} ${locked ? 'is-locked' : ''}`}><span className="journey-icon">{done ? <Check size={15} /> : locked ? <LockKeyhole size={14} /> : <span>{String(index + 1).padStart(2, '0')}</span>}</span><div><strong>{stage}</strong><p>{done ? '已经完成' : active ? song.tasks[index].title : locked ? '完成前一步后解锁' : song.tasks[index].title}</p></div>{active && <span className="journey-now">正在这里</span>}</div>
      })}</div>
    </div>
    <div className="route-confirmations"><div className="section-heading"><div><span className="eyebrow">完成后自己确认</span><h3>你已经能从头到尾完成了吗？</h3></div></div>{!lessonsComplete && <p className="route-lock-note"><LockKeyhole size={13} /> 完成八个学习步骤后，这里就可以确认你的{song.kind === 'fingerstyle' ? '完整独奏' : '完整演奏和弹唱'}。</p>}<div className="route-checks"><Button type="button" disabled={!lessonsComplete && !item.completionChecks.includes('playing')} className={item.completionChecks.includes('playing') ? 'route-check is-checked' : 'route-check'} onClick={() => onRoute('playing')}><span className="route-check-icon">{item.completionChecks.includes('playing') ? <Check size={16} /> : <Guitar size={16} />}</span><span><strong>{song.kind === 'fingerstyle' ? '完整独奏' : '完整演奏'}</strong><small>{item.completionChecks.includes('playing') ? '已由你确认完成 · 点击可撤销' : song.kind === 'fingerstyle' ? '按参考编配从头到尾弹完独奏' : '不间断弹完整首器乐部分'}</small></span></Button>{song.kind === 'singalong' && <Button type="button" disabled={!lessonsComplete && !item.completionChecks.includes('singing')} className={item.completionChecks.includes('singing') ? 'route-check is-checked' : 'route-check'} onClick={() => onRoute('singing')}><span className="route-check-icon">{item.completionChecks.includes('singing') ? <Check size={16} /> : <AudioLines size={16} />}</span><span><strong>完整弹唱</strong><small>{item.completionChecks.includes('singing') ? '已由你确认完成 · 点击可撤销' : '边弹伴奏，边唱完整首歌曲'}</small></span></Button>}</div>{isSongCompleted(song, item) && <div className="song-done-note"><Sparkles size={16} /> 太好了，《{song.title}》已经完整收进你的曲目里。</div>}</div>
    <div className="detail-actions"><Button className="button button--primary" type="button" onClick={started ? onPractice : onStart}>{started ? '继续这一小步' : '从第一步开始'} <ArrowRight size={16} /></Button><span>课程以慢速和分段练习，最后回到完整原曲。</span></div>
  </div>
}

function FullScorePage({ song, onBack, onPractice, initialBar, initialVisit, onOpenLesson }: { song: Song; onBack: () => void; onPractice: () => void; initialBar?: number; initialVisit: number; onOpenLesson: (stage: number, bar: number, visit: number) => void }) {
  return <div className="page-content complete-score-page">
    <div className="complete-score-actions"><Button className="button button--secondary" type="button" onClick={onBack}><ArrowLeft size={15} />返回歌曲课程</Button><Button className="button button--secondary" type="button" onClick={onPractice}>继续分段练习 <ArrowRight size={15} /></Button></div>
    <p className="complete-score-intro">旧版待核对转录：High-G · 4/4 · ♩=90 · 45 个印刷小节。其音符和节奏未经完整核对，暂不作为新版课程的目标成品。</p>
    <ScorePlayer song={song} standalone continuous initialBar={initialBar} initialVisit={initialVisit} onOpenLesson={onOpenLesson} />
  </div>
}

function GrowthPage({ progress, completedSongs, masteredChords }: { progress: UserProgress; completedSongs: number; masteredChords: string[] }) {
  const totalCompleted = Object.values(progress.courses).reduce((sum, item) => sum + item.completedTaskIds.length, 0)
  const finishedSingalongs = SONGS.filter((song) => song.kind === 'singalong' && isSongCompleted(song, getSongProgress(progress, song))).length
  const finishedFingerstyles = SONGS.filter((song) => song.kind === 'fingerstyle' && isSongCompleted(song, getSongProgress(progress, song))).length
  const guidedRows = GUIDED_COURSES.map((course) => ({
    id: course.id,
    title: course.title,
    kind: `${course.skill.title} · ${course.lessons.length} 步`,
    completed: getGuidedProgress(progress, course).completedTaskIds.length,
    total: course.lessons.length,
  }))
  const records = progress.history.slice(0, 8)
  return <div className="page-content growth-page">
    <section className="growth-summary"><div className="growth-summary-copy"><span className="eyebrow">你的学习手记</span><h2>不是一下子变厉害，<br /><em>是每次都多一点。</em></h2><p>这里收着你已经走过的每一步。</p></div><div className="growth-illustration" aria-hidden="true"><Sprout size={48} strokeWidth={1.2} /><span>慢慢生长</span></div></section>
    <div className="stat-grid"><StatCard label="完成的曲目" value={`${completedSongs}`} unit="首" detail={`弹唱 ${finishedSingalongs} · 指弹 ${finishedFingerstyles}，目标 5 首`} icon={<Music2 size={17} />} /><StatCard label="学习小步" value={`${totalCompleted}`} unit="步" detail="每一步都算数" icon={<CheckCircle2 size={17} />} /><StatCard label="遇见的和弦" value={`${masteredChords.length}`} unit="个" detail={masteredChords.length ? masteredChords.join(' · ') : '从第一个开始'} icon={<Guitar size={17} />} /></div>
    <section className="section-block growth-song-progress"><div className="section-heading"><div><span className="eyebrow">音乐 · 尤克里里</span><h2>课程进度</h2></div></div>{SONGS.map((song) => { const item = getSongProgress(progress, song); const percent = Math.round(item.completedTaskIds.length / song.tasks.length * 100); return <div className="growth-song-row" key={song.id}><Artwork song={song} /><div className="growth-song-info"><div><strong>{song.title}</strong><span>{item.completedTaskIds.length} / {song.tasks.length} 步 · {song.kind === 'fingerstyle' ? '指弹' : '弹唱'}</span></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div></div><span className="growth-percent">{percent}%</span></div> })}{guidedRows.map((course) => { const percent = Math.round(course.completed / course.total * 100); return <div className="growth-course-row" key={course.id}><span className="skill-card-icon"><BookOpen size={20} /></span><div className="growth-song-info"><div><strong>{course.title}</strong><span>{course.completed} / {course.total} 步 · {course.kind}</span></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div></div><span className="growth-percent">{percent}%</span></div> })}</section>
    <section className="section-block timeline"><div className="section-heading"><div><span className="eyebrow">最近练习</span><h2>{records.length ? '每一次都留下了痕迹' : '你的第一条学习记录还在等你'}</h2></div></div>{records.length ? <div className="timeline-list">{records.map((entry) => <div className="timeline-item" key={entry.id}><span className="timeline-dot" /><div className="timeline-body"><div><strong>{entry.taskTitle}</strong><time>{new Date(entry.at).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}</time></div><p>{findSong(entry.courseId)?.title ?? findGuidedCourse(entry.courseId)?.title ?? '已移除的课程'} · {feedbackLabel(entry.feedback)}</p></div></div>)}</div> : <div className="empty-state"><span className="empty-state-icon"><AudioLines size={21} /></span><p>完成第一小步，这里就会出现你的学习手记。</p></div>}</section>
  </div>
}

function StatCard({ label, value, unit, detail, icon }: { label: string; value: string; unit: string; detail: string; icon: ReactNode }) {
  return <div className="stat-card"><span className="stat-icon">{icon}</span><span className="stat-label">{label}</span><div className="stat-value">{value}<small>{unit}</small></div><span className="stat-detail">{detail}</span></div>
}

function FeedbackDialog({ onSelect, onClose, taskTitle }: { onSelect: (feedback: TaskFeedback) => void; onClose: () => void; taskTitle: string }) {
  const choices: { feedback: TaskFeedback; title: string; detail: string; Icon: typeof Check }[] = [
    { feedback: 'easy', title: '很顺利', detail: '我可以继续下一步', Icon: Check },
    { feedback: 'hard', title: '有点困难', detail: '下次先温习一下', Icon: RotateCcw },
    { feedback: 'not_mastered', title: '还没掌握', detail: '帮我把练习再拆小', Icon: Sprout },
  ]
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="feedback-title"><Button className="modal-close icon-button" type="button" aria-label="关闭" onClick={onClose}><X size={18} /></Button><span className="feedback-spark"><Sparkles size={20} /></span><span className="eyebrow">刚刚完成</span><h2 id="feedback-title">{taskTitle}</h2><p>今天练起来感觉怎么样？</p><div className="feedback-options">{choices.map(({ feedback, title, detail, Icon }) => <Button className="feedback-choice" key={feedback} type="button" onClick={() => onSelect(feedback)}><span><Icon size={18} /></span><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={16} /></Button>)}</div></section></div>
}

function feedbackLabel(value: TaskFeedback) {
  return value === 'easy' ? '很顺利' : value === 'hard' ? '有点困难' : '还没掌握'
}

export default App
