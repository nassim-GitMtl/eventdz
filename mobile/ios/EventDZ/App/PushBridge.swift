import Foundation
import UIKit
import UserNotifications
import WebKit

/// Push notifications for the app shell.
///
/// The website asks for the permission and the device token through the
/// `eventdzPush` message handler (see `src/lib/native-push.ts`) and stores the
/// token with the signed-in account. Tapping a notification opens its page.
final class PushBridge: NSObject, ObservableObject, WKScriptMessageHandler {
    static let shared = PushBridge()
    static let handlerName = "eventdzPush"

    /// A page to open after a notification tap, consumed by `RootView`.
    @Published var pendingURL: URL?

    weak var webView: WKWebView?
    private var deviceToken: String?
    private var waitingForToken = false

    private var environment: String {
        #if DEBUG
        return "sandbox"
        #else
        return "production"
        #endif
    }

    // MARK: Messages from the page

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // Only our own site may ask for the token.
        guard
            message.frameInfo.isMainFrame,
            message.frameInfo.securityOrigin.host == AppConfig.webURL.host,
            let body = message.body as? [String: Any],
            let action = body["action"] as? String
        else { return }

        switch action {
        case "enable": enable()
        case "status": reportStatus()
        default: break
        }
    }

    private func enable() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else { self.reply(status: "denied"); return }
            self.registerForToken()
        }
    }

    private func reportStatus() {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                if self.deviceToken != nil { self.reply(status: "granted") } else { self.registerForToken() }
            case .denied: self.reply(status: "denied")
            default: self.reply(status: "notDetermined")
            }
        }
    }

    private func registerForToken() {
        DispatchQueue.main.async {
            if self.deviceToken != nil { self.reply(status: "granted"); return }
            self.waitingForToken = true
            UIApplication.shared.registerForRemoteNotifications()
        }
    }

    // MARK: From the app delegate

    func didRegister(deviceToken data: Data) {
        deviceToken = data.map { String(format: "%02x", $0) }.joined()
        if waitingForToken { waitingForToken = false; reply(status: "granted") }
    }

    func didFailToRegister() {
        // Simulators without push support and devices without a signing team end up here.
        if waitingForToken { waitingForToken = false; reply(status: "unavailable") }
    }

    func open(userInfo: [AnyHashable: Any]) {
        guard
            let path = userInfo["url"] as? String,
            path.hasPrefix("/"),
            let url = URL(string: path, relativeTo: AppConfig.webURL)?.absoluteURL
        else { return }
        DispatchQueue.main.async { self.pendingURL = url }
    }

    // MARK: Answer to the page

    private func reply(status: String) {
        var detail: [String: String] = ["status": status, "environment": environment]
        if status == "granted", let deviceToken { detail["token"] = deviceToken }
        guard
            let json = try? JSONSerialization.data(withJSONObject: detail),
            let text = String(data: json, encoding: .utf8)
        else { return }
        DispatchQueue.main.async {
            self.webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('eventdz-native-push', { detail: \(text) }))")
        }
    }
}

/// Avoids the retain cycle between WKUserContentController and its handler.
final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        PushBridge.shared.didRegister(deviceToken: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        PushBridge.shared.didFailToRegister()
    }

    // Show alerts while the app is open too; the page's own badge updates separately.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        PushBridge.shared.open(userInfo: response.notification.request.content.userInfo)
        completionHandler()
    }
}
