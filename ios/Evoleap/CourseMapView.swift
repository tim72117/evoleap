import SwiftUI

/// 課程地圖:依單元分段,課是蜿蜒路徑上的節點
struct CourseMapView: View {
    let course: Course
    let map: CourseMap

    var body: some View {
        let units = map.visibleUnits
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0) {
                if units.allSatisfy({ $0.lessons.isEmpty }) {
                    EmptyCourseMap(units: units)
                } else {
                    header(units)
                    ForEach(units) { unit in
                        UnitHeader(unit: unit)
                            .padding(.top, 28)
                            .padding(.bottom, 6)
                        if unit.lessons.isEmpty {
                            EmptyUnit()
                        } else {
                            UnitPath(courseID: course.id, lessons: unit.lessons)
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 40)
            // iPad、橫向時不要拉太寬
            .frame(maxWidth: 640)
            .frame(maxWidth: .infinity)
        }
        .background(Theme.background)
    }

    private func header(_ units: [CourseUnit]) -> some View {
        let lessons = units.flatMap(\.lessons)
        let playable = lessons.filter(\.isPlayable).count
        return VStack(alignment: .leading, spacing: 8) {
            Text("課程地圖")
                .font(.footnote.weight(.bold))
                .kerning(2)
                .foregroundStyle(Theme.accentStrong)
            Text(course.title)
                .font(.title2.weight(.heavy))
                .foregroundStyle(Theme.text)
                .accessibilityAddTraits(.isHeader)
            Text("共 \(lessons.count) 堂課，\(playable) 堂可以上")
                .font(.subheadline)
                .foregroundStyle(Theme.muted)
        }
        .padding(.top, 8)
    }
}

private struct UnitHeader: View {
    let unit: CourseUnit

    /// 「單元 1　結構…」「基礎・環境…」前半段拆出來當小標
    private var parts: (eyebrow: String?, title: String) {
        for separator in ["\u{3000}", "・"] {
            if let range = unit.title.range(of: separator) {
                let eyebrow = String(unit.title[..<range.lowerBound])
                if eyebrow.count <= 6 {
                    return (eyebrow, String(unit.title[range.upperBound...]))
                }
            }
        }
        return (nil, unit.title)
    }

    var body: some View {
        let minutes = unit.lessons.compactMap(\.minutes).reduce(0, +)
        VStack(alignment: .leading, spacing: 4) {
            if let eyebrow = parts.eyebrow {
                Text(eyebrow)
                    .font(.footnote.weight(.bold))
                    .foregroundStyle(Theme.highlight)
            }
            Text(parts.title)
                .font(.headline)
                .foregroundStyle(Theme.text)
            if let subtitle = unit.subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(Theme.muted)
            }
            if !unit.lessons.isEmpty {
                Text(minutes > 0 ? "\(unit.lessons.count) 堂課・\(minutes) 分鐘" : "\(unit.lessons.count) 堂課")
                    .font(.caption)
                    .foregroundStyle(Theme.muted)
                    .padding(.top, 2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(Theme.surface2, in: RoundedRectangle(cornerRadius: Theme.radius))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

/// 一個單元的節點路徑。每一列各畫自己那段線,列高跟著文字長,線不會對不齊
private struct UnitPath: View {
    let courseID: String
    let lessons: [Lesson]

    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .headline) private var scaledNode: CGFloat = 50

    private var nodeSize: CGFloat { min(scaledNode, 72) }
    /// 超大字級時拉直,把寬度讓給文字
    private var sway: CGFloat { typeSize.isAccessibilitySize ? 0 : 22 }
    private var columnWidth: CGFloat { nodeSize + sway * 2 }

    private func nodeX(_ index: Int) -> CGFloat {
        let steps: [CGFloat] = [0, 1, 2, 1]
        return nodeSize / 2 + steps[index % steps.count] * sway
    }

    var body: some View {
        ForEach(Array(lessons.enumerated()), id: \.element.id) { index, lesson in
            if lesson.isPlayable {
                NavigationLink {
                    LessonView(courseID: courseID, lesson: lesson)
                } label: {
                    row(index, lesson)
                }
                .buttonStyle(PressStyle())
            } else {
                row(index, lesson)
            }
        }
    }

    private func row(_ index: Int, _ lesson: Lesson) -> some View {
        let x = nodeX(index)
        return HStack(spacing: 12) {
            LessonNode(lesson: lesson, number: lesson.number(courseID: courseID), size: nodeSize)
                .offset(x: x - nodeSize / 2)
                .frame(width: columnWidth, alignment: .leading)
            LessonCard(lesson: lesson)
        }
        .padding(.vertical, 8)
        .background(alignment: .leading) {
            PathSegment(
                previousX: index > 0 ? nodeX(index - 1) : nil,
                x: x,
                nextX: index < lessons.count - 1 ? nodeX(index + 1) : nil
            )
            .stroke(
                lesson.isPlayable ? Theme.pathLine : Theme.pathPlanned,
                style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: lesson.isPlayable ? [] : [2, 9])
            )
            .frame(width: columnWidth)
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText(lesson))
    }

    private func accessibilityText(_ lesson: Lesson) -> String {
        let number = lesson.number(courseID: courseID)
        var parts = [number == "intro" ? "序章" : "第 \(number) 課", lesson.title]
        if let minutes = lesson.minutes, minutes > 0 {
            parts.append("\(minutes) 分鐘")
        }
        parts.append(!lesson.isPlayable ? "規劃中，還不能上" : lesson.requiresLogin ? "需登入，免費" : "免登入")
        return parts.joined(separator: "，")
    }
}

/// 上一列節點與這一列節點的中點進來,經過節點,往下一列的中點出去
private struct PathSegment: Shape {
    let previousX: CGFloat?
    let x: CGFloat
    let nextX: CGFloat?

    func path(in rect: CGRect) -> Path {
        var path = Path()
        let node = CGPoint(x: x, y: rect.midY)
        if let previousX {
            let start = (previousX + x) / 2
            path.move(to: CGPoint(x: start, y: rect.minY))
            path.addCurve(
                to: node,
                control1: CGPoint(x: start, y: rect.minY + rect.height / 4),
                control2: CGPoint(x: x, y: rect.minY + rect.height / 4)
            )
        } else {
            path.move(to: node)
        }
        if let nextX {
            let end = (x + nextX) / 2
            path.addCurve(
                to: CGPoint(x: end, y: rect.maxY),
                control1: CGPoint(x: x, y: rect.maxY - rect.height / 4),
                control2: CGPoint(x: end, y: rect.maxY - rect.height / 4)
            )
        }
        return path
    }
}

private struct LessonNode: View {
    let lesson: Lesson
    let number: String
    let size: CGFloat

    var body: some View {
        ZStack {
            Circle()
                .fill(fill)
            Circle()
                .strokeBorder(
                    lesson.isPlayable ? Theme.accentSolid : Theme.muted.opacity(0.45),
                    style: StrokeStyle(lineWidth: 3, dash: lesson.isPlayable ? [] : [4, 5])
                )
            Text(number == "intro" ? "序" : number)
                .font(.system(size: size * 0.32, weight: .heavy, design: .rounded))
                .minimumScaleFactor(0.5)
                .lineLimit(1)
                .padding(.horizontal, 5)
                .foregroundStyle(!lesson.isPlayable ? Theme.muted : lesson.requiresLogin ? Theme.accentStrong : .white)
        }
        .frame(width: size, height: size)
        // 節點外圈留一道底色,路徑線不會黏在圓上
        .padding(4)
        .background(Theme.background, in: Circle())
        .padding(-4)
    }

    private var fill: Color {
        if !lesson.isPlayable { return Theme.surface2 }
        return lesson.requiresLogin ? Theme.surface : Theme.accentSolid
    }
}

private struct LessonCard: View {
    let lesson: Lesson

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(lesson.title)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(lesson.isPlayable ? Theme.text : Theme.muted)
                .multilineTextAlignment(.leading)
            // 放不下時(大字級、窄螢幕)分兩行
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) { meta }
                VStack(alignment: .leading, spacing: 4) { meta }
            }
            .font(.caption)
            .foregroundStyle(Theme.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .modifier(CardBackground(planned: !lesson.isPlayable))
    }

