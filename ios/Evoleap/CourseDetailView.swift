import SwiftUI

/// 一門課的單元與課清單
struct CourseDetailView: View {
    let course: Course

    private enum Mode: String, CaseIterable {
        case map = "地圖"
        case list = "清單"
    }

    @AppStorage("courseViewMode") private var mode = Mode.map

    var body: some View {
        LoadingView(load: { try await APIClient.courseMap(id: course.id) }) { map in
            Group {
                if mode == .map {
                    CourseMapView(course: course, map: map)
                } else {
                    lessonList(map)
                }
            }
            .safeAreaInset(edge: .top, spacing: 0) {
                Picker("檢視方式", selection: $mode) {
                    ForEach(Mode.allCases, id: \.self) { Text($0.rawValue) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(Theme.background)
            }
        }
        .background(Theme.background)
        .navigationTitle(course.title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func lessonList(_ map: CourseMap) -> some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 32) {
                ForEach(map.visibleUnits) { unit in
                    VStack(alignment: .leading, spacing: 12) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(unit.title)
                                .font(.headline)
                                .foregroundStyle(Theme.text)
                                .lineSpacing(4)
                            if let subtitle = unit.subtitle, !subtitle.isEmpty {
                                Text(subtitle)
                                    .font(.subheadline)
                                    .foregroundStyle(Theme.muted)
                                    .lineSpacing(4)
                            }
                        }
                        .padding(.horizontal, 4)
                        .padding(.bottom, 4)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(.isHeader)

                        if unit.lessons.isEmpty {
                            Text("內容規劃中")
                                .foregroundStyle(Theme.muted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(18)
                                .siteCard()
                        }
                        ForEach(unit.lessons) { lesson in
                            if lesson.isPlayable {
                                NavigationLink {
                                    LessonView(courseID: course.id, lesson: lesson)
                                } label: {
                                    LessonRow(lesson: lesson)
                                }
                                .buttonStyle(LessonCardStyle())
                            } else {
                                LessonRow(lesson: lesson)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(Theme.background)
    }
}

/// 按下時卡片稍微變淡
private struct LessonCardStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.6 : 1)
    }
}

private struct LessonRow: View {
    let lesson: Lesson

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
                Text(lesson.title)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(lesson.isPlayable ? Theme.text : Theme.muted)
                    .lineSpacing(4)
                if let summary = lesson.summary, !summary.isEmpty, summary != lesson.title {
                    Text(summary)
                        .font(.subheadline)
                        .foregroundStyle(Theme.muted)
                        .lineSpacing(5)
                        .lineLimit(3)
                }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 16) { meta }
                    VStack(alignment: .leading, spacing: 4) { meta }
                }
                .font(.caption)
                .foregroundStyle(Theme.muted)
                .padding(.top, 4)
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            if lesson.isPlayable {
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Theme.muted.opacity(0.6))
                    .accessibilityHidden(true)
            }
        }
        .padding(18)
        .siteCard()
        .contentShape(Rectangle())
    }

    @ViewBuilder private var meta: some View {
        if let minutes = lesson.minutes, minutes > 0 {
            Label("\(minutes) 分鐘", systemImage: "clock")
        }
        if !lesson.isPlayable {
            Label("規劃中", systemImage: "leaf")
        } else if lesson.requiresLogin {
            Label("需登入（免費）", systemImage: "person.crop.circle")
        } else {
            Label("免登入", systemImage: "play.circle")
                .foregroundStyle(Theme.accentStrong)
        }
    }
}
