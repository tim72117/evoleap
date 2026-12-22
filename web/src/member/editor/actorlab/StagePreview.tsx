// 單一演員的舞台預覽:舞台框、播放列、只播單步提示。
import type { RefObject } from 'react'
import { fmt } from './helpers'
import type { PreviewCtl } from './useStagePreview'
import css from '../ActorLab.module.css'

interface Props {
  frameRef: RefObject<HTMLDivElement | null>
  hostRef: RefObject<HTMLDivElement | null>
  ctl: RefObject<PreviewCtl | null>
  loadErr: string | null
  bad: boolean
  playing: boolean
  ms: number
  dur: number
  soloId: number | null
  onClearSolo: () => void
}

export function StagePreview({ frameRef, hostRef, ctl, loadErr, bad, playing, ms, dur, soloId, onClearSolo }: Props) {
  return (
    <>
      <div ref={frameRef} className={css.frame}>
        <div ref={hostRef} className={css.stageHost} />
      </div>
      {loadErr && <div className={css.err}>{loadErr}</div>}
      {bad && <div className={css.err}>有 JSON 錯誤,修好後才會重新載入預覽</div>}
      <div className={css.bar}>
        <button className={css.btn} onClick={() => (playing ? ctl.current?.pause() : ctl.current?.play())} disabled={!ctl.current}>{playing ? '⏸' : '▶'}</button>
        <button className={css.btn} onClick={() => ctl.current?.replay()} title="重播">↺</button>
        <input className={css.range} type="range" min={0} max={Math.max(dur, 1)} step={10} value={Math.min(ms, Math.max(dur, 1))} onChange={(e) => ctl.current?.seek(Number(e.target.value))} />
        <span className={css.time}>{fmt(ms)} / {fmt(dur)}</span>
      </div>
      {soloId != null && (
        <div className={css.dim}>
          只播選中的一步(前面步驟當作已演完){' '}
          <button className={css.link} onClick={onClearSolo}>改播全部</button>
        </div>
      )}
    </>
  )
}
