import AppKit
import SwiftUI

/// The Drop: a circle (r 9, centre 16,16 in a 28 pt box) with a tangent point
/// at (3, 3), which is the hotspot.
public struct DropShape: Shape {
    public init() {}
    public func path(in rect: CGRect) -> Path {
        let k = rect.width / 28
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.minX + x * k, y: rect.minY + y * k) }
        var path = Path()
        // The classic macOS cursor arrow: tip at (3, 3), with its tail.
        path.move(to: p(3, 3))
        path.addLine(to: p(3.6, 19.6))
        path.addQuadCurve(to: p(5.6, 18.6), control: p(4.2, 20.4))
        path.addLine(to: p(8.2, 15.6))
        path.addLine(to: p(11.8, 23.4))
        path.addQuadCurve(to: p(14.4, 22.4), control: p(12.4, 24.6))
        path.addLine(to: p(10.8, 14.6))
        path.addLine(to: p(16.4, 14.2))
        path.addQuadCurve(to: p(17.1, 12.6), control: p(17.8, 13.8))
        path.addLine(to: p(4.6, 3.4))
        path.addQuadCurve(to: p(3, 3), control: p(3.6, 2.6))
        path.closeSubpath()
        return path
    }
}

/// The Corva cursor arrow, tip at (3, 3) in a 28 pt box (the hotspot).
public struct ArrowShape: Shape {
    public init() {}
    public func path(in rect: CGRect) -> Path {
        let k = rect.width / 28
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.minX + x * k, y: rect.minY + y * k) }
        var path = Path()
        path.move(to: p(3, 3))
        path.addLine(to: p(3.6, 19.6))
        path.addQuadCurve(to: p(5.6, 18.6), control: p(4.2, 20.4))
        path.addLine(to: p(8.2, 15.6))
        path.addLine(to: p(11.8, 23.4))
        path.addQuadCurve(to: p(14.4, 22.4), control: p(12.4, 24.6))
        path.addLine(to: p(10.8, 14.6))
        path.addLine(to: p(16.4, 14.2))
        path.addQuadCurve(to: p(17.1, 12.6), control: p(17.8, 13.8))
        path.addLine(to: p(4.6, 3.4))
        path.addQuadCurve(to: p(3, 3), control: p(3.6, 2.6))
        path.closeSubpath()
        return path
    }
}

/// Inner glyph: pause bars, check or "!".
struct BuddyGlyph: View {
    let state: BuddyState
    var body: some View {
        Group {
            switch state {
            case .paused, .waiting:
                HStack(spacing: 2.2) {
                    RoundedRectangle(cornerRadius: 0.8).frame(width: 2.2, height: 7)
                    RoundedRectangle(cornerRadius: 0.8).frame(width: 2.2, height: 7)
                }
            case .error:
                Text("!").font(.system(size: 10, weight: .heavy))
            case .done:
                Image(systemName: "checkmark").font(.system(size: 7.5, weight: .heavy))
            default:
                EmptyView()
            }
        }
        .foregroundStyle(.white)
        .scaleEffect(0.8).position(x: 5, y: 5)
        .transition(.scale.combined(with: .opacity))
    }
}

/// The companion body with its state effects. 28 x 28, tip at (3, 3).
public struct BuddyView: View {
    public let state: BuddyState
    public var micLevel: Double = 0
    public var time: Double = 0
    public var breath: Double = 0
    public var burst: Double? = nil  // seconds since a done burst started

    public init(state: BuddyState, micLevel: Double = 0, time: Double = 0, breath: Double = 0, burst: Double? = nil) {
        self.state = state
        self.micLevel = micLevel
        self.time = time
        self.breath = breath
        self.burst = burst
    }

    var glow: (Color, CGFloat, CGFloat) {
        switch state {
        case .waiting, .paused: return (Theme.Palette.hold.opacity(0.45), 7, 4)
        case .error: return (Theme.Palette.cutaway.opacity(0.4), 6, 4)
        case .done: return (Theme.Palette.landed.opacity(0.4), 6, 4)
        case .working: return (Theme.Palette.canopy.opacity(0.55), 10, 6)
        default: return (Theme.Palette.canopy.opacity(0.40), 6, 4)
        }
    }

