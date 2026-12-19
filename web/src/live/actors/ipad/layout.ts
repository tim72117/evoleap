// ipad 的純計算:props 驗證與外框比例(單元測試見 actor.test.ts)
export type IpadOrientation = 'portrait' | 'landscape'
export const ORIENTATIONS: readonly IpadOrientation[] = ['portrait', 'landscape']
/** 機身寬高比(寬 / 高):橫向 4:3、直向 3:4 */
export const bodyRatio = (o: IpadOrientation): number => (o === 'landscape' ? 4 / 3 : 3 / 4)
