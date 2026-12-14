// fs12-4k-cron:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "cron 的五個格子"
export { css, js }

export default function Fs124kCron() {
  return (
    <>
      {" "}
      <div className="page" data-v="todo" data-hi="none" data-n="0" data-e="d9" data-a="0">
        {" "}
        <nav>
          <button type="button" data-set="v=todo">每天的事</button>
          <button type="button" data-set="v=cron">cron</button>
          <button type="button" data-set="v=tz">時區</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {" "}
        <section data-if="v=todo">
          {" "}
          <div className="ttl">每天都要記得做</div>
          {" "}
          <div className="col">
            <div className="card" data-k="t1">每天早上 9 點：寄昨天的訂單日報</div>
            <div className="card" data-k="t2">每 15 分鐘：檢查沒付款的訂單</div>
            <div className="card" data-k="t3">每週一：清掉過期的重設密碼連結</div>
          </div>
          {" "}
          <div data-if="n=1">
            <div className="ln bad" data-k="forget" style={{ marginTop: "8px" }}>靠人記得，總有一天會忘</div>
          </div>
          {" "}
          <div data-if="n=2">
            <div className="card" data-k="cloud" style={{ marginTop: "8px" }}>排程＝網站的鬧鐘。放雲端（例如 Cloud Scheduler）一直醒著；放你電腦上，闔上就不響</div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=cron">
          {" "}
          <div className="chips">
            <button className="chip mono" data-set="e=d9">0 9 * * *</button>
            <button className="chip mono" data-set="e=mon">0 9 * * 1</button>
            <button className="chip mono" data-set="e=q">*/15 * * * *</button>
            <button className="chip mono" data-set="e=back">30 2 * * *</button>
          </div>
          {" "}
          <div data-if="e=d9">
            <div className="row" data-k="slots">
              <div className="card node">
                <b className="mono">0</b>
                <span>分</span>
              </div>
              <div className="card node">
                <b className="mono">9</b>
                <span>時</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>日</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>月</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>星期</span>
              </div>
            </div>
            <div data-if="a=0|1">
              <div className="big">每天 9:00</div>
            </div>
            <div className="wk" data-k="week">
              <span />
              <span className="hd">0</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">6</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">12</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">18</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">日</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">一</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">二</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">三</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">四</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">五</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">六</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
            </div>
          </div>
          <div data-if="e=mon">
            <div className="row" data-k="slots">
              <div className="card node">
                <b className="mono">0</b>
                <span>分</span>
              </div>
              <div className="card node">
                <b className="mono">9</b>
                <span>時</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>日</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>月</span>
              </div>
              <div className="card node">
                <b className="mono">1</b>
                <span>星期</span>
              </div>
            </div>
            <div data-if="a=0|1">
              <div className="big">每週一 9:00</div>
            </div>
            <div className="wk" data-k="week">
              <span />
              <span className="hd">0</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">6</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">12</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">18</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">日</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">一</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">二</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">三</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">四</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">五</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">六</span>
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
            </div>
          </div>
          <div data-if="e=q">
            <div className="row" data-k="slots">
              <div className="card node">
                <b className="mono">*/15</b>
                <span>分</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>時</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>日</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>月</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>星期</span>
              </div>
            </div>
            <div data-if="a=0|1">
              <div className="big">每 15 分鐘</div>
            </div>
            <div className="wk" data-k="week">
              <span />
              <span className="hd">0</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">6</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">12</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">18</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">日</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">一</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">二</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">三</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">四</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">五</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="hd">六</span>
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
              <span className="c y" />
            </div>
          </div>
          <div data-if="e=back">
            <div className="row" data-k="slots">
              <div className="card node">
                <b className="mono">30</b>
                <span>分</span>
              </div>
              <div className="card node">
                <b className="mono">2</b>
                <span>時</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>日</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>月</span>
              </div>
              <div className="card node">
                <b className="mono">*</b>
                <span>星期</span>
              </div>
            </div>
            <div data-if="a=0">
              <div className="big">？</div>
            </div>
            <div data-if="a=1">
              <div className="big">每天凌晨 2:30</div>
            </div>
            <div className="wk" data-k="week">
              <span />
              <span className="hd">0</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">6</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">12</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">18</span>
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd" />
              <span className="hd">日</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">一</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">二</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">三</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">四</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">五</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="hd">六</span>
              <span className="c" />
              <span className="c" />
              <span className="c y" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
              <span className="c" />
            </div>
          </div>
          <div className="muted">* 代表「每一個都可以」；表格：一週七天 × 24 小時，亮的格子會響</div>
          {" "}
        </section>
        {" "}
        <section data-if="v=tz">
          {" "}
          <div className="ttl">時區陷阱</div>
          {" "}
          <div className="col">
            <div className="card" data-k="u">
              {"很多雲端服務預設用 "}
              <b>UTC</b>
              ，比台灣慢 8 小時
            </div>
            <div className="card" data-k="ex">UTC 01:00 ＝ 台灣 09:00</div>
            <div className="card" data-k="tz">
              {"設定時寫明 "}
              <b className="mono">Asia/Taipei</b>
            </div>
          </div>
          {" "}
        </section>
        {" "}
        <section data-if="v=end">
          {" "}
          <div className="ttl">五個格子</div>
          {" "}
          <div className="row" data-k="order">
            <div className="card node">
              <b className="mono">①</b>
              <span>分</span>
            </div>
            <div className="card node">
              <b className="mono">②</b>
              <span>時</span>
            </div>
            <div className="card node">
              <b className="mono">③</b>
              <span>日</span>
            </div>
            <div className="card node">
              <b className="mono">④</b>
              <span>月</span>
            </div>
            <div className="card node">
              <b className="mono">⑤</b>
              <span>星期</span>
            </div>
          </div>
          {" "}
          <div className="col">
            <div className="card" data-k="all">* 是「每一個」</div>
            <div className="card" data-k="z">記得寫時區</div>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=todo" />
          <button data-set="hi=t1" />
          <button data-set="hi=t2" />
          <button data-set="hi=t3" />
          <button data-set="n=1" />
          <button data-set="hi=forget" />
          <button data-set="n=2" />
          <button data-set="hi=cloud" />
          <button data-set="v=cron" />
          <button data-set="hi=slots" />
          <button data-set="hi=week" />
          <button data-set="e=mon" />
          <button data-set="e=q" />
          <button data-set="v=tz" />
          <button data-set="hi=u" />
          <button data-set="hi=ex" />
          <button data-set="hi=tz" />
          <button data-set="v=end" />
          <button data-set="hi=order" />
          <button data-set="e=back" />
          <button data-set="a=1" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
