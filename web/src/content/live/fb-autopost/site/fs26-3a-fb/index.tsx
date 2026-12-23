// fs26-3a-fb:browser 演員顯示的示範網頁。26.3(AI)「自動發文到粉絲專頁」用的擬真畫面:
// 粉絲專頁、筆記軟體、開發者中心、程式編輯器(.env)、本機草稿後台與發布紀錄。全部是虛構品牌,圖都是自己畫的。
// 狀態與可點的目標見 script.js。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = '小森烘焙'
export { css, js }

const LINK = 'komori-bakery.example/reserve'
const DRAFT = '新功能上線！現在可以在網站上直接預約取貨時段 🥐 週末名額有限。'

function Bread({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-34 8C-38-14-12-24 0-24s38 10 34 32c-1 7-6 10-12 10h-44c-6 0-11-3-12-10z" fill="#d98f45" />
      <path d="M-18-14c5 6 6 12 4 20M0-18c5 7 6 14 4 22M18-14c4 6 5 11 3 18" stroke="#f6cf8e" strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  )
}

function Cover() {
  return (
    <svg className="cover" viewBox="0 0 900 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="900" height="220" fill="#f3dfc1" />
      <rect y="150" width="900" height="70" fill="#a8693d" />
      <rect y="150" width="900" height="8" fill="#8a5330" />
      <rect x="60" y="40" width="300" height="8" rx="4" fill="#a8693d" />
      <rect x="540" y="62" width="300" height="8" rx="4" fill="#a8693d" />
      <Bread x={110} y={24} s={0.8} />
      <Bread x={200} y={24} s={0.8} />
      <Bread x={290} y={24} s={0.8} />
      <Bread x={600} y={46} s={0.8} />
      <Bread x={690} y={46} s={0.8} />
      <Bread x={780} y={46} s={0.8} />
      <Bread x={370} y={140} s={1.5} />
      <Bread x={480} y={130} s={1.8} />
      <Bread x={590} y={142} s={1.4} />
    </svg>
  )
}

function Avatar({ big }: { big?: boolean }) {
  return (
    <svg className={big ? 'ava big' : 'ava'} viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="50" fill="#7a4a2b" />
      <circle r="43" fill="#fbe9c9" />
      <Bread x={0} y={4} s={0.9} />
    </svg>
  )
}

function Croissants() {
  return (
    <svg className="photo" viewBox="0 0 480 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="480" height="200" fill="#efe3d0" />
      <ellipse cx="240" cy="150" rx="210" ry="40" fill="#fff" />
      <Bread x={140} y={120} s={1.6} />
      <Bread x={340} y={122} s={1.5} />
      <Bread x={240} y={106} s={2} />
    </svg>
  )
}

function Booking() {
  return (
    <svg className="photo" viewBox="0 0 480 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="480" height="200" fill="#f6d9b0" />
      <rect x="160" y="14" width="160" height="220" rx="18" fill="#2b2f36" />
      <rect x="168" y="24" width="144" height="210" rx="10" fill="#fff" />
      <text x="240" y="50" textAnchor="middle" fontSize="15" fontWeight="700" fill="#23262b">預約取貨時段</text>
      {['10:00', '12:00', '15:00', '17:00'].map((t, i) => (
        <g key={t}>
          <rect x="182" y={62 + i * 29} width="116" height="23" rx="7" fill={i === 1 ? '#2f6fdb' : '#eef0f4'} />
          <text x="240" y={78 + i * 29} textAnchor="middle" fontSize="13" fill={i === 1 ? '#fff' : '#3c424c'}>{t}</text>
        </g>
      ))}
      <Bread x={80} y={130} s={1.2} />
      <Bread x={400} y={130} s={1.2} />
    </svg>
  )
}

function LinkCard({ cls }: { cls: string }) {
  return (
    <div className={`linkcard ${cls}`}>
      <div className="lc-img">
        <Avatar />
      </div>
      <div>
        <div className="lc-host">KOMORI-BAKERY.EXAMPLE</div>
        <b>線上預約取貨｜小森烘焙</b>
        <div className="muted">選好時段，到店直接拿</div>
      </div>
    </div>
  )
}

