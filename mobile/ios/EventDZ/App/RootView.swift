import SwiftUI

struct RootView: View {
    @StateObject private var navigator = WebNavigator()

    private let homeURL = AppConfig.webURL

    var body: some View {
        ZStack(alignment: .top) {
            EventDZWebView(startURL: homeURL, navigator: navigator)
                .ignoresSafeArea(.container, edges: .bottom)

            if navigator.isLoading {
                ProgressView(value: navigator.estimatedProgress)
                    .progressViewStyle(.linear)
                    .tint(Color(red: 0.85, green: 0.43, blue: 0.22))
            }

            if let errorMessage = navigator.errorMessage {
                WebErrorOverlay(message: errorMessage) {
                    navigator.reloadOrLoad(homeURL)
                }
                .padding(.horizontal, 18)
                .padding(.top, 18)
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            MobileToolbar(navigator: navigator, homeURL: homeURL)
        }
        .onOpenURL { incomingURL in
            guard let url = AppConfig.webURL(for: incomingURL) else { return }
            navigator.load(url)
        }
    }
}

private struct MobileToolbar: View {
    @ObservedObject var navigator: WebNavigator
    let homeURL: URL

    var body: some View {
        HStack(spacing: 10) {
            Button("Back") { navigator.goBack() }
                .disabled(!navigator.canGoBack)

            Button("Next") { navigator.goForward() }
                .disabled(!navigator.canGoForward)

            Spacer()

            VStack(spacing: 1) {
                Text("EventDZ")
                    .font(.headline)
                    .foregroundStyle(Color(red: 0.13, green: 0.16, blue: 0.18))
                Text(navigator.currentHost ?? homeURL.host() ?? "event-dz.com")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            .accessibilityElement(children: .combine)

            Spacer()

            Button("Home") { navigator.load(homeURL) }
            Button("Reload") { navigator.reloadOrLoad(homeURL) }
        }
        .font(.subheadline.weight(.semibold))
        .buttonStyle(.borderless)
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(.regularMaterial)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(Color.black.opacity(0.08))
                .frame(height: 1)
        }
    }
}

private struct WebErrorOverlay: View {
    let message: String
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("EventDZ could not load")
                .font(.headline)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(.secondary)
            Button("Try again", action: retry)
                .font(.subheadline.weight(.bold))
                .buttonStyle(.borderedProminent)
                .tint(Color(red: 0.85, green: 0.43, blue: 0.22))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: .black.opacity(0.12), radius: 22, x: 0, y: 12)
    }
}
