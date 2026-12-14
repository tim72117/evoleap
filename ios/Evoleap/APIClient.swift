import Foundation

enum APIClient {
    static func courses() async throws -> [Course] {
        let list: CourseList = try await get("api/courses")
        return list.courses
    }

    static func courseMap(id: String) async throws -> CourseMap {
        try await get("api/courses/\(id)/map")
    }

    private static func get<T: Decodable>(_ path: String) async throws -> T {
        let (data, response) = try await URLSession.shared.data(from: ServerConfig.url(path))
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
            throw URLError(.badServerResponse)
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
