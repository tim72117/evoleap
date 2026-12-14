import Foundation

/// GET /api/courses
struct CourseList: Decodable {
    let courses: [Course]
}

struct Course: Decodable, Identifiable, Hashable {
    let id: String
    let title: String
    let summary: String?
}

/// GET /api/courses/{id}/map
struct CourseMap: Decodable {
    let id: String
    let title: String
    let units: [CourseUnit]

    var visibleUnits: [CourseUnit] { units.filter { $0.hidden != true } }
}

struct CourseUnit: Decodable, Identifiable {
    let id: String
    let title: String
    let subtitle: String?
    /// 先不公開的單元:和網站一樣不列出
    let hidden: Bool?
    let lessons: [Lesson]
}

struct Lesson: Decodable, Identifiable, Hashable {
    let id: String
    let title: String
    let summary: String?
    let access: String
    let status: String
    let script: String?
    let minutes: Int?

    /// 和網站的 LessonGate 同一個規則:open(或管理員才拿得到的 draft)而且有腳本
    var isPlayable: Bool {
        (status == "open" || status == "draft") && !(script ?? "").isEmpty
    }

    var requiresLogin: Bool { access != "free" }

    /// 和網站的 lessonLabelOf 同一個規則:軟體課的起步階段 0.N 顯示為 N
    func number(courseID: String) -> String {
        if courseID == "software", id.hasPrefix("0.") {
            return String(id.dropFirst(2))
        }
        return id
    }

    /// 和 web/src/content/catalog.ts 的 lessonUrl 同一個規則
    func webPath(courseID: String) -> String {
        return "courses/\(courseID)/\(number(courseID: courseID).replacingOccurrences(of: ".", with: "-"))"
    }
}
