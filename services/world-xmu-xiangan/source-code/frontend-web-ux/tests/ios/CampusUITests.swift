import XCTest
import UIKit

final class CampusUITests: XCTestCase {
    @MainActor func testCampusWalkAndResume() throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let web = safari.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 35))
        if safari.buttons["Close"].exists &&
            safari.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].exists {
            safari.buttons["Close"].firstMatch.tap()
        }
        func shot(_ name: String) {
            let capture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            capture.name = name
            capture.lifetime = .keepAlways
            add(capture)
        }
        func button(_ name: String) -> XCUIElement {
            // WebKit reports aria-pressed controls as switches on iOS.
            let target = web.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@", name)).firstMatch
            let wait = XCTNSPredicateExpectation(
                predicate: NSPredicate(format: "exists == true AND enabled == true AND hittable == true"),
                object: target)
            XCTAssertEqual(XCTWaiter.wait(for: [wait], timeout: 40), .completed, name)
            return target
        }
        func rotate(_ orientation: UIDeviceOrientation) {
            XCUIDevice.shared.orientation = orientation
            let ready = XCTNSPredicateExpectation(predicate: NSPredicate { item, _ in
                guard let page = item as? XCUIElement, page.exists else { return false }
                let frame = page.frame
                return !frame.isEmpty && (orientation.isLandscape ? frame.width > frame.height : frame.height > frame.width)
            }, object: web)
            XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 15), .completed)
        }
        _ = button("建筑白模")
        shot("00 Xiangan whitebox")
        button("全景沙盘").tap()
        let start = button("从南门出发")
        XCTAssertFalse(web.buttons["继续上次"].exists)
        shot("01 Xiangan overview")
        start.tap()
        let forward = button("前进")
        forward.press(forDuration: 1.1)
        shot("02 South gate")
        button("第一视角 V").tap()
        _ = button("第三视角 V")
        shot("02b First person")
        button("第三视角 V").tap()
        button("骑行 B").tap()
        _ = button("下车 B")
        button("驾驶 E").tap()
        _ = button("下车 E")
        button("飞行 F").tap()
        _ = button("降落 F")
        rotate(.landscapeLeft)
        button("左转").press(forDuration: 0.5)
        shot("03 Flying in landscape")
        button("沙盘 Esc").tap()
        _ = button("继续上次")
        shot("04 Landscape overview")
        rotate(.portrait)
        let reload = safari.buttons["ReloadButton"].firstMatch
        XCTAssertTrue(reload.waitForExistence(timeout: 12))
        reload.tap()
        button("继续上次").tap()
        _ = button("降落 F")
        shot("05 Resumed flight")
        button("沙盘 Esc").tap()
        _ = button("从南门出发")
    }
}
