// 浮動右鍵選單。
import styles from '../Timeline.module.css'
import type { MenuState } from './constants'

export function ContextMenu({ menu, onClose }: { menu: NonNullable<MenuState>; onClose: () => void }) {
  return (
    <div className={styles.menu} style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.min(menu.y, window.innerHeight - menu.items.length * 30 - 16) }} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      {menu.items.map((it, i) =>
        it.sep ? (
          <hr key={i} />
        ) : (
          <button
            key={i}
            className={it.danger ? styles.danger : ''}
            disabled={it.disabled}
            onClick={() => {
              onClose()
              it.onClick?.()
            }}
          >
            {it.label}
          </button>
        ),
      )}
    </div>
  )
}