    public var body: some View {
        let reduce = Theme.Motion.reduce
        // The pointer by state. The arrow's tip is the exact point (3, 3); everything else is drawn around it.
        //   idle       the thick glowing arrow rests and breathes, with a soft halo ring going round it
        //   listening  sound-wave bars around the pointer, rising and falling with your voice
        //   thinking   a dotted ring spinning around the arrow
        //   working    water-drop rings pulse out from the exact spot it is acting on
        //   paused     amber, with a ring segment spinning around it
        //   error      the arrow turns red and a red ring draws itself round from the top
        //   done       blue turns green, with dotted rings that open outward
        let c = CGPoint(x: 10, y: 13.5)  // the middle of the arrow; every ring is centred here so it goes round the arrow
                let tone = state.usesCanopy
        let green = state == .done
        ZStack {
            ZStack {
                switch state {
                case .idle:
                    EmptyView()
                case .listening:
                    ForEach(0..<8, id: \.self) { i in
                        let wave = reduce ? 0.5 : 0.5 + 0.5 * sin(time * 7 + Double(i) * 1.1)
                        let h = 3 + CGFloat(wave) * (2 + CGFloat(micLevel) * 5)
                        Capsule().fill(Theme.Palette.canopy).overlay(Capsule().stroke(.white, lineWidth: 1.1))
                            .frame(width: 3.2, height: h).offset(y: -(17 + h / 2))
                            .rotationEffect(.degrees(Double(i) * 45)).position(x: c.x, y: c.y)
                    }
                case .thinking:
                    Ring(color: Theme.Palette.canopy, width: 2.6, dash: [0.1, 6.5]).rotationEffect(.degrees(reduce ? 0 : time * 110)).position(x: c.x, y: c.y)
                case .working:
                    if !reduce {
                        let ph = (time / 1.4).truncatingRemainder(dividingBy: 1)
                        Ring(color: Theme.Palette.canopy, width: 2.2).frame(width: 12, height: 12).scaleEffect(0.35 + 2.6 * ph).opacity(1 - ph).position(x: 3, y: 3)
                    }
                case .paused, .waiting:
                    Ring(color: Theme.Palette.hold, width: 2.4, trim: 0.72).rotationEffect(.degrees(reduce ? 0 : time * 220)).position(x: c.x, y: c.y)
                case .error:
                    let ph = reduce ? 1 : (time / 1.6).truncatingRemainder(dividingBy: 1)
                    Ring(color: Theme.Palette.cutaway, width: 2.4, trim: min(1, ph / 0.7)).rotationEffect(.degrees(-90))
                        .opacity(ph < 0.7 ? 1 : 1 - (ph - 0.7) / 0.3).position(x: c.x, y: c.y)
                case .done:
                    let ph = min(1, max(0, (burst ?? 1) / 0.7))
                    Ring(color: Theme.Palette.landed, width: 2.6, dash: [0.1, 6.5]).scaleEffect(0.6 + 0.7 * ph).opacity(burst == nil ? 0 : 1 - ph).position(x: c.x, y: c.y)
                }
            }
            // Body: the arrow, the same in every state; only its colour and what goes around it change.
            ArrowShape().fill(LinearGradient(colors: tone ? [.white, Theme.Palette.canopyHi, Theme.Palette.canopy] : Theme.Gradient.colors(for: state),
                                             startPoint: .topLeading, endPoint: .bottomTrailing))
            ArrowShape().stroke(.white.opacity(0.95), style: StrokeStyle(lineWidth: 1.5, lineJoin: .round))
            if Theme.Accessibility.increaseContrast { ArrowShape().stroke(Theme.Palette.ink.opacity(0.7), lineWidth: 2.6) }
        }
        .frame(width: 28, height: 28)
        .compositingGroup()
        .shadow(color: glow.0, radius: glow.1, y: glow.2)
        .scaleEffect(1 + 0.035 * breath, anchor: UnitPoint(x: 16 / 28, y: 16 / 28))
        .offset(y: -1.5 * breath)
        .animation(.spring(response: 0.38, dampingFraction: 0.7), value: state)
        .accessibilityHidden(true)
    }
}

extension BuddyState {
    var usesCanopy: Bool { !(self == .waiting || self == .paused || self == .error || self == .done) }
}

