import Capacitor
import UIKit

/// 기기 설정에서 이 앱의 알림 화면을 연다(이슈 #161). 열었는지를 opened로 돌려준다.
@objc(AppSettingsPlugin)
public class AppSettingsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppSettingsPlugin"
    public let jsName = "AppSettings"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "openNotifications", returnType: CAPPluginReturnPromise)
    ]

    @objc func openNotifications(_ call: CAPPluginCall) {
        // 알림 화면 주소는 iOS 16부터 있다. 그 전에는 이 앱의 설정 화면을 연다.
        let address: String
        if #available(iOS 16.0, *) {
            address = UIApplication.openNotificationSettingsURLString
        } else {
            address = UIApplication.openSettingsURLString
        }
        guard let url = URL(string: address) else {
            call.resolve(["opened": false])
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.open(url) { opened in
                call.resolve(["opened": opened])
            }
        }
    }
}
