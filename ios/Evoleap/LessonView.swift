import SwiftUI

/// 課頁:內嵌網站的課頁,播放與登入都由網頁處理
struct LessonView: View {
    let courseID: String
    let lesson: Lesson

    @State private var isLoading = true
    @State private var failed = false
    @State private var attempt = 0

    var body: some View {
        ZStack {
            WebView(
                url: ServerConfig.url(lesson.webPath(courseID: courseID)),
                isLoading: $isLoading,
                failed: $failed
            )
            .id(attempt)
            .ignoresSafeArea(edges: .bottom)

            if failed {
                ContentUnavailableView {
                    Label("無法開啟課程", systemImage: "wifi.exclamationmark")
                } actions: {
                    Button("重試") {
                        failed = false
                        isLoading = true
                        attempt += 1
                    }
                    .buttonStyle(.borderedProminent)
                }
                .background(Color(.systemBackground))
            } else if isLoading {
                ProgressView()
            }
        }
        .background(Theme.background)
        // 網頁裡可以換到上一課、下一課,所以這裡不固定寫課名
        .navigationTitle("上課")
        .navigationBarTitleDisplayMode(.inline)
    }
}