/// A light band sweeping across at 115 degrees every 1.1 s.
struct ShimmerBand: View {
    let time: Double
    var body: some View {
        let phase: Double = time.truncatingRemainder(dividingBy: 1.1) / 1.1
        let colors: [Color] = [Color.clear, Color.white.opacity(0.8), Theme.Palette.sky.opacity(0.5), Color.clear]
        let x: CGFloat = -24 + 48 * CGFloat(phase)
        return LinearGradient(colors: colors, startPoint: .leading, endPoint: .trailing)
            .frame(width: 14, height: 48)
            .rotationEffect(.degrees(25))
            .offset(x: x)
            .frame(width: 28, height: 28)
    }
}

/// Capsule under the buddy: state dot, word, stop button.
public struct LabelPill: View {
    public let state: BuddyState
    public let text: String
    public var time: Double = 0
    public var onStop: () -> Void

    public init(state: BuddyState, text: String, time: Double = 0, onStop: @escaping () -> Void) {
        self.state = state
        self.text = text
        self.time = time
        self.onStop = onStop
    }

    public var body: some View {
        HStack(spacing: 7) {
            Circle().fill(state.dot).frame(width: 6, height: 6)
                .opacity(state == .listening ? 0.55 + 0.45 * cos(2 * .pi * time / 1.2) : 1)
            labelText
            Button(action: onStop) {
                ZStack {
                    Circle().fill(Theme.Palette.ink.opacity(0.10))
                    RoundedRectangle(cornerRadius: 1.5).fill(Theme.Palette.ink).frame(width: 7, height: 7)
                }
                .frame(width: 18, height: 18)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Stop task")
        }
        .padding(.leading, 10)
        .padding(.trailing, 4)
        .frame(height: 26)
        .floatingSurface(Capsule(), material: .ultraThinMaterial)
        .fixedSize()
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Corva, \(text)")
    }

    @ViewBuilder var labelText: some View {
        let t = Text(text).font(Theme.Typography.label).foregroundStyle(Theme.Palette.ink)
        if state == .thinking && !Theme.Motion.reduce {
            let phase = time.truncatingRemainder(dividingBy: 1.1) / 1.1
            t.overlay(
                LinearGradient(stops: [.init(color: .clear, location: max(0, phase - 0.25)),
                                       .init(color: Theme.Palette.sky, location: phase),
                                       .init(color: .clear, location: min(1, phase + 0.25))],
                               startPoint: .leading, endPoint: .trailing)
                    .mask(t)
            )
        } else {
            t.contentTransition(.interpolate)
        }
    }
}

/// Countdown ring + summary + Cancel / Now. Replaces the label pill.
public struct ConfirmPill: View {
    public let summary: String
    public let remaining: Double
    public let total: Double
    public var hovering = false
    public var onApprove: (BuddyModel.ConfirmSource) -> Void
    public var onCancel: () -> Void

    public init(summary: String, remaining: Double, total: Double, hovering: Bool = false,
                onApprove: @escaping (BuddyModel.ConfirmSource) -> Void, onCancel: @escaping () -> Void)
    {
        self.summary = summary
        self.remaining = remaining
        self.total = total
        self.hovering = hovering
        self.onApprove = onApprove
        self.onCancel = onCancel
    }

