/**
 * Interaction motion. Framework-free so it never fights React:
 * - scroll-reveal for cards and table rows (via data attributes React never touches)
 * - an expanding orange ring wherever you click or tap
 * - a scroll progress bar, a header shadow once the page moves, and background icon parallax
 * Everything is skipped when the user prefers reduced motion.
 */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const REVEAL = ['.nexora-card', 'main tbody tr', '.nx-reveal'].join(',')

function init() {
  const root = document.documentElement

  /* ---------- scroll reveal ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const seen = new WeakSet<Element>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const el = e.target as HTMLElement
          el.dataset.rv = 'in'
          io.unobserve(el)
          // once settled, drop the staggered transition so hover effects react instantly
          const wait = 750 + (parseInt(el.style.getPropertyValue('--rv-delay')) || 0)
          setTimeout(() => {
            if (el.dataset.rv === 'in') el.dataset.rv = 'done'
          }, wait)
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -5% 0px' },
    )
    const tag = (scope: ParentNode) => {
      let n = 0
      scope.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (seen.has(el)) return
        seen.add(el)
        // nested cards, drawers and header chrome stay put
        if (el.closest('aside, header, dialog, .nx-drawer') || el.parentElement?.closest('.nexora-card')) return
        const row = el.matches('tbody tr')
        el.style.setProperty('--rv-delay', (row ? Math.min(n, 10) * 28 : Math.min(n, 6) * 70) + 'ms')
        el.dataset.rv = ''
        io.observe(el)
        n++
      })
    }
    tag(document)
    let queued = false
    new MutationObserver(() => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        queued = false
        tag(document)
      })
    }).observe(document.getElementById('root')!, { childList: true, subtree: true })
  }

  /* ---------- cursor glow: tell each card where the pointer is ---------- */
  if (!reduce) {
    let glowRaf = 0
    window.addEventListener(
      'pointermove',
      (e) => {
        if (glowRaf) return
        glowRaf = requestAnimationFrame(() => {
          glowRaf = 0
          const card = (e.target as HTMLElement | null)?.closest?.('.nexora-card') as HTMLElement | null
          if (!card) return
          const r = card.getBoundingClientRect()
          card.style.setProperty('--mx', e.clientX - r.left + 'px')
          card.style.setProperty('--my', e.clientY - r.top + 'px')
        })
      },
      { passive: true },
    )
  }

  /* ---------- click / tap ring ---------- */
  if (!reduce) {
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button > 0) return
        const target = e.target as Element
        if (!target.closest('button, a, tr, summary, [role="button"], label')) return
        const ring = document.createElement('span')
        ring.className = 'click-ring'
        ring.style.left = e.clientX + 'px'
        ring.style.top = e.clientY + 'px'
        document.body.appendChild(ring)
        ring.addEventListener('animationend', () => ring.remove(), { once: true })
        setTimeout(() => ring.remove(), 900)
      },
      { passive: true },
    )
  }

  /* ---------- scroll progress, header shadow, backdrop parallax ---------- */
  const bar = document.createElement('div')
  bar.className = 'scroll-progress'
  bar.setAttribute('aria-hidden', 'true')
  document.body.appendChild(bar)

  let backdrop: HTMLElement | null = null
  const drift = (mx?: number, my?: number) => {
    backdrop = backdrop && backdrop.isConnected ? backdrop : document.querySelector<HTMLElement>('.backdrop')
    if (!backdrop || reduce) return
    backdrop.style.setProperty('--sy', String(Math.min(window.scrollY, 2400)))
    if (mx !== undefined) backdrop.style.setProperty('--mx', mx.toFixed(3))
    if (my !== undefined) backdrop.style.setProperty('--my', my.toFixed(3))
  }
  let moving = false
  window.addEventListener(
    'pointermove',
    (e) => {
      if (moving || e.pointerType === 'touch') return
      moving = true
      requestAnimationFrame(() => {
        moving = false
        drift((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2)
      })
    },
    { passive: true },
  )

  let ticking = false
  const onScroll = () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      ticking = false
      const max = root.scrollHeight - window.innerHeight
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')'
      root.toggleAttribute('data-scrolled', window.scrollY > 6)
      drift()
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  onScroll()
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
