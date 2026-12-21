import Foundation
import AppKit
import CoreGraphics
import ImageIO

enum CaptureFailure: Error, CustomStringConvertible {
    case message(String)
    var description: String {
        switch self { case .message(let text): return text }
    }
}

func emit(_ value: Any) throws {
    let data = try JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .sortedKeys])
    print(String(decoding: data, as: UTF8.self))
}

func run() throws {
    let args = Array(CommandLine.arguments.dropFirst())
    guard let command = args.first, ["list", "capture"].contains(command) else {
        throw CaptureFailure.message("Usage: capture.swift list --app NAME | --bundle ID; capture.swift capture --window-id ID [--output /absolute/path.png]")
    }
    var options: [String: String] = [:]
    var index = 1
    let supported = ["--app", "--bundle", "--window-id", "--title", "--output"]
    while index < args.count {
        let key = args[index]
        guard supported.contains(key), index + 1 < args.count else {
            throw CaptureFailure.message("Unknown or incomplete option: \(key)")
        }
        options[key] = args[index + 1]
        index += 2
    }
    if command == "list", options["--app"] == nil, options["--bundle"] == nil {
        throw CaptureFailure.message("Listing requires --app or --bundle to limit discovery to the requested app.")
    }
    let requestedID: CGWindowID?
    if let raw = options["--window-id"] {
        guard let parsed = UInt32(raw), parsed > 0 else {
            throw CaptureFailure.message("Window ID must be a positive integer from a fresh window listing.")
        }
        requestedID = parsed
    } else { requestedID = nil }
    if command == "capture", requestedID == nil {
        throw CaptureFailure.message("Capture requires --window-id from a fresh listing.")
    }
    guard let all = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        throw CaptureFailure.message("macOS did not provide the window list. No permissions or settings were changed.")
    }
    let windows = all.filter { window in
        guard (window[kCGWindowLayer as String] as? Int) == 0 else { return false }
        if let requestedID, (window[kCGWindowNumber as String] as? UInt32) != requestedID { return false }
        if let app = options["--app"], (window[kCGWindowOwnerName as String] as? String ?? "").caseInsensitiveCompare(app) != .orderedSame { return false }
        if let bundle = options["--bundle"] {
            guard let pid = window[kCGWindowOwnerPID as String] as? Int32,
                  NSRunningApplication(processIdentifier: pid)?.bundleIdentifier == bundle else { return false }
        }
        if let title = options["--title"], !(window[kCGWindowName as String] as? String ?? "").localizedCaseInsensitiveContains(title) { return false }
        return true
    }
    if command == "list" {
        try emit(windows.map { w -> [String: Any] in
            ["window_id": w[kCGWindowNumber as String] ?? 0,
             "app": w[kCGWindowOwnerName as String] ?? "",
             "title": w[kCGWindowName as String] ?? "",
             "bounds_points": w[kCGWindowBounds as String] ?? [:],
             "on_screen": w[kCGWindowIsOnscreen as String] ?? false]
        })
        return
    }
    guard windows.count == 1, let window = windows.first, let windowID = requestedID else {
        throw CaptureFailure.message("The requested window is no longer available or does not match the app filter. Refresh its identity before retrying.")
    }
    let fm = FileManager.default
    let output: URL
    if let raw = options["--output"] {
        guard raw.hasPrefix("/"), raw.lowercased().hasSuffix(".png") else {
            throw CaptureFailure.message("Output must be an absolute PNG path.")
        }
        output = URL(fileURLWithPath: raw)
    } else {
        let date = Date()
        let month = DateFormatter()
        month.locale = Locale(identifier: "en_US_POSIX")
        month.dateFormat = "yyyy/MM"
        let stamp = DateFormatter()
        stamp.locale = Locale(identifier: "en_US_POSIX")
        stamp.dateFormat = "yyyyMMdd-HHmmss-SSS"
        let owner = window[kCGWindowOwnerName as String] as? String ?? "window"
        let slug = owner.lowercased().replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
        output = fm.homeDirectoryForCurrentUser.appendingPathComponent("Pictures/Screenshots/\(month.string(from: date))/\(slug.isEmpty ? "window" : slug)-\(stamp.string(from: date))-\(windowID).png")
    }
    guard !fm.fileExists(atPath: output.path) else {
        throw CaptureFailure.message("Output already exists; choose a new filename. Nothing was overwritten.")
    }
    try fm.createDirectory(at: output.deletingLastPathComponent(), withIntermediateDirectories: true)
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    process.arguments = ["-x", "-o", "-t", "png", "-l", String(windowID), output.path]
    try process.run()
    process.waitUntilExit()
    guard process.terminationStatus == 0 else {
        throw CaptureFailure.message("Native capture failed (status \(process.terminationStatus)). Check window visibility and existing capture access. No settings or permissions were changed.")
    }
    guard let source = CGImageSourceCreateWithURL(output as CFURL, nil),
          let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any],
          let width = properties[kCGImagePropertyPixelWidth as String] as? Int,
          let height = properties[kCGImagePropertyPixelHeight as String] as? Int else {
        throw CaptureFailure.message("The capture command completed, but PNG dimensions could not be read: \(output.path)")
    }
    try emit(["path": output.path, "width_px": width, "height_px": height,
              "window_id": windowID, "format": "PNG", "resized": false])
}

do { try run() }
catch { fputs("\(error)\n", stderr); exit(1) }
