import SwiftUI
import WebKit

struct WebView: UIViewRepresentable {
    let url: URL
    @Binding var isLoading: Bool
    @Binding var failed: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        // 影片在頁面裡播;要不要出聲、何時播由網頁決定
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.preferences.isElementFullscreenEnabled = true
        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.hideWebBackScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        )
        // 預設的資料儲存區會保留網站的登入 cookie,下次開 App 不用重新登入
        configuration.websiteDataStore = .default()

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
    }

    /// App 已經有返回鍵,把網頁自己的「← 課程」藏起來(只影響 App 裡的 WebView)。
    /// 播放器那顆有 data-page-back;登入提示頁、兒童課等沒有標記,用整段文字比對。
    /// 網站換頁不重新載入,所以用 MutationObserver 持續處理。
    private static let hideWebBackScript = #"""
    (() => {
      const style = document.createElement('style');
      style.textContent = 'a[data-page-back], a[data-app-hidden] { display: none !important; }';
      document.head.appendChild(style);
      const back = /^(←\s*(課程(地圖)?|Course( map)?)|回到?課程(地圖|總覽)|Back to (the )?course (map|overview))$/;
      const mark = () => {
        for (const a of document.querySelectorAll('a:not([data-app-hidden])')) {
          if (back.test(a.textContent.trim())) a.setAttribute('data-app-hidden', '');
        }
      };
      mark();
      new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
    })();
    """#

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.stopLoading()
        webView.pauseAllMediaPlayback()
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var parent: WebView

        init(_ parent: WebView) {
            self.parent = parent
        }

        /// 主畫面只能停在自己的網站(App 裡沒有網址列,使用者分不出是不是外站)。
        /// 點到的外部連結交給 Safari,其他導去外站的動作擋下;iframe 不限制。
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            // targetFrame 是 nil 代表開新視窗,由下面的 createWebViewWith 處理
            guard navigationAction.targetFrame?.isMainFrame == true,
                  let url = navigationAction.request.url,
                  url.scheme != "about", url.scheme != "blob",
                  !isOwnSite(url)
            else { return decisionHandler(.allow) }
            if navigationAction.navigationType == .linkActivated {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
        }

        private func isOwnSite(_ url: URL) -> Bool {
            let base = ServerConfig.baseURL
            return (url.scheme == base.scheme || url.scheme == "https")
                && url.host()?.lowercased() == base.host()?.lowercased()
                && url.port == base.port
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.isLoading = false
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handle(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handle(error)
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        private func handle(_ error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            parent.isLoading = false
            parent.failed = true
        }

        /// target="_blank" 與 window.open:站內連結在原地開,外部連結交給 Safari。
        /// Google 登入的彈出視窗刻意不處理(Google 不允許在內嵌 WebView 登入)。
        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            guard let url = navigationAction.request.url,
                  url.scheme == "https" || url.scheme == "http",
                  url.host() != "accounts.google.com"
            else { return nil }
            if isOwnSite(url) {
                webView.load(navigationAction.request)
            } else {
                UIApplication.shared.open(url)
            }
            return nil
        }
    }
}
