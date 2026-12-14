// lb51-fail:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "部署 · Actions"
export { css, js }

export default function Lb51Fail() {
  return (
    <>
      {" "}
      <div className="top">
        <span className="logo">⌥</span>
        <span className="repo">komori / shop</span>
      </div>
      {" "}
      <div className="tabs">
        <span>Code</span>
        <span>Pull requests</span>
        <span className="on">Actions</span>
        <span>Settings</span>
      </div>
      {" "}
      <div className="wrap">
        {" "}
        <div className="side">
          <h3>這次執行的工作</h3>
          {" "}
          <div className="job" id="j-test">
            <span className="st ok">✓</span>
            test　測試
          </div>
          {" "}
          <div className="job" id="j-deploy">
            <span className="st bad">✕</span>
            deploy　部署
          </div>
          {" "}
        </div>
        {" "}
        <div className="main">
          {" "}
          <div className="head">
            <span className="st bad">✕</span>
            <h1>部署到 Cloud Run</h1>
            <span className="tag">v1.0.0</span>
          </div>
          {" "}
          <div className="meta">觸發方式：推送標籤 v1.0.0 · 52 秒 · 失敗</div>
          {" "}
          <div className="graph" id="graph">
            <div className="box b-ok">
              <span className="st ok">✓</span>
              test
            </div>
            <div className="line" />
            <div className="box b-bad">
              <span className="st bad">✕</span>
              deploy
            </div>
          </div>
          {" "}
          <p className="hint" id="hint">點左邊的 deploy 看紀錄</p>
          {" "}
          <div className="log" id="log">
            {" "}
            <div className="d">Run google-github-actions/deploy-cloudrun@v2</div>
            {" "}
            <div className="d">Deploying service "shop" to region asia-east1…</div>
            {" "}
            <div className="e">ERROR: (gcloud.run.deploy) PERMISSION_DENIED:</div>
            {" "}
            <div className="e">{"  Permission 'run.services.update' denied on 'shop'"}</div>
            {" "}
            <div className="e">{"  for service account deployer@komori-shop.iam"}</div>
            {" "}
            <div className="d">Error: Process completed with exit code 1.</div>
            {" "}
          </div>
          {" "}
        </div>
      </div>
    </>
  )
}
