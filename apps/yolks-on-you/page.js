const show = () => {
  const l = location.hash === '#ar' ? 'ar' : 'en'
  document.documentElement.lang = l
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'
  const s = document.querySelector('[data-switch]')
  s.textContent = l === 'ar' ? 'English' : 'العربية'
  s.href = l === 'ar' ? '#en' : '#ar'
}
addEventListener('hashchange', show)
show()
