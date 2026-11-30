// Behaviour for the openNutrition site: theme button, phone menu, copy buttons, the contents
// column on the docs page and the scroll reveals. Each piece fails soft: every page is complete
// and readable without this file. One request to this site (/app/version.json for the APK button), no cookies, no tracking.
(() => {
  const root = document.documentElement

  // 1. Theme. The system decides; the button overrides and the choice is kept in this browser.
  //    ?theme=light or ?theme=dark forces one for a single view (used for screenshots).
  const store = { get: () => { try { return localStorage.getItem('theme') } catch (e) { return null } }, set: v => { try { localStorage.setItem('theme', v) } catch (e) {} } }
  const forced = new URLSearchParams(location.search).get('theme')
  const saved = forced === 'light' || forced === 'dark' ? forced : store.get()
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved
  const isLight = () => root.dataset.theme ? root.dataset.theme === 'light' : matchMedia('(prefers-color-scheme: light)').matches
  const meta = document.querySelector('meta[name="theme-color"]')
  const paint = () => { if (meta) meta.content = isLight() ? '#ffffff' : '#000000' }
  paint()
  document.querySelectorAll('.theme-btn').forEach(b => {
    const label = () => b.setAttribute('aria-label', isLight() ? 'Switch to dark theme' : 'Switch to light theme')
    label()
    b.addEventListener('click', () => { const next = isLight() ? 'dark' : 'light'; root.dataset.theme = next; store.set(next); label(); paint() })
  })

  // 2. Phone menu
  const menu = document.querySelector('.menu-btn'), nav = document.getElementById('nav')
  if (menu && nav) {
    const set = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)) }
    menu.addEventListener('click', () => set(!nav.classList.contains('open')))
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus() } })
    document.addEventListener('click', e => { if (!e.target.closest('.top')) set(false) })
  }

  // 3. Copy buttons on code blocks
  document.querySelectorAll('.code').forEach(box => {
    const pre = box.querySelector('pre'); if (!pre) return
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy'
    b.setAttribute('aria-label', 'Copy this code')
    b.addEventListener('click', async () => {
      const text = pre.innerText.replace(/\n$/, '')
      let ok = false
      try { await navigator.clipboard.writeText(text); ok = true } catch (e) {
        const r = document.createRange(); r.selectNodeContents(pre)
        const s = getSelection(); s.removeAllRanges(); s.addRange(r)
        try { ok = document.execCommand('copy') } catch (e2) {}
      }
      b.textContent = ok ? 'Copied' : 'Select and copy'; b.classList.toggle('done', ok)
      setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done') }, 1600)
    })
    box.classList.add('has-copy'); box.appendChild(b)
  })

  // 4. Contents column: open on wide screens, a closed drawer on phones, and the section
  //    under the reader lights up (green words only).
  const toc = document.querySelector('.toc')
  if (toc) {
    const wide = matchMedia('(min-width: 961px)')
    const sync = () => { toc.open = wide.matches }
    sync(); wide.addEventListener('change', sync)
    toc.addEventListener('click', e => { if (e.target.closest('a') && !wide.matches) toc.open = false })
    const links = [...toc.querySelectorAll('a[href^="#"]')]
    const heads = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean)
    if ('IntersectionObserver' in window && heads.length) {
      const seen = new Set()
      const io = new IntersectionObserver(es => {
        es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))
        const cur = heads.filter(h => seen.has(h))[0] || null
        if (cur) links.forEach(a => { const on = a.getAttribute('href') === '#' + cur.id; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current') })
      }, { rootMargin: '-84px 0px -65% 0px' })
      heads.forEach(h => io.observe(h))
    }
  }

  // 5. Reveal on scroll. Not with reduced motion, not for a forced-theme view (screenshots), and
  //    never hiding anything unless this ran. An observer always reports once per element; if that
  //    first report does not arrive, everything is simply shown.
  const rv = document.querySelectorAll('.rv')
  if (rv.length && !forced && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('js-rv')
    let heard = false
    const io = new IntersectionObserver(es => { heard = true; es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }) }, { rootMargin: '0px 0px -6% 0px' })
    rv.forEach(el => io.observe(el))
    setTimeout(() => { if (!heard) root.classList.remove('js-rv') }, 1500)
  }

  // Get it: the APK button points at the current APK named in /app/version.json (the same file the
  // in-app updater reads), so a new release never needs an edit here. Without it: the /app/ folder.
  const apk = document.getElementById('apk-link')
  if (apk) fetch('/app/version.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => {
    const a = v && v.android
    if (!a || !a.url) return
    apk.href = a.url
    const meta = document.getElementById('apk-meta')
    if (meta) meta.textContent = 'Version ' + a.version + ', ' + Math.round(a.size / 1e6) + ' MB. Android 7 or newer.'
  }).catch(() => {})
})()
