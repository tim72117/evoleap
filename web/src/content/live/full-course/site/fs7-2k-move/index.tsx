// fs7-2k-move:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "搬家前先拍照"
export { css, js }

export default function Fs72kMove() {
  return (
    <>
      {" "}
      <div className="page" data-v="plan" data-hi="none" data-s="old" data-b="no">
        {"\n"}
        <nav>
          <button type="button" data-set="v=plan">搬家清單</button>
          <button type="button" data-set="v=save">存檔點</button>
          <button type="button" data-set="v=path">路徑</button>
          <button type="button" data-set="v=end">重點</button>
        </nav>
        {"\n"}
        <section data-if="v=plan">
          {"\n"}
          <table>
            <tbody>
              <tr data-k="head">
                <th>現在</th>
                <th>搬到</th>
                <th data-k="fix">要跟著改</th>
              </tr>
              <tr>
                <td>final2-改.html</td>
                <td>src/pages/about.html</td>
                <td>index.html 的連結</td>
              </tr>
              <tr>
                <td>main.js</td>
                <td>src/scripts/hello.js</td>
                <td>about.html 的 script</td>
              </tr>
              <tr>
                <td>style-old.css</td>
                <td>src/styles/base.css</td>
                <td>3 頁的 link</td>
              </tr>
              <tr data-k="util">
                <td>utils.js</td>
                <td>src/scripts/utils/format.js</td>
                <td>hello.js 的 import</td>
              </tr>
              <tr data-k="del">
                <td>新增資料夾/</td>
                <td>✕ 刪除（舊副本）</td>
                <td>無</td>
              </tr>
            </tbody>
          </table>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=save">
          {"\n"}
          <div className="ttl">搬家前先拍照</div>
          {"\n"}
          <div className="code" data-k="cmd">{"$ git add .\n$ git commit -m \"搬檔前的存檔點\""}</div>
          {"\n"}
          <div className="card" data-k="back" style={{ marginTop: "8px" }}>
            ● 搬檔前的存檔點
            <div className="muted">搬壞了，隨時能回到這裡</div>
          </div>
          {"\n"}
          <div className="card">● 補齊 .gitignore</div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=path">
          {"\n"}
          <div className="ttl">最容易漏的：路徑</div>
          {"\n"}
          <div className="sub">src/scripts/hello.js 第一行</div>
          {"\n"}
          <div className="code" data-k="line">
            <span data-if="s=old">{"import { formatDate } from './utils.js'"}</span>
            <span data-if="s=new">
              <span className="del">{"- import { formatDate } from './utils.js'"}</span>
              {"\n"}
              <span className="add">{"+ import { formatDate } from './utils/format.js'"}</span>
            </span>
          </div>
          {"\n"}
          <div className="code" data-k="build" data-if="b=yes" style={{ marginTop: "8px" }}>
            <span data-if="s=old">{"$ npm run build\n✗ 找不到 ./utils.js（hello.js 第 1 行）"}</span>
            <span data-if="s=new">{"$ npm run build\n✓ 成功"}</span>
          </div>
          {"\n"}
        </section>
        {"\n"}
        <section data-if="v=end">
          {"\n"}
          <div className="ttl">整理專案的順序</div>
          {"\n"}
          <div className="col">
            {"\n  "}
            <div className="card" data-k="s1">1　先看方案</div>
            {"\n  "}
            <div className="card" data-k="s2">2　存檔點</div>
            {"\n  "}
            <div className="card" data-k="s3">3　搬檔</div>
            {"\n  "}
            <div className="card" data-k="s4">4　build 到成功為止</div>
            {"\n"}
          </div>
          {"\n"}
        </section>
        {"\n"}
        <div hidden>
          <button data-set="hi=head" />
          <button data-set="hi=fix" />
          <button data-set="hi=del" />
          <button data-set="v=save" />
          <button data-set="hi=cmd" />
          <button data-set="hi=back" />
          <button data-set="v=plan" />
          <button data-set="hi=util" />
          <button data-set="v=path" />
          <button data-set="hi=line" />
          <button data-set="b=yes" />
          <button data-set="hi=build" />
          <button data-set="s=new" />
          <button data-set="v=end" />
          <button data-set="hi=s1" />
          <button data-set="hi=s4" />
          <button data-set="hi=s2" />
        </div>
        {"\n"}
      </div>
      {" "}
    </>
  )
}
