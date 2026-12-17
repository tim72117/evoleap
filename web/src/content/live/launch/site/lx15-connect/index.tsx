// lx15-connect:browser 演員顯示的示範網頁(launch 1.5 把網域接到網站:網域商的 DNS 紀錄頁)。
// 學員要自己登入後台;這裡只是練習用的示範頁,IP 是示範值,真正的值以託管平台文件為準。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "DNS 紀錄 · 網域商乙"
export { css, js }

export default function Lx15Connect() {
  return (
    <div className="guide" id="guide" data-bw-stage="plan" data-pasted="0" data-bw-url="registrar-b.example/dns">
      <header className="top"><span className="logo">◆ 網域商乙</span><span>我的網域</span><span className="cur">DNS 紀錄</span><span className="sp" /><span className="me">森</span></header>
      <div className="wrap">
        <h2>xiaosen-bakery.example 的 DNS 紀錄</h2>
        <div className="clip" id="clip">
          <b>AI 給的值（你自己貼）</b>
          <ol>
            <li>刪除 <code>@ A 203.0.113.10</code>、<code>www CNAME parking.registrar-b.example</code></li>
            <li>新增 <code>@ A</code> 四筆（198.51.100.11 到 .14）和 <code>www CNAME your-name.github.io</code>，TTL 300</li>
            <li>MX、TXT、NS 不要動</li>
          </ol>
          <button type="button" className="ghost" id="paste" data-attend=".guide[data-bw-stage='paste'] *">貼上下一筆</button>
        </div>
        <table>
          <thead><tr><th>類型</th><th>名稱</th><th>內容</th><th>TTL</th><th /></tr></thead>
          <tbody id="rows">
            <tr data-row="a" data-old="1"><td><b className="t">A</b></td><td>@</td><td>203.0.113.10</td><td>3600</td><td><button type="button" className="del" id="del-a">刪除</button></td></tr>
            <tr data-row="www" data-old="1"><td><b className="t">CNAME</b></td><td>www</td><td>parking.registrar-b.example</td><td>3600</td><td><button type="button" className="del" id="del-www">刪除</button></td></tr>
            <tr className="keep"><td><b className="t">MX</b></td><td>@</td><td>10 mx.forward.registrar-b.example</td><td>3600</td><td><small>不要動</small></td></tr>
            <tr className="keep"><td><b className="t">TXT</b></td><td>@</td><td>v=spf1 include:forward.registrar-b.example ~all</td><td>3600</td><td><small>不要動</small></td></tr>
            <tr className="keep"><td><b className="t">NS</b></td><td>@</td><td>ns1.registrar-b.example</td><td>86400</td><td><small>不要動</small></td></tr>
          </tbody>
        </table>
        <div className="foot"><button type="button" className="hot btn" id="save">儲存</button><span id="msg" className="msg" /></div>
      </div>
      <i className="at" data-bw-signal="ai-work" data-ai="work" />
    </div>
  )
}
