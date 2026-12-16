import { courseListPath } from '../courses/listReturn'
import { TOPIC_PATHS, useTopicListed } from './topics'

/** 「課程地圖」連結:「做出自己的軟體」主題沒發布時改到首頁(判斷同頁尾) */
export function useSoftwareMapLink(): string {
  return useTopicListed()('software') ? `${TOPIC_PATHS.software}#map` : courseListPath()
}
