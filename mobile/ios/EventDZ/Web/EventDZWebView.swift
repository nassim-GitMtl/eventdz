import SwiftUI
import UIKit
import WebKit

struct EventDZWebView: UIViewRepresentable {
    let startURL: URL
    @ObservedObject var navigator: WebNavigator

    func makeCoordinator() -> Coordinator {
        Coordinator(navigator: navigator)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.applicationNameForUserAgent = "EventDZMobile/1.0"
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = true
        configuration.userContentController.add(WeakScriptMessageHandler(PushBridge.shared), name: PushBridge.handlerName)

        if #available(iOS 14.0, *) {
            configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        }

        if #available(iOS 10.0, *) {
            configuration.mediaTypesRequiringUserActionForPlayback = []
        }

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .white
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // An app, not a browser: no link previews on long press, no zooming.
        webView.allowsLinkPreview = false
        webView.scrollView.bouncesZoom = false

        let refresh = UIRefreshControl()
        refresh.tintColor = UIColor(red: 0.871, green: 0.196, blue: 0.106, alpha: 1)
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        navigator.attach(webView)
        PushBridge.shared.webView = webView
        context.coordinator.startObserving(webView)
        webView.load(URLRequest(url: startURL))

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        private let navigator: WebNavigator
        private var progressObservation: NSKeyValueObservation?

        init(navigator: WebNavigator) {
            self.navigator = navigator
        }

        deinit {
            progressObservation?.invalidate()
        }

        func startObserving(_ webView: WKWebView) {
            progressObservation = webView.observe(\.estimatedProgress, options: [.new]) { [weak self] webView, _ in
                self?.navigator.setEstimatedProgress(webView.estimatedProgress)
            }
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            navigator.setErrorMessage(nil)
            navigator.refreshState()
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.scrollView.refreshControl?.endRefreshing()
            navigator.setErrorMessage(nil)
            navigator.refreshState()
        }

        @objc func pullToRefresh(_ control: UIRefreshControl) {
            guard let webView = navigator.webView else { control.endRefreshing(); return }
            webView.reload()
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            show(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            show(error)
        }

        /// Keep external navigation out of the main Event DZ web view.
        static let externalHosts: Set<String> = [
            "wa.me", "api.whatsapp.com", "chat.whatsapp.com",
            "instagram.com", "www.instagram.com",
            "facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com",
        ]

        static func opensOutside(_ url: URL) -> Bool {
            let scheme = url.scheme?.lowercased() ?? ""
            guard scheme == "http" || scheme == "https", let host = url.host?.lowercased() else { return false }
            if externalHosts.contains(host) { return true }
            if host.range(of: #"(^|\.)(goo\.gl|waze\.com|openstreetmap\.org|maps\.apple\.com)$"#, options: .regularExpression) != nil { return true }
            let google = host.range(of: #"(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$"#, options: .regularExpression) != nil
            return google && (host.hasPrefix("maps.") || url.path == "/maps" || url.path.hasPrefix("/maps/"))
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }

            if navigationAction.targetFrame?.isMainFrame != false && Self.opensOutside(url) {
                UIApplication.shared.open(url, options: [:])
                decisionHandler(.cancel)
                return
            }

            if navigationAction.targetFrame == nil {
                webView.load(URLRequest(url: url))
                decisionHandler(.cancel)
                return
            }

            let scheme = url.scheme?.lowercased() ?? ""
            if ["http", "https", "about"].contains(scheme) {
                decisionHandler(.allow)
                return
            }

            UIApplication.shared.open(url, options: [:])
            decisionHandler(.cancel)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
                if Self.opensOutside(url) {
                    UIApplication.shared.open(url, options: [:])
                } else {
                    webView.load(URLRequest(url: url))
                }
            }
            return nil
        }

        // The ticket scanner opens the camera. iOS already asked once for the app
        // (NSCameraUsageDescription), so EventDZ's own pages don't ask again on each visit.
        func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
            let ownSite = origin.protocol == "https" && origin.host == AppConfig.webURL.host && type == .camera
            decisionHandler(ownSite ? .grant : .prompt)
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let alert = UIAlertController(title: webView.title ?? "Event DZ", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            present(alert, fallback: completionHandler)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let alert = UIAlertController(title: webView.title ?? "Event DZ", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            present(alert) {
                completionHandler(false)
            }
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let alert = UIAlertController(title: webView.title ?? "Event DZ", message: prompt, preferredStyle: .alert)
            alert.addTextField { textField in
                textField.text = defaultText
            }
            alert.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in completionHandler(nil) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in
                completionHandler(alert.textFields?.first?.text)
            })
            present(alert) {
                completionHandler(nil)
            }
        }

        private func show(_ error: Error) {
            navigator.webView?.scrollView.refreshControl?.endRefreshing()
            let nsError = error as NSError
            guard nsError.code != NSURLErrorCancelled else { return }
            if nsError.domain == NSURLErrorDomain,
               [NSURLErrorNotConnectedToInternet, NSURLErrorNetworkConnectionLost, NSURLErrorTimedOut,
                NSURLErrorCannotFindHost, NSURLErrorCannotConnectToHost, NSURLErrorDNSLookupFailed].contains(nsError.code),
               let file = Bundle.main.url(forResource: "index", withExtension: "html"),
               let html = try? String(contentsOf: file, encoding: .utf8) {
                let url = AppConfig.webURL.appendingPathComponent("trip-kit/index.html")
                navigator.webView?.loadSimulatedRequest(URLRequest(url: url), responseHTML: html)
                return
            }
            navigator.setErrorMessage(error.localizedDescription)
            navigator.refreshState()
        }

        private func present(_ alert: UIAlertController, fallback: @escaping () -> Void) {
            guard let presenter = UIApplication.shared.eventdzTopViewController() else {
                fallback()
                return
            }
            presenter.present(alert, animated: true)
        }
    }
}

private extension UIApplication {
    func eventdzTopViewController() -> UIViewController? {
        let scene = connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
        let root = scene?.windows.first { $0.isKeyWindow }?.rootViewController
        return root?.eventdzTopPresentedViewController()
    }
}

private extension UIViewController {
    func eventdzTopPresentedViewController() -> UIViewController {
        if let navigationController = self as? UINavigationController {
            return navigationController.visibleViewController?.eventdzTopPresentedViewController() ?? navigationController
        }
        if let tabController = self as? UITabBarController {
            return tabController.selectedViewController?.eventdzTopPresentedViewController() ?? tabController
        }
        if let presentedViewController {
            return presentedViewController.eventdzTopPresentedViewController()
        }
        return self
    }
}
