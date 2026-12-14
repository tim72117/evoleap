import SwiftUI

/// 顏色照網站 web/src/site/SiteLayout.module.css 的淺色 --site-* 變數
enum Theme {
    static let background = Color(hex: 0xF7F6F1)
    static let surface = Color(hex: 0xFFFFFF)
    static let surface2 = Color(hex: 0xEFEEE7)
    static let text = Color(hex: 0x151713)
    static let muted = Color(hex: 0x5C6057)
    static let border = Color(hex: 0xE3E2DA)
    /// 鮮明的葉綠:只用在不放字的地方(線、外框)
    static let accent = Color(hex: 0x7AB929)
    /// 地圖路徑:不透明,相鄰兩段的接點才不會疊出深色點
    static let pathLine = Color(hex: 0xA2CD66)
    static let pathPlanned = Color(hex: 0xC3C4BC)
    /// 放了白字的綠底
    static let accentSolid = Color(hex: 0x4A8217)
    /// 當文字色的綠
    static let accentStrong = Color(hex: 0x447A14)
    /// 暖棕點綴
    static let highlight = Color(hex: 0x9A6238)

    static let radius: CGFloat = 14
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}

extension View {
    /// 網站的卡片:白底、細邊框、淡陰影
    func siteCard() -> some View {
        background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.radius))
            .overlay(RoundedRectangle(cornerRadius: Theme.radius).strokeBorder(Theme.border))
            .shadow(color: .black.opacity(0.05), radius: 8, y: 4)
    }
}
