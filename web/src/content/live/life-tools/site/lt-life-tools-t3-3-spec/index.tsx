// lt-life-tools-t3-3-spec:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "需求單.txt"
export { css, js }

export default function LtLifeToolsT33Spec() {
  return (
    <>
      {" "}
      <div id="app">
        {" "}
        <div className="tabs">
          <button className="tab" data-go="1">輸入</button>
          <button className="tab" data-go="2">處理</button>
          <button className="tab" data-go="3">輸出</button>
          <button className="tab" data-go="4">範例資料</button>
          <button className="tab" data-go="5">手算答案</button>
        </div>
        {" "}
        <div className="flow">
          {" "}
          <div className="st in r1">
            <div className="k">輸入</div>
            <div className="v">
              群組裡的訊息，一行一杯：
              <br />
              <span className="mono">姓名 品項 甜度冰塊 價格</span>
            </div>
          </div>
          {" "}
          <div className="ar r2">⟶</div>
          {" "}
          <div className="st pr r2">
            <div className="k">處理</div>
            <div className="v">
              同品項、同甜冰的合併杯數；
              <br />
              算總金額、每人金額
            </div>
          </div>
          {" "}
          <div className="ar r3">⟶</div>
          {" "}
          <div className="st out r3">
            <div className="k">輸出</div>
            <div className="v">
              給店家的訂購單、
              <br />
              總杯數、總金額、每人金額
            </div>
          </div>
          {" "}
        </div>
        {" "}
        <div className="bottom">
          {" "}
          <div className="ex r4">
            <div className="k">範例資料（虛構）</div>
            {" "}
            <div className="mono">
              同事甲 珍奶 半糖少冰 55
              <br />
              同事乙 紅茶 無糖去冰 35
              <br />
              同事丙 珍奶 半糖少冰 55
              <br />
              同事丁 珍奶 無糖去冰 55
            </div>
            {" "}
            <div className="warn">不放真實姓名、電話、帳號：這段會送給 AI</div>
            {" "}
          </div>
          {" "}
          <div className="ans r5">
            <div className="k">手算的正確答案</div>
            {" "}
            <div>
              珍奶 半糖少冰 × 2
              <br />
              珍奶 無糖去冰 × 1
              <br />
              紅茶 無糖去冰 × 1
              <br />
              <b>共 4 杯、200 元</b>
              <br />
              甲 55、乙 35、丙 55、丁 55
            </div>
            {" "}
            <div className="note">之後驗證工具的標準答案</div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
