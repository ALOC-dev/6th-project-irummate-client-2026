import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // 키보드가 열리면 웹뷰가 키보드 높이만큼 줄어든다(capacitor.config.ts의 Keyboard.resize: native).
        // 그 아래 창 바탕이 기본값 검정이라 iOS 키보드의 둥근 모서리 바깥이 검게 보인다.
        // 앱 바탕 끝 색(tokens.css --app-background의 #f3f5fa)으로 칠해 둔다.
        window?.backgroundColor = .appBackground
        window?.rootViewController = AppBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

private extension UIColor {
    static let appBackground = UIColor(red: 0xF3 / 255.0, green: 0xF5 / 255.0, blue: 0xFA / 255.0, alpha: 1)
}

/// 키보드 플러그인(Keyboard.resize: native)은 키보드가 다 올라온 뒤 0.2초를 더 기다렸다가 웹뷰를 줄인다(약 0.45초).
/// 그래서 키보드가 먼저 뜨고 하단 입력칸이 한참 뒤에 툭 붙는다.
/// 키보드가 뜨기 시작할 때 플러그인과 같은 크기로 웹뷰를 미리 줄이고, 키보드와 같은 길이·곡선으로 움직인다.
/// 플러그인이 나중에 같은 크기로 다시 맞추므로 최종 크기와 화면 규칙(ADR 0007)은 그대로다.
final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(WebAuthPlugin())
        bridge?.registerPluginInstance(AppSettingsPlugin())
        useNativeScrolling()
    }

    /// Capacitor는 웹뷰의 튕김을 꺼서 스크롤이 끝에서 뚝 멈춘다. iOS 기본처럼 끝에서 늘어났다 돌아오고 천천히 멈추게 한다(ADR 0032).
    /// 늘어날 때 드러나는 바탕은 앱 바탕색으로 칠한다.
    private func useNativeScrolling() {
        guard let webView = webView else { return }
        webView.scrollView.bounces = true
        webView.scrollView.decelerationRate = .normal
        webView.backgroundColor = .appBackground
        webView.scrollView.backgroundColor = .appBackground
        webView.underPageBackgroundColor = .appBackground
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(keyboardWillShow(_:)),
            name: UIResponder.keyboardWillShowNotification,
            object: nil
        )
    }

    @objc private func keyboardWillShow(_ notification: Notification) {
        // iPad는 플러그인이 스테이지 매니저·예측 입력 막대를 따로 계산하므로 그대로 맡긴다.
        guard UIDevice.current.userInterfaceIdiom == .phone,
              let webView = webView,
              let window = view.window,
              let info = notification.userInfo,
              let keyboard = (info[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue
        else { return }

        // 플러그인 _updateFrame과 같은 계산: 창 높이 - 웹뷰 위치 - 키보드 높이
        let origin = webView.frame.origin
        let bounds = window.bounds
        let target = CGRect(
            x: origin.x,
            y: origin.y,
            width: bounds.width - origin.x,
            height: bounds.height - origin.y - keyboard.height
        )
        guard webView.frame != target else { return }

        let duration = (info[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
        let curve = (info[UIResponder.keyboardAnimationCurveUserInfoKey] as? UInt) ?? 7
        UIView.animate(
            withDuration: duration,
            delay: 0,
            options: [UIView.AnimationOptions(rawValue: curve << 16), .beginFromCurrentState],
            animations: { webView.frame = target }
        )
    }
}
