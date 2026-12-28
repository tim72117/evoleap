import { Link, useSearchParams } from 'react-router-dom'
import { SiteLayout } from '../site/SiteLayout'
import { Discussion } from './Discussion'
import styles from './VideoEditorPage.module.css'

// 剪片軟體實戰首頁:各階段的成果、課程入口、成品下載。站內還沒有連到這頁的入口。
// 階段內容照剪片軟體的變更紀錄;影片就是課程本身:直接框住單課頁(同一個播放器、草稿與登入規則)。

const COURSE = '/courses/ai-agent/1-1-ai'
const DOWNLOAD = 'https://storage.googleapis.com/shuttle-voice/releases/ai-video-editor/ai-video-editor-v0.7.0-748f7fc9.zip'

const STAGES = [
  { v: 'v0.1.0', title: '讓 AI 看得到素材', text: '接上 MCP,AI 能列出素材的檔名、長度與有沒有逐字稿,每次呼叫都留下紀錄。' },
  { v: 'v0.2.0', title: '做出剪輯台', text: '素材庫、預覽、時間軸與匯出,可以分割、修剪、刪除、加字幕。' },
  { v: 'v0.3.0', title: 'AI 剪時間軸', text: 'AI 可以加入、分割、修剪、刪除、搬移片段與復原,畫面即時跟著變。' },
  { v: 'v0.4.0', title: 'AI 上字幕', text: '新增、修改、刪除字幕,也能從字幕檔一次匯入。' },
  { v: 'v0.5.0', title: 'AI 輸出影片', text: '先輸出預覽版,確認後才能正式輸出,進度即時顯示。' },
  { v: 'v0.6.0', title: '紀錄與權限', text: '每個動作都能單獨開關,呼叫紀錄可以篩選、展開細節。' },
  { v: 'v0.7.0', title: '匯入自己的影片', text: '按鈕或拖放匯入,自動產生縮圖、畫格與波形,需要時轉預覽檔。' },
]

// 示意用的預留位置,內容定案後換成真的版本與影片
const UPCOMING = ['下一版', '再下一版']
const MORE_VIDEOS = ['製作花絮', '實際剪一支片', '新功能示範']

export function VideoEditorPage() {
  // 網址帶的 ?draft 傳給框住的單課頁
  const draft = useSearchParams()[0].get('draft')
  const player = draft === null ? COURSE : `${COURSE}?draft=${encodeURIComponent(draft)}`
  return (
    <SiteLayout title="剪片軟體實戰">
      <div className={styles.page}>
        <header className={styles.hero}>
          <h1>做一套能讓 AI 幫忙剪片的軟體</h1>
          <p>從第一個動作開始,一版一版做到能匯入自己的影片。</p>
          <iframe className={styles.player} src={player} title="剪片軟體課程" allow="autoplay; fullscreen" allowFullScreen />
          <div className={styles.actions}>
            <Link className={styles.primary} to={COURSE}>開啟課程頁</Link>
            <a className={styles.secondary} href={DOWNLOAD} download>下載成品 v0.7.0</a>
          </div>
          <small>下載後需要 Node 20 以上與 ffmpeg。</small>
        </header>
        <ol className={styles.stages}>
          {STAGES.map((s) => (
            <li className={styles.stage} key={s.v}>
              <span className={styles.version}>{s.v}</span>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
            </li>
          ))}
          {UPCOMING.map((t) => (
            <li className={`${styles.stage} ${styles.soon}`} key={t}>
              <span className={styles.version}>製作中</span>
              <h2>{t}</h2>
              <p>後續進度完成後會放在這裡。</p>
            </li>
          ))}
        </ol>
        <h2 className={styles.heading}>更多影片</h2>
        <ul className={styles.videos}>
          {MORE_VIDEOS.map((t) => (
            <li className={styles.soon} key={t}>
              <div className={styles.thumb}>即將推出</div>
              <h3>{t}</h3>
            </li>
          ))}
        </ul>
        <Discussion board="video-editor" />
      </div>
    </SiteLayout>
  )
}
