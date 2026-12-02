import type { JSX } from 'react'
import { GIT_PRACTICE_PATH } from '../auth/paths'
import { lazyPage } from '../site/lazyPage'

// 舞台引擎與演員用到才下載
const GitPracticePage = lazyPage(() => import('./GitPracticePage').then((m) => m.GitPracticePage))

export const gitPracticeRoutes: { path: string; element: JSX.Element }[] = [{ path: GIT_PRACTICE_PATH, element: <GitPracticePage /> }]