    public var body: some View {
        let secs = Int(remaining.rounded(.up))
        HStack(spacing: 8) {
            ZStack {
                Circle().stroke(hovering ? Theme.Palette.hold.opacity(0.2) : Theme.Palette.ink.opacity(0.12), lineWidth: 2.2)
                Circle().trim(from: 0, to: total > 0 ? remaining / total : 0)
                    .stroke(Theme.Palette.hold, style: StrokeStyle(lineWidth: 2.2, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                Text("\(secs)").font(Theme.Typography.monoStrong).foregroundStyle(Theme.Palette.ink)
            }
            .frame(width: 22, height: 22)
            Text(summary).font(Theme.Typography.label).foregroundStyle(Theme.Palette.ink).lineLimit(1)
            Text("in \(secs) s").font(Theme.Typography.callout.monospacedDigit()).foregroundStyle(Theme.Palette.ink2)
            Rectangle().fill(Theme.Palette.hairlineStrong).frame(width: 0.5, height: 18)
            Button("Cancel", action: onCancel)
                .buttonStyle(PillTextButton(color: Theme.Palette.ink, filled: true))
                .keyboardShortcut(.cancelAction)
            // No Return shortcut: a Return still on its way from the agent's
            // own typed line must never approve. Esc still cancels.
            Button("Now") { onApprove(Self.buttonSource()) }
                .buttonStyle(PillTextButton(color: Theme.Palette.canopy, filled: false))
        }
        .padding(.leading, 6)
        .padding(.trailing, 6)
        .frame(height: 34)
        .floatingSurface(Capsule(), material: .ultraThinMaterial)
        .fixedSize()
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Corva wants to \(summary.lowercased()) in \(secs) seconds")
        .accessibilityAction(named: "Cancel", onCancel)
        .accessibilityAction(named: "Do it now") { onApprove(.accessibility) }
    }

    /// A click, or a key on the focused button (full keyboard access).
    static func buttonSource() -> BuddyModel.ConfirmSource {
        switch (NSApp as NSApplication?)?.currentEvent?.type {
        case .keyDown?, .keyUp?: return .key
        default: return .click
        }
    }
}

struct PillTextButton: ButtonStyle {
    let color: Color
    let filled: Bool
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.Typography.label)
            .foregroundStyle(color)
            .padding(.horizontal, 9)
            .frame(height: 22)
            .background(Capsule().fill(filled ? Theme.Palette.ink.opacity(configuration.isPressed ? 0.14 : 0.07) : .clear))
            .contentShape(Capsule())
    }
}

/// Rounded bubble with a tail toward the buddy.
public struct BubbleShape: Shape {
    public var tailOnLeft: Bool
    public func path(in r: CGRect) -> Path {
        let tail: CGFloat = 8
        let rect = CGRect(x: tailOnLeft ? r.minX + tail : r.minX, y: r.minY, width: r.width - tail, height: r.height)
        var p = Path(roundedRect: rect, cornerRadius: min(Theme.Radius.bubble, rect.height / 2), style: .continuous)
        let cy = r.midY
        if tailOnLeft {
            p.move(to: CGPoint(x: rect.minX + 1, y: cy - 5))
            p.addQuadCurve(to: CGPoint(x: r.minX, y: cy), control: CGPoint(x: rect.minX - 2, y: cy - 1))
            p.addQuadCurve(to: CGPoint(x: rect.minX + 1, y: cy + 5), control: CGPoint(x: rect.minX - 2, y: cy + 1))
        } else {
            p.move(to: CGPoint(x: rect.maxX - 1, y: cy - 5))
            p.addQuadCurve(to: CGPoint(x: r.maxX, y: cy), control: CGPoint(x: rect.maxX + 2, y: cy - 1))
            p.addQuadCurve(to: CGPoint(x: rect.maxX - 1, y: cy + 5), control: CGPoint(x: rect.maxX + 2, y: cy + 1))
        }
        return p
    }
}

public struct SpeechBubble: View {
    public let bubble: BuddyModel.Bubble
    public let time: Double
    public let tailOnLeft: Bool

    public var body: some View {
        let shown = String(bubble.text.prefix(bubble.visible(at: time)))
        HStack(spacing: 1) {
            Text(shown)
                .font(Theme.Typography.bubble)
                .foregroundStyle(bubble.style == .transcript ? Theme.Palette.ink2 : Theme.Palette.ink)
            if bubble.style == .transcript {
                Rectangle().fill(Theme.Palette.canopy).frame(width: 1.5, height: 15)
                    .opacity(time.truncatingRemainder(dividingBy: 1) < 0.5 ? 1 : 0)
            }
        }
        .lineLimit(4)
        .frame(maxWidth: 240 - 24, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
        .padding(.vertical, 9)
        .padding(.leading, 12 + (tailOnLeft ? 8 : 0))
        .padding(.trailing, 12 + (tailOnLeft ? 0 : 8))
        .floatingSurface(BubbleShape(tailOnLeft: tailOnLeft), material: .regularMaterial)
        .opacity(bubble.opacity(at: time))
        .offset(y: -4 * (1 - bubble.opacity(at: time)))
        .accessibilityHidden(true)
    }
}

/// A thick ring with a white line around it, the same edge the arrow has.
struct Ring: View {
    var color: Color
    var width: CGFloat
    var trim: CGFloat = 1
    var dash: [CGFloat] = []
    var body: some View {
        let t = max(0.001, trim)
        ZStack {
            Circle().trim(from: 0, to: t).stroke(.white, style: StrokeStyle(lineWidth: width + 1.8, lineCap: .round, dash: dash))
            Circle().trim(from: 0, to: t).stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round, dash: dash))
        }
        .frame(width: 32, height: 32)
    }
}
