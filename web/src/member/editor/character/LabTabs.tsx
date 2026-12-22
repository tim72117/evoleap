// 「角色預覽」頁籤的子頁籤:演員(ActorLab,原樣)|角色(唯讀呈現)。兩邊都保持掛載,切換不丟狀態。
import { useEffect } from 'react'
import { editorStore, useEditor } from '../editorStore'
import { ActorLab } from '../ActorLab'
import { CharacterView } from './CharacterView'
import css from './CharacterView.module.css'

export function LabTabs() {
  const tab = useEditor((s) => s.ui.labSub)
  const setTab = (labSub: 'actor' | 'char'): void => editorStore.setUi({ labSub })
  // 離開角色預覽窗格就回到演員子頁籤(下次掛載從演員開始)
  useEffect(() => () => editorStore.setUi({ labSub: 'actor' }), [])
  return (
    <div className={css.wrap}>
      <div className={css.tabs} role="tablist">
        <button role="tab" aria-selected={tab === 'actor'} className={tab === 'actor' ? css.tabOn : css.tab} onClick={() => setTab('actor')}>演員</button>
        <button role="tab" aria-selected={tab === 'char'} className={tab === 'char' ? css.tabOn : css.tab} onClick={() => setTab('char')}>角色</button>
      </div>
      <div className={`${css.body} ${tab === 'actor' ? '' : css.hidden}`}><ActorLab /></div>
      <div className={`${css.body} ${tab === 'char' ? '' : css.hidden}`}><CharacterView /></div>
    </div>
  )
}
