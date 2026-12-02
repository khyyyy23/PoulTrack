export const singaporeDay = value => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone:'Asia/Singapore', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(date).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
const shiftDay = (day, amount) => { const date = new Date(day + 'T00:00:00Z'); date.setUTCDate(date.getUTCDate()+amount); return date.toISOString().slice(0,10) }
export const filterFertilizerHistory = (logs, { period='all', start='', end='', search='' } = {}, now = new Date()) => {
  const today = singaporeDay(now)
  let from='', to=today
  if (period === 'today') from=today
  if (period === 'yesterday') from=to=shiftDay(today,-1)
  if (period === 'week') from=shiftDay(today,-6)
  if (period === 'month') from=shiftDay(today,-29)
  if (period === 'custom') { from=start; to=end }
  const query=search.trim().toLowerCase()
  return logs.filter(log => {
    if (query && !String(log.batchId || '').toLowerCase().includes(query)) return false
    if (period === 'all') return true
    const day=singaporeDay(log.createdAt)
    return day && (!from || day >= from) && (!to || day <= to)
  }).sort((a,b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0))
}