function PostHead({ when }: { when: string }) {
  return (
    <header className="ph">
      <Avatar />
      <div>
        <b>小森烘焙</b>
        <div className="muted">{when} · 公開</div>
      </div>
      <span className="more">⋯</span>
    </header>
  )
}

function PostFoot({ likes, comments }: { likes: number; comments: number }) {
  return (
    <>
      <div className="counts muted">
        <span>👍❤️ {likes}</span>
        <span>{comments} 則留言</span>
      </div>
      <div className="acts">
        <span>👍 讚</span>
        <span>💬 留言</span>
        <span>↗ 分享</span>
      </div>
    </>
  )
}

export default function Fs263aFb() {
  return (
    <div className="page" data-v="post" data-hi="none" data-c="0" data-img="0" data-lk="0" data-p="0" data-n="0" data-app="0" data-tk="0" data-env="0" data-a="0" data-pub="0" data-bw-url="https://social.example/komori-bakery">
      <div className="marks">
        <button type="button" data-set="v=post">🥐 粉專</button>
        <button type="button" data-set="v=note">📝 筆記</button>
        <button type="button" data-set="v=token">🔧 開發者中心</button>
        <button type="button" data-set="v=env">📄 編輯器</button>
        <button type="button" data-set="v=approve">🗂 草稿後台</button>
      </div>

      <section className="fan" data-if="v=post">
        <div className="topbar">
          <span className="dot" />
          <span className="search">🔍 搜尋</span>
          <span className="icons">
            <i>⌂</i>
            <i>💬</i>
            <i>🔔</i>
          </span>
          <Avatar />
        </div>
        <div className="hero">
          <Cover />
          <div className="id">
            <Avatar big />
            <div className="name">
              <div className="pname">小森烘焙</div>
              <div className="muted">1,284 位追蹤者 · 烘焙坊</div>
            </div>
            <span className="chipbtn">管理粉專</span>
          </div>
          <div className="tabs">
            <span className="cur">貼文</span>
            <span>關於</span>
            <span>相片</span>
            <span>追蹤者</span>
          </div>
        </div>
        <div className="cols">
          <aside className="about box">
            <b>簡介</b>
            <div>每天早上現烤的小店 🍞</div>
            <div className="muted">📍 小森市青葉路 12 號</div>
            <div className="muted">🕙 週二到週日 10:00–19:00</div>
            <div className="muted">🔗 komori-bakery.example</div>
          </aside>
          <div className="feed">
            <div className="box compose">
              <Avatar />
              <button type="button" className="fake" data-set="c=1">建立貼文…有什麼新消息？</button>
            </div>

            <article className="box post fresh" data-k="new" data-if="pub=1">
              <PostHead when="剛剛 · 排程發布" />
              <div className="body" id="pubtext">{DRAFT}</div>
              <Booking />
              <PostFoot likes={3} comments={0} />
            </article>
            <article className="box post" data-k="ok" data-if="p=1">
              <PostHead when="剛剛" />
              <div className="body" id="mytext">新功能上線！網站可以直接預約取貨時段了 🥐</div>
              <div data-if="img=1">
                <Croissants />
              </div>
              <div data-if="lk=1">
                <LinkCard cls="" />
              </div>
              <PostFoot likes={0} comments={0} />
            </article>
            <article className="box post">
              <PostHead when="昨天 08:30" />
              <div className="body">今天的肉桂捲出爐了，下午三點前通常就賣完囉。</div>
              <Croissants />
              <PostFoot likes={86} comments={12} />
            </article>
            <article className="box post">
              <PostHead when="12 月 15 日" />
              <div className="body">週一公休，週二見！</div>
              <PostFoot likes={41} comments={3} />
            </article>
          </div>
        </div>

        <div className="modal" data-if="c=1 p=0">
          <div className="dlg">
            <div className="dh">
              <b>建立貼文</b>
              <span className="x">✕</span>
            </div>
            <div className="who">
              <Avatar />
              <div>
                <b>小森烘焙</b>
                <div className="pill">🌏 公開</div>
              </div>
            </div>
            <textarea id="text" placeholder="有什麼新消息？" />
            <input id="link" placeholder="貼上連結" />
            <div className="attach">
              <div data-if="img=1" className="thumb">
                <Croissants />
                <span>可頌.jpg ✓</span>
              </div>
              <div data-if="lk=1">
                <LinkCard cls="mini" />
              </div>
            </div>
            <div className="addbar">
              <span>新增到貼文</span>
              <button type="button" data-set="img=1">🖼 相片</button>
              <span>🏷</span>
              <span>📍</span>
            </div>
            <button type="button" className="publish" data-set="p=1">發布</button>
          </div>
        </div>
      </section>

      <section className="notes app" data-if="v=note">
        <aside>
          <b>筆記</b>
          <div className="item cur">手動發一次貼文</div>
          <div className="item">聖誕節預購清單</div>
          <div className="item">麵粉叫貨</div>
        </aside>
        <div className="main">
          <div className="muted">今天 · 剛剛編輯</div>
          <div className="h">手動發一次貼文</div>
          <div className="todo" data-k="s1" data-if="n=1|2|3|4">
            <i>✓</i>打開 CHANGELOG 找新消息
          </div>
          <div className="todo" data-k="s2" data-if="n=2|3|4">
            <i>✓</i>改寫成貼文的口吻
          </div>
          <div className="todo" data-k="s3" data-if="n=3|4">
            <i>✓</i>挑一張圖、貼連結
          </div>
          <div className="todo" data-k="s4" data-if="n=4">
            <i>✓</i>登入粉專、貼上、按發布
          </div>
          <div className="margin" data-if="hi=s4">
            <span>1–3 每次都差不多 → 交給 AI 和程式</span>
            <span>4 發布 → 我核准之後才做</span>
          </div>
        </div>
      </section>

      <section className="dev app" data-if="v=token">
        <aside>
          <b>開發者中心</b>
          <div className="item cur">我的應用程式</div>
          <div className="item">權杖工具</div>
          <div className="item">API 文件</div>
        </aside>
        <div className="main">
          <div className="between">
            <div className="h">我的應用程式</div>
            <span className="muted">以「你的帳號」登入</span>
          </div>
          <div className="box" data-k="t1">
            <b>建立應用程式</b>
            <label>
              應用程式名稱
              <div className="field">komori-poster</div>
            </label>
            <div className="row">
              <button type="button" className="btn" data-set="app=1">建立應用程式</button>
              <span className="tag g" data-if="app=1">✓ 已建立 · ID 4820 1175</span>
            </div>
          </div>
          <div className="box" data-k="t2" data-if="app=1">
            <b>粉絲專頁權杖</b>
            <div className="muted">粉專：小森烘焙 · 權限：讀取貼文、發布貼文</div>
            <div className="row">
              <button type="button" className="btn" data-set="tk=1">產生權杖</button>
              <span className="field mono token" data-if="tk=1">EAAG••••••••••••••••••••</span>
              <span className="chipbtn" data-if="tk=1">複製</span>
            </div>
            <div className="warn" data-if="tk=1">權杖等於粉專的鑰匙，不要貼到聊天或公開的地方。</div>
          </div>
        </div>
      </section>

      <section className="ide" data-if="v=env">
        <aside>
          <div className="muted">komori-bakery</div>
          <div className="file">📁 scripts</div>
          <div className="file">📁 src</div>
          <div className="file cur">⚙ .env</div>
          <div className="file">⚙ .gitignore</div>
          <div className="file">📄 CHANGELOG.md</div>
        </aside>
        <div className="main">
          <div className="etabs">
            <span className="cur">
              .env <i data-if="env=1">●</i>
            </span>
          </div>
          <div className="lines mono" data-k="t3">
            <div>
              <em>1</em>
              <span className="cm"># 祕密設定，只留在自己電腦</span>
            </div>
            <div>
              <em>2</em>SITE_URL=https://komori-bakery.example
            </div>
            <div>
              <em>3</em>
              <span data-if="env=1|2">PAGE_TOKEN=••••••••••••••••••••</span>
              <span className="caret" />
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn" data-set="env=1">貼上權杖</button>
            <button type="button" className="btn o" data-set="env=2">儲存</button>
            <span className="tag g" data-if="env=2">✓ 已儲存</span>
          </div>
          <div className="ignore">
            <b>.gitignore</b>
            <div className="mono">
              node_modules
              <br />
              <mark>.env</mark>　← 不會上傳到公開的地方
            </div>
          </div>
        </div>
      </section>

      <section className="admin app" data-if="v=approve">
        <aside>
          <b>小森後台</b>
          <button type="button" className="item cur" data-set="v=approve">貼文草稿</button>
          <button type="button" className="item" data-set="v=log">發布紀錄</button>
          <div className="muted">只在這台電腦上</div>
        </aside>
        <div className="main">
          <div className="between">
            <div className="h">貼文草稿</div>
            <span className="tag y" data-if="a=0">待核准</span>
            <span className="tag g" data-if="a=1">已核准 · 已排程</span>
          </div>
          <div className="split">
            <div className="list">
              <div className="dr cur">
                <b>v1.8.0 預約取貨</b>
                <div className="muted" data-if="a=0">待核准</div>
                <div className="ok" data-if="a=1">已核准</div>
              </div>
              <div className="dr">
                <b>v1.7.2 菜單更新</b>
                <div className="muted">已發布</div>
              </div>
            </div>
            <div className="edit box">
              <div className="muted">來源：CHANGELOG v1.8.0 · AI 起草</div>
              <textarea id="draft" defaultValue={DRAFT} />
              <label>
                在最後補一句
                <input id="add" placeholder="例如:預約連結" />
              </label>
              <div className="media">
                <div className="thumb">
                  <Booking />
                  <span>預約畫面.png</span>
                </div>
                <label>
                  預定發布
                  <div className="field">明天 10:00</div>
                </label>
              </div>
              <div className="check" data-k="chk">
                <span>☑ 日期、價格</span>
                <span>☑ 連結點得開</span>
                <span>☑ 語氣像我們</span>
                <span>☑ 沒有誇大</span>
              </div>
              <div className="row">
                <button type="button" className="btn o" data-set="a=1">核准並排程</button>
                <button type="button" className="btn">退回</button>
                <span className="tag g" data-k="st" data-if="a=1">已核准 · 明天 10:00 由程式發布</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="admin app" data-if="v=log">
        <aside>
          <b>小森後台</b>
          <button type="button" className="item" data-set="v=approve">貼文草稿</button>
          <button type="button" className="item cur" data-set="v=log">發布紀錄</button>
          <div className="muted">只在這台電腦上</div>
        </aside>
        <div className="main">
          <div className="between">
            <div className="h">發布紀錄</div>
            <button type="button" className="btn" data-set="pub=1">重新讀回比對</button>
          </div>
          <div className="box log">
            <div className="between">
              <span>演練（dry run）· 沒有已核准的草稿，不發布</span>
              <span className="tag y">沒有送出</span>
            </div>
            <div className="between" data-if="pub=1">
              <span>今天 10:00 · v1.8.0 · 貼文 ID 1783_9921</span>
              <span className="tag g">已發布</span>
            </div>
          </div>
          <div className="compare" data-k="cmp" data-if="pub=1">
            <div className="box">
              <b>你核准的版本</b>
              <div className="body final">{DRAFT}</div>
            </div>
            <div className="box">
              <b>從粉專讀回來</b>
              <div className="body final">{DRAFT}</div>
            </div>
            <div className="verdict">
              ✓ 內容一致　✓ 連結 <span className="mono">{LINK}</span> 回應 200
            </div>
          </div>
        </div>
      </section>

      <div hidden>
        {['c=1', 'img=1', 'p=1', 'hi=ok', 'hi=new', 'v=note', 'n=1', 'n=2', 'n=3', 'n=4', 'hi=s4', 'v=token', 'hi=t1', 'app=1', 'hi=t2', 'tk=1', 'v=env', 'env=1', 'env=2', 'hi=t3', 'v=approve', 'hi=chk', 'a=1', 'hi=st', 'v=log', 'pub=1', 'hi=cmp', 'v=post'].map((s) => (
          <button type="button" key={s} data-set={s} />
        ))}
      </div>
    </div>
  )
}
