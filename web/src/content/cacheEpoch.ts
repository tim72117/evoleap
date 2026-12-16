// 依身分記在記憶體的內容(課程清單、課程地圖、主題、主題頁)的快取世代。
// 登入狀態確認前送出的請求帶著 cookie,管理員拿到的草稿會記在訪客的 key 底下;登出、登入過期時換一個世代,舊的一律讀不到。
let epoch = 0

/** 登出、登入過期時呼叫(AuthContext),要在改登入狀態之前 */
export function bumpContentEpoch(): void {
  epoch++
}

export const contentKey = (...parts: string[]): string => [epoch, ...parts].join(':')
