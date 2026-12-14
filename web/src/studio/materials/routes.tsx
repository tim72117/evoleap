import type { JSX } from 'react'
import { CoverCropperPage } from './CoverCropperPage'
import { CoverDesignerPage } from './CoverDesignerPage'
import { MaterialsIndexPage } from './MaterialsIndexPage'
import { PromoPage } from './PromoPage'
import { ReelPage } from './ReelPage'
import { VoiceSamplesPage } from './VoiceSamplesPage'

export const materialsRoutes: { path: string; element: JSX.Element }[] = [
  { path: '/materials', element: <MaterialsIndexPage /> },
  { path: '/materials/cover-designer', element: <CoverDesignerPage /> },
  { path: '/materials/promo', element: <PromoPage /> },
  { path: '/materials/reel', element: <ReelPage /> },
  { path: '/materials/voice-samples', element: <VoiceSamplesPage /> },
  { path: '/materials/cover-cropper', element: <CoverCropperPage /> },
]
