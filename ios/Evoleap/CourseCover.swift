import SwiftUI

/// 首頁卡片的封面插畫。用 SwiftUI 畫在 200×130 的虛擬畫布上,每門課一張
struct CourseCover: View {
    let courseID: String

    /// 壓在封面左下角的小圖示
    static func symbol(for courseID: String) -> String {
        switch courseID {
        case "software": "hammer.fill"
        case "ai-agent": "sparkles"
        case "advanced": "point.3.connected.trianglepath.dotted"
        case "web": "globe"
        case "launch": "paperplane.fill"
        case "claude-code": "terminal.fill"
        case "kids": "puzzlepiece.fill"
        case "print3d": "cube.fill"
        case "onagent": "calendar"
        default: "book.fill"
        }
    }

    var body: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(sky))
            // 等比例鋪滿,置中裁切
            let scale = max(size.width / 200, size.height / 130)
            context.translateBy(x: (size.width - 200 * scale) / 2, y: (size.height - 130 * scale) / 2)
            context.scaleBy(x: scale, y: scale)
            draw(Pen(context: context))
        }
        .accessibilityHidden(true)
    }

    private var sky: Color {
        switch courseID {
        case "software", "onagent": Color(hex: 0xE4EFD3)
        case "ai-agent", "kids": Color(hex: 0xF3E6D6)
        case "advanced", "claude-code": Color(hex: 0x2F3A27)
        case "web": Color(hex: 0xDCE9E4)
        case "launch": Color(hex: 0x243040)
        case "print3d": Color(hex: 0xEDEAD9)
        default: Theme.surface2
        }
    }

    private func draw(_ p: Pen) {
        let white = Theme.surface
        let green = Theme.accent
        let deep = Theme.accentSolid
        let brown = Theme.highlight
        let soft = Color(hex: 0xCFE0AE)
        let sand = Color(hex: 0xE3C7A6)

        switch courseID {
        case "software":
            // 說一句話,視窗裡就長出網頁
            p.box(28, 24, 124, 86, 9, white)
            p.box(28, 24, 124, 16, 8, soft)
            for i in 0..<3 { p.dot(38 + Double(i) * 9, 32, 2.5, deep) }
            p.box(40, 50, 60, 8, 4, deep)
            p.box(40, 64, 98, 6, 3, soft)
            p.box(40, 75, 80, 6, 3, soft)
            p.box(40, 88, 38, 13, 6, green)
            p.box(118, 74, 66, 34, 12, brown)
            p.poly([(150, 104), (166, 120), (164, 102)], brown)
            for i in 0..<3 { p.dot(137 + Double(i) * 14, 91, 4, white) }

        case "ai-agent":
            // 打字提問,畫出圖表
            p.box(20, 22, 90, 34, 12, white)
            p.poly([(34, 52), (30, 68), (52, 54)], white)
            p.box(32, 32, 62, 5, 2.5, sand)
            p.box(32, 43, 42, 5, 2.5, sand)
            p.box(82, 52, 100, 64, 9, white)
            for (i, h) in [20.0, 34, 26, 46].enumerated() {
                p.box(94 + Double(i) * 21, 106 - h, 13, h, 3, i == 3 ? brown : green)
            }
            p.spark(148, 28, 13, brown)
            p.spark(168, 44, 6, green)

        case "advanced":
            // 好幾個工具串成流程
            let nodes = [(36.0, 80.0), (82, 38), (118, 90), (166, 48)]
            p.line(nodes, soft, 4, dash: [6, 6])
            for (i, n) in nodes.enumerated() {
                p.dot(n.0, n.1, 17, i == 3 ? green : white)
                p.dot(n.0, n.1, 6, i == 3 ? white : deep)
            }
            p.poly([(150, 80), (174, 80), (174, 98), (162, 110), (150, 98)], brown)
            p.line([(156, 92), (161, 97), (169, 87)], white, 3)

        case "web":
            // 網頁是一棵樹
            p.line([(100, 34), (100, 54), (54, 54), (54, 74)], deep, 3)
            p.line([(100, 54), (146, 54), (146, 74)], deep, 3)
            p.line([(54, 88), (34, 104)], deep, 3)
            p.line([(54, 88), (76, 104)], deep, 3)
            p.box(70, 14, 60, 24, 7, deep)
            p.box(82, 23, 36, 6, 3, white)
            p.box(30, 68, 48, 22, 7, white)
            p.box(122, 68, 48, 22, 7, white)
            p.box(40, 76, 28, 6, 3, green)
            p.box(132, 76, 28, 6, 3, brown)
            p.dot(34, 108, 10, green)
            p.dot(76, 108, 10, green)
            p.dot(146, 108, 10, sand)

        case "launch":
            // 火箭升空
            for (x, y, r) in [(30.0, 28.0, 2.0), (58, 56, 1.5), (164, 30, 2.5), (178, 78, 1.5), (144, 62, 1.5)] {
                p.dot(x, y, r, white)
            }
            p.spark(48, 24, 7, sand)
            p.poly([(100, 14), (118, 40), (118, 82), (82, 82), (82, 40)], white)
            p.poly([(82, 60), (64, 90), (82, 84)], green)
            p.poly([(118, 60), (136, 90), (118, 84)], green)
            p.dot(100, 48, 10, deep)
            p.dot(100, 48, 5, soft)
            p.poly([(88, 86), (112, 86), (100, 112)], brown)
            p.poly([(94, 86), (106, 86), (100, 101)], Color(hex: 0xF2B84B))
            for (x, y, r) in [(50.0, 128.0, 20.0), (80, 124, 16), (122, 126, 18), (152, 132, 22)] {
                p.dot(x, y, r, Color(hex: 0x46566B))
            }

        case "claude-code":
            // 終端機與分出去的另一版
            p.box(24, 20, 130, 90, 9, Color(hex: 0x151A10))
            for (i, c) in [brown, sand, green].enumerated() { p.dot(36 + Double(i) * 9, 31, 2.5, c) }
            p.line([(36, 50), (44, 57), (36, 64)], green, 3.5)
            p.box(52, 54, 62, 6, 3, white)
            p.box(36, 74, 90, 5, 2.5, Color(hex: 0x6E7A5F))
            p.box(36, 86, 64, 5, 2.5, Color(hex: 0x6E7A5F))
            p.line([(166, 116), (166, 40)], soft, 4)
            p.line([(166, 90), (184, 74), (184, 60)], brown, 4)
            p.dot(166, 40, 8, green)
            p.dot(184, 60, 8, brown)
            p.dot(166, 90, 8, white)

        case "kids":
            // 用積木蓋網頁
            func block(_ x: Double, _ y: Double, _ w: Double, _ color: Color) {
                let studs = Int(w / 24)
                for i in 0..<studs { p.box(x + 6 + Double(i) * 24, y - 7, 12, 10, 3, color) }
                p.box(x, y, w, 24, 5, color)
            }
            p.dot(166, 30, 15, Color(hex: 0xF2B84B))
            block(40, 90, 120, deep)
            block(52, 65, 72, brown)
            block(128, 65, 24, green)
            block(64, 40, 48, green)
            p.box(20, 115, 160, 4, 2, sand)

        case "print3d":
            // 印表機一層一層印出來
            p.box(36, 18, 10, 94, 4, deep)
            p.box(154, 18, 10, 94, 4, deep)
            p.box(36, 26, 128, 8, 4, deep)
            p.box(88, 30, 26, 20, 5, Color(hex: 0x3B4033))
            p.poly([(94, 50), (108, 50), (101, 59)], brown)
            for i in 0..<5 {
                p.box(72, 98 - Double(i) * 8, 58, 7, 2, i % 2 == 0 ? green : soft)
            }
            p.box(101, 58, 29, 7, 2, brown)
            p.box(28, 106, 144, 12, 5, Color(hex: 0x3B4033))

        case "onagent":
            // 沙龍預約:行事曆加 AI
            p.box(34, 26, 104, 88, 10, white)
            p.box(34, 26, 104, 22, 10, deep)
            p.box(58, 18, 6, 17, 3, brown)
            p.box(108, 18, 6, 17, 3, brown)
            for row in 0..<3 {
                for col in 0..<4 {
                    let picked = row == 1 && col == 2
                    p.box(46 + Double(col) * 22, 58 + Double(row) * 17, 14, 10, 3, picked ? brown : soft)
                }
            }
            p.dot(150, 84, 28, green)
            p.spark(150, 84, 18, white)

        default:
            p.line([(20, 110), (70, 70), (130, 90), (180, 30)], green, 5, dash: [4, 10])
            p.dot(180, 30, 12, deep)
        }
    }
}

