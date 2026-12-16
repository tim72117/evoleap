import { describe, expect, it } from 'vitest'
import { KINDS, applyStep, askRequest, initState, missing, pressSteps, report, type AdsState, type Step } from './model'

const run = (steps: Step[], from: AdsState = initState()): AdsState => steps.reduce((st, s) => applyStep(st, KINDS.find((k) => k in s)!, s), from)
const next: Step = { adsNext: true }
const toReview: Step[] = [
  { adsNew: true },
  { adsGoal: 'leads' }, next,
  { adsType: 'search' }, next,
  { adsBudget: 500 }, { adsDays: 3 }, { adsBid: 'conversions' }, { adsConv: 'reserve' }, next,
  { adsGeo: '台中市' }, { adsAge: '25–45' }, { adsKeyword: '台中可頌' }, next,
  { adsHeadline: '栗子季開賣', ad: 'A' }, { adsDesc: '說明一', ad: 'A' }, { adsHeadline: '撕開聽得到聲音的可頌', ad: 'B' }, { adsDesc: '說明二', ad: 'B' }, next,
]

describe('ads-console model', () => {
  it('這一步沒填完不能下一步,欄位只能在它那一步操作', () => {
    expect(() => run([{ adsNew: true }, next])).toThrow('目標')
    expect(() => run([{ adsNew: true }, { adsBudget: 500 }])).toThrow('預算與出價')
    expect(() => run([{ adsGoal: 'leads' }])).toThrow()
  })

  it('沒設定付款不能發布;發布後才能看報表', () => {
    const review = run(toReview)
    expect(missing(review, 5)).toEqual(['付款方式'])
    expect(() => run([{ adsPublish: true }], review)).toThrow('付款方式')
    expect(() => run([{ adsFinish: true }], review)).toThrow()
    expect(run([{ adsPay: true }, { adsPublish: true }, { adsFinish: true }], review).view).toBe('report')
  })

  it('報表數字:預算平分,B 的每次轉換成本較低', () => {
    const { rows, total } = report(run([{ adsPay: true }], run(toReview)))
    expect(total).toEqual({ impressions: 10000, clicks: 165, cost: 1500, conversions: 6 })
    expect(rows.map((r) => r.cost / r.conversions!)).toEqual([750, 150])
  })

  it('沒追蹤轉換就沒有轉換數', () => {
    const st = run(toReview)
    expect(report({ ...st, draft: { ...st.draft, conv: 'none' } }).total.conversions).toBeNull()
  })

  it('興趣與關鍵字可以加、可以移除', () => {
    const at4 = run(toReview.slice(0, toReview.findIndex((s) => 'adsGeo' in s)))
    const on = run([{ adsKeyword: '台中可頌' }], at4)
    expect(pressSteps(on, 'ads:kw:台中可頌')).toEqual([{ adsKeyword: '台中可頌', off: true }])
    expect(run([{ adsKeyword: '台中可頌', off: true }], on).draft.keywords).toEqual([])
  })

  it('點擊:做得到的才回傳步驟', () => {
    const st = run([{ adsNew: true }])
    expect(pressSteps(st, 'ads:next')).toBeNull()
    expect(pressSteps(st, 'ads:budget:500')).toBeNull()
    expect(pressSteps(st, 'ads:goal:leads')).toEqual([{ adsGoal: 'leads' }])
    expect(pressSteps(st, 'et:pane:ai')).toBeNull()
  })

  it('請 AI:只在那一步能問,可以再按一次,套用後欄位填好並收起', () => {
    const at4 = run(toReview.slice(0, toReview.findIndex((s) => 'adsHeadline' in s)))
    expect(() => run([{ adsAsk: 'report' }], at4)).toThrow()
    const asked = run([{ adsAsk: 'headline' }], at4)
    expect(pressSteps(asked, 'ads:ask:headline')).toEqual([{ adsAsk: 'headline' }])
    expect(run([{ adsAsk: 'headline' }], asked).askSeq).toBe(2)
    const applied = run([askRequest(asked, 'headline').apply], asked)
    expect(applied.ask).toBeNull()
    expect(applied.draft.ads.B.headline).toBe('撕開聽得到聲音的可頌')
    expect(missing(applied, 4)).toEqual([])
    expect(run([{ adsApply: 'headline', value: { headlines: { A: '新標題' } } }], applied).draft.ads.A.headline).toBe('新標題')
  })

  it('分析報表的套用:停掉 A、加上 C', () => {
    const rep = run([{ adsPay: true }, { adsPublish: true }, { adsFinish: true }], run(toReview))
    expect(askRequest(rep, 'report').prompt).toContain('撕開聽得到聲音的可頌')
    const st = run([{ adsApply: 'report' }], rep)
    expect(st.paused).toEqual(['A'])
    expect(st.adC).toBeTruthy()
  })

  it('每個動作都記下操作的目標,adsMark 在下一個動作消失', () => {
    const st = run([{ adsPay: true }, { adsMark: 'check' }], run(toReview))
    expect(st.mark).toBe('check')
    const published = run([{ adsPublish: true }], st)
    expect(published.mark).toBeNull()
    expect(published.at).toBe('ads:publish')
  })

  it('一次建立是暫停的:本人完成付款才能啟用,之後一次調整、新廣告等啟用', () => {
    const value = { ...run(toReview).draft }
    const made = run([{ adsCreate: value }])
    expect(made.view).toBe('paused')
    expect(pressSteps(made, 'ads:enable')).toBeNull()
    expect(() => run([{ adsCreate: { ...value, budget: 0 } }])).toThrow()
    const live = run([{ adsPay: true }, { adsEnable: true }, { adsFinish: true }], made)
    expect(live.view).toBe('report')
    const changed = run([{ adsUpdate: { pause: 'A', addAd: '新說法' } }], live)
    expect([changed.paused, changed.adCState]).toEqual([['A'], 'paused'])
    expect(run([{ adsEnable: true }], changed).adCState).toBe('on')
  })
})
