import XCTest

/// Safari on an isolated simulator. Check controls through WebKit's accessibility tree.
final class SuzhouUITests: XCTestCase {
    @MainActor func testSafari() throws {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        let root = URL(string: "http://127.0.0.1:5338/")!
        func openWalk(_ query: String) {
            app.open(URL(string: query, relativeTo: root)!.absoluteURL)
        }
        openWalk("?place=yinshanhu&prefetch=0")
        let web = app.webViews.firstMatch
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
        XCTAssertTrue(web.waitForExistence(timeout: 20))
        // Safari's first-launch toolbar tip can appear after the web view.
        // Wait for the street before dismissing it, or it consumes the first tap.
        arrive("尹山湖畔")
        let tip = app.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].firstMatch
        if tip.waitForExistence(timeout: 3) && app.buttons["Close"].firstMatch.exists {
            app.buttons["Close"].firstMatch.tap()
            XCTAssertTrue(tip.waitForNonExistence(timeout: 5))
        }
        // The commute and its task controls must work without a keyboard.
        button("通勤").tap()
        let office = web.buttons.matching(NSPredicate(format: "label CONTAINS '微软 25 栋'")).firstMatch
        XCTAssertTrue(office.waitForExistence(timeout: 15))
        shot("00a Commute destinations")
        office.tap()
        button("上车").tap()
        button("巡航").tap()
        let brake = button("暂停巡航")
        shot("00b Drive from Yinshan Lake")
        brake.tap()
        XCTAssertTrue(button("巡航").isHittable)
        openWalk("?place=zhongmeng&prefetch=0")
        arrive("微软中盟")
        button("走向工位").tap()
        let seat = web.buttons["坐下"].firstMatch
        XCTAssertTrue(seat.waitForExistence(timeout: 50))
        shot("00c Enter the office")
        seat.tap()
        let start = button("开始工作")
        let enabled = XCTNSPredicateExpectation(predicate: NSPredicate(format: "enabled == true"), object: start)
        XCTAssertEqual(XCTWaiter.wait(for: [enabled], timeout: 10), .completed)
        start.tap()
        shot("00d Workstation")
        button("集贤街一侧").tap()
        button("起身").tap()
        XCTAssertTrue(button("走到车边").isHittable)
        shot("00e Return to the lobby")

        openWalk("?place=canal&prefetch=0")
        XCTAssertTrue(web.staticTexts["平江历史街区"].firstMatch.waitForExistence(timeout: 20))
        arrive("平江路")
        web.coordinate(withNormalizedOffset: CGVector(dx: 0.44, dy: 0.24)).tap()
        let stick = web.descendants(matching: .any)["行走摇杆"].firstMatch
        XCTAssertTrue(stick.waitForExistence(timeout: 8))
        shot("01 Pingjiang canal")
        let center = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let up = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.60, dy: 0.09))
        center.press(forDuration: 0.12, thenDragTo: up, withVelocity: .slow, thenHoldForDuration: 1.7)
        shot("02 Walk north")
        button("游览图").tap()
        _ = button("众安桥")
        shot("03 Walking distances")
        button("众安桥").tap()
        arrive("众安桥")
        shot("04 Zhong'an Bridge")
        travel("伏羲琴茶馆")
        shot("05 Qin teahouse")
        travel("大儒巷")
        shot("05b Daru Lane")
        travel("小飞虹")
        shot("06 Flying Rainbow")
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        button("俯瞰").tap()
        let ground = web.descendants(matching: .any)["回到地面"].firstMatch
        XCTAssertTrue(ground.waitForExistence(timeout: 10))
        XCTAssertTrue(ground.isHittable)
        shot("07 Garden bird's-eye")
        ground.tap()
        XCUIDevice.shared.orientation = .portrait
        travel("远香堂")
        shot("07b Yuanxiang Hall")
        travel("荷风四面亭")
        shot("08 Lotus pavilion")
        travel("苏州博物馆")
        shot("08b Suzhou Museum")
        let straight = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09))
        web.descendants(matching: .any)["切换快走"].firstMatch.tap()
        center.press(forDuration: 0.12, thenDragTo: straight, withVelocity: .slow, thenHoldForDuration: 5.5)
        web.descendants(matching: .any)["切换快走"].firstMatch.tap()
        arrive("苏州博物馆")
        shot("08c Museum courtyard")
        button("游览图").tap()
        XCTAssertTrue(web.staticTexts["当前位置 · 苏州博物馆"].firstMatch.waitForExistence(timeout: 8))
        shot("08d Museum position")
        button("关闭游览图").tap()
        button("玩法说明").tap()
        let model = web.links.matching(NSPredicate(format: "label CONTAINS '建筑白模'")).firstMatch
        XCTAssertTrue(model.waitForExistence(timeout: 10))
        model.tap()
        let museum = web.switches["苏州博物馆"].firstMatch
        XCTAssertTrue(museum.waitForExistence(timeout: 20))
        XCTAssertEqual(museum.value as? String, "1")
        shot("08e Museum white model in portrait")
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
        web.links["进入漫游"].firstMatch.tap()
        arrive("苏州博物馆")
        travel("平江路")
        shot("09 Return")
        // Load the regional atlas directly from the live controls, across
        // all six districts, then return to the original Pingjiang map.
        let districts = [
            ("苏州工业园区", "东方之门"),
            ("相城区", "苏州北站"),
            ("虎丘区", "苏州博物馆西馆"),
            ("吴中区", "木渎严家花园"),
            ("吴江区", "苏州湾文化中心"),
            ("姑苏区", "虎丘塔")
        ]
        for (index, destination) in districts.enumerated() {
            let (area, stop) = destination
            button("苏州六区").tap()
            if index == 0 { shot("10 Six districts") }
            button(area).tap()
            button(stop).tap()
            arrive(stop)
            shot("11 " + stop)
        }
        // The district itinerary includes the lake side. A second entry
        // from the mall must render on Safari and lead to the same map pin.
        openWalk("?place=orient&side=west&prefetch=0")
        arrive("东方之门")
        shot("11b 东方之门西侧")
        openWalk("?place=orient&side=quay&prefetch=0")
        arrive("东方之门")
        shot("11c 东方之门湖滨")
        button("游览图").tap()
        button("平江路详图").tap()
        button("平江路").tap()
        arrive("平江路")
        shot("12 Return via Pingjiang chart")
    }
}
