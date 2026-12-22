import XCTest

/// Exercise Mobile Safari's actual controls and WebKit accessibility tree.
final class ChangshaUITests: XCTestCase {
    @MainActor func testSafari() throws {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        let url = URL(string: "http://127.0.0.1:5336/?place=jiangge&prefetch=0")!
        app.open(url)
        let web = app.webViews.firstMatch
        let stick = web.descendants(matching: .any)["行走摇杆"].firstMatch
        func shot(_ name: String) {
            let item = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            item.name = name
            item.lifetime = .keepAlways
            add(item)
        }
        func button(_ name: String) -> XCUIElement {
            let item = web.buttons[name].firstMatch
            XCTAssertTrue(item.waitForExistence(timeout: 20), name)
            return item
        }
        func selectArea(_ name: String) {
            // Safari exposes aria-pressed district buttons as switches.
            let area = web.switches[name].firstMatch
            XCTAssertTrue(area.waitForExistence(timeout: 15), name)
            area.tap()
            let selected = NSPredicate(format: "value == '1'")
            let expectation = XCTNSPredicateExpectation(predicate: selected, object: area)
            XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 8), .completed, name)
        }
        func arrive(_ name: String) {
            XCTAssertTrue(web.buttons["关闭游览图"].firstMatch.waitForNonExistence(timeout: 10))
            XCTAssertTrue(web.staticTexts[name].firstMatch.waitForExistence(timeout: 15), name)
            XCTAssertTrue(button("游览图").isHittable)
        }
        func travel(_ name: String) {
            button("游览图").tap()
            button(name).tap()
            arrive(name)
        }
        func checkLayout(landscape: Bool) {
            // Safari can finish rotating before the web view has resized.
            let resized = NSPredicate { target, _ in
                guard let element = target as? XCUIElement else { return false }
                let size = element.frame.size
                return landscape ? size.width > size.height : size.width < size.height
            }
            let expected = XCTNSPredicateExpectation(predicate: resized, object: web)
            XCTAssertEqual(XCTWaiter.wait(for: [expected], timeout: 10), .completed)
        }

        XCTAssertTrue(web.waitForExistence(timeout: 20))
        XCUIDevice.shared.orientation = .portrait
        defer { XCUIDevice.shared.orientation = .portrait }
        // The initial title is in the HTML. The district appears only once play starts.
        XCTAssertTrue(web.staticTexts["湘江中路"].firstMatch.waitForExistence(timeout: 20))
        arrive("杜甫江阁")
        checkLayout(landscape: false)
        XCTAssertTrue(stick.waitForExistence(timeout: 8))
        XCTAssertTrue(stick.isHittable)
        // iOS 26 can present its Safari first-run tip after the page is
        // visible. A tap on open sky dismisses it even when its close button
        // isn't exposed in the web view's accessibility hierarchy.
        web.coordinate(withNormalizedOffset: CGVector(dx: 0.44, dy: 0.24)).tap()
        shot("01 Du Fu Pavilion")
        let center = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let up = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09))
        center.press(forDuration: 0.12, thenDragTo: up, withVelocity: .slow, thenHoldForDuration: 1.7)
        shot("02 Walk toward the pavilion")
        button("游览图").tap()
        // The map shows this position label only after we leave the 1 m arrival circle.
        XCTAssertTrue(web.staticTexts["当前位置 · 杜甫江阁"].firstMatch.waitForExistence(timeout: 8))
        shot("03 Riverfront after walking")
        button("临江长廊").tap()
        arrive("临江长廊")
        shot("04 Riverside gallery")
        travel("六角亭")
        shot("05 Hexagonal pavilion")
        travel("坡子街")
        shot("06 Pozi Street")
        travel("太平老街")
        shot("07 Taiping Old Street")
        travel("橘子洲大桥")
        shot("08 Orange Isle Bridge")

        XCUIDevice.shared.orientation = .landscapeLeft
        checkLayout(landscape: true)
        button("俯瞰").tap()
        let ground = web.descendants(matching: .any)["回到地面"].firstMatch
        XCTAssertTrue(ground.waitForExistence(timeout: 10))
        XCTAssertTrue(ground.isHittable)
        shot("09 Bridge from above")
        let right = web.coordinate(withNormalizedOffset: CGVector(dx: 0.65, dy: 0.5))
        let left = web.coordinate(withNormalizedOffset: CGVector(dx: 0.39, dy: 0.5))
        right.press(forDuration: 0.1, thenDragTo: left)
        shot("10 Rotated river view")
        ground.tap()
        XCTAssertTrue(stick.waitForExistence(timeout: 8))
        XCTAssertTrue(stick.isHittable)
        button("游览图").tap()
        selectArea("全图")
        shot("11 Landscape city map")
        XCUIDevice.shared.orientation = .portrait
        checkLayout(landscape: false)
        XCTAssertTrue(button("关闭游览图").isHittable)
        selectArea("橘子洲区域")
        button("橘子洲").tap()
        arrive("橘子洲")
        shot("12 Orange Isle in portrait")
        button("玩法说明").tap()
        let model = web.links.matching(NSPredicate(format: "label CONTAINS '建筑白模'")).firstMatch
        XCTAssertTrue(model.waitForExistence(timeout: 10))
        model.tap()
        let island = web.switches["橘子洲"].firstMatch
        XCTAssertTrue(island.waitForExistence(timeout: 20))
        XCTAssertEqual(island.value as? String, "1")
        button("放大白模").tap()
        button("缩小白模").tap()
        let sandbox = web.switches["全景沙盘"].firstMatch
        XCTAssertTrue(sandbox.waitForExistence(timeout: 10))
        sandbox.tap()
        // The vegetation switch appears only once the new model is mounted.
        let plants = web.switches["植被"].firstMatch
        XCTAssertTrue(plants.waitForExistence(timeout: 20))
        XCTAssertTrue(button("放大沙盘").isHittable)
        XCTAssertEqual(sandbox.value as? String, "1")
        shot("Sky view sandbox")
        web.switches["建筑白模"].firstMatch.tap()
        XCTAssertTrue(plants.waitForNonExistence(timeout: 10))
        XCTAssertTrue(button("放大白模").isHittable)
        shot("12b Orange Isle white model in portrait")
        selectArea("杜甫江阁")
        web.links["进入漫游"].firstMatch.tap()
        arrive("杜甫江阁")
        XCTAssertTrue(stick.isHittable)
        shot("13 Return to Du Fu Pavilion")
    }
}
