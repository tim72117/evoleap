import AVFoundation
import SwiftUI

@main
struct EvoleapApp: App {
    init() {
        // 課程旁白在靜音開關打開時也要聽得到
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
    }

    var body: some Scene {
        WindowGroup {
            CourseListView()
                .tint(Theme.accentStrong)
        }
    }
}
