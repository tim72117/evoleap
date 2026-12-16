// lp23-signup:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "Google Cloud"
export { css, js }

export default function Lp23Signup() {
  return (
    <>
      {" "}
      <div className="coach above" data-bw-outside="above" data-step="1">
        <nav>
          <button type="button" id="go1" data-go="1">1</button>
          <button type="button" id="go2" data-go="2">2</button>
          <button type="button" id="go3" data-go="3">3</button>
          <button type="button" id="go4" data-go="4">4</button>
          <button type="button" id="go5" data-go="5">5</button>
          <button type="button" id="go6" data-go="6">6</button>
          <button type="button" id="go7" data-go="7">7</button>
        </nav>
        <h3 className="s1">
          <b>1</b>
          登入 Google 帳號
        </h3>
        <h3 className="s2">
          <b>2</b>
          選國家，讀條款
        </h3>
        <h3 className="s3">
          <b>3</b>
          付款資料
        </h3>
        <h3 className="s4">
          <b>4</b>
          找到帳單帳戶
        </h3>
        <h3 className="s5">
          <b>5</b>
          選要授權的帳號
        </h3>
        <h3 className="s6">
          <b>6</b>
          看清楚，再允許
        </h3>
        <h3 className="s7">
          <b>7</b>
          授權完成
        </h3>
      </div>
      {" "}
      <div className="guide" id="guide" data-bw-stage="ask" data-step="1" data-bw-url="accounts.google.com/signin">
        {" "}
        <div className="screen s1">
          <div className="page auth">
            <div className="authcard">
              <div className="authhead">
                <span className="brandline">Sign in with Google</span>
                <h4>Choose an account</h4>
                <p>to continue to Google Cloud</p>
              </div>
              <div className="accounts">
                <button type="button" className="hot acct" id="t1" data-go="2">
                  <span className="me">森</span>
                  <span className="who">
                    <b>小森</b>
                    <small>owner@example.com</small>
                  </span>
                  <i>點這裡</i>
                </button>
                <div className="acct">
                  <span className="me gray">
                    <svg className="ic" viewBox="0 0 24 24">
                      <circle cx="12" cy="9" r="4" />
                      <path d="M4.500 20c1.500-4 4-5 7.500-5s6 1 7.500 5" />
                    </svg>
                  </span>
                  <span className="who">
                    <b>Use another account</b>
                  </span>
                </div>
              </div>
            </div>
            <div className="authfoot">
              <span>English ▾</span>
              <span>Help　Privacy　Terms</span>
            </div>
          </div>
        </div>
        {" "}
        <div className="screen s2">
          <div className="gbar simple">
            <span className="brand">
              {"Google "}
              <b>Cloud</b>
            </span>
            <span className="sp" />
            <span className="mail">owner@example.com</span>
            <span className="me">森</span>
          </div>
          <div className="page signup">
            <div className="form">
              <p className="steps">Step 1 of 2 · Account information</p>
              <div className="bar">
                <i style={{ width: "50%" }} />
              </div>
              <h4>Start your Google Cloud free trial</h4>
              <label>
                <u>1</u>
                Country
              </label>
              <div className="field select">
                <span>Taiwan</span>
                <em>▾</em>
              </div>
              <button type="button" className="check" id="agree" aria-pressed="false" data-attend=".guide:not([data-agreed]) *">
                <u>2</u>
                <span className="box">✓</span>
                <span>
                  {"I agree to the "}
                  <a>Terms of Service</a>
                </span>
              </button>
              <div className="actions">
                <button type="button" className="hot btn" id="t2" data-go="3" data-attend=".guide[data-agreed] *">
                  Continue
                  <i>點這裡</i>
                </button>
              </div>
            </div>
            <div className="aside">
              <h5>Free trial</h5>
              <ul>
                <li>Trial credits to explore Google Cloud</li>
                <li>A payment method verifies your identity</li>
                <li>No automatic charges unless you upgrade</li>
              </ul>
            </div>
          </div>
        </div>
        {" "}
        <div className="screen s3">
          <div className="gbar simple">
            <span className="brand">
              {"Google "}
              <b>Cloud</b>
            </span>
            <span className="sp" />
            <span className="mail">owner@example.com</span>
            <span className="me">森</span>
          </div>
          <div className="page pay">
            <p className="steps">Step 2 of 2 · Payment information verification</p>
            <div className="bar">
              <i style={{ width: "100%" }} />
            </div>
            <div className="cols">
              <div className="col">
                <h5>Payments profile</h5>
                <label>
                  <u>1</u>
                  Account type
                </label>
                <div className="seg">
                  <span className="on">
                    <b />
                    Individual
                  </span>
                  <span>
                    <b />
                    Business
                  </span>
                </div>
                <div className="wide">
                  <label>Name and address</label>
                  <div className="field">小森 · Taipei, Taiwan</div>
                </div>
              </div>
              <div className="col">
                <h5>Payment method</h5>
                <label>
                  <u>2</u>
                  信用卡
                </label>
                <div className="field secret">
                  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 10h18M7 15h4" />
                  </svg>
                  Card number
                </div>
                <div className="two">
                  <div className="field secret">MM / YY</div>
                  <div className="field secret">CVC</div>
                </div>
                <div className="actions">
                  <button type="button" className="hot btn" id="t3" data-go="4">
                    Start free
                    <i>點這裡</i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        {" "}
        <div className="screen s4">
          <div className="gbar">
            <button type="button" className="burger on" id="menu4" data-attend='.guide:not([data-sub="menu"]):not([data-sub="bill"]) *' data-sub-set="menu" data-url="console.cloud.google.com/welcome" aria-label="導覽選單">
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
              <u>1</u>
            </button>
            <span className="brand">
              {"Google "}
              <b>Cloud</b>
            </span>
            <span className="pick">
              <svg className="ic fill" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="7" cy="7" r="2.500" />
                <circle cx="17" cy="7" r="2.500" />
                <circle cx="12" cy="17" r="2.500" />
              </svg>
              <span>My First Project</span>
              <em>▾</em>
            </span>
            <span className="search">
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <span className="long">Search (/) for resources, docs…</span>
              <span className="short">Search /</span>
            </span>
            <span className="tools">
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="m7 9 3 3-3 3M12.500 15H17" />
              </svg>
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 17v-6a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4" />
              </svg>
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .900-1 1.700M12 17h.01" />
              </svg>
            </span>
            <span className="me">森</span>
          </div>
          <div className="page split v-home">
            <div className="main home">
              <h4>Welcome</h4>
              <div className="box-card">
                <div className="kv">
                  <b>Free trial</b>
                  <em className="chip ok">Active</em>
                </div>
                <p className="meta">
                  {"Project "}
                  <span>My First Project</span>
                </p>
              </div>
            </div>
          </div>
          <div className="page split v-menu">
            <div className="side drawer">
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" />
                </svg>
                <span>{"Cloud overview "}</span>
              </span>
              <button type="button" className="hot nv" id="t4" data-sub-set="bill" data-url="console.cloud.google.com/billing">
                <u>2</u>
                <span>Billing</span>
                <i>點這裡</i>
              </button>
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 8 4 12l4 4M16 8l4 4-4 4M13.500 6l-3 12" />
                </svg>
                <span>{"APIs & Services "}</span>
              </span>
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3 5 6v6c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z" />
                </svg>
                <span>{"IAM & Admin "}</span>
              </span>
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9" />
                </svg>
                <span>{"Marketplace "}</span>
              </span>
              <span className="sep">PRODUCTS</span>
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9" />
                </svg>
                <span>{"Cloud Run "}</span>
              </span>
              <span className="nv ">
                <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 7h11M9 12h11M9 17h11M4 7h.01M4 12h.01M4 17h.01" />
                </svg>
                <span>{"SQL "}</span>
              </span>
            </div>
            <div className="main home">
              <h4>Welcome</h4>
              <div className="box-card">
                <div className="kv">
                  <b>Free trial</b>
                  <em className="chip ok">Active</em>
                </div>
                <p className="meta">
                  {"Project "}
                  <span>My First Project</span>
                </p>
              </div>
            </div>
          </div>
          <div className="page split v-bill">
            <div className="side rail">
              <span className="title">Billing</span>
              <span className="nv on">
                <span>Overview</span>
              </span>
              <span className="nv">
                <span>Reports</span>
              </span>
              <span className="nv">
                <span>My projects</span>
              </span>
            </div>
            <div className="main">
              <p className="crumb">
                {"Billing › "}
                <b>Overview</b>
              </p>
              <h4>Billing account</h4>
              <div className="box-card">
                <div className="kv">
                  <b>我的帳單帳戶</b>
                  <em className="chip ok">Active</em>
                </div>
                <p className="meta">
                  Billing account ID
                  <br />
                  <span>000000-AAAAAA-BBBBBB</span>
                </p>
                <p className="meta">
                  {"Type "}
                  <span>Free trial</span>
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="screen s5">
          <div className="page auth">
            <div className="authcard">
              <div className="authhead">
                <span className="brandline">Sign in with Google</span>
                <h4>Choose an account</h4>
                <p>to continue to Google Cloud SDK</p>
              </div>
              <div className="accounts">
                <button type="button" className="hot acct" id="t5" data-go="6">
                  <span className="me">森</span>
                  <span className="who">
                    <b>小森</b>
                    <small>owner@example.com</small>
                  </span>
                  <i>點這裡</i>
                </button>
              </div>
            </div>
          </div>
        </div>
        {" "}
        <div className="screen s6">
          <div className="page auth">
            <div className="authcard">
              <div className="authhead">
                <span className="brandline">Sign in with Google</span>
                <h4>Google Cloud SDK wants to access your Google Account</h4>
                <p>owner@example.com</p>
              </div>
              <div>
                <h5>This will allow Google Cloud SDK to:</h5>
                <ul className="scopes">
                  <li>See, edit, configure and delete your Google Cloud data</li>
                  <li>See your primary Google Account email address</li>
                </ul>
                <div className="actions">
                  <span className="link">Cancel</span>
                  <button type="button" className="hot btn" id="t6" data-go="7" data-stage="create">
                    Allow
                    <i>點這裡</i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        {" "}
        <div className="screen s7">
          <div className="page auth">
            <div className="authcard">
              <div className="authhead">
                <span className="brandline">Google Cloud</span>
                <h4>You are now authenticated with the gcloud CLI!</h4>
              </div>
              <p>可以關掉這一頁了。</p>
            </div>
          </div>
        </div>
        <i className="at" data-bw-signal="ai-work" data-ai="work" />
        <i className="at" data-bw-signal="auth" data-go="5" />
        {" "}
      </div>
      {" "}
    </>
  )
}
