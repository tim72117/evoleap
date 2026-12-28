import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { LoginDialog } from '../auth/LoginDialog'
import styles from './Discussion.module.css'

// 討論區(server/internal/api/discussion.go)。內容一律當純文字放進 React 文字節點,不解析 HTML 或連結。

interface Post {
  id: string
  parentId: string
  name: string
  staff: boolean
  body: string
  deleted: boolean
  canDelete: boolean
  createdAt: string
}

const MAX = 1000
const PAGE = 20 // 與伺服器 DiscussionPageSize 一致

async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, { credentials: 'same-origin', ...init })
  if (res.status === 204) return undefined
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message ?? '送出失敗,請稍後再試')
  return data
}

function Composer({ label, onSend }: { label: string; onSend: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    if (await onSend(body)) setBody('')
    setBusy(false)
  }
  return (
    <form className={styles.composer} onSubmit={submit}>
      <textarea aria-label={label} placeholder={label} value={body} maxLength={MAX} rows={3} onChange={(e) => setBody(e.target.value)} />
      <button type="submit" className={styles.send} disabled={busy || !body.trim()}>
        送出
      </button>
    </form>
  )
}

export function Discussion({ board }: { board: string }) {
  const { status, user, setUser } = useAuth()
  const url = `/api/discussion/${board}`
  const [data, setData] = useState<{ posts: Post[]; canPost: boolean; more: boolean } | null>(null)
  const [pages, setPages] = useState(1)
  const [error, setError] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const [dialog, setDialog] = useState(false)

  const load = useCallback(
    () =>
      // 依已展開的頁數重讀;中間有人新發文時,跨頁重複的用 id 去掉
      Promise.all(Array.from({ length: pages }, (_, i) => call(`${url}?offset=${i * PAGE}`))).then(
        (list) => {
          const posts = new Map<string, Post>()
          for (const d of list) for (const p of d.posts as Post[]) posts.set(p.id, p)
          setData({ posts: [...posts.values()], canPost: list[0].canPost, more: list[list.length - 1].more })
        },
        () => setError('討論區暫時無法載入'),
      ),
    [url, pages],
  )
  // 登入或登出後重讀,能不能發文、刪除跟著變
  useEffect(() => {
    void load()
  }, [load, user?.id])

  const act = async (target: string, init: RequestInit) => {
    setError('')
    try {
      await call(target, init)
      await load()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }
  const send = (parentId: string) => (body: string) =>
    act(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, parentId }) })
  const remove = (p: Post) => {
    if (window.confirm('要刪除這則留言嗎?')) void act(`${url}/${p.id}`, { method: 'DELETE' })
  }

  const item = (p: Post) => (
    <div className={styles.post}>
      {p.deleted ? (
        <p className={styles.gone}>這則留言已刪除</p>
      ) : (
        <>
          <div className={styles.meta}>
            <strong>{p.name}</strong>
            {p.staff && <span className={styles.staff}>站方</span>}
            <time dateTime={p.createdAt}>{new Date(p.createdAt).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short' })}</time>
          </div>
          <p className={styles.body}>{p.body}</p>
        </>
      )}
      <div className={styles.tools}>
        {data?.canPost && !p.parentId && !p.deleted && (
          <button type="button" onClick={() => setReplyTo(replyTo === p.id ? '' : p.id)}>
            回覆
          </button>
        )}
        {p.canDelete && (
          <button type="button" onClick={() => remove(p)}>
            刪除
          </button>
        )}
      </div>
    </div>
  )

  const threads = data?.posts.filter((p) => !p.parentId) ?? []
  return (
    <section aria-labelledby="discussion-title">
      <h2 id="discussion-title" className={styles.heading}>
        討論區
      </h2>
      <p className={styles.note}>聊聊這套軟體怎麼做、接下來往哪裡走。</p>
      {data?.canPost ? (
        <Composer label="想法、問題或建議" onSend={send('')} />
      ) : (
        data &&
        status !== 'disabled' && (
          <button type="button" className={styles.send} onClick={() => setDialog(true)}>
            登入後留言
          </button>
        )
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {data && threads.length === 0 && <p className={styles.note}>還沒有留言,歡迎第一個分享想法。</p>}
      <ul className={styles.list}>
        {threads.map((t) => (
          <li className={styles.thread} key={t.id}>
            {item(t)}
            <ul className={styles.replies}>
              {data?.posts
                .filter((p) => p.parentId === t.id)
                .map((p) => (
                  <li key={p.id}>{item(p)}</li>
                ))}
            </ul>
            {replyTo === t.id && data?.canPost && (
              <Composer
                label="回覆"
                onSend={async (body) => {
                  const ok = await send(t.id)(body)
                  if (ok) setReplyTo('')
                  return ok
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {data?.more && (
        <div className={styles.tools}>
          <button type="button" onClick={() => setPages(pages + 1)}>
            載入更多
          </button>
        </div>
      )}
      <LoginDialog open={dialog} onClose={() => setDialog(false)} onSignedIn={(u) => { setUser(u); setDialog(false); void load() }} subtitle="登入後就能參與討論" />
    </section>
  )
}
