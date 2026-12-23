import XCTest
import UIKit

/// Real touch input against Safari, with a new device and an empty browser profile.
final class CampusUITests: XCTestCase {
    @MainActor func testEntranceToPostcard() throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let web = safari.webViews.firstMatch
        // Device rotation can be acknowledged while Safari is still in
        // portrait. Check the visible page before testing any corner.
        func rotate(landscape: Bool) {
            XCUIDevice.shared.orientation = landscape ? .landscapeLeft : .portrait
            let rotated = NSPredicate { candidate, _ in
                guard let page = candidate as? XCUIElement, page.exists else { return false }
                let rect = page.frame
                return !rect.isEmpty && (landscape ? rect.width > rect.height : rect.height > rect.width)
            }
            let ready = XCTNSPredicateExpectation(predicate: rotated, object: web)
            let result = XCTWaiter.wait(for: [ready], timeout: 12)
            print("Safari viewport", landscape ? "landscape" : "portrait", web.frame)
            XCTAssertEqual(result, .completed, "Safari must change orientation with the device")
        }
        func shot(_ name: String) {
            let capture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            capture.name = name
            capture.lifetime = .keepAlways
            add(capture)
        }
        func button(_ name: String) -> XCUIElement {
            let target = web.buttons[name].firstMatch
            XCTAssertTrue(target.waitForExistence(timeout: 12), name)
            return target
        }
        // WebKit exposes buttons with aria-pressed as switches, including
        // the two model choices. Verify the actual state in Safari.
        @discardableResult func toggle(_ name: String, _ on: Bool) -> XCUIElement {
            let target = web.switches[name].firstMatch
            XCTAssertTrue(target.waitForExistence(timeout: 16), name)
            let condition = NSPredicate(format: "value == %@", on ? "1" : "0")
            let expectState = XCTNSPredicateExpectation(predicate: condition, object: target)
            XCTAssertEqual(XCTWaiter.wait(for: [expectState], timeout: 12), .completed, name)
            return target
        }
        func text(_ value: String) {
            XCTAssertTrue(web.staticTexts[value].firstMatch.waitForExistence(timeout: 12), value)
        }
        let side = 32
        func sample(_ image: CGImage) throws -> [UInt8] {
            var pixels = [UInt8](repeating: 0, count: side * side * 4)
            try pixels.withUnsafeMutableBytes { bytes in
                let context = try XCTUnwrap(CGContext(
                    data: bytes.baseAddress, width: side, height: side, bitsPerComponent: 8,
                    bytesPerRow: side * 4, space: CGColorSpaceCreateDeviceRGB(),
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                ))
                context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
            }
            return pixels
        }
        // WebKit can expose a hittable control even when its lower edge is
        // clipped by the page after rotation. Check the rendered gold face.
        func checkShutter() throws {
            let shutter = button("拍照")
            XCTAssertTrue(shutter.isHittable)
            let pixels = try sample(XCTUnwrap(shutter.screenshot().image.cgImage))
            let gold = stride(from: 0, to: pixels.count, by: 4).filter {
                pixels[$0] > 210 && pixels[$0 + 1] > 145 && pixels[$0 + 2] < 145
            }
            XCTAssertGreaterThan(gold.count, side * side / 3, "Visible shutter")
        }
        XCTAssertTrue(web.waitForExistence(timeout: 20))
        if safari.buttons["Close"].exists &&
            safari.staticTexts["View Bookmarks, Share Menu, and Open Tabs"].exists {
            safari.buttons["Close"].firstMatch.tap()
        }
        let reload = safari.buttons["ReloadButton"].firstMatch
        XCTAssertTrue(reload.waitForExistence(timeout: 8))
        XCTAssertTrue(toggle("建筑白模", true).isHittable)
        shot("00a Sky view default")
        XCTAssertTrue(button("分享当前视角").isHittable)
        XCTAssertTrue(button("保存校园图片").isHittable)
        button("鸟瞰操作指南").tap()
        text("移动地图")
        button("关闭").tap()
        toggle("拖动旋转", false).tap()
        toggle("拖动旋转", true)
        let from = web.coordinate(withNormalizedOffset: CGVector(dx: 0.39, dy: 0.48))
        let to = web.coordinate(withNormalizedOffset: CGVector(dx: 0.62, dy: 0.51))
        from.press(forDuration: 0.1, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.1)
        toggle("拖动平移", false).tap()
        toggle("拖动平移", true)
        to.press(forDuration: 0.1, thenDragTo: from, withVelocity: .slow, thenHoldForDuration: 0.1)
        button("放大").tap()
        shot("00a2 Rotated and panned")
        button("全览").tap()
        toggle("彩色沙盘", false).tap()
        toggle("彩色沙盘", true)
        button("图层与链接").tap()
        toggle("地名标注", true).tap()
        toggle("地名标注", false)
        button("图层与链接").tap()
        shot("00b Sandbox")
        // Keep the map in automatic overview while Safari moves the
        // toolbar between the right edge and bottom of the safe area.
        for landscape in [true, false] {
            rotate(landscape: landscape)
            let zoomIn = button("放大")
            let zoomOut = button("缩小")
            XCTAssertTrue(zoomIn.isHittable && zoomOut.isHittable)
            XCTAssertTrue(button("朝北俯视").isHittable)
            XCTAssertTrue(toggle("彩色沙盘", true).isHittable)
            if landscape {
                XCTAssertLessThan(zoomIn.frame.midX, zoomOut.frame.midX)
                XCTAssertEqual(zoomIn.frame.midY, zoomOut.frame.midY, accuracy: 1)
                shot("00b2 Landscape overview")
            } else {
                XCTAssertLessThan(zoomIn.frame.midY, zoomOut.frame.midY)
                XCTAssertEqual(zoomIn.frame.midX, zoomOut.frame.midX, accuracy: 1)
                shot("00b3 Portrait overview")
            }
        }
        reload.tap()
        toggle("彩色沙盘", true)
        XCTAssertTrue(button("朝北俯视").isHittable)
        button("朝北俯视").tap()
        XCTAssertTrue(button("切换到斜视").isHittable)
        toggle("建筑白模", false).tap()
        toggle("建筑白模", true)
        shot("00c Whitebox facing north")
        reload.tap()
        toggle("建筑白模", true)
        let search = web.searchFields["查找地点或楼号"].firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 8))
        search.tap()
        toggle("街区", false).tap()
        XCTAssertTrue(button("查看北1 · 橄榄住宅区详情").isHittable)
        toggle("建筑", false).tap()
        button("查看贝尔商业街详情").tap()
        button("三视图").tap()
        toggle("精建", true)
        let plate = web.links["保存图纸"].firstMatch
        XCTAssertTrue(plate.waitForExistence(timeout: 15))
        XCTAssertTrue(plate.isHittable)
        shot("00c1 Bell Avenue detail")
        button("放大").tap()
        XCTAssertTrue(button("适应窗口").isHittable)
        toggle("白模", false).tap()
        toggle("白模", true)
        XCTAssertTrue(plate.waitForExistence(timeout: 15))
        shot("00c2 Bell Avenue study")
        button("关闭三视图").tap()
        button("关闭地点详情").tap()
        search.tap()
        toggle("校园", false).tap()
        search.tap()
        search.typeText("library")
        let preview = button("查看百姓大楼详情")
        XCTAssertTrue(preview.isHittable)
        let keyboard = safari.keyboards.firstMatch
        if keyboard.exists { XCTAssertLessThanOrEqual(preview.frame.maxY, keyboard.frame.minY) }
        shot("00d Search from the keyboard")
        button("收起搜索结果").tap()
        XCTAssertTrue(toggle("建筑白模", true).isHittable)
        XCTAssertTrue(button("返回漫游").isHittable)
        search.tap()
        XCTAssertTrue(preview.waitForExistence(timeout: 8))
        XCTAssertTrue(preview.isHittable)
        preview.tap()
        XCTAssertTrue(button("进入漫游").isHittable)
        rotate(landscape: true)
        XCTAssertTrue(button("聚焦选中地点").isHittable)
        button("聚焦选中地点").tap()
        XCTAssertTrue(button("步行路线").isHittable)
        shot("00e A3 landscape")
        button("关闭地点详情").tap()
        rotate(landscape: false)
        XCTAssertTrue(toggle("拖动平移", true).isHittable)
        button("返回漫游").tap()
        text("校门广场")
        try checkShutter()
        shot("01 Main entrance")
        button("切换到第三人称").tap()
        XCTAssertTrue(button("切换到第一人称").isHittable)
        shot("01c Third person walk")
        button("切换到第一人称").tap()
        XCTAssertTrue(button("切换到第三人称").isHittable)
        XCTAssertTrue(toggle("按住冲刺", false).isHittable)
        toggle("游戏音效", false).tap()
        toggle("游戏音效", true).tap()
        toggle("游戏音效", false)
        button("反馈问题").tap()
        XCTAssertTrue(button("复制反馈").exists)
        XCTAssertTrue(button("提交反馈").exists)
        button("截取画面").tap()
        XCTAssertTrue(button("移除图片 1").isHittable)
        shot("01d Private feedback draft")
        button("移除图片 1").tap()
        rotate(landscape: true)
        let draft = web.textViews.firstMatch
        XCTAssertTrue(draft.waitForExistence(timeout: 8))
        draft.tap()
        draft.typeText("Safari")
        let doneEditing = web.buttons["完成输入"].firstMatch
        if keyboard.exists && keyboard.frame.minY - web.frame.minY < 260 {
            XCTAssertTrue(doneEditing.waitForExistence(timeout: 6))
            XCTAssertTrue(doneEditing.isHittable)
            XCTAssertLessThanOrEqual(doneEditing.frame.maxY, keyboard.frame.minY + 2)
        }
        shot("01e Feedback above keyboard")
        if doneEditing.exists { doneEditing.tap() }
        rotate(landscape: false)
        XCTAssertTrue(button("提交反馈").isEnabled)
        button("关闭").tap()
        button("视角回正").tap()
        button("暂停").tap()
        XCTAssertTrue(button("继续漫游").isHittable)
        shot("01a Pause")
        button("继续漫游").tap()
        button("查看陈嘉庚像取景点").tap()
        XCTAssertTrue(button("沿路走").isHittable)
        shot("01b Walking directions")
        button("沿路走").tap()
        XCTAssertTrue(button("查看前往陈嘉庚像的路线").isHittable)
        let stick = web.descendants(matching: .any)["移动摇杆"].firstMatch
        XCTAssertTrue(stick.waitForExistence(timeout: 5))
        let center = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let up = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.10))
        center.press(forDuration: 0.1, thenDragTo: up, withVelocity: .slow, thenHoldForDuration: 2.2)
        text("陈嘉庚像")
        shot("02 Joystick")
        // Being closest to the statue is not sufficient to stamp a photo.
        // Select its actual shooting position in the album and wait for aim.
        button("明信片相册").tap()
        button("前往陈嘉庚像拍照").tap()
        XCTAssertTrue(button("拍摄陈嘉庚像").isHittable)
        shot("02b Composition")
        button("拍照").tap()
        button("明信片相册").tap()
        XCTAssertTrue(web.links["保存陈嘉庚像"].firstMatch.waitForExistence(timeout: 8))
        shot("03 Postcard")
        button("关闭").tap()
        button("校园地图").tap()
        toggle("彩色沙盘", false).tap()
        toggle("彩色沙盘", true)
        let locate = button("我的位置")
        shot("04 Campus")
        locate.tap()
        button("放大").tap()
        shot("05 Zoom")
        button("旋转地图").tap()
        button("切换到俯视").tap()
        XCTAssertTrue(button("切换到斜视").isHittable)
        shot("05b Overhead")
        button("切换到斜视").tap()
        XCTAssertTrue(button("切换到俯视").isHittable)
        shot("05c Rotated")
        button("返回漫游").tap()
        // Look down enough to see the handlebars above the landscape HUD.
        func lookDown(_ points: CGFloat) {
            let start = web.coordinate(withNormalizedOffset: CGVector(dx: 0.68, dy: 0.37))
            let end = start.withOffset(CGVector(dx: 0, dy: points))
            start.press(forDuration: 0.1, thenDragTo: end, withVelocity: .slow, thenHoldForDuration: 0.1)
        }
        lookDown(64)
        button("切换到黄昏").tap()
        rotate(landscape: true)
        defer { XCUIDevice.shared.orientation = .portrait }
        XCTAssertTrue(button("切换到白天").isHittable)
        button("骑行或下车").tap()
        text("骑行中 · 再按一次下车")
        shot("06 Landscape")
        button("切换到第三人称").tap()
        XCTAssertTrue(button("切换到第一人称").isHittable)
        text("km/h")
        shot("06b Third person cycling")
        button("起飞或降落").tap()
        XCTAssertTrue(button("升高").isHittable)
        shot("07 Flight")
        button("切换到第一人称").tap()
        XCTAssertTrue(button("切换到第三人称").isHittable)
        try checkShutter()
        XCTAssertTrue(toggle("按住冲刺", false).isHittable)
        button("拍照").tap()
        text("已拍摄 · 可在相册下载，靠近并对准地标可集章")
        rotate(landscape: false)
        XCTAssertTrue(button("降低").isHittable)
        let message = web.staticTexts["先降落到路面，再骑行"].firstMatch
        button("骑行或下车").tap()
        XCTAssertTrue(message.waitForExistence(timeout: 3))
        let messageFrame = message.frame
        shot("07b Flight controls with a notice")
        let upButton = button("升高")
        let downButton = button("降低")
        XCTAssertFalse(messageFrame.isEmpty)
        XCTAssertFalse(messageFrame.intersects(upButton.frame))
        XCTAssertFalse(messageFrame.intersects(downButton.frame))
        func altitude() throws -> Int {
            let height = web.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[0-9]+ m")).firstMatch
            XCTAssertTrue(height.waitForExistence(timeout: 5))
            return try XCTUnwrap(Int(height.label.dropLast(2)))
        }
        let initial = try altitude()
        upButton.press(forDuration: 1.1)
        let raised = try altitude()
        XCTAssertGreaterThan(raised, initial + 2)
        downButton.press(forDuration: 0.9)
        XCTAssertLessThan(try altitude(), raised - 2)
        button("起飞或降落").tap()
        XCTAssertTrue(web.buttons["升高"].firstMatch.waitForNonExistence(timeout: 10))
        shot("08 Landing")
        reload.tap()
        text("陈嘉庚像")
        XCTAssertTrue(button("切换到白天").isHittable)
        button("明信片相册").tap()
        XCTAssertTrue(web.links["保存陈嘉庚像"].firstMatch.waitForExistence(timeout: 8))
        shot("09 Restored postcard")
        func walk(_ y: CGFloat, _ seconds: TimeInterval) {
            let origin = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            let target = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: y))
            origin.press(forDuration: 0.1, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: seconds)
        }
        // Walk the last 44 m from the actual A3 photo position. Pressing
        // forward must stop at the closed leaves before the tap.
        func enterFoyer(captureDoor: Bool) {
            button("前往百姓大楼拍照").tap()
            text("百姓大楼")
            let door = web.buttons["打开百姓大楼玻璃门"].firstMatch
            XCTAssertFalse(door.exists)
            walk(0.10, 7.4)
            if !door.exists { walk(0.10, 4.5) }
            XCTAssertTrue(button("打开百姓大楼玻璃门").isHittable)
            if captureDoor { shot("10 Glass door") }
            door.tap()
            XCTAssertTrue(door.waitForNonExistence(timeout: 6))
            walk(0.24, 1.21)
            text("百姓大楼门厅")
        }
        enterFoyer(captureDoor: true)
        // The A3 shooting position points up towards the roof. Bring the
        // counter and floor into frame and verify this pose after reloading.
        lookDown(82)
        shot("11 Lobby")
        reload.tap()
        text("百姓大楼门厅")
        XCTAssertTrue(button("切换到白天").isHittable)
        XCTAssertTrue(button("转向正门出口").isHittable)
        shot("12 Restored lobby")
        walk(0.89, 2.1)
        text("百姓大楼")
        XCTAssertFalse(web.buttons["转向正门出口"].firstMatch.exists)
        shot("13 Outside again")
        // Visit the animated lake, leave Safari via the real Home screen,
        // then operate the game again after foregrounding the same app.
        button("明信片相册").tap()
        button("前往双湖步桥拍照").tap()
        text("双湖步桥")
        XCTAssertTrue(button("拍摄双湖步桥").isHittable)
        shot("14 Bridge at dusk")
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(safari.wait(for: .runningBackground, timeout: 6) ||
                      safari.state == .runningBackgroundSuspended)
        safari.activate()
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 10))
        text("双湖步桥")
        button("切换到白天").tap()
        XCTAssertTrue(button("切换到黄昏").isHittable)
        button("拍摄双湖步桥").tap()
        button("明信片相册").tap()
        XCTAssertTrue(web.links["保存双湖步桥"].firstMatch.waitForExistence(timeout: 8))
        XCTAssertTrue(web.links["保存陈嘉庚像"].firstMatch.exists)
        shot("15 Two postcards after resume")

        // Start each approach at its postcard, then check the distance to
        // the building and the central view through the closed doors.
        for (name, metres, title) in [("芙蓉餐厅", 15, "16 Furong"), ("凌云餐厅", 21, "17 Ling Yun")] {
            let destination = "前往" + name + "拍照"
            if !web.buttons[destination].firstMatch.exists { button("明信片相册").tap() }
            button(destination).tap()
            XCTAssertTrue(button("拍摄" + name).isHittable)
            let distance = web.staticTexts.matching(NSPredicate(
                format: "label CONTAINS[c] 'Cafeteria' AND label ENDSWITH[c] %@", "· \(metres) m"
            )).firstMatch
            walk(0.10, 6.2)
            if !distance.exists { walk(0.10, 4.5) }
            shot(title)
            text(name)
            XCTAssertTrue(distance.waitForExistence(timeout: 5), title)
            let image = try XCTUnwrap(web.screenshot().image.cgImage)
            let bounds = CGRect(x: 0, y: 0, width: image.width, height: image.height)
            let middle = bounds.insetBy(dx: bounds.width * 0.2, dy: bounds.height * 0.2)
            let pixels = try sample(XCTUnwrap(image.cropping(to: middle)))
            let lit = stride(from: 0, to: pixels.count, by: 4).filter {
                Int(pixels[$0]) + 2 * Int(pixels[$0 + 1]) + Int(pixels[$0 + 2]) > 320
            }
            XCTAssertGreaterThan(lit.count, side * side / 2, title + " room behind the glass")
        }

        // Walk into a side gallery with the joystick. Recentring here
        // faces the entrance hall. A reload must preserve that indoor pose.
        button("明信片相册").tap()
        enterFoyer(captureDoor: false)
        let centre = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let across = stick.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5))
        centre.press(forDuration: 0.1, thenDragTo: across, withVelocity: .slow, thenHoldForDuration: 3.8)
        text("百姓大楼侧廊")
        let exit = button("转向正门出口")
        XCTAssertTrue(exit.isHittable)
        exit.tap()
        shot("18 Gallery")
        reload.tap()
        text("百姓大楼侧廊")
        XCTAssertTrue(button("切换到黄昏").isHittable)
        XCTAssertTrue(button("转向正门出口").isHittable)
        shot("19 Restored gallery")
    }
}
