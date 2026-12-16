import UIKit
import Capacitor
import WebKit

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// Its presence is the shell's capability signal: an OTA bundle cannot create it.
@objc(SuanleNativeCameraPlugin)
final class SuanleNativeCameraPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SuanleNativeCameraPlugin"
    let jsName = "SuanleNativeCamera"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "capabilities", returnType: CAPPluginReturnPromise)].compactMap { $0 }

    @objc func capabilities(_ call: CAPPluginCall) {
        call.resolve(["liveVideo": true, "audio": false])
    }
}

final class SuanleBridgeViewController: CAPBridgeViewController {
    // WKWebView holds the UI delegate weakly. Keep it for this controller's lifetime.
    private var captureDelegate: WKUIDelegate?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard #available(iOS 15.0, *),
              let bridge, let webView,
              let description = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String,
              !description.isEmpty else { return }

        let camera = SuanleCameraUIDelegate(downstream: webView.uiDelegate)
        captureDelegate = camera
        webView.uiDelegate = camera
        bridge.registerPluginInstance(SuanleNativeCameraPlugin())
        NotificationCenter.default.addObserver(
            self, selector: #selector(stopCameraOnBackground),
            name: UIApplication.didEnterBackgroundNotification, object: nil
        )
    }

    @objc private func stopCameraOnBackground() {
        guard #available(iOS 15.0, *), let webView else { return }
        webView.setCameraCaptureState(.none, completionHandler: nil)
        webView.evaluateJavaScript(
            "window.dispatchEvent(new Event('zqk-native-camera-background'));",
            completionHandler: nil
        )
    }
}

@available(iOS 15.0, *)
private final class SuanleCameraUIDelegate: NSObject, WKUIDelegate {
    private weak var downstream: WKUIDelegate?

    init(downstream: WKUIDelegate?) {
        self.downstream = downstream
        super.init()
    }

    // Keep Capacitor's dialog and navigation-window behaviour for all other selectors.
    override func responds(to aSelector: Selector!) -> Bool {
        return super.responds(to: aSelector) || (downstream?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if let downstream, downstream.responds(to: aSelector) { return downstream }
        return super.forwardingTarget(for: aSelector)
    }

    func webView(
        _ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        guard type == .camera, frame.isMainFrame,
              origin.`protocol` == "capacitor", origin.host == "localhost",
              let url = webView.url, url.scheme == "capacitor",
              url.host == "localhost", url.port == nil,
              UIApplication.shared.applicationState != .background else {
            decisionHandler(.deny)
            return
        }
        decisionHandler(.prompt)
    }
}
