// fs22-2a-report:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "cost-2026-11.md"
export { css, js }

export default function Fs222aReport() {
  return (
    <>
      {" "}
      <div className="page" data-v="report" data-hi="none">
        {" "}
        <section data-if="v=report">
          {" "}
          <div className="muted">reports/cost-2026-11.md</div>
          <div className="ttl">10 月雲端費用分析</div>
          <div className="sub">灰：上月實際　綠：調整後預估（總計 NT$2,340）</div>
          <div className="col t" style={{ gap: "4px" }} data-k="chart">
            <div className="card s" style={{ padding: "1px 10px", fontSize: "12px", lineHeight: "1.35" }}>
              <b>Cloud Run</b>
              {"　889 → 約 270"}
              <div style={{ height: "6px", width: "89%", background: "#9aa1ab", borderRadius: "4px" }} />
              <div style={{ height: "6px", width: "27%", background: "#2e9a5b", borderRadius: "4px", marginTop: "2px" }} />
            </div>
            <div className="card s" style={{ padding: "1px 10px", fontSize: "12px", lineHeight: "1.35" }}>
              <b>Cloud SQL</b>
              {"　702 → 702"}
              <div style={{ height: "6px", width: "70%", background: "#9aa1ab", borderRadius: "4px" }} />
              <div style={{ height: "6px", width: "70%", background: "#2e9a5b", borderRadius: "4px", marginTop: "2px" }} />
            </div>
            <div className="card s" style={{ padding: "1px 10px", fontSize: "12px", lineHeight: "1.35" }}>
              <b>Logging</b>
              {"　328 → 328"}
              <div style={{ height: "6px", width: "33%", background: "#9aa1ab", borderRadius: "4px" }} />
              <div style={{ height: "6px", width: "33%", background: "#2e9a5b", borderRadius: "4px", marginTop: "2px" }} />
            </div>
            <div className="card s" style={{ padding: "1px 10px", fontSize: "12px", lineHeight: "1.35" }}>
              <b>網路流量</b>
              {"　234 → 234"}
              <div style={{ height: "6px", width: "23%", background: "#9aa1ab", borderRadius: "4px" }} />
              <div style={{ height: "6px", width: "23%", background: "#2e9a5b", borderRadius: "4px", marginTop: "2px" }} />
            </div>
            <div className="card s" style={{ padding: "1px 10px", fontSize: "12px", lineHeight: "1.35" }}>
              <b>閒置磁碟</b>
              {"　187 → 187"}
              <div style={{ height: "6px", width: "19%", background: "#9aa1ab", borderRadius: "4px" }} />
              <div style={{ height: "6px", width: "19%", background: "#2e9a5b", borderRadius: "4px", marginTop: "2px" }} />
            </div>
          </div>
          <div className="card s" data-k="act">
            <b>✓ 已調整：</b>
            最少台數 1 → 0，預估每月省 NT$619
            <br />
            <b>還沒動：</b>
            刪閒置磁碟、資料庫降一級、紀錄只寫 INFO 以上
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=report" />
          <button data-set="hi=chart" />
          <button data-set="hi=act" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
