// web15-form:browser 演員顯示的示範網頁(由 scripts/site-to-react.mjs 從 index.html 轉成)。
import css from './styles.css?raw'
import js from './script.js?raw'

export const title = "小森咖啡｜課程預約"
export { css, js }

export default function Web15Form() {
  return (
    <>
      {" "}
      <div className="page" data-tags="off" data-sent="no" data-trip="0" data-extra="none" data-q="form" data-pick="none">
        {" "}
        <div className="say">小美：「週六的手沖課還有位子嗎？我想報名！」</div>
        {" "}
        <div className="card form-card" id="card">
          {" "}
          <div className="head">小森咖啡・手沖入門課預約</div>
          {" "}
          <form id="form" noValidate>
            {" "}
            <div className="f" id="f-name" data-type={"<input type=\"text\"> 文字輸入"}>
              {" "}
              <label htmlFor="name" id="lb-name">
                {"姓名 "}
                <i>*</i>
              </label>
              {" "}
              <input id="name" name="name" type="text" required />
              {" "}
              <span className="err-msg">請填寫姓名</span>
              {" "}
            </div>
            {" "}
            <div className="f" id="f-phone" data-type={"<input type=\"tel\"> 電話"}>
              {" "}
              <label htmlFor="phone">
                {"手機 "}
                <i>*</i>
              </label>
              {" "}
              <input id="phone" name="phone" type="tel" required />
              {" "}
              <span className="err-msg">這一格是必填</span>
              {" "}
            </div>
            {" "}
            <div className="f" id="f-slot" data-type="<select> 下拉選單">
              {" "}
              <label htmlFor="slot">場次</label>
              {" "}
              <select id="slot" name="slot">
                {" "}
                <option value="sat-am">11/15（六）上午 10:00</option>
                {" "}
                <option value="sat-pm">11/15（六）下午 2:00</option>
                {" "}
                <option value="sun-am">11/16（日）上午 10:00</option>
                {" "}
              </select>
              {" "}
            </div>
            {" "}
            <div className="f extra x-text" id="x-text">
              <label>怎麼知道這堂課的？</label>
              <input type="text" defaultValue="朋有介紹吧" />
            </div>
            {" "}
            <div className="f extra x-select" id="x-select">
              <label>怎麼知道這堂課的？</label>
              <select>
                <option>朋友介紹</option>
                <option>社群貼文</option>
                <option>路過看到</option>
              </select>
            </div>
            {" "}
            <div className="f extra x-check" id="x-check">
              <label>怎麼知道這堂課的？</label>
              <span className="ck">
                <input type="checkbox" />
                {" 朋友介紹"}
              </span>
            </div>
            {" "}
            <div className="f check" id="f-kit" data-type={"<input type=\"checkbox\"> 勾選"}>
              {" "}
              <label className="ck" htmlFor="kit">
                <input id="kit" name="kit" type="checkbox" />
                {" 加購手沖壺組（+NT$ 600）"}
              </label>
              {" "}
            </div>
            {" "}
            <div className="f people" id="f-people">
              <label htmlFor="people">
                {"人數 "}
                <i>*</i>
              </label>
              <select id="people">
                <option>1 人</option>
                <option>2 人</option>
                <option>3 人</option>
                <option>4 人</option>
              </select>
            </div>
            {" "}
            <button type="submit" id="send" data-type={"<button type=\"submit\"> 送出"}>送出預約</button>
            {" "}
          </form>
          {" "}
          <div className="ok" id="ok">
            <span className="tick" />
            預約成功！確認簡訊會寄到你的手機。
          </div>
          {" "}
        </div>
        {" "}
        <div className="card form-card q-card" id="q-card">
          {" "}
          <div className="head">會員註冊</div>
          {" "}
          <div className="f qf" id="q-a">
            <label>暱稱</label>
            <input type="text" />
            <span className="why">有標籤</span>
          </div>
          {" "}
          <div className="f qf" id="q-b">
            <input type="text" placeholder="Email" />
            <span className="why">只有提示字，沒有標籤</span>
          </div>
          {" "}
          <div className="f qf" id="q-c">
            <label>生日</label>
            <input type="text" defaultValue="1995/04/12" />
            <span className="why">有標籤</span>
          </div>
          {" "}
          <div className="f qf check" id="q-d">
            <label className="ck">
              <input type="checkbox" />
              {" 我同意會員條款"}
            </label>
            <span className="why">勾選框的標籤寫在旁邊</span>
          </div>
          {" "}
          <div className="typed">
            打字之後：
            <span className="ghost">ann@example.com</span>
            {"　← 這一格要填什麼？"}
          </div>
          {" "}
        </div>
        {" "}
        <div className="trip" id="trip">
          {" "}
          <div className="t-title">送出之後，資料去了哪裡</div>
          {" "}
          <div className="ends">
            {" "}
            <div className="end" id="end-browser">
              <span className="ico ico-b" />
              你的瀏覽器
            </div>
            {" "}
            <div className="road">
              <span className="dash" />
              {" "}
              <div className="env" id="env">
                <span className="flap" />
                {" "}
                <div className="kv" id="kv">
                  <div>
                    {"name = "}
                    <b id="v-name">—</b>
                  </div>
                  <div>
                    {"phone = "}
                    <b id="v-phone">—</b>
                  </div>
                  <div>
                    {"slot = "}
                    <b id="v-slot">—</b>
                  </div>
                  <div>
                    {"kit = "}
                    <b id="v-kit">—</b>
                  </div>
                </div>
                {" "}
              </div>
              {" "}
            </div>
            {" "}
            <div className="end" id="end-server">
              <span className="ico ico-s" />
              小森咖啡的伺服器
            </div>
            {" "}
          </div>
          {" "}
          <div className="db" id="db">
            {" "}
            <div className="db-h">預約名單</div>
            {" "}
            <div className="db-row old">
              <span>陳大文</span>
              <span>11/15 上午</span>
              <span>否</span>
            </div>
            {" "}
            <div className="db-row new" id="db-new">
              <span id="d-name">—</span>
              <span id="d-slot">—</span>
              <span id="d-kit">—</span>
            </div>
            {" "}
          </div>
          {" "}
        </div>
        {" "}
      </div>
      {" "}
      <div hidden>
        {" "}
        <button data-set="people=on" />
        <button data-set="guest=on" />
        <button data-set="guest=off" />
        <button data-set="tags=on" />
        {" "}
        <button data-set="tags=off" />
        {" "}
        <button data-set="trip=1" />
        {" "}
        <button data-set="trip=2" />
        {" "}
        <button data-set="trip=3" />
        {" "}
        <button data-set="trip=4" />
        {" "}
        <button data-set="extra=text" />
        {" "}
        <button data-set="extra=select" />
        {" "}
        <button data-set="extra=check" />
        {" "}
        <button data-set="extra=none" />
        {" "}
        <button data-set="q=label" />
        {" "}
        <button data-set="pick=a" />
        <button data-set="pick=b" />
        <button data-set="pick=c" />
        <button data-set="pick=d" />
        {" "}
      </div>
      {" "}
      <button type="button" hidden id="kit-on" />
      {" "}
    </>
  )
}
