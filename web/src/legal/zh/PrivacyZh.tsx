// 繁中版(正式版本)。英文版在 ../en/PrivacyEn.tsx,條文有變更時兩邊要一起改。
import { Link } from 'react-router-dom'
import { ContactEmail, Ext, Fill, LegalDoc, Note, Table, type LegalSection } from '../LegalDoc'
import { OPERATOR_NAME } from '../operator'
import { PRIVACY_UPDATED } from '../updated'
import { useT } from '../../i18n/I18nProvider'

// 本政策描述的是網站「目前」的實際狀況:Email/密碼與 Google 登入(帳號存在 Cloud SQL)、
// 登入 cookie evoleap_session、訪客上課紀錄與訪客 cookie evoleap_guest(server/internal/api/guest.go、web/src/courses/guestActivity.ts)、Google Analytics 4(僅正式環境且有設定評估 ID 時)、
// 伺服器存取記錄(課程影片是網站自己即時畫出的教學畫面,不嵌入 YouTube 等第三方播放器)、Paddle 付款與訂閱紀錄(訂閱制條文先於程式改寫,開放付費前 purchases 要改成對應的訂閱資料)。新增任何蒐集資料的功能(例如練習完成狀態、表單)前,
// 必須先更新本頁。對應程式:server/internal/api/auth.go、server/internal/api/progress.go、server/internal/store/users.go、server/internal/store/progress.go、server/internal/api/paddle.go、server/internal/store/purchases.go、web/src/pricing/、
// web/src/site/analytics.ts。廣告:web/src/site/AdSlot.tsx、web/src/courses/lessonAds.ts(僅正式環境且有設定 AdSense ID 時)。

