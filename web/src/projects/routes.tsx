import type { JSX } from 'react'
import { lazyPage } from '../site/lazyPage'

const VideoEditorPage = lazyPage(() => import('./VideoEditorPage').then((m) => m.VideoEditorPage))

export const projectRoutes: { path: string; element: JSX.Element }[] = [{ path: '/projects/video-editor', element: <VideoEditorPage /> }]
