// Shapes.java: the curved and grouped Swing parts behind a designer's style (spec/style.ts) on
// TAKX. Plain Java2D, so it looks the same under any Swing look and feel.

import { PHONE, STYLE_NAMES } from '../spec/style';
import type { Project } from '../spec/types';
import { HEADER_NOTE, lookOf } from './common';

const col = (c: string) => `new Color(0x${c.slice(1).toUpperCase()})`;

/** '' when the project has no style */
export function shapesJava(p: Project, pkg: string): string {
  const style = p.theme?.style;
  if (!style) return '';
  const phone = style === 'phone';
  const l = lookOf(p);
  const accent = l.accent ? col(l.accent) : phone ? col(PHONE.accent) : 'ui("Component.linkColor", new Color(0x589DF6))';
  const consts: [string, string][] = [
    ['ACCENT', accent],
    ['PRIMARY', l.primary ? col(l.primary) : phone ? col(PHONE.primary) : 'ui("Button.default.background", new Color(0x365880))'],
    ['PRIMARY_TEXT', l.primaryText ? col(l.primaryText) : 'Color.WHITE'],
    ['DANGER', col(phone ? PHONE.danger : '#c62828')],
    ['SWITCH_ON', phone ? col(PHONE.on) : 'ACCENT'],
    ['SWITCH_OFF', col(phone ? PHONE.track : '#555555')],
    // rounded: see-through white over whatever color TAKX gives the panel
    ['BUTTON', phone ? col(PHONE.button) : 'new Color(255, 255, 255, 38)'],
    ['INPUT', phone ? col(PHONE.group) : 'new Color(255, 255, 255, 24)'],
    ['GROUP', phone ? col(PHONE.group) : 'new Color(255, 255, 255, 15)'],
    ...(phone ? [['LINE', col(PHONE.line)], ['TEXT', col(PHONE.fg)], ['MUTED', col(PHONE.muted)], ['BACKGROUND', col(PHONE.bg)], ['SEGMENT', col(PHONE.segment)], ['SEGMENT_ON', col(PHONE.thumb)]] as [string, string][] : []),
  ];
  return `package ${pkg};

import java.awt.AlphaComposite;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Component;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import javax.swing.BorderFactory;
import javax.swing.BoxLayout;
import javax.swing.Icon;
import javax.swing.JButton;
import javax.swing.JCheckBox;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JRadioButton;
import javax.swing.JScrollPane;
import javax.swing.SwingConstants;
import javax.swing.UIManager;
import javax.swing.plaf.UIResource;

/** The designer's style, "${STYLE_NAMES[style]}": curved buttons, boxes and switches${phone ? ', and rows gathered into groups' : ''}. ${HEADER_NOTE} */
@SuppressWarnings({"unused", "serial"})
public final class Shapes {

${consts.map(([k, v]) => `    public static final Color ${k} = ${v};`).join('\n')}

    private Shapes() {}

    private static Color ui(String key, Color fallback) { Color c = UIManager.getColor(key); return c == null ? fallback : c; }

    private static void fill(Graphics g, Component c, Color color, int radius, boolean faded) {
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        if (faded) g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.6f));
        g2.setColor(color);
        int arc = Math.min(radius * 2, c.getHeight());
        g2.fillRoundRect(0, 0, c.getWidth(), c.getHeight(), arc, arc);
        g2.dispose();
    }

    /** A curved button. It dims while pressed and shows a ring when it has keyboard focus. */
    public static final class Button extends JButton {
        public Button(String text, Color fill, Color ink) {
            super(text);
            setBackground(fill);
            setForeground(ink);
            setContentAreaFilled(false);
            setBorderPainted(false);
            setFocusPainted(false);
            setOpaque(false);
            setFont(getFont().deriveFont(Font.BOLD));
            setBorder(BorderFactory.createEmptyBorder(${phone ? '13, 18, 13, 18' : '11, 20, 11, 20'}));
        }
        @Override protected void paintComponent(Graphics g) {
            fill(g, this, getBackground(), ${phone ? 12 : 999}, getModel().isPressed() || !isEnabled());
            if (isFocusOwner()) {
                Graphics2D g2 = (Graphics2D) g.create();
                g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                g2.setColor(getForeground());
                int arc = Math.min(${phone ? 24 : 1998}, getHeight());
                g2.drawRoundRect(1, 1, getWidth() - 3, getHeight() - 3, arc, arc);
                g2.dispose();
            }
            super.paintComponent(g);
        }
    }

    /** A panel with curved corners; its background color is the fill. */
    public static class Box extends JPanel {
        private final int radius;
        public Box(int radius, Color fill) { this.radius = radius; setOpaque(false); setBackground(fill); }
        @Override protected void paintComponent(Graphics g) { fill(g, this, getBackground(), radius, false); }
        @Override public Dimension getMaximumSize() { return new Dimension(Integer.MAX_VALUE, getPreferredSize().height); }
    }

    /** A status badge; its background color is the fill. */
    public static class Badge extends JLabel {
        @Override protected void paintComponent(Graphics g) { fill(g, this, getBackground(), ${phone ? 7 : 999}, false); super.paintComponent(g); }
    }

    /** A curved box around a text field or text area. */
    public static JComponent field(JComponent input) {
        Box box = new Box(${phone ? 10 : 14}, INPUT);
        box.setLayout(new BorderLayout());
        box.setBorder(BorderFactory.createEmptyBorder(9, 14, 9, 14));
        box.add(clear(input), BorderLayout.CENTER);
        return box;
    }

    /** Drop an input's own background and border, so the box behind it shows. */
    public static <T extends JComponent> T clear(T c) {
        c.setOpaque(false);
        c.setBorder(null);
        if (c instanceof JScrollPane) {
            JScrollPane s = (JScrollPane) c;
            s.setViewportBorder(null);
            s.getViewport().setOpaque(false);
            if (s.getViewport().getView() instanceof JComponent) clear((JComponent) s.getViewport().getView());
        }
        return c;
    }

    /** An on/off switch. It is a check box, so listeners and keyboard use are the same. */
    public static final class Switch extends JCheckBox {
        public Switch(String text) {
            super(text);
            setOpaque(false);
            setHorizontalTextPosition(SwingConstants.LEFT);
            setIconTextGap(12);
            setIcon(new Track(false));
            setSelectedIcon(new Track(true));
        }
    }
    private static final class Track implements Icon {
        private final boolean on;
        Track(boolean on) { this.on = on; }
        @Override public int getIconWidth() { return 44; }
        @Override public int getIconHeight() { return 26; }
        @Override public void paintIcon(Component c, Graphics g, int x, int y) {
            Graphics2D g2 = (Graphics2D) g.create();
            g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g2.setColor(on ? SWITCH_ON : SWITCH_OFF);
            g2.fillRoundRect(x, y, 44, 26, 26, 26);
            g2.setColor(Color.WHITE);
            g2.fillOval(on ? x + 20 : x + 2, y + 2, 22, 22);
            if (c.isFocusOwner()) g2.drawRoundRect(x, y, 43, 25, 26, 26);
            g2.dispose();
        }
    }
${phone ? `
    /** Neighboring rows in one curved box, split by hairlines. Hidden rows leave no line behind. */
    public static final class Group extends Box {
        public Group() { super(12, GROUP); setLayout(new BoxLayout(this, BoxLayout.Y_AXIS)); }
        @Override protected void paintChildren(Graphics g) {
            super.paintChildren(g);
            g.setColor(LINE);
            boolean first = true;
            for (Component c : getComponents()) {
                if (!c.isVisible()) continue;
                if (!first) g.fillRect(14, c.getY(), getWidth() - 14, 1);
                first = false;
            }
        }
    }

    /** One row of a group: the label on the left and the value on the right, or under the label when it needs the width. */
    public static JComponent row(String label, JComponent value, boolean under) {
        JPanel row = new JPanel(new BorderLayout(14, 6)) {
            @Override public Dimension getMaximumSize() { return new Dimension(Integer.MAX_VALUE, getPreferredSize().height); }
            @Override public Dimension getPreferredSize() { Dimension d = super.getPreferredSize(); return new Dimension(d.width, Math.max(48, d.height)); }
        };
        row.setOpaque(false);
        row.setBorder(under ? BorderFactory.createEmptyBorder(12, 14, 12, 14) : BorderFactory.createEmptyBorder(6, 14, 6, 14));
        if (label != null) row.add(new JLabel(label), under ? BorderLayout.NORTH : BorderLayout.WEST);
        row.add(value, BorderLayout.CENTER);
        return row;
    }

    /** One choice in a bar of a few: raised when it is the chosen one. */
    public static final class Segment extends JRadioButton {
        public Segment(String text) {
            super(text);
            setOpaque(false);
            setHorizontalAlignment(SwingConstants.CENTER);
            setIcon(new Icon() {
                @Override public int getIconWidth() { return 0; }
                @Override public int getIconHeight() { return 0; }
                @Override public void paintIcon(Component c, Graphics g, int x, int y) { }
            });
            setIconTextGap(0);
            setBorder(BorderFactory.createEmptyBorder(8, 8, 8, 8));
        }
        @Override protected void paintComponent(Graphics g) {
            if (isSelected()) fill(g, this, SEGMENT_ON, 7, false);
            super.paintComponent(g);
        }
    }

    /** Light text on the dark background, wherever a component still has the look and feel's own color. */
    public static void dress(Component c) {
        boolean text = c instanceof JLabel || c instanceof JCheckBox || c instanceof JRadioButton;
        if (text && (c.getForeground() == null || c.getForeground() instanceof UIResource)) c.setForeground(TEXT);
        if (c instanceof java.awt.Container) for (Component child : ((java.awt.Container) c).getComponents()) dress(child);
    }
` : ''}}
`;
}