const sections: LegalSection[] = [
  {
    id: 'scope',
    title: '適用範圍與營運者',
    body: (
      <>
        <p>
          本隱私權政策適用於 evoleap.io 網站（以下稱「本網站」），說明您瀏覽本網站或註冊、登入帳號時，我們會處理哪些資料、為什麼處理、交給誰、保存多久，以及您依《個人資料保護法》（以下稱「個資法」）享有的權利。
        </p>
        <p>
          本網站由 <Fill value={OPERATOR_NAME} />（以下稱「我們」）營運。本政策不適用於本網站連結或嵌入的第三方網站與服務，例如 Google 帳號或各家 AI 工具，這些服務依其各自的隱私權政策處理資料。
        </p>
      </>
    ),
  },
  {
    id: 'overview',
    title: '我們處理的資料一覽',
    body: (
      <>
        <p>瀏覽公開課程不需要註冊。依您使用的功能，我們會處理以下幾類資料，各類的細節見後面各節：</p>
        <ul>
          <li>
            <strong>帳號資料</strong>（只有註冊或登入時才有）：Email、名稱、密碼的雜湊值（不是密碼本身）或 Google 帳號 ID、建立與更新時間。
          </li>
          <li>
            <strong>播放進度</strong>（只有登入後才有）：您看過哪幾課的教學畫面（以及看的是哪個語言版）、停在第幾秒、該課全長與最後更新時間。
          </li>
          <li>
            <strong>訪客上課紀錄</strong>（只有未登入時才有）：您打開了哪一課（以及哪個語言版）或首頁、展示頁、課程地圖、登入頁（或播放了展示頁上的哪一支影片、看到了哪一課的登入提示，以及在登入頁有沒有登入或註冊成功）、打開的時間、那一次實際播放了多久，以及裝置類型、從哪個網站進來、播放器載入是否成功、頁面停留時間，以及在頁面上按了哪些按鈕、最後去了哪一頁。只用一個隨機的訪客代號區分（見「訪客上課紀錄」），不包含姓名、Email 等資料。
          </li>
          <li>
            <strong>訂閱紀錄</strong>（只有訂閱後才有）：訂閱編號、方案、價格編號、訂閱狀態、當期起訖時間、取消時間，以及每筆交易的編號、付款與退款時間。付款資料由 Paddle 處理，我們拿不到您的卡號（見「付款與訂閱紀錄」）。
          </li>
          <li>
            <strong>登入狀態與訪客代號</strong>：登入後放在您瀏覽器裡的 <code>evoleap_session</code> cookie；未登入時打開課程或播放展示頁的影片，放在您瀏覽器裡的 <code>evoleap_guest</code> cookie。
          </li>
          <li>
            <strong>網站使用統計</strong>：透過 Google Analytics 4 蒐集的瀏覽頁面、互動事件、裝置與大略地區等資料。
          </li>
          <li>
            <strong>廣告成效追蹤</strong>：註冊成功時，會向 Google Analytics 送出一個不含個人資料的「註冊成功」事件（只有註冊方式），供 Google Ads 計算廣告帶來多少註冊（見「廣告成效追蹤（Google Ads）」）。
          </li>
          <li>
            <strong>伺服器存取記錄</strong>：代管服務自動留下的 IP 位址、時間、請求網址等。課程的旁白音檔放在 Google Cloud Storage（同樣位於臺灣），播放時您的瀏覽器會直接向 storage.googleapis.com 下載。
          </li>
          <li>
            <strong>第三方服務自行蒐集的資料</strong>：「使用 Google 帳號登入」由 Google 依其政策處理。課程影片由本網站直接產生畫面，不透過 YouTube 等第三方影音平台播放。
          </li>
          <li>
            <strong>廣告</strong>（只有登入、未訂閱，並觀看第 0 課之後的課程時才有）：廣告由 Google AdSense 提供，Google 會自行蒐集相關資料（見「廣告」）。
          </li>
        </ul>
        <p>本網站目前沒有留言或報名表單。</p>
      </>
    ),
  },
  {
    id: 'account',
    title: '帳號',
    body: (
      <>
        <p>
          每門課的序章不登入也能觀看，其他課程要登入才能觀看（登入後免費）；登入後會記錄您的播放進度。註冊與登入有兩種方式：
        </p>
        <h3>以 Email 與密碼註冊</h3>
        <ul>
          <li>我們會儲存您的 Email 與名稱（名稱可自行填寫；未填寫時，預設使用 Email 中「@」前面的部分）。</li>
          <li>
            您的密碼<strong>不會以原文儲存</strong>。我們只保存經過不可逆處理的雜湊值，登入時用它比對您輸入的密碼；我們（包括網站維運人員）都無法從雜湊值還原出您的密碼。
          </li>
        </ul>
        <h3>使用 Google 帳號登入</h3>
        <ul>
          <li>
            您選擇「使用 Google 帳號登入」時，Google 會在您同意後提供一份登入憑證給我們，其中包括：您的 Google 帳號 ID（一組代表該 Google 帳號的固定編號）、Email、該 Email 是否已經過 Google 驗證，以及您在 Google 上的顯示名稱。
          </li>
          <li>
            我們會儲存 Google 帳號 ID、Email 與名稱。「Email 是否已驗證」只在登入當下用來判斷，不會另外儲存：只有 Email 已經過 Google 驗證時，我們才會建立帳號；若該 Email 先前已用密碼註冊過，會把這個 Google 帳號連結到同一個帳號上。
          </li>
          <li>如果您的 Email 已經用密碼註冊過，第一次用 Google 登入時會綁定到同一個帳號，原本的密碼隨之失效，之後請用 Google 登入。</li>
          <li>我們不會取得您的 Google 密碼，也不會存取您的 Gmail、雲端硬碟、聯絡人等其他 Google 資料。</li>
          <li>
            登入頁的 Google 登入按鈕由 Google 提供（Google Identity Services），您的瀏覽器會直接連線到 Google 載入它，Google 可能因此取得您的 IP 位址、瀏覽器資訊，並使用它自己的 cookie，這部分依{' '}
            <Ext href="https://policies.google.com/privacy?hl=zh-TW">Google 隱私權政策</Ext>處理。
          </li>
        </ul>
        <h3>帳號資料存放在哪裡</h3>
        <p>
          帳號資料存放在 Google Cloud 位於臺灣的資料中心。每個帳號另有一組隨機產生的帳號編號，以及建立、更新時間。
        </p>
        <h3>我們用帳號資料做什麼</h3>
        <ul>
          <li>讓您登入、維持登入狀態，記錄您的播放進度，並把訂閱狀態記在您的帳號上。</li>
          <li>辨識是同一個人，避免重複註冊或他人冒用您的 Email。</li>
          <li>回覆您主動提出的查詢、更正、刪除等請求。</li>
        </ul>
        <Note>
          <p>
            帳號只保存上面列出的資料，以及訂閱後的訂閱紀錄（見「付款與訂閱紀錄」）。<strong>登入後</strong>，我們會記錄您的播放進度，讓您下次從上次看到的地方接著看；<strong>未登入時不會儲存播放進度</strong>（不會記住看到哪裡），先前留在瀏覽器裡的舊進度也會被清除；未登入時只會留下「訪客上課紀錄」。登入後的觀看不會記在訪客紀錄裡，訪客紀錄也不會併入您的帳號。除此之外沒有記錄其他觀看紀錄，也不會把您的 Email 或帳號編號傳給 Google Analytics。日後若要記錄其他學習資料（例如練習完成狀態），會先更新本政策說明。
          </p>
        </Note>
        <h3>刪除帳號</h3>
        <p>
          網站目前還沒有「刪除帳號」的按鈕。如需刪除帳號，請用您註冊時的 Email 來信 <ContactEmail /> 提出，我們確認是本人後會刪除您的帳號資料（詳見「保存期間」與「您的權利」）。
        </p>
      </>
    ),
  },
  {
    id: 'guest',
    title: '訪客上課紀錄',
    body: (
      <>
        <p>
          為了解課程有沒有人看、看了多久、哪一課需要改進，您<strong>未登入</strong>時打開首頁、展示頁、課程地圖、課程、登入頁或播放展示頁的影片，我們會在伺服器記下：
        </p>
        <ul>
          <li>打開了哪一課與哪個語言版（中文或英文），以及打開的時間；展示頁上的影片按下播放才記，另外記成「展示影片」，和打開課程分開。</li>
          <li>那一次實際播放了多久（暫停時不算；播放中大約每 30 秒，以及暫停、離開頁面時更新一次）。</li>
          <li>打開要登入的課、看到登入提示時，記下是哪一頁；打開首頁、展示頁或課程地圖時，也記下是哪一頁（用來了解訪客從首頁進來後走了哪些路）。</li>
          <li>打開登入／註冊頁時：登入後要回到本站哪一頁、登入或註冊失敗時畫面上顯示的錯誤訊息（例如「Email 或密碼不正確」，不記您輸入的 Email 或密碼），Google 登入按鈕多久載入完成或載入失敗的原因，以及最後有沒有在這一頁登入或註冊成功、用哪一種方式（Email 登入、Email 註冊或 Google 登入）。只記結果，不記是哪個帳號。</li>
          <li>
            為了找出「打開了卻沒有播放」的原因：裝置類型（手機、平板、桌機，或搜尋引擎等自動程式；由瀏覽器送出的 User-Agent 判斷，只存分類、不存原始內容）、從哪個網站進來（只存網域，例如 google.com，不存完整網址與搜尋字詞）、播放器多久載入完成或載入失敗的錯誤訊息，以及頁面在前景顯示了多久。
          </li>
          <li>
            這次瀏覽的足跡（最多 40 件事）：按了頁面上的哪個按鈕或連結（只記按鈕上的名稱與本站連結的網址，<strong>不記您輸入的任何文字</strong>）、捲動到頁面的幾成、切到別的分頁又回來、開始或暫停播放，以及最後換到本站哪一頁或關掉頁面，各在打開後第幾秒。
          </li>
        </ul>
        <p>
          這些紀錄只用一個隨機產生的訪客代號區分，代號放在您瀏覽器的 <code>evoleap_guest</code> cookie 裡（HttpOnly，網頁上的 JavaScript 讀不到）。紀錄不包含姓名、Email 或帳號，也不會傳給 Google Analytics 或其他第三方；您登入後不會再記在這裡，先前的訪客紀錄也不會併入您的帳號。每筆紀錄保存 180 天後自動刪除。
        </p>
        <p>
          不想留下這些紀錄，可以在瀏覽器封鎖或刪除本網站的 <code>evoleap_guest</code> cookie（刪除後就會換成新的代號，和先前的紀錄串不起來；完全封鎖 cookie 時每次打開課程都像新的訪客），或登入後觀看。這不影響您觀看免費課程。
        </p>
      </>
    ),
  },
  {
    id: 'payment',
    title: '付款與訂閱紀錄',
    body: (
      <>
        <p>
          付費訂閱的訂單由 Paddle.com 處理，Paddle 是交易主體（Merchant of Record），會依 <Ext href="https://www.paddle.com/legal/privacy">Paddle 隱私權政策</Ext>處理您的付款資料。
        </p>
        <h3>Paddle 會處理的資料</h3>
        <p>
          結帳視窗由 Paddle 提供，您在裡面輸入的資料（例如卡號、持卡人姓名、Email、國家或地區）會直接傳給 Paddle。<strong>我們不會取得也不會儲存您的完整卡號與安全碼。</strong>您開啟課程方案頁或結帳時，瀏覽器會連線到 Paddle，Paddle 可能因此取得您的 IP 位址與瀏覽器資訊，並使用它自己的 cookie。為了自動續訂，您的付款方式由 Paddle 保存。
        </p>
        <h3>我們提供給 Paddle 的資料</h3>
        <p>開啟結帳時，我們會把您帳號的 Email 與帳號編號交給 Paddle，用來預先填入 Email，並在付款完成後把訂閱記到正確的帳號。</p>
        <h3>我們保存的資料</h3>
        <p>
          訂閱開始、續訂、扣款失敗、取消、付款完成或退款時，Paddle 會通知我們的伺服器。我們保存訂閱編號、方案、價格編號、訂閱狀態、當期起訖時間、取消時間、您的帳號編號，以及每筆交易的編號、付款與退款時間，用來開通與停止付費內容、處理退款與對帳。
        </p>
      </>
    ),
  },
  {
    id: 'analytics',
    title: '網站使用統計（Google Analytics）',
    body: (
      <>
        <p>
          為了解有多少人使用本網站、哪些課程與頁面有幫助、哪裡需要改進，我們使用 Google 提供的 Google Analytics 4（以下稱「GA」）。GA 會在您的瀏覽器執行 Google 的程式碼，並把下列資料傳送給 Google：
        </p>
        <ul>
          <li>
            <strong>瀏覽的頁面：</strong>網址路徑、頁面標題、來源網頁（Referer）。內部用的頁面（提案、文件、素材頁）不會送出。
          </li>
          <li>
            <strong>互動事件：</strong>例如按下「複製提示詞」按鈕（只記錄發生在哪一頁，不包含複製的內容）；註冊成功時的「註冊成功」事件（見下一節「廣告成效追蹤」）；以及 GA 自動記錄的事件，例如第一次造訪、工作階段開始、停留與互動時間。依我們在 GA 後台的設定，也可能包括捲動頁面、點擊外部連結等「加強型評估」事件。
          </li>
          <li>
            <strong>裝置資訊：</strong>裝置類型、瀏覽器、作業系統、螢幕解析度、語言設定。
          </li>
          <li>
            <strong>大略地區：</strong>由 Google 依您的 IP 位址推估的國家、地區與城市。依 Google 說明，GA4 不會記錄或儲存 IP 位址本身。
          </li>
          <li>
            <strong>訪客識別碼：</strong>存在 <code>_ga</code> cookie 中的隨機編號，用來區分「同一個瀏覽器的再次造訪」與「新的訪客」（見「Cookie 一覽」）。
          </li>
        </ul>
        <p>
          我們<strong>不會</strong>把您的姓名、Email、帳號編號或任何帳號資料傳給 GA，也不使用 GA 的再行銷或廣告受眾功能對您個別投放廣告。我們在 GA 中只看到彙整後的統計報表，無法用它認出特定的人。GA 資料僅用於統計，以及下一節所述的廣告成效衡量。
        </p>
        <p>
          GA 中與 cookie、訪客識別碼相關的事件資料，依我們在 GA 後台設定的保存期限自動刪除（GA4 預設為 2 個月）；彙整後的統計報表不含可識別個人的資料，可能保存較久。
        </p>
        <h3>如何拒絕 GA</h3>
        <ul>
          <li>
            安裝 Google 提供的 <Ext href="https://tools.google.com/dlpage/gaoptout?hl=zh-TW">Google Analytics 選擇停用瀏覽器外掛程式</Ext>。
          </li>
          <li>在瀏覽器設定中封鎖或刪除本網站的 cookie，或使用阻擋追蹤的擴充功能。拒絕 GA 不會影響您瀏覽課程或登入。</li>
        </ul>
        <p>
          Google 如何處理這些資料，請參考{' '}
          <Ext href="https://policies.google.com/technologies/partner-sites?hl=zh-TW">Google 如何使用採用其服務的網站或應用程式中的資訊</Ext>。
        </p>
      </>
    ),
  },
  {
    id: 'ad-conversion',
    title: '廣告成效追蹤（Google Ads）',
    body: (
      <>
        <p>
          我們可能在 Google、搜尋或其他網站上刊登本網站的廣告。為了知道廣告是否有效，我們把 Google Analytics 與 Google Ads 帳戶連結，讓 Google Ads 能計算「看過或點過我們廣告的人，後來有多少人完成註冊」。
        </p>
        <h3>蒐集什麼</h3>
        <ul>
          <li>
            您<strong>註冊成功</strong>時，網站會向 Google Analytics 送出一個名為 <code>sign_up</code> 的事件，內容只有註冊方式（<code>password</code>＝Email 與密碼，或 <code>google</code>＝Google 帳號）。<strong>不包含</strong>您的姓名、Email、密碼或帳號編號。登入既有帳號不會送出這個事件。
          </li>
          <li>
            若您是點擊 Google 廣告進站，Google 可能把這次點擊與上述註冊事件對應起來，用來統計廣告成效。這部分由 Google 依其政策處理，我們無法得知是哪一位使用者。
          </li>
        </ul>
        <h3>用途</h3>
        <p>
          只用來衡量廣告成效、調整預算與廣告內容。我們不會用它建立您的個人檔案，也不會把您的 Email 或帳號資料提供給 Google Ads。
        </p>
        <h3>Cookie</h3>
        <p>
          這項追蹤使用與「網站使用統計」相同的 <code>_ga</code> 與 <code>_ga_&lt;ID&gt;</code> cookie；Google 也可能在您點擊廣告時，於您的瀏覽器設定 Google 自己的廣告相關 cookie，用來把廣告點擊與後續行為對應起來（見「Cookie 一覽」）。
        </p>
        <h3>如何退出</h3>
        <ul>
          <li>
            到 <Ext href="https://adssettings.google.com/?hl=zh-TW">Google 廣告設定</Ext>關閉個人化廣告；若要完全不被廣告成效追蹤，可在瀏覽器封鎖或刪除本網站與 Google 的 cookie，或使用阻擋追蹤的擴充功能，以及 <Ext href="https://tools.google.com/dlpage/gaoptout?hl=zh-TW">Google Analytics 選擇停用瀏覽器外掛程式</Ext>。
          </li>
          <li>退出不影響您註冊、登入或觀看課程。</li>
        </ul>
        <p>
          Google 如何使用這些資料，請參考{' '}
          <Ext href="https://policies.google.com/technologies/ads?hl=zh-TW">Google 廣告技術說明</Ext>。
        </p>
      </>
    ),
  },
  {
    id: 'ads',
    title: '廣告',
    body: (
      <>
        <p>
          序章與每門課的第 0 課沒有廣告，訂閱者也不會看到廣告。其他課程會對登入、未訂閱的使用者顯示 Google AdSense 廣告，並標示「廣告」。只有這些頁面會連線到 AdSense。
        </p>
        <p>
          Google 等第三方供應商可能使用 cookie，依您先前造訪本網站或其他網站的紀錄放送廣告，並統計廣告的顯示與點擊；您的瀏覽器會直接連線到 Google，Google 可能因此取得您的 IP 位址、裝置資訊與正在瀏覽的網址。我們<strong>不會</strong>把您的姓名、Email 或帳號編號傳給廣告服務。
        </p>
        <p>
          您可以到 <Ext href="https://adssettings.google.com/?hl=zh-TW">Google 廣告設定</Ext>關閉個人化廣告，或到 <Ext href="https://www.aboutads.info/choices/">aboutads.info</Ext> 管理第三方供應商的個人化廣告 cookie。Google 如何使用這些資料，請參考{' '}
          <Ext href="https://policies.google.com/technologies/ads?hl=zh-TW">Google 廣告技術說明</Ext>。
        </p>
      </>
    ),
  },
  {
    id: 'logs',
    title: '伺服器存取記錄',
    body: (
      <>
        <p>
          本網站架設在 Google Cloud Run 上。和大多數網站一樣，您的瀏覽器每次向本網站請求網頁或檔案時，代管服務會自動留下一筆存取記錄，內容通常包括：
        </p>
        <ul>
          <li>您的 IP 位址</li>
          <li>請求的時間、網址與回應狀態</li>
          <li>瀏覽器與作業系統資訊（User-Agent）</li>
          <li>來源網頁（Referer，若瀏覽器有提供）</li>
        </ul>
        <p>
          這些記錄用於維持網站正常運作、排查錯誤、防範濫用與攻擊。IP 位址在某些情況下可能間接識別到個人，因此我們把它當作個人資料看待。記錄採用代管服務預設的保存期限，屆期後自動刪除；我們不會用它來建立您的個人瀏覽檔案，除非是為了處理資安事件或依法配合調查，也不會將它與帳號資料比對。
        </p>
      </>
    ),
  },
  {
    id: 'clipboard',
    title: '「複製」按鈕與剪貼簿',
    body: (
      <p>
        課程頁上的「複製提示詞」等按鈕，只是在您的瀏覽器裡把頁面上的文字寫入您電腦的剪貼簿，整個過程在您的裝置上完成。我們不會讀取您剪貼簿裡原有的內容，也不會把您複製的文字傳回伺服器；GA 只會記錄「在哪一頁按了複製」這件事（見「網站使用統計」）。
      </p>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookie 一覽',
    body: (
      <>
        <p>
          Cookie 是網站存放在您瀏覽器中的小型文字檔。本網站使用的 cookie 如下：
        </p>
        <Table
          head={['名稱', '設定者', '用途', '有效期限']}
          rows={[
            [
              <code>evoleap_session</code>,
              '本網站',
              '登入狀態。內容是一組經我們簽章、證明您已登入的權杖，網頁上的 JavaScript 無法讀取（HttpOnly）。只有登入後才會設定。',
              '登入起 30 天；登出時立即清除',
            ],
            [
              <code>evoleap_guest</code>,
              '本網站',
              '未登入時打開課程才會設定。內容是一個隨機的訪客代號，用來把同一個瀏覽器的上課紀錄串在一起（見「訪客上課紀錄」）；網頁上的 JavaScript 無法讀取（HttpOnly）。',
              '180 天',
            ],
            [
              <code>_ga</code>,
              '本網站，透過 Google Analytics',
              '以隨機編號區分不同的訪客（瀏覽器）。',
              '2 年',
            ],
            [
              <>
                <code>_ga_&lt;ID&gt;</code>
              </>,
              '本網站，透過 Google Analytics',
              '保存工作階段狀態（例如本次造訪何時開始）。其中 <ID> 是本網站 GA 資源的編號。',
              '2 年',
            ],
            [
              '由 Paddle 決定',
              'Paddle（第三方）',
              '課程方案頁與結帳視窗的運作、防詐欺，以及 Paddle 自己的用途。',
              '依 Paddle 的設定，詳見 Paddle 隱私權政策',
            ],
            [
              '由 Google 決定',
              'Google（第三方）',
              '「使用 Google 帳號登入」按鈕，以及 Google 自己的用途。',
              '依 Google 的設定，詳見 Google 的 cookie 說明',
            ],
            [
              '由 Google 與第三方供應商決定',
              'Google 與第三方廣告供應商',
              '放送廣告、個人化廣告、統計廣告的顯示與點擊。只有看到廣告的頁面才會設定（見「廣告」）。',
              '依各供應商的設定，詳見 Google 廣告技術說明',
            ],
            [
              '由 Google 決定',
              'Google（第三方）',
              '您點擊本網站的 Google 廣告進站時，用來把廣告點擊與後續的註冊對應起來（見「廣告成效追蹤（Google Ads）」）。',
              '依 Google 的設定，詳見 Google 廣告技術說明',
            ],
          ]}
        />
        <p>
          <code>evoleap_session</code> 是登入所必需的，封鎖它就無法登入；<code>evoleap_guest</code> 只用來統計訪客的上課情形，封鎖或刪除不影響觀看課程；<code>_ga</code> 與 <code>_ga_&lt;ID&gt;</code> 只用於統計，封鎖或刪除不影響網站功能。您可以在瀏覽器設定中隨時查看、刪除或封鎖 cookie。
        </p>
      </>
    ),
  },
  {
    id: 'purpose',
    title: '蒐集目的、期間、地區與對象',
    body: (
      <>
        <p>依個資法第 8 條，說明如下：</p>
        <ul>
          <li>
            <strong>蒐集目的：</strong>提供網站與課程服務、會員帳號管理與登入驗證、付費訂閱的開通、續訂、取消與退款處理、網站使用情形的統計分析、廣告成效衡量與服務改善、網站維運與資訊安全管理、回應您的請求。
          </li>
          <li>
            <strong>資料類別：</strong>帳號資料（Email、名稱、密碼雜湊值、Google 帳號 ID）；訂閱紀錄（訂閱編號、方案、價格編號、訂閱狀態、當期起訖時間、取消時間，以及交易編號、付款與退款時間）；訪客上課紀錄（隨機訪客代號、打開的課程與語言版、時間、播放時間、裝置類型、進站來源網域、播放器載入結果、頁面停留時間、瀏覽足跡）；登入與訪客 cookie；GA 統計資料（瀏覽頁面、互動事件、裝置資訊、大略地區、訪客識別碼）；廣告成效追蹤資料（註冊成功事件與註冊方式、廣告點擊對應）；伺服器存取記錄（IP 位址、時間、請求網址、User-Agent、Referer 等）。
          </li>
          <li>
            <strong>利用期間：</strong>見下一節「保存期間」。
          </li>
          <li>
            <strong>利用地區：</strong>帳號資料存放於 Google Cloud 位於臺灣的資料中心。伺服器存取記錄與 GA 資料由 Google 處理，可能存放或處理於臺灣境外的 Google 資料中心。Paddle 位於臺灣境外，您在結帳時提供的資料與我們交給 Paddle 的 Email、帳號編號會傳送到境外處理。
          </li>
          <li>
            <strong>利用對象：</strong>我們；受我們委託處理資料的 Google（Google Cloud 代管網站與資料庫、Google Analytics 統計、Google Ads 廣告成效衡量、Google 帳號登入）；處理訂單與付款的 Paddle；提供廣告的 Google 與第三方供應商（由您的瀏覽器直接提供，見「廣告」）；另於法律要求時，提供給依法有權調閱的機關。
          </li>
          <li>
            <strong>利用方式：</strong>以自動化系統蒐集、儲存與處理；統計資料以彙整報表方式查看；帳號資料與存取記錄於維運、排查問題或處理您的請求時由我們查閱。
          </li>
        </ul>
        <p>
          您可以自由選擇是否註冊帳號；不註冊仍可觀看每門課的序章，但無法觀看其他課程，也不會記錄播放進度（仍會留下訪客上課紀錄，可依「訪客上課紀錄」一節的方式拒絕）；訂閱則需要帳號。伺服器存取記錄是網站運作時自動產生的，GA 則可依前述方式拒絕。
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: '保存期間',
    body: (
      <ul>
        <li>
          <strong>帳號資料：</strong>在您的帳號存在期間保存。您提出刪除請求並經確認後，我們會在合理期間內刪除；我們的目標是在 30 日內完成。若資料庫備份中仍有副本，會隨備份到期而淘汰。依法律規定或為處理爭議、資安事件而必須保留的資料，會在必要期間內保留，屆時會向您說明。
        </li>
        <li>
          <strong>訂閱紀錄：</strong>帳號存在期間保存，取消或退款後也會保留紀錄。帳號刪除後，為處理退款、爭議與對帳，訂閱與交易編號、方案與時間仍會在必要期間內保留。Paddle 保有的資料依 Paddle 隱私權政策處理。
        </li>
        <li>
          <strong>登入 cookie：</strong>存在您的瀏覽器中，最長 30 天，登出時清除。
        </li>
        <li>
          <strong>訪客上課紀錄與訪客 cookie：</strong>每筆紀錄自打開課程起保存 180 天，之後自動刪除；<code>evoleap_guest</code> cookie 最長 180 天。
        </li>
        <li>
          <strong>GA 資料：</strong>依 GA 後台設定的保存期限（GA4 預設 2 個月）自動刪除；彙整後不含個人資料的統計報表可能保存較久。
        </li>
        <li>
          <strong>伺服器存取記錄：</strong>依代管服務的預設保存期限自動刪除；如涉及資安事件或法律程序，得於處理所需期間內保留。
        </li>
      </ul>
    ),
  },
  {
    id: 'sharing',
    title: '不出售您的資料',
    body: (
      <p>
        我們不會出售、出租或交換您的個人資料，也不會將其提供給第三方做行銷用途。除了上面提到受託處理資料的 Google（Google Cloud、Google Analytics、Google 帳號登入）、處理訂單的 Paddle，以及法律要求或為保護本網站與使用者安全所必要的情形外，我們不會將資料提供給他人。顯示廣告時，您的瀏覽器會直接連線到 Google 與第三方供應商（見「廣告」），我們不會把帳號資料交給它們。
      </p>
    ),
  },
  {
    id: 'security',
    title: '資料安全',
    body: (
      <>
        <p>我們採取以下措施保護您的資料：</p>
        <ul>
          <li>本網站全程使用 HTTPS 加密連線，您輸入的 Email 與密碼在傳輸過程中會被加密。</li>
          <li>密碼只以經過不可逆處理的雜湊值保存，不保存密碼原文。</li>
          <li>完整卡號與安全碼由 Paddle 處理，不會經過或存放在我們的伺服器。</li>
          <li>
            登入 cookie 設為 HttpOnly，網頁上的 JavaScript 無法讀取，降低被惡意程式竊取的風險；它只會傳送給本網站。
          </li>
          <li>資料庫與存取記錄的存取權限僅限於網站維運人員。</li>
        </ul>
        <p>
          即使如此，網路傳輸與儲存無法保證百分之百安全。請為本網站設定一組不在其他地方使用的密碼；若您認為帳號遭到盜用，請盡快來信通知我們。若發生可能影響您權益的資料外洩事件，我們會依個資法規定通知您。
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: '您的權利',
    body: (
      <>
        <p>依個資法第 3 條，您對我們保有的您的個人資料，可以行使以下權利：</p>
        <ol>
          <li>查詢或請求閱覽</li>
          <li>請求製給複製本</li>
          <li>請求補充或更正</li>
          <li>請求停止蒐集、處理或利用</li>
          <li>請求刪除</li>
        </ol>
        <p>
          請來信 <ContactEmail /> 提出申請。若是關於帳號資料，請用您註冊時的 Email 寄出，或在信中註明該 Email，我們會依 Email 查找您的帳號；為避免把資料交給他人，我們可能需要合理確認您是帳號本人（例如請您從該 Email 回信）。
        </p>
        <p>
          Paddle 保有的付款資料，請依 Paddle 隱私權政策向 Paddle 提出；我們也可以協助轉達。
        </p>
        <p>
          伺服器存取記錄並未與帳號連結，若要查詢這部分，請一併提供您當時使用的 IP 位址與大約的瀏覽時間。訪客上課紀錄只以隨機的訪客代號記錄，存在 HttpOnly cookie 裡，您和我們通常都無法從頁面上得知，因此一般無法確認哪些屬於您；您可以清除瀏覽器的 <code>evoleap_guest</code> cookie，之後的紀錄就不會再和先前的串在一起。GA 資料只以隨機的訪客識別碼記錄，我們通常無法辨認哪些屬於您；您可以依「網站使用統計」一節的方式拒絕 GA，或清除瀏覽器的 <code>_ga</code> cookie。
        </p>
        <p>
          我們會依個資法規定的期限回覆（查詢、閱覽或複製本原則上 15 日內，更正、刪除、停止利用原則上 30 日內；必要時得依法延長並告知原因）。依法律規定或為履行法定義務而必須保留的資料，我們可能無法刪除，屆時會向您說明。
        </p>
      </>
    ),
  },
  {
    id: 'minors',
    title: '兒童與未成年人',
    body: (
      <p>
        本網站的課程以一般成人學習者為對象，並非專為兒童設計，我們不會刻意蒐集兒童的個人資料。未成年人註冊帳號、使用本網站及課程中介紹的 AI 工具時，建議在法定代理人陪同或同意下進行，並留意各 AI 工具自身的年齡限制。若您是家長或法定代理人，認為我們保有您孩子的個人資料，請與我們聯絡，我們會協助處理，包括刪除帳號。
      </p>
    ),
  },
  {
    id: 'changes',
    title: '政策變更',
    body: (
      <p>
        我們可能因網站功能調整或法令變更而修改本政策，修改後的版本會公布在本頁，並更新頁首的「最後更新日期」。若變更涉及蒐集新的個人資料（例如開始記錄學習進度）或改變使用目的，我們會在變更生效前於網站上明顯公告。
      </p>
    ),
  },
  {
    id: 'contact',
    title: '聯絡我們',
    body: (
      <p>
        對本政策或您的個人資料有任何疑問、申訴或請求（包括刪除帳號），請來信 <ContactEmail />（營運者：<Fill value={OPERATOR_NAME} />）。網站使用規則請見<Link to="/terms">服務條款</Link>。
      </p>
    ),
  },
]

export function PrivacyZh() {
  const t = useT()
  return (
    <LegalDoc
      title={t.legal.privacyTitle}
      updated={PRIVACY_UPDATED}
      intro="簡單說：看每門課的序章不必註冊，其他課程登入後免費觀看。若您註冊或登入，我們會保存 Email、名稱，以及密碼的雜湊值（不是密碼本身）或 Google 帳號 ID，資料存放在 Google Cloud 的臺灣機房，並用一個 cookie 記住您的登入狀態。未登入時打開課程，我們會用一個隨機的訪客代號（cookie）記下您打開了哪一課、播放了多久、裝置類型與從哪個網站進來，保存 180 天。我們用 Google Analytics 統計網站使用情形，但不會把您的 Email 或帳號傳給它；Google 登入按鈕則由 Google 依其政策處理；付費訂閱的付款由 Paddle 處理，我們拿不到您的完整卡號。我們不出售您的資料，您可以隨時來信要求查詢、更正或刪除。以下是完整說明。"
      sections={sections}
    />
  )
}
