import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Download, Upload } from 'lucide-react'
import { Button, ButtonLink } from '../beui/Button'
import { Dialog } from '../beui/Dialog'
import { Notice } from '../beui/Notice'
import { COURSES_VISIBLE } from '../courseVisibility'
import { emptyProgress, validateProgressBackup, type UserProgress } from '../lib/progress'

export type InstallPrompt = Event & {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function SettingsPage({ progress, deepSeek, returnHref, onBack, onExport, onCourseProgress, offlineReady, appInstalled, installPrompt, onConsumeInstallPrompt }: {
  progress: UserProgress; deepSeek: ReactNode; returnHref: string; onBack: () => void
  onExport: () => void; onCourseProgress: (progress: UserProgress) => boolean
  offlineReady: boolean; appInstalled: boolean; installPrompt?: InstallPrompt; onConsumeInstallPrompt: () => void
}) {
  const [installing, setInstalling] = useState(false)
  const [installOutcome, setInstallOutcome] = useState('')
  const importInput = useRef<HTMLInputElement>(null)
  const backupRead = useRef<AbortController>()
  useEffect(() => () => backupRead.current?.abort(), [])
  const [reading, setReading] = useState(false)
  const [pendingChange, setPendingChange] = useState<{ type: 'restore'; data: UserProgress } | { type: 'clear' }>()
  const [progressNotice, setProgressNotice] = useState<{ tone: 'success' | 'destructive'; message: string }>()
  const hasProgress = Boolean(progress.activeCourseId || progress.history.length || Object.keys(progress.courses).length || Object.keys(progress.interactive ?? {}).length)

  async function install() {
    if (!installPrompt || installing) return
    setInstalling(true)
    setInstallOutcome('')
    onConsumeInstallPrompt()
    try {
      const result = await installPrompt.prompt()
      setInstallOutcome(result.outcome === 'accepted' ? '已接受安装。可在设备的应用列表中打开拾艺。' : '已取消安装。')
    } catch {
      setInstallOutcome('浏览器未能打开安装窗口。可通过浏览器菜单安装。')
    } finally {
      setInstalling(false)
    }
  }

  async function readBackup(file?: File) {
    if (!file || backupRead.current) return
    const controller = new AbortController()
    backupRead.current = controller
    setReading(true)
    setProgressNotice(undefined)
    try {
      let parsed: unknown
      try {
        parsed = JSON.parse(await file.text())
      } catch {
        if (!controller.signal.aborted) setProgressNotice({ tone: 'destructive', message: '无法读取此 JSON 文件。请选择拾艺导出的备份。' })
        return
      }
      if (controller.signal.aborted) return
      const data = validateProgressBackup(parsed)
      if (!data) {
        setProgressNotice({ tone: 'destructive', message: '备份格式或版本不受支持。请选择拾艺导出的备份。' })
      } else if (hasProgress) {
        setPendingChange({ type: 'restore', data })
      } else {
        applyBackup(data, '已恢复课程进度。')
      }
    } finally {
      backupRead.current = undefined
      if (!controller.signal.aborted) setReading(false)
    }
  }

  function applyBackup(data: UserProgress, message: string) {
    setProgressNotice(onCourseProgress(data)
      ? { tone: 'success', message }
      : { tone: 'destructive', message: '未能保存课程进度。请检查此网站的存储权限后重试。' })
    setPendingChange(undefined)
  }

  return <div className="settings-page">
    <ButtonLink className="route-back settings-back" href={returnHref} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      event.preventDefault()
      onBack()
    }}><ArrowLeft size={16} aria-hidden="true" />{returnHref === '#/generate' ? '返回路线生成' : '返回学习路线'}</ButtonLink>
    {deepSeek}
    {COURSES_VISIBLE && <section className="settings-panel" aria-labelledby="backup-heading">
      <h2 id="backup-heading">课程进度备份</h2>
      <p className="settings-description">{hasProgress ? `此浏览器有 ${progress.history.length} 次练习记录。` : '此浏览器暂无课程进度。'}学习路线可在各自的详情页下载。</p>
      <div className="settings-actions">
        <Button type="button" className="button button--plain" disabled={!hasProgress} onClick={() => { onExport(); setProgressNotice({ tone: 'success', message: '已请求下载课程进度备份。' }) }}><Download size={17} aria-hidden="true" />导出备份</Button>
        <Button type="button" className="button button--plain" disabled={reading} onClick={() => importInput.current?.click()}><Upload size={17} aria-hidden="true" />{reading ? '正在读取…' : '导入备份'}</Button>
        <Button type="button" className="button settings-danger" disabled={!hasProgress || reading} onClick={() => { setProgressNotice(undefined); setPendingChange({ type: 'clear' }) }}>清空课程进度</Button>
      </div>
      <input ref={importInput} hidden type="file" accept="application/json,.json" aria-label="选择课程进度备份" onChange={(event) => { void readBackup(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
      {progressNotice && <Notice tone={progressNotice.tone} role={progressNotice.tone === 'destructive' ? 'alert' : 'status'}>{progressNotice.message}</Notice>}
    </section>}
    <section className="settings-panel settings-device" aria-labelledby="device-heading">
      <h2 id="device-heading">此设备</h2>
      <div className="settings-device-row">
        <div>
          <h3>离线查看</h3>
          <p className="settings-description">{offlineReady ? '已保存的路线可离线查看。' : '离线页面尚未就绪。路线生成需要联网。'}</p>
        </div>
      </div>
      <div className="settings-device-row">
        <div>
          <h3>添加拾艺到设备</h3>
          {appInstalled && <p className="settings-description" role="status">已安装</p>}
        </div>
        {!appInstalled && (installPrompt || installing
          ? <Button className="button button--plain" type="button" disabled={installing} onClick={() => void install()}>{installing ? '等待浏览器确认…' : '安装拾艺'}</Button>
          : <details className="settings-install-help">
            <summary>查看安装方法</summary>
            <p className="settings-description">在浏览器菜单中查找“安装应用”或“添加到主屏幕”。在 iPhone 或 iPad 上，可在 Safari 的分享菜单中选择“添加到主屏幕”。</p>
          </details>)}
      </div>
      {installOutcome && !appInstalled && <Notice role="status">{installOutcome}</Notice>}
    </section>
    {pendingChange && <Dialog labelledBy="course-progress-change-heading" describedBy="course-progress-change-description" onDismiss={() => setPendingChange(undefined)}>
      <h2 id="course-progress-change-heading">{pendingChange.type === 'restore' ? '用备份替换课程进度？' : '清空课程进度？'}</h2>
      <p id="course-progress-change-description">{pendingChange.type === 'restore' ? `备份中有 ${pendingChange.data.history.length} 次练习记录，导入后将覆盖此浏览器的课程进度。` : '这会移除此浏览器中的课程进度和练习记录。需要保留时，请先导出备份。'}</p>
      <div className="settings-actions">
        <Button type="button" className="button button--plain" onClick={() => setPendingChange(undefined)}>取消</Button>
        {pendingChange.type === 'restore'
          ? <Button type="button" className="button button--primary" onClick={() => applyBackup(pendingChange.data, '已恢复课程进度。')}>确认导入</Button>
          : <Button type="button" className="button settings-confirm-danger" onClick={() => applyBackup(emptyProgress(), '已清空课程进度。')}>确认清空</Button>}
      </div>
    </Dialog>}
  </div>
}
