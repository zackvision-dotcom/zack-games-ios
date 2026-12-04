import SwiftUI
import WebKit
import AVFoundation

/// One full-screen web view that runs the game bundled in Web/index.html (offline, no server).
@main
struct GameApp: App {
    var body: some Scene {
        WindowGroup {
            GameWebView()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)   // no home indicator over the game
                .defersSystemGestures(on: .all)      // a swipe from an edge goes to the game first
        }
    }
}

struct GameWebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        // Expert 04/12: game sound plays as soon as the page asks (Web Audio unlocked by zvkit on the 1st touch),
        // mixes with the player's music and follows the silent switch (.ambient).
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()          // keeps the save (localStorage) between launches
        config.userContentController.addScriptMessageHandler(context.coordinator.store, contentWorld: .page, name: "store")
        config.userContentController.add(context.coordinator.haptics, name: "haptic")   // navigator.vibrate → Taptic Engine
        config.userContentController.addUserScript(NativeHaptics.script)
        config.userContentController.addScriptMessageHandler(context.coordinator.kit, contentWorld: .page, name: "kit")   // window.ZV (NativeKit.swift)
        config.userContentController.addUserScript(context.coordinator.kit.script)
        #if ADS
        config.userContentController.addScriptMessageHandler(context.coordinator.ads, contentWorld: .page, name: "ads")   // AdMob (ios/Ads/NativeAds.swift)
        #endif

        let view = WKWebView(frame: .zero, configuration: config)
        context.coordinator.store.webView = view       // in-app purchases (NativeStore.swift)
        context.coordinator.kit.webView = view         // rating, share, other games, house ad, analytics
        #if ADS
        context.coordinator.ads.webView = view
        #endif
        view.uiDelegate = context.coordinator          // shows the game's alert() / confirm() as native dialogs
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.backgroundColor = .black
        view.scrollView.isScrollEnabled = false
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.allowsLinkPreview = false
        if #available(iOS 16.4, *) { view.isInspectable = false }

        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") {
            view.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    /// Without a UI delegate, WKWebView silently drops alert() and makes confirm() return false
    /// (so "Recommencer" or "compte niveau max" did nothing when a save existed).
    final class Coordinator: NSObject, WKUIDelegate {
        let store = NativeStore()
        let haptics = NativeHaptics()
        let kit = NativeKit()
        #if ADS
        let ads = NativeAds()                          // only the targets with ads (project.yml: -DADS)
        #endif

        private func present(_ alert: UIAlertController, from webView: WKWebView) {
            var top = webView.window?.rootViewController
            while let next = top?.presentedViewController { top = next }
            top?.present(alert, animated: true)
        }

        /// Links with target="_blank" (privacy policy, Google's ad policy, mailto:) open in Safari / Mail,
        /// never inside the game's web view.
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url, ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "") {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            present(a, from: webView)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            present(a, from: webView)
        }
    }
}
