// Keep provider credentials in this tab. Load one catalog at a time.
export async function xtream(server, username, password, kind, signal) {
  const base = server.replace(/\/+$/, '')
  const auth = encodeURIComponent(username) + '/' + encodeURIComponent(password)
  async function api(action, extra = {}) {
    const query = new URLSearchParams({username, password, action, ...extra})
    const response = await fetch(base + '/player_api.php?' + query, {signal, cache:'no-store'})
    if (!response.ok) throw new Error('Provider request failed (' + response.status + ').')
    return response.json()
  }
  const [groupRows, rows] = await Promise.all([
    api('get_' + kind + '_categories'),
    api(kind === 'series' ? 'get_series' : 'get_' + kind + '_streams')
  ])
  if (!Array.isArray(rows)) throw new Error('Check the Xtream server and account.')
  const categories = new Map()
  if (Array.isArray(groupRows)) {
    for (const row of groupRows) categories.set(String(row.category_id), row.category_name)
  }
  function media(type, id, extension) {
    return [base, type, auth, encodeURIComponent(id) + '.' + encodeURIComponent(extension)].join('/')
  }
  function item(row, index) {
    const id = row.series_id ?? row.stream_id
    const channel = {
      key: JSON.stringify([base, kind, id]),
      id: row.epg_channel_id || '',
      name: row.name || String(id),
      group: categories.get(String(row.category_id)) || 'Uncategorized',
      logo: row.cover || row.stream_icon || '',
      number: index + 1
    }
    if (kind === 'series') {
      channel.episodes = async () => {
        const data = await api('get_series_info', {series_id:id})
        const episodes = []
        for (const season of Object.values(data.episodes || {})) {
          if (!Array.isArray(season)) continue
          for (const episode of season) {
            episodes.push({
              name: 'S' + episode.season + ' E' + episode.episode_num + ' · ' + (episode.title || channel.name),
              url: media('series', episode.id, episode.container_extension || 'mp4')
            })
          }
        }
        return episodes
      }
    } else {
      channel.url = kind === 'live' ? media('live', id, 'm3u8') : media('movie', id, row.container_extension || 'mp4')
    }
    return channel
  }
  return rows.map(item)
}
