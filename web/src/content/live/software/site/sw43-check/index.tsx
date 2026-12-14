// sw43-check:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "環境檢查表"
export { css, js }

export default function Sw43Check() {
  return (
    <>
      {" "}
      <div className="wrap">
        {" "}
        <div className="head">
          {" "}
          <h1>開發環境檢查表</h1>
          {" "}
          <div className="count">
            <b id="n">0</b>
            {" / 8 通過"}
          </div>
          {" "}
        </div>
        {" "}
        <table>
          <thead>
            <tr>
              <th>項目</th>
              <th>怎麼檢查</th>
              <th>之後用在</th>
              <th className="c">結果</th>
            </tr>
          </thead>
          <tbody>
            <tr id="r-node">
              <td>Node.js</td>
              <td>
                <code>node -v</code>
              </td>
              <td>
                <span className="use u3">AI Agent 整合應用</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-npm">
              <td>npm</td>
              <td>
                <code>npm -v</code>
              </td>
              <td>
                <span className="use u3">AI Agent 整合應用</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-git">
              <td>Git</td>
              <td>
                <code>git --version</code>
              </td>
              <td>
                <span className="use u1">版本管理</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-user" data-fail="1">
              <td>Git 的名字與 email</td>
              <td>
                <code>git config user.name</code>
                ／
                <code>user.email</code>
              </td>
              <td>
                <span className="use u1">版本管理</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-push">
              <td>能推送到 GitHub</td>
              <td>
                <code>git push --dry-run</code>
              </td>
              <td>
                <span className="use u1">版本管理</span>
                <span className="use u2">上線</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-code">
              <td>VS Code 的 code 指令</td>
              <td>
                <code>code --version</code>
              </td>
              <td>
                <span className="use u2">整理結構</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-ai">
              <td>AI 程式助手</td>
              <td>開啟並讀得到專案資料夾</td>
              <td>
                <span className="use u3">AI Agent 整合應用</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
            <tr id="r-site">
              <td>個人頁網址</td>
              <td>
                <input id="url" type="url" placeholder="https://…github.io" />
              </td>
              <td>
                <span className="use u2">上線</span>
              </td>
              <td className="c">
                <button className="st">未檢查</button>
              </td>
            </tr>
          </tbody>
        </table>
        {" "}
        <div className="done" id="done">全部通過！環境準備好了，可以進下一個單元。</div>
        {" "}
      </div>
      {" "}
    </>
  )
}
