import SwiftUI

/// 讀取 API 資料的共用外框:讀取中、讀不到(可重試)、讀到了
struct LoadingView<Value, Content: View>: View {
    let load: () async throws -> Value
    @ViewBuilder let content: (Value) -> Content

    private enum Phase {
        case loading
        case failed
        case ready(Value)
    }

    @State private var phase = Phase.loading

    var body: some View {
        Group {
            switch phase {
            case .loading:
                ProgressView("讀取中…")
                    .task { await reload() }
            case .failed:
                ContentUnavailableView {
                    Label("無法讀取", systemImage: "wifi.exclamationmark")
                } description: {
                    Text("請檢查網路連線後再試一次。")
                } actions: {
                    Button("重試") { phase = .loading }
                        .buttonStyle(.borderedProminent)
                }
            case .ready(let value):
                content(value)
                    .refreshable { await reload() }
            }
        }
    }

    private func reload() async {
        do {
            phase = .ready(try await load())
        } catch is CancellationError {
        } catch let error as URLError where error.code == .cancelled {
        } catch {
            // 下拉更新失敗時保留原本的內容
            if case .loading = phase { phase = .failed }
        }
    }
}
