const menuButton = document.querySelector('.menu-toggle')
const navigation = document.querySelector('#main-nav')
menuButton?.addEventListener('click', () => {
  const open = navigation.classList.toggle('open')
  menuButton.setAttribute('aria-expanded', String(open))
})
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  navigation.classList.remove('open')
  menuButton?.setAttribute('aria-expanded', 'false')
}))
const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target) }
}), { threshold: .12 })
document.querySelectorAll('section').forEach(section => { section.classList.add('fade-in'); observer.observe(section) })
document.querySelector('#year').textContent = String(new Date().getFullYear())
fetch('./download.json', { cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(manifest => {
  if (!manifest || typeof manifest.url !== 'string' || !/^https:\/\//.test(manifest.url) || !manifest.version) return
  document.querySelectorAll('.download-link').forEach(link => {
    link.href = manifest.url
    link.classList.remove('is-disabled')
    link.removeAttribute('aria-disabled')
    link.textContent = link.classList.contains('button') ? `Download for Windows · ${manifest.version} ↓` : `Get InkBook ${manifest.version} ↗`
  })
  document.querySelector('#app-version').textContent = manifest.version
  if (manifest.size) document.querySelector('#installer-size').textContent = manifest.size
  if (manifest.minimumWindows) document.querySelector('#download-meta').textContent = `${manifest.minimumWindows} · 64-bit · Version ${manifest.version}`
}).catch(() => {})
