import Foundation

enum AppConfig {
    private static let productionWebURL = URL(string: "https://eventdz.amplify.app")!
    private static let developmentWebURL = URL(string: "http://localhost:3000")!

    static var webURL: URL {
        #if DEBUG
        if
            let rawValue = ProcessInfo.processInfo.environment["EVENTDZ_WEB_URL"],
            let url = validWebURL(from: rawValue)
        {
            return url
        }

        return developmentWebURL
        #else
        guard
            let rawValue = Bundle.main.object(forInfoDictionaryKey: "EventDZWebURL") as? String,
            let url = validWebURL(from: rawValue)
        else {
            return productionWebURL
        }

        return url
        #endif
    }

    static func webURL(for incomingURL: URL) -> URL? {
        guard incomingURL.scheme?.lowercased() == "eventdz" else {
            return incomingURL
        }

        var components = URLComponents(url: webURL, resolvingAgainstBaseURL: false)
        let hostPath = incomingURL.host.map { "/\($0)" } ?? ""
        components?.path = hostPath + incomingURL.path
        components?.query = incomingURL.query
        components?.fragment = incomingURL.fragment
        return components?.url
    }

    private static func validWebURL(from rawValue: String) -> URL? {
        guard
            let url = URL(string: rawValue),
            let scheme = url.scheme?.lowercased(),
            ["http", "https"].contains(scheme)
        else {
            return nil
        }

        return url
    }
}