private struct Pen {
    let context: GraphicsContext

    func box(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ r: Double, _ color: Color) {
        context.fill(
            Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: r),
            with: .color(color)
        )
    }

    func dot(_ x: Double, _ y: Double, _ r: Double, _ color: Color) {
        context.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(color))
    }

    func poly(_ points: [(Double, Double)], _ color: Color) {
        var path = Path()
        path.addLines(points.map { CGPoint(x: $0.0, y: $0.1) })
        path.closeSubpath()
        context.fill(path, with: .color(color))
    }

    func line(_ points: [(Double, Double)], _ color: Color, _ width: Double, dash: [CGFloat] = []) {
        var path = Path()
        path.addLines(points.map { CGPoint(x: $0.0, y: $0.1) })
        context.stroke(path, with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round, dash: dash))
    }

    /// 四角星
    func spark(_ x: Double, _ y: Double, _ r: Double, _ color: Color) {
        var path = Path()
        let center = CGPoint(x: x, y: y)
        path.move(to: CGPoint(x: x, y: y - r))
        path.addQuadCurve(to: CGPoint(x: x + r, y: y), control: center)
        path.addQuadCurve(to: CGPoint(x: x, y: y + r), control: center)
        path.addQuadCurve(to: CGPoint(x: x - r, y: y), control: center)
        path.addQuadCurve(to: CGPoint(x: x, y: y - r), control: center)
        context.fill(path, with: .color(color))
    }
}
