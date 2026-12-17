// ai-float 的最小示範腳本(只給 /studio/actor-interaction/ai-float;不進資料庫、不是課程腳本)。兩種基底:網頁與架構圖。
import type { StageScript } from '../../live/types'

export const AI_FLOAT_DEMOS: { id: string; label: string; hint: string; script: StageScript }[] = [
  {
    id: 'web',
    label: '基底：網頁',
    hint: '點右下角「交給 AI」，或點網頁裡任一個「預約取貨」。',
    script: {
      title: '浮動 AI · 網頁',
      cast: {
        a: {
          actor: 'ai-float',
          place: 'full',
          props: {
            base: { actor: 'browser', props: { look: 'card', site: 'v3', url: 'bakery.example.com' } },
            asks: {
              redo: {
                label: '請 AI 改這一頁',
                prompt: '這一頁的「預約取貨」不夠清楚，幫我改好一點。',
                reply: [{ say: '我調整了版面，讓預約的步驟更清楚。按下面的按鈕套用到網頁。' }],
                result: [{ site: 'v4' }],
                resultLabel: '套用到網頁',
              },
              why: { prompt: '這一頁缺了什麼？', reply: [{ say: '可以補上 **取貨時間** 和付款方式，客人比較不會再打電話問。' }] },
            },
            triggers: [{ on: '.btn.small', ask: 'redo' }],
          },
        },
      },
      steps: [
        { wait: 800 },
        { aiOpen: 'redo' },
        { wait: 800 },
        { aiSend: true },
        { wait: 800 },
        { aiApply: true },
        { wait: 1200 },
      ],
    },
  },
  {
    id: 'diagram',
    label: '基底：架構圖',
    hint: '點架構圖裡的「② 可以預訂麵包的網站」卡片，或點右下角「交給 AI」。',
    script: {
      title: '浮動 AI · 架構圖',
      cast: {
        a: {
          actor: 'ai-float',
          place: 'full',
          props: {
            base: { actor: 'browser', props: { look: 'board', site: 'fs4-3k-arch' } },
            ai: { button: '把這張圖交給 AI' },
            asks: {
              back: {
                label: '為什麼 ② 需要後端？',
                prompt: '為什麼可以預訂麵包的網站需要後端？',
                reply: [{ say: '因為訂單要 **存起來**，每個人看到的內容也不一樣。我把圖切到「有後端」給你看。' }],
                result: [{ click: '[data-set="v=back"]' }],
                resultLabel: '在圖上看',
              },
            },
            triggers: [{ on: '[data-k="two"]', ask: 'back' }],
          },
        },
      },
      steps: [{ wait: 800 }, { aiOpen: 'back' }, { wait: 800 }, { aiSend: true }, { wait: 800 }, { aiApply: true }, { wait: 1200 }],
    },
  },
  {
    id: 'chat',
    label: '基底：網頁（Claude 聊天版）',
    hint: '右側浮動框是 Claude 桌面視窗的 Chat 分頁（ai.chat: true）；工具列照常在右側，可展開/收合，點「交給 AI」也能開。',
    script: {
      title: '浮動 AI · Claude 聊天',
      cast: {
        a: {
          actor: 'ai-float',
          place: 'full',
          props: {
            base: { actor: 'browser', props: { look: 'card', site: 'v3', url: 'bakery.example.com' } },
            ai: { chat: true, title: '麵包店網頁', button: '問 Claude' },
            asks: {
              redo: {
                label: '請 Claude 改這一頁',
                prompt: '這一頁的「預約取貨」不夠清楚，幫我改好一點。',
                reply: [{ thinking: true, ms: 800 }, { say: '我調整了版面，讓預約的步驟更清楚。按下面的按鈕套用到網頁。' }],
                result: [{ site: 'v4' }],
                resultLabel: '套用到網頁',
              },
              why: { prompt: '這一頁缺了什麼？', reply: [{ say: '可以補上 **取貨時間** 和付款方式，客人比較不會再打電話問。' }] },
            },
            triggers: [{ on: '.btn.small', ask: 'redo' }],
          },
        },
      },
      steps: [{ wait: 800 }, { aiOpen: 'redo' }, { wait: 800 }, { aiSend: true }, { wait: 800 }, { aiApply: true }, { wait: 1200 }],
    },
  },
  {
    id: 'ads',
    label: '基底：廣告後台',
    hint: '點後台上的「請 AI 建議」(基底自己發 base:ask),面板會帶入提示詞。',
    script: {
      title: '浮動 AI · 廣告後台',
      cast: { a: { actor: 'ai-float', place: 'full', props: { base: { actor: 'ads-console', props: { look: 'card' } } } } },
      steps: [
        { base: { adsNew: true }, ms: 500 },
        { base: { adsGoal: 'leads' }, ms: 500 },
        { base: { adsNext: true }, ms: 500 },
        { base: { adsType: 'search' }, ms: 500 },
        { base: { adsNext: true }, ms: 500 },
        { wait: 600 },
      ],
    },
  },
]
