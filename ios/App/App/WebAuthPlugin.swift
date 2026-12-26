import AuthenticationServices
import Capacitor
import UIKit

/// 카카오 로그인 인증 주소를 ASWebAuthenticationSession으로 열고 https 콜백 주소를 받는다(ADR 0017).
/// 콜백 주소에는 인가 코드와 state가 있으므로 로그에 남기지 않는다.
@objc(WebAuthPlugin)
public class WebAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "WebAuthPlugin"
    public let jsName = "WebAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise)
    ]

    private var session: ASWebAuthenticationSession?

    @objc func start(_ call: CAPPluginCall) {
        guard #available(iOS 17.4, *) else {
            call.reject("iOS 17.4 이상에서만 지원합니다.", "UNSUPPORTED")
            return
        }
        guard let urlString = call.getString("url"),
              let url = URL(string: urlString),
              url.scheme == "https",
              let host = call.getString("callbackHost"), !host.isEmpty,
              let path = call.getString("callbackPath"), !path.isEmpty
        else {
            call.reject("인증 요청 값이 올바르지 않습니다.", "FAILED")
            return
        }

        DispatchQueue.main.async { [weak self] in
            guard let self else {
                call.reject("인증을 시작하지 못했습니다.", "FAILED")
                return
            }
            guard self.session == nil else {
                call.reject("이미 인증이 진행 중입니다.", "FAILED")
                return
            }
            let session = ASWebAuthenticationSession(url: url, callback: .https(host: host, path: path)) { [weak self] callbackURL, error in
                DispatchQueue.main.async {
                    self?.session = nil
                    if let callbackURL {
                        call.resolve(["url": callbackURL.absoluteString])
                    } else if let authError = error as? ASWebAuthenticationSessionError, authError.code == .canceledLogin {
                        call.reject("사용자가 인증을 취소했습니다.", "CANCELLED")
                    } else {
                        call.reject("인증을 마치지 못했습니다.", "FAILED")
                    }
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("인증을 시작하지 못했습니다.", "FAILED")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}
