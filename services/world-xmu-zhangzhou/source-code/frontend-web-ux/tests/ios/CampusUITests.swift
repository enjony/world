import XCTest

/// Touch and rendering on a test-only iPhone. The runner opens local Safari
/// with the built campus before starting the XCUITest bundle.
final class CampusUITests: XCTestCase {
    @MainActor func testSafari() throws {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        app.activate()
        func shot(_ title: String) {
            let item = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            item.name = title
            item.lifetime = .keepAlways
            add(item)
        }
        let web = app.webViews.firstMatch
        func button(_ name: String) -> XCUIElement {
            let element = web.buttons[name].firstMatch
            XCTAssertTrue(element.waitForExistence(timeout: 15), name)
            return element
        }
        func walkAt(_ name: String) {
            // The map detail card also displays the landmark name. Wait for
            // it to close and for the walking controls to replace it.
            XCTAssertTrue(web.buttons["前往这里"].firstMatch.waitForNonExistence(timeout: 10))
            XCTAssertTrue(button("校园地图").isHittable)
            at(name)
        }
        func at(_ name: String) {
            XCTAssertTrue(web.staticTexts[name].firstMatch.waitForExistence(timeout: 10), name)
        }
        XCTAssertTrue(web.waitForExistence(timeout: 15))
        if app.buttons["Close"].exists && app.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].exists {
            app.buttons["Close"].firstMatch.tap()
        }
        // First open the white model directly. Exercise the camera, layers
        // and gate directory in Safari before letting the walk write a save.
        func mapControl(_ name: String) -> XCUIElement {
            let item = web.descendants(matching: .any)[name].firstMatch
            XCTAssertTrue(item.waitForExistence(timeout: 15), name)
            return item
        }
        XCTAssertTrue(mapControl("建筑白模").isHittable)
        shot("White")
        // Safari exposes aria-haspopup="dialog" launchers as AXOther.
        let guide = mapControl("鸟瞰操作指南")
        XCTAssertTrue(guide.isHittable)
        guide.tap()
        button("关闭鸟瞰指南").tap()
        button("拍摄鸟瞰图").tap()
        XCTAssertTrue(web.links["保存照片"].firstMatch.waitForExistence(timeout: 8))
        shot("SkyPhoto")
        button("关闭照片").tap()
        mapControl("平移").tap()
        let focus = web.coordinate(withNormalizedOffset: CGVector(dx: 0.43, dy: 0.49))
        let right = web.coordinate(withNormalizedOffset: CGVector(dx: 0.64, dy: 0.53))
        focus.press(forDuration: 0.10, thenDragTo: right, withVelocity: .slow, thenHoldForDuration: 0.1)
        mapControl("旋转").tap()
        right.press(forDuration: 0.10, thenDragTo: focus, withVelocity: .slow, thenHoldForDuration: 0.1)
        button("垂直俯视").tap()
        button("放大").tap()
        mapControl("全景沙盘").tap()
        mapControl("植被").tap()
        mapControl("剖开山体").tap()
        button("朝北").tap()
        shot("Sandbox")
        mapControl("校门索引").tap()
        let search = mapControl("搜索地点")
        search.tap()
        search.typeText("gate")
        XCTAssertTrue(button("查看正大门").isHittable)
        shot("Search")
        button("查看正大门").tap()
        XCTAssertTrue(button("前往这里").isHittable)
        shot("GateDetail")
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(button("前往这里").isHittable)
        shot("GateLandscape")
        XCUIDevice.shared.orientation = .portrait
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 8) || app.state == .runningBackgroundSuspended)
        app.activate()
        XCTAssertTrue(button("前往这里").isHittable)
        button("取消选择").tap()
        button("返回游戏").tap()
        at("正大门")
        XCTAssertTrue(web.buttons["查看纪念章 0 / 15"].firstMatch.waitForExistence(timeout: 5))
        shot("Gate")
        let stick = web.descendants(matching: .any)["移动摇杆"].firstMatch
        XCTAssertTrue(stick.waitForExistence(timeout: 5))
        let center = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let up = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09))
        center.press(forDuration: 0.15, thenDragTo: up, withVelocity: .slow, thenHoldForDuration: 1.65)
        XCTAssertTrue(web.buttons["查看纪念章 1 / 15"].firstMatch.waitForExistence(timeout: 6))
        shot("Walk")
        XCTAssertTrue(web.buttons["查看纪念章 1 / 15"].firstMatch.isHittable)
        button("校园地图").tap()
        let directory = mapControl("地标目录")
        shot("Map")
        directory.tap()
        button("查看镜池").tap()
        button("前往这里").tap()
        walkAt("镜池")
        shot("Mirror")
        button("校园地图").tap()
        mapControl("地标目录").tap()
        let library = button("查看图书馆")
        shot("Directory")
        library.tap()
        button("前往这里").tap()
        walkAt("图书馆")
        shot("Library")
        let light = web.descendants(matching: .any)["切换时间"].firstMatch
        XCTAssertTrue(light.waitForExistence(timeout: 5))
        light.tap()
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }
        button("拍照").tap()
        XCTAssertTrue(web.links["保存照片"].firstMatch.waitForExistence(timeout: 8))
        shot("Postcard")
        button("关闭照片").tap()
        button("操作与设置").tap()
        button("回到校门").tap()
        at("正大门")
        shot("Return")
        func travelControl(_ title: String) -> XCUIElement {
            let control = web.descendants(matching: .any)[title].firstMatch
            XCTAssertTrue(control.waitForExistence(timeout: 10), title)
            return control
        }
        travelControl("骑行").tap()
        let dismount = travelControl("下车")
        XCTAssertTrue(dismount.isHittable)
        shot("Cycling")
        dismount.tap()
        XCTAssertTrue(travelControl("骑行").isHittable)
        travelControl("飞行").tap()
        XCTAssertTrue(button("上升").isHittable)
        shot("Flight")
        travelControl("降落").tap()
        XCTAssertTrue(travelControl("飞行").isHittable)
        XCUIDevice.shared.orientation = .portrait
        button("校园地图").tap()
        mapControl("地标目录").tap()
        button("湖畔寻桥").tap()
        XCTAssertTrue(web.buttons["湖畔寻桥"].firstMatch.waitForNonExistence(timeout: 10))
        XCTAssertTrue(button("结束寻桥").isHittable)
        XCTAssertTrue(button("校园地图").isHittable)
        at("寻桥 0/6")
        // A short approach on the new shore ensures Safari has painted the
        // walking canvas, rather than the directory card from transition.
        let trailStick = web.descendants(matching: .any)["移动摇杆"].firstMatch
        XCTAssertTrue(trailStick.waitForExistence(timeout: 5))
        let trailCenter = trailStick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let trailUp = trailStick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09))
        trailCenter.press(forDuration: 0.1, thenDragTo: trailUp, withVelocity: .slow, thenHoldForDuration: 1.2)
        shot("BridgeTrail")
        button("结束寻桥").tap()
    }
}
