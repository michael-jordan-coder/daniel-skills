import CoreGraphics
let d = CGMainDisplayID()
let cur = CGDisplayCopyDisplayMode(d)!
print("current", cur.width, cur.height, cur.pixelWidth, cur.pixelHeight, cur.refreshRate)
let opts = [kCGDisplayShowDuplicateLowResolutionModes: kCFBooleanTrue] as CFDictionary
let modes = CGDisplayCopyAllDisplayModes(d, opts) as! [CGDisplayMode]
for m in modes where m.pixelWidth == m.width * 2 { print(m.width, m.height, m.pixelWidth, m.pixelHeight, m.refreshRate, m.isUsableForDesktopGUI()) }
if CommandLine.arguments.count == 3, let w = Int(CommandLine.arguments[1]), let h = Int(CommandLine.arguments[2]) {
  let target = modes.filter { $0.width == w && $0.height == h && $0.pixelWidth == w*2 }.max { $0.refreshRate < $1.refreshRate }!
  var cfg: CGDisplayConfigRef?
  CGBeginDisplayConfiguration(&cfg)
  CGConfigureDisplayWithDisplayMode(cfg, d, target, nil)
  print("set", CGCompleteDisplayConfiguration(cfg, .permanently).rawValue)
}
