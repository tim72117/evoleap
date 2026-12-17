// Muse 系列演員(muse-phone、muse-hub、muse-board)共用的圖檔。
// 來源:Muse 標誌與 App 圖示取自 muse.ai;各軟體圖示取自 Apple App Store 的上架圖示;頭像裁自 Muse 手機版的實際畫面。
// 這些是第三方商標與圖像,只用在報導與講解畫面,不要改色或變形。
import logoMark from './logo-mark.svg'
import appIcon from './app-icon.svg'
import avatar from './avatar.png'
import avatarWorking from './avatar-working.png'
import gmail from './app-gmail.jpg'
import calendar from './app-calendar.jpg'
import notion from './app-notion.jpg'
import slack from './app-slack.jpg'
import spotify from './app-spotify.jpg'
import instagram from './app-instagram.jpg'
import facebook from './app-facebook.jpg'
import threads from './app-threads.jpg'

export const MUSE_ASSETS = { logoMark, appIcon, avatar, avatarWorking }
/** 軟體代號 → 名稱與圖示 */
export const MUSE_APPS = {
  gmail: { name: 'Gmail', icon: gmail },
  calendar: { name: 'Google 日曆', icon: calendar },
  notion: { name: 'Notion', icon: notion },
  slack: { name: 'Slack', icon: slack },
  spotify: { name: 'Spotify', icon: spotify },
  instagram: { name: 'Instagram', icon: instagram },
  facebook: { name: 'Facebook', icon: facebook },
  threads: { name: 'Threads', icon: threads },
} as const
export type MuseAppId = keyof typeof MUSE_APPS
