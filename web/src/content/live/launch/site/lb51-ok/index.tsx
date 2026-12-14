// lb51-ok:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'

export const title = "部署 · Actions"
export { css }

export default function Lb51Ok() {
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
          <div className="job">
            <span className="st ok">✓</span>
            test　測試
          </div>
          {" "}
          <div className="job sel" id="j-deploy">
            <span className="st ok">✓</span>
            deploy　部署
          </div>
          {" "}
        </div>
        {" "}
        <div className="main">
          {" "}
          <div className="head">
            <span className="st ok">✓</span>
            <h1>部署到 Cloud Run</h1>
            <span className="tag">v1.0.1</span>
          </div>
          {" "}
          <div className="meta">觸發方式：推送標籤 v1.0.1 · 1 分 38 秒 · 成功</div>
          {" "}
          <div className="graph">
            <div className="box b-ok">
              <span className="st ok">✓</span>
              test
            </div>
            <div className="line" />
            <div className="box b-ok">
              <span className="st ok">✓</span>
              deploy
            </div>
          </div>
          {" "}
          <div className="log open" id="log">
            {" "}
            <div className="d">Deploying service "shop" to region asia-east1…</div>
            {" "}
            <div className="d">Creating revision shop-00013… done</div>
            {" "}
            <div className="d">Routing traffic… 100% → shop-00013</div>
            {" "}
            <div className="g">✓ Service URL: https://shop.example.app</div>
            {" "}
          </div>
          {" "}
        </div>
      </div>
    </>
  )
}
