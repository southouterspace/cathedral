/** Work lands on main switched off. `?flags=bay` turns it on in this browser, `?flags=` turns it off again. */
const KEY = 'cathedral.flags'
export function flag(name: 'bay'): boolean {
  try {
    const asked = new URLSearchParams(location.search).get('flags')
    if (asked !== null) localStorage.setItem(KEY, asked)
    return (localStorage.getItem(KEY) ?? '').split(',').includes(name)
  } catch { return false }
}
