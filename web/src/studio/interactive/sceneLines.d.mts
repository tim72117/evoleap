type Obj = Record<string, unknown>
export interface Lowered { speakers: Obj; asks: Record<string, Obj>; scene: Record<string, string[]>; actor: Record<string, string>; cast?: Obj; block: BlockState }
export interface BlockState { declared: boolean }
export function speakerProp(speakers: unknown, line: Obj, key: string): unknown
export function newLowered(speakers: unknown, script?: unknown): Lowered
export function newBlockState(script: unknown): BlockState
export function applyBlocking(state: BlockState, raw: unknown, cast: Obj | undefined, where: string): Obj[]
export function blockLayout(state: BlockState): Obj
export function openingCast(state: BlockState, cast: Obj | undefined): Obj
export function blockScene(scene: Obj, first: Obj, layout: Obj, acts: Obj[]): void
export function lowerItem(item: Obj, sceneId: string, out: Lowered): Obj
export function finishLines(out: Obj, scenes: Obj[], low: Lowered): void
