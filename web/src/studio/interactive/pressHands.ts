/** 有示範時間線時,學員在這位演員身上的點擊要不要交給他自己演(否則只有切換鈕有作用):
 *  宣告 selfPress 的演員,或列在 stage.operable 且這次有 press 的演員(只有某些設定才有 press 的演員,例如寫了 props.commands 的終端機) */
export function takesPress(owner: string, selfPress: boolean | undefined, operable: readonly string[] | undefined, pressable: (id: string) => boolean): boolean {
  return !!selfPress || (!!operable?.includes(owner) && pressable(owner))
}

/** 靜態舞台上學員接手的畫面(data-live)要不要繼續留著:停在接手當時的時間、互動模式(示範接手 free、或互動階段 interacting:
 *  旁白照播但腳本不跑)、或保留中的段落;都不是(按了播放或換位置)才收回 */
export function keepsTaken(s: { playing: boolean; time: number; heldAt: number; free: boolean; away: boolean; interacting: boolean }): boolean {
  return s.free || s.away || s.interacting || (!s.playing && Math.abs(s.time - s.heldAt) < 1)
}
