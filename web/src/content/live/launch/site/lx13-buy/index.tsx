// lx13-buy:browser 演員顯示的示範網頁(launch 1.3 買網域:網域商的搜尋、結帳、管理頁與驗證信)。
// 價格與網域都是示範值。卡號、密碼一律由學員本人填,頁面只放說明,不收任何資料。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "網域商乙"
export { css, js }

function Switch({ id, name, hint }: { id: string; name: string; hint: string }) {
  return (
    <button type="button" className="sw" id={id} aria-pressed="false" data-sw={id}>
      <span className="knob" />
      <span className="swt"><b>{name}</b><small>{hint}</small></span>
    </button>
  )
}

export default function Lx13Buy() {
  return (
    <div className="guide" id="guide" data-bw-stage="plan" data-step="1" data-renew="on" data-lock="on" data-priv="off" data-verified="off" data-bw-url="registrar-b.example/search">
      <header className="top">
        <span className="logo">◆ 網域商乙</span>
        <span className="menu">網域</span><span className="menu">主機</span><span className="menu">協助</span>
        <span className="sp" />
        <span className="cart" id="cart">購物車 <i>0</i></span>
        <span className="me">森</span>
      </header>

      <section className="screen s1">
        <div className="wrap">
          <div className="searchbar"><span>xiaosen-bakery.example</span><b>搜尋</b></div>
          <div className="result">
            <div className="rname"><span className="ok">可以購買</span><h2>xiaosen-bakery.example</h2></div>
            <div className="prices"><div><small>第一年</small><b>示範價 $12</b></div><div><small>之後每年續約</small><b>示範價 $16</b></div></div>
            <button type="button" className="hot btn" id="t1" data-go="2" data-stage="buy" data-attend=".guide[data-step='1'] *">加入購物車<i>點這裡</i></button>
          </div>
          <p className="hint">看清楚結尾（.example）和「續約價」，第一年便宜、之後每年的價格才是長期要付的。</p>
        </div>
      </section>

      <section className="screen s2">
        <div className="wrap two">
          <div>
            <h2>結帳</h2>
            <div className="row"><span>xiaosen-bakery.example</span><span className="sel">1 年 ▾</span></div>
            <h3>要看懂的設定</h3>
            <Switch id="sw-renew" name="自動續約" hint="到期前自動扣款，不會忘記" />
            <Switch id="sw-lock" name="轉移鎖定" hint="要搬家時才解鎖，不會被轉走" />
            <Switch id="sw-priv" name="隱私保護" hint="聯絡資料不公開在 WHOIS 名冊" />
          </div>
          <div className="pay">
            <h3>付款</h3>
            <div className="secret">卡號、到期日、安全碼：<b>由你自己填寫</b>，不要貼給 AI。</div>
            <button type="button" className="check" id="agree" aria-pressed="false" data-attend=".guide[data-step='2']:not([data-agreed]) *"><span className="box" />我看過服務條款和總金額</button>
            <div className="total"><span>總金額</span><b>以這一頁顯示為準</b></div>
            <button type="button" className="hot btn" id="t2" data-go="3" data-stage="review" data-attend=".guide[data-step='2'][data-agreed] *">付款（你自己按）<i>你自己按</i></button>
          </div>
        </div>
      </section>

      <section className="screen s3">
        <div className="wrap">
          <h2>xiaosen-bakery.example <span className="badge">已付款</span></h2>
          <div className="grid">
            <div className="info"><small>到期日</small><b>2027/11/09</b></div>
            <div className="info"><small>自動續約</small><b className="v-renew" /></div>
            <div className="info"><small>轉移鎖定</small><b className="v-lock" /></div>
            <div className="info"><small>隱私保護</small><b className="v-priv" /></div>
            <div className="info"><small>Email 驗證</small><b className="v-mail" /></div>
          </div>
          <div className="manage">
            <Switch id="sw-priv2" name="隱私保護" hint="在這裡打開或關閉" />
            <button type="button" className="ghost" id="t3" data-go="4" data-attend=".guide[data-step='3'][data-priv='on'][data-verified='off'] *">到信箱找驗證信</button>
          </div>
        </div>
      </section>

      <section className="screen s4">
        <div className="wrap">
          <h2>收件匣</h2>
          <div className="mail">
            <small>網域商乙　to 你</small>
            <h4>請確認你的網域聯絡信箱</h4>
            <p>xiaosen-bakery.example 的聯絡信箱還沒有驗證。沒有驗證，網域可能會被暫停。</p>
            <button type="button" className="hot btn" id="t4" data-go="3" data-verify="1" data-attend=".guide[data-step='4'] *">驗證我的信箱<i>點這裡</i></button>
          </div>
        </div>
      </section>

      <i className="at" data-bw-signal="ai-work" data-ai="work" />
    </div>
  )
}
