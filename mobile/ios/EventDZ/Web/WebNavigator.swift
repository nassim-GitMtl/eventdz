import Foundation
import WebKit

final class WebNavigator: ObservableObject {
    @Published var canGoBack = false
    @Published var canGoForward = false
    @Published var isLoading = false
    @Published var estimatedProgress = 0.0
    @Published var errorMessage: String?
    @Published var currentHost: String?

    weak var webView: WKWebView?

    func attach(_ webView: WKWebView) {
        self.webView = webView
        refreshState()
    }

    func load(_ url: URL) {
        setErrorMessage(nil)
        webView?.load(URLRequest(url: url))
    }

    func reloadOrLoad(_ fallbackURL: URL) {
        setErrorMessage(nil)
        if webView?.url == nil {
            load(fallbackURL)
        } else {
            webView?.reload()
        }
    }

    func goBack() {
        guard webView?.canGoBack == true else { return }
        webView?.goBack()
    }

    func goForward() {
        guard webView?.canGoForward == true else { return }
        webView?.goForward()
    }

    func refreshState() {
        publish {
            self.refreshStateNow()
        }
    }

    func setEstimatedProgress(_ progress: Double) {
        publish {
            if self.estimatedProgress != progress {
                self.estimatedProgress = progress
            }
        }
    }

    func setErrorMessage(_ message: String?) {
        publish {
            if self.errorMessage != message {
                self.errorMessage = message
            }
        }
    }

    private func refreshStateNow() {
        let nextCanGoBack = webView?.canGoBack ?? false
        let nextCanGoForward = webView?.canGoForward ?? false
        let nextIsLoading = webView?.isLoading ?? false
        let nextEstimatedProgress = webView?.estimatedProgress ?? 0
        let nextCurrentHost = webView?.url?.host()

        if canGoBack != nextCanGoBack {
            canGoBack = nextCanGoBack
        }
        if canGoForward != nextCanGoForward {
            canGoForward = nextCanGoForward
        }
        if isLoading != nextIsLoading {
            isLoading = nextIsLoading
        }
        if estimatedProgress != nextEstimatedProgress {
            estimatedProgress = nextEstimatedProgress
        }
        if currentHost != nextCurrentHost {
            currentHost = nextCurrentHost
        }
    }

    private func publish(_ update: @escaping () -> Void) {
        DispatchQueue.main.async(execute: update)
    }
}
