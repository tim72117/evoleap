import SwiftUI

/// 首頁:課程圖卡
struct CourseListView: View {
    var body: some View {
        NavigationStack {
            LoadingView(load: HomeData.load) { data in
                CourseGrid(data: data)
            }
            .background(Theme.background)
            .navigationTitle("課程")
            // 深色封面捲到標題列底下時,小標題仍要看得清楚
            .toolbarBackground(Theme.background, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .navigationDestination(for: Course.self) { course in
                CourseDetailView(course: course)
            }
        }
    }
}

/// 課程清單加上每門課的地圖(卡片上的堂數、「從這裡開始」要用)
private struct HomeData {
    let courses: [Course]
    /// 個別地圖讀不到時就沒有那一筆,卡片改顯示主題名稱
    let maps: [String: CourseMap]

    static func load() async throws -> HomeData {
        let courses = try await APIClient.courses()
        let maps = await withTaskGroup(of: (String, CourseMap?).self) { group in
            for course in courses {
                group.addTask { (course.id, try? await APIClient.courseMap(id: course.id)) }
            }
            var result: [String: CourseMap] = [:]
            for await (id, map) in group {
                result[id] = map
            }
            return result
        }
        try Task.checkCancellation()
        return HomeData(courses: courses, maps: maps)
    }

    func lessons(_ course: Course) -> [Lesson]? {
        maps[course.id]?.visibleUnits.flatMap(\.lessons)
    }

    /// 只有確定沒有任何可以上的課才算規劃中
    func isPlanned(_ course: Course) -> Bool {
        lessons(course)?.contains(where: \.isPlayable) == false
    }

    /// 清單裡第一堂免登入、可以上的課
    var firstFreeLesson: (course: Course, lesson: Lesson)? {
        for course in courses {
            if let lesson = lessons(course)?.first(where: { $0.isPlayable && !$0.requiresLogin }) {
                return (course, lesson)
            }
        }
        return nil
    }
}

private struct CourseGrid: View {
    let data: HomeData

    private enum Filter: String, CaseIterable {
        case all = "全部"
        case ready = "可以上課"
        case planned = "規劃中"
    }

    @State private var filter = Filter.all
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.horizontalSizeClass) private var widthClass

    private var singleColumn: Bool { typeSize >= .xxLarge }

    private var columns: [GridItem] {
        let item = GridItem(.flexible(), spacing: 14, alignment: .top)
        if singleColumn { return [item] }
        return Array(repeating: item, count: widthClass == .regular ? 3 : 2)
    }

    private var shown: [Course] {
        data.courses.filter { course in
            switch filter {
            case .all: true
            case .ready: !data.isPlanned(course)
            case .planned: data.isPlanned(course)
            }
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let start = data.firstFreeLesson {
                    NavigationLink {
                        LessonView(courseID: start.course.id, lesson: start.lesson)
                    } label: {
                        StartCard(course: start.course, lesson: start.lesson)
                    }
                    .buttonStyle(.plain)
                }

                // 兩邊都有課程時篩選才有意義
                if data.courses.contains(where: data.isPlanned) {
                    filterBar
                }

                LazyVGrid(columns: columns, spacing: 14) {
                    ForEach(shown) { course in
                        NavigationLink(value: course) {
                            CourseCard(
                                course: course,
                                lessons: data.lessons(course),
                                planned: data.isPlanned(course),
                                singleColumn: singleColumn
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)
            .padding(.bottom, 32)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Theme.background)
    }

    private var filterBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(Filter.allCases, id: \.self) { option in
                    let selected = option == filter
                    Button {
                        filter = option
                    } label: {
                        Text(option.rawValue)
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(selected ? .white : Theme.muted)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 8)
                            .background(selected ? Theme.accentSolid : Theme.surface, in: Capsule())
                            .overlay(Capsule().strokeBorder(selected ? .clear : Theme.border))
                    }
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }
    }
}

private struct StartCard: View {
    let course: Course
    let lesson: Lesson

    var body: some View {
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                Text("從這裡開始")
                    .font(.title3.weight(.heavy))
                Text(lesson.title)
                    .font(.subheadline)
                    .multilineTextAlignment(.leading)
                Text([course.title, lesson.minutes.map { "\($0) 分鐘" }, "免登入"].compactMap { $0 }.joined(separator: "・"))
                    .font(.caption)
                    .opacity(0.85)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "play.fill")
                .font(.title2)
                .foregroundStyle(Theme.accentSolid)
                .frame(width: 52, height: 52)
                .background(.white, in: Circle())
                .accessibilityHidden(true)
        }
        .foregroundStyle(.white)
        .padding(18)
        .background(Theme.accentSolid, in: RoundedRectangle(cornerRadius: 20))
        .shadow(color: .black.opacity(0.08), radius: 8, y: 4)
        .accessibilityElement(children: .combine)
    }
}

private struct CourseCard: View {
    let course: Course
    let lessons: [Lesson]?
    let planned: Bool
    let singleColumn: Bool

    private var subtitle: String {
        if planned { return "內容規劃中" }
        guard let lessons else { return course.summary ?? "" }
        let playable = lessons.filter(\.isPlayable).count
        return playable == lessons.count ? "\(playable) 堂課" : "\(playable) 堂可上・共 \(lessons.count) 堂"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            CourseCover(courseID: course.id)
                .aspectRatio(singleColumn ? 2 : 4.0 / 3.0, contentMode: .fit)
                .saturation(planned ? 0.15 : 1)
                .overlay(alignment: .topTrailing) {
                    if planned {
                        Text("規劃中")
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(Theme.muted)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(Theme.surface, in: Capsule())
                            .padding(8)
                            // 副標已經寫了,朗讀不用重複
                            .accessibilityHidden(true)
                    }
                }
                // 小圖示一半壓在封面、一半壓在白色區
                .overlay(alignment: .bottomLeading) {
                    Image(systemName: CourseCover.symbol(for: course.id))
                        .font(.system(size: 17, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 38, height: 38)
                        .background(planned ? Theme.muted : Theme.accentSolid, in: RoundedRectangle(cornerRadius: 10))
                        .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(.white, lineWidth: 2.5))
                        .offset(x: 12, y: 19)
                        .accessibilityHidden(true)
                }
                .zIndex(1)

            VStack(alignment: .leading, spacing: 4) {
                Text(course.title)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Theme.text)
                    .multilineTextAlignment(.leading)
                    // 兩欄時固定兩行高,同一排的卡片才會一樣高
                    .lineLimit(singleColumn ? 8 : 2, reservesSpace: !singleColumn)
                Text(subtitle)
                    .font(.caption)
                    .foregroundStyle(Theme.muted)
                    .lineLimit(singleColumn ? 3 : 1)
                    .minimumScaleFactor(0.85)
            }
            .padding(.horizontal, 12)
            .padding(.top, 26)
            .padding(.bottom, 14)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Theme.surface)
        .clipShape(RoundedRectangle(cornerRadius: 20))
        .shadow(color: .black.opacity(0.07), radius: 9, y: 4)
        .accessibilityElement(children: .combine)
    }
}
