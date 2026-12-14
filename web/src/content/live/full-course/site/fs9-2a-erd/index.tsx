// fs9-2a-erd:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "資料表關聯圖"
export { css, js }

export default function Fs92aErd() {
  return (
    <>
      {" "}
      <div className="page" data-v="erd" data-hi="none" data-v2="1">
        {" "}
        <section data-if="v=erd">
          {" "}
          <div className="muted mono">docs/schema.md（每張表兩列範例）</div>
          <div data-k="members">
            <div className="h" style={{ marginTop: "6px" }}>members 會員</div>
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>name</th>
                  <th>email</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>王小姐</td>
                  <td>wang@example.com</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>陳先生</td>
                  <td>chen@example.com</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-k="orders">
            <div className="h" style={{ marginTop: "6px" }}>
              {"orders 訂單 "}
              <span className="muted">member_id → members.id</span>
            </div>
            <div data-if="v2=1">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>member_id</th>
                    <th>product_id</th>
                    <th>qty</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>1</td>
                    <td>1</td>
                    <td>2</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>2</td>
                    <td>2</td>
                    <td>1</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="v2=2">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>member_id</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>1</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>2</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div data-if="v2=3">
              <table>
                <tbody>
                  <tr>
                    <th>id</th>
                    <th>member_id</th>
                    <th>pickup_at</th>
                    <th>status</th>
                  </tr>
                  <tr>
                    <td>1</td>
                    <td>1</td>
                    <td>11/10 09:00</td>
                    <td>paid</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>2</td>
                    <td>11/10 15:00</td>
                    <td>pending</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div data-k="items" data-if="v2=2|3">
            <div className="h" style={{ marginTop: "6px" }}>order_items 訂單品項</div>
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>order_id</th>
                  <th>product_id</th>
                  <th>qty</th>
                  <th>unit_price</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>1</td>
                  <td>1</td>
                  <td>2</td>
                  <td>65</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>1</td>
                  <td>2</td>
                  <td>1</td>
                  <td>80</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div data-k="products">
            <div className="h" style={{ marginTop: "6px" }}>products 商品</div>
            <table>
              <tbody>
                <tr>
                  <th>id</th>
                  <th>name</th>
                  <th>price</th>
                </tr>
                <tr>
                  <td>1</td>
                  <td>可頌</td>
                  <td>65</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>肉桂捲</td>
                  <td>80</td>
                </tr>
              </tbody>
            </table>
          </div>
          {" "}
        </section>
        {" "}
        <div hidden>
          <button data-set="v=erd" />
          <button data-set="hi=orders" />
          <button data-set="v2=2" />
          <button data-set="hi=items" />
          <button data-set="v2=3" />
        </div>
        {" "}
      </div>
      {" "}
    </>
  )
}