    @ViewBuilder private var meta: some View {
        if let minutes = lesson.minutes, minutes > 0 {
            Label("\(minutes) 分鐘", systemImage: "clock")
        }
        if !lesson.isPlayable {
            Label("規劃中", systemImage: "leaf")
        } else if lesson.requiresLogin {
            Label("需登入", systemImage: "person.crop.circle")
        } else {
            Label("免登入", systemImage: "play.circle.fill")
                .foregroundStyle(Theme.accentStrong)
        }
    }
}

private struct CardBackground: ViewModifier {
    let planned: Bool

    func body(content: Content) -> some View {
        if planned {
            content.overlay(
                RoundedRectangle(cornerRadius: Theme.radius)
                    .strokeBorder(Theme.border, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
            )
        } else {
            content.siteCard()
        }
    }
}

private struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.6 : 1)
    }
}

private struct EmptyUnit: View {
    var body: some View {
        Label("內容規劃中", systemImage: "leaf")
            .font(.subheadline)
            .foregroundStyle(Theme.muted)
            .frame(maxWidth: .infinity)
            .padding(16)
            .overlay(
                RoundedRectangle(cornerRadius: Theme.radius)
                    .strokeBorder(Theme.border, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
            )
    }
}

/// 整門課還沒有任何一課
private struct EmptyCourseMap: View {
    let units: [CourseUnit]

    var body: some View {
        VStack(spacing: 14) {
            ZStack {
                PathSegment(previousX: 20, x: 110, nextX: 200)
                    .stroke(Theme.accent.opacity(0.6), style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: [2, 10]))
                    .frame(width: 220, height: 150)
                Image(systemName: "leaf.fill")
                    .font(.system(size: 30))
                    .foregroundStyle(Theme.accentSolid)
                    .frame(width: 72, height: 72)
                    .background(Theme.surface, in: Circle())
                    .overlay(Circle().strokeBorder(Theme.accent, lineWidth: 3))
            }
            .accessibilityHidden(true)
            Text("這張地圖還在鋪路")
                .font(.title3.weight(.heavy))
                .foregroundStyle(Theme.text)
                .accessibilityAddTraits(.isHeader)
            Text("課程正在規劃中，上線後會出現在這裡。")
                .font(.subheadline)
                .foregroundStyle(Theme.muted)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 24)

        if !units.isEmpty {
            Text("預計會走過")
                .font(.footnote.weight(.bold))
                .foregroundStyle(Theme.accentStrong)
                .padding(.top, 28)
            ForEach(units) { unit in
                UnitHeader(unit: unit)
                    .padding(.top, 10)
            }
        }
    }
}
