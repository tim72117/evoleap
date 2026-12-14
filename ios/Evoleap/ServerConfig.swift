import Foundation

/// 伺服器位址。預設正式站;本機開發用啟動參數 `-serverURL http://localhost:5190`
/// 或環境變數 `EVOLEAP_SERVER_URL` 覆寫(5190 的 Vite 會把 /api 轉給 8190)。
enum ServerConfig {
    static let baseURL: URL = {
        let candidates = [
            UserDefaults.standard.string(forKey: "serverURL"),
            ProcessInfo.processInfo.environment["EVOLEAP_SERVER_URL"],
        ]
        for case let value? in candidates {
            if let url = URL(string: value), url.scheme?.hasPrefix("http") == true, url.host() != nil {
                return url
            }
        }
        return URL(string: "https://evoleap.io")!
    }()

    static func url(_ path: String) -> URL {
        baseURL.appending(path: path)
    }
}
