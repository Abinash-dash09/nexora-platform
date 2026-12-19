import {
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  Clock3,
  FileText,
  Fingerprint,
  Gift,
  GraduationCap,
  Handshake,
  IdCard,
  Laptop,
  Network,
  Plane,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { CSSProperties } from 'react'

/**
 * Decorative HR-themed icon chips that float behind the page.
 * x / y are viewport percentages, s is the chip size in px, d is the parallax depth (0-1),
 * v is the look: 0 soft, 1 solid orange, 2 black. All of it is aria-hidden.
 */
const chips: {
  Icon: LucideIcon
  x: number
  y: number
  s: number
  d: number
  v: 0 | 1 | 2
  t: number
}[] = [
  { Icon: Users, x: 14, y: 12, s: 54, d: 0.9, v: 1, t: 0 },
  { Icon: CalendarCheck, x: 36, y: 6, s: 40, d: 0.5, v: 0, t: 1.2 },
  { Icon: Wallet, x: 58, y: 10, s: 46, d: 0.7, v: 0, t: 2.4 },
  { Icon: Fingerprint, x: 80, y: 7, s: 42, d: 0.4, v: 2, t: 0.6 },
  { Icon: BadgeCheck, x: 94, y: 16, s: 50, d: 1, v: 1, t: 3.1 },
  { Icon: Briefcase, x: 7, y: 34, s: 38, d: 0.6, v: 0, t: 1.8 },
  { Icon: ClipboardCheck, x: 27, y: 28, s: 36, d: 0.3, v: 2, t: 2.9 },
  { Icon: Clock3, x: 90, y: 40, s: 44, d: 0.8, v: 0, t: 0.3 },
  { Icon: IdCard, x: 5, y: 58, s: 52, d: 0.9, v: 1, t: 2.1 },
  { Icon: ChartColumn, x: 47, y: 46, s: 34, d: 0.3, v: 0, t: 3.6 },
  { Icon: Award, x: 70, y: 56, s: 40, d: 0.6, v: 2, t: 1.5 },
  { Icon: UserPlus, x: 96, y: 66, s: 38, d: 0.5, v: 0, t: 2.7 },
  { Icon: Building2, x: 20, y: 78, s: 46, d: 0.7, v: 0, t: 0.9 },
  { Icon: Plane, x: 38, y: 90, s: 36, d: 0.4, v: 1, t: 3.3 },
  { Icon: GraduationCap, x: 56, y: 80, s: 48, d: 1, v: 0, t: 1.1 },
  { Icon: ShieldCheck, x: 78, y: 88, s: 40, d: 0.5, v: 2, t: 2.2 },
  { Icon: Handshake, x: 92, y: 90, s: 52, d: 0.9, v: 1, t: 0.4 },
  { Icon: FileText, x: 12, y: 94, s: 34, d: 0.3, v: 0, t: 3.9 },
  { Icon: Network, x: 66, y: 28, s: 32, d: 0.4, v: 0, t: 1.7 },
  { Icon: Laptop, x: 2, y: 80, s: 36, d: 0.6, v: 2, t: 2.5 },
  { Icon: UserCheck, x: 48, y: 66, s: 34, d: 0.5, v: 1, t: 0.8 },
  { Icon: Gift, x: 84, y: 72, s: 32, d: 0.7, v: 0, t: 3.4 },
]

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <i className="blob b1" />
      <i className="blob b2" />
      <i className="blob b3" />
      {chips.map(({ Icon, x, y, s, d, v, t }, i) => (
        <span
          key={i}
          className={'chip v' + v + (i % 2 ? ' alt' : '')}
          style={
            {
              left: x + '%',
              top: y + '%',
              '--s': s + 'px',
              '--d': d,
              '--t': t + 's',
              '--dur': 7 + ((i * 7) % 6) + 's',
            } as CSSProperties
          }
        >
          <span>
            <Icon size={Math.round(s * 0.5)} strokeWidth={1.9} />
          </span>
        </span>
      ))}
    </div>
  )
}
