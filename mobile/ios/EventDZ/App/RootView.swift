import SwiftUI

struct RootView: View {
    @StateObject private var navigator = WebNavigator()
    @ObservedObject private var push = PushBridge.shared

    private let homeURL = AppConfig.webURL
    // Event DZ red as the website uses it for fills (#de321b).
    static let brand = Color(red: 0.871, green: 0.196, blue: 0.106)
    // Black, the website's theme color: fills the status bar area.
    static let forest = Color.black

    var body: some View {
        // Full-screen app: the website already provides the header and the
        // bottom tab bar, so the shell adds no browser-style chrome. Back and
        // forward use the edge-swipe gesture; pull down to refresh.
        ZStack(alignment: .top) {
            EventDZWebView(startURL: homeURL, navigator: navigator)

            if navigator.isLoading && navigator.estimatedProgress < 1 {
                ProgressView(value: navigator.estimatedProgress)
                    .progressViewStyle(.linear)
                    .tint(Self.brand)
                    .frame(height: 2)
                    .transition(.opacity)
            }

            if let errorMessage = navigator.errorMessage {
                WebErrorOverlay(message: errorMessage) {
                    navigator.reloadOrLoad(homeURL)
                }
                .padding(.horizontal, 16)
                .padding(.top, 16)
            }
        }
        .background {
            // A black band behind the status bar (light text, see Info.plist), white below.
            GeometryReader { proxy in
                VStack(spacing: 0) {
                    Self.forest.frame(height: proxy.safeAreaInsets.top)
                    Color.white
                }
                .ignoresSafeArea()
            }
        }
        .animation(.easeOut(duration: 0.2), value: navigator.isLoading)
        .onReceive(push.$pendingURL) { url in
            // A tapped notification opens its page.
            guard let url else { return }
            navigator.load(url)
            push.pendingURL = nil
        }
        .onOpenURL { incomingURL in
            guard let url = AppConfig.webURL(for: incomingURL) else { return }
            navigator.load(url)
        }
    }
}

private struct WebErrorOverlay: View {
    let message: String
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Connexion impossible")
                .font(.headline)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(.secondary)
            Button("Réessayer", action: retry)
                .font(.subheadline.weight(.semibold))
                .buttonStyle(.borderedProminent)
                .tint(RootView.brand)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: .black.opacity(0.12), radius: 22, x: 0, y: 12)
    }
}
