// lx14-dns:browser 演員顯示的示範網頁(launch 1.4 DNS 紀錄入門:停放頁,和 AI 整理出的電話簿 dns-records.md)。
// 網域和 IP 都是示範值(example、203.0.113.x)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "電話簿 · xiaosen-bakery.example"
export { css, js }

const ROWS = [
  { id: 'a', name: '@', ttl: '3600', type: 'A', val: '203.0.113.10', note: '網站的地址（現在指到停放頁）', why: 'A 紀錄是地址：這個名字的 IP。剛才 DNS 回答的就是這一行。AAAA 也是地址，只是新版、比較長的 IPv6，沒有也正常。', key: true },
  { id: 'cname', name: 'www', ttl: '3600', type: 'CNAME', val: 'parking.registrar-b.example', note: '別名（也指到停放頁）', why: 'CNAME 是別名。它不寫 IP，而是說：www 的地址，去問另一個名字。對方換主機，你也不用改。', key: true },
  { id: 'mx', name: '@', ttl: '3600', type: 'MX', val: '10 mx.forward.registrar-b.example', note: '收信的郵局（網域商附贈的信件轉寄）', why: 'MX 是收信的郵局。寄到這個網域的信，要送去哪裡，就看這一行。前面的 10 是順序，數字小的先試。', key: false },
  { id: 'txt', name: '@', ttl: '3600', type: 'TXT', val: 'v=spf1 include:forward.registrar-b.example ~all', note: '告示：誰可以替這個網域寄信', why: 'TXT 是貼在門上的告示，寫給其他服務看。常用來證明網域是你的，或聲明誰可以替你寄信。', key: false },
  { id: 'ns', name: '@', ttl: '86400', type: 'NS', val: 'ns1.registrar-b.example', note: '誰在管這本電話簿', why: 'NS 說的是誰在管這本電話簿。現在是網域商。改了它，等於換一個地方管整本，沒事不要動。', key: false },
]

export default function Lx14Dns() {
  return (
    <div className="guide" id="guide" data-bw-stage="plan" data-step="1" data-bw-url="xiaosen-bakery.example">
      <section className="screen s1">
        <div className="park">
          <small>此網域由網域商代管</small>
          <h1>這個網域剛被買下</h1>
          <p>網站還沒有接上來。</p>
        </div>
      </section>
      <section className="screen s2">
        <div className="doc">
          <div className="bar"><b>dns-records.md</b><span>只查、沒有改任何東西</span></div>
          <p className="cm"># xiaosen-bakery.example 的電話簿　　名稱 · TTL · 類型 · 值</p>
          <div className="rows">
            {ROWS.map((r) => (
              <button type="button" key={r.id} className={'rec' + (r.key ? ' key' : '')} id={'r-' + r.id} data-rec={r.id}>
                <span className="cm">{'# ' + r.note}</span>
                <span className="line"><i>{r.name}</i><i>{r.ttl}</i><b className={'t t-' + r.type}>{r.type}</b><em>{r.val}</em></span>
              </button>
            ))}
          </div>
          <div className="explain" id="explain">
            <small>點一行，看它在做什麼</small>
            {ROWS.map((r) => (
              <p key={r.id} className="why" data-why={r.id}>{r.why}</p>
            ))}
          </div>
          <p className="tip">A 和 www 的 CNAME 決定別人打開網域會看到什麼，現在都是停放頁。</p>
        </div>
      </section>
      <i className="at" data-bw-signal="ai-work" data-ai="work" />
      <i className="at" data-bw-signal="term-done" data-stage-set="end" />
    </div>
  )
}
