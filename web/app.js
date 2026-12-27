const $ = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const video = document.querySelector('video')
const tabs = [...document.querySelectorAll('nav button')]
const sample = 'https://cdn.jsdelivr.net/gh/cupcupthai/cungcung@refs/heads/main/mpwtv.m3u8'
$('url').value = sample

let channels = []
let visible = []
let current
let mode = 0
let revision = 0
let engine
let privateSession = false
let guide = new Map()
let loading
const libraries = new Map()

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) || [] }
  catch { return [] }
}
function save(key, items) {
  try { localStorage.setItem(key, JSON.stringify(items)) } catch {}
}
const favorites = new Set(read('favorites'))
let history = read('recent')

function http(value, base) {
  if (!value) return ''
  try {
    const url = new URL(value, base)
    if (['http:', 'https:'].includes(url.protocol)) return url.href
  } catch {}
  return ''
}

function appendRows() {
  const list = $('channels')
  const start = list.childElementCount
  for (const channel of visible.slice(start, start + 60)) {
    const row = document.createElement('button')
    row.className = 'channel'
    row.setAttribute('aria-current', channel === current)
    const badge = document.createElement('b')
    badge.textContent = channel.number
    if (channel.logo) {
      const logo = new Image()
      logo.loading = 'lazy'
      logo.alt = ''
      logo.onerror = () => { badge.textContent = channel.number }
      logo.src = channel.logo
      badge.replaceChildren(logo)
    }
    const name = document.createElement('span')
    name.textContent = channel.name
    row.append(badge, name)
    row.onclick = () => play(channel)
    list.append(row)
  }
}
$('channels').onscroll = event => {
  const list = event.target
  if (list.scrollTop + list.clientHeight > list.scrollHeight - 240) appendRows()
}

function filter() {
  const query = $('search').value.trim().toLowerCase()
  const group = $('group').value
  const recent = new Map(history.map((id, index) => [id, index]))
  visible = channels.filter(channel =>
    (!group || channel.group === group) &&
    (!mode || (mode === 1 ? favorites : recent).has(channel.key)) &&
    channel.name.toLowerCase().includes(query))
  if (mode === 2) visible.sort((a,b) => recent.get(a.key) - recent.get(b.key))
  $('count').textContent = visible.length
  $('channels').replaceChildren()
  if (!visible.length) $('channels').textContent = 'No channels here'
  appendRows()
}
$('search').oninput = $('group').onchange = filter
tabs.forEach((button, index) => {
  button.onclick = () => {
    mode = index
    tabs.forEach(tab => tab.setAttribute('aria-pressed', tab === button))
    filter()
  }
})

function library(path) {
  if (!libraries.has(path)) {
    libraries.set(path, new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = path
      script.onload = resolve
      script.onerror = () => { libraries.delete(path); reject() }
      document.head.append(script)
    }))
  }
  return libraries.get(path)
}

function stop() {
  revision++
  $('episodes').hidden = true
  $('episodes').replaceChildren()
  $('episodes').onchange = null
  current = null
  engine?.destroy()
  engine = null
  video.removeAttribute('src')
  video.load()
  $('idle').hidden = false
  $('stop').hidden = $('star').hidden = true
  $('category').textContent = 'LIVE TV'
  $('name').textContent = 'Ready to watch'
  $('status').textContent = ''
  $('programs').replaceChildren()
  document.querySelector('.channel[aria-current=true]')?.setAttribute('aria-current', false)
}
$('stop').onclick = stop
function updateStar() {
  $('star').textContent = favorites.has(current.key) ? 'Unfavorite' : 'Favorite'
}
$('star').onclick = () => {
  if (favorites.has(current.key)) favorites.delete(current.key)
  else favorites.add(current.key)
  save('favorites', [...favorites])
  updateStar()
  if (mode === 1) filter()
}

function unavailable() {
  if (current) $('status').textContent = 'Stream unavailable. This channel may require provider access, special headers or a different codec.'
}
video.onerror = unavailable
video.onplaying = () => {
  if (!current) return
  $('status').textContent = ''
  if (!privateSession && history[0] !== current.key) {
    history = [current.key, ...history.filter(id => id !== current.key)].slice(0, 100)
    save('recent', history)
    if (mode === 2) filter()
  }
}

async function play(channel) {
  stop()
  current = channel
  $('idle').hidden = true
  $('stop').hidden = $('star').hidden = false
  $('name').textContent = channel.name
  $('category').textContent = channel.group
  $('status').textContent = 'Connecting…'
  $('channels').children[visible.indexOf(channel)]?.setAttribute('aria-current', true)
  updateStar()
  showGuide()
  if (channel.episodes) {
    const request = revision
    try {
      const episodes = await channel.episodes()
      if (request !== revision) return
      if (!episodes.length) throw new Error()
      const select = $('episodes')
      episodes.forEach((episode,index) => select.add(new Option(episode.name, index)))
      select.hidden = false
      select.onchange = () => stream(episodes[select.value].url)
      select.onchange()
    } catch {
      if (request === revision) unavailable()
    }
    return
  }
  stream(channel.url)
}

async function stream(url) {
  const request = ++revision
  engine?.destroy()
  engine = null
  video.removeAttribute('src')
  video.load()
  const path = new URL(url).pathname.toLowerCase()
  try {
    if (path.endsWith('.mpd')) {
      await library('dash.all.min.js')
      if (revision !== request) return
      engine = window.dashjs.MediaPlayer().create()
      engine.updateSettings({streaming:{buffer:{bufferTimeDefault:6,bufferTimeAtTopQuality:10,bufferToKeep:3}}})
      engine.on(window.dashjs.MediaPlayer.events.ERROR, unavailable)
      engine.initialize(video, url, true)
      return
    }
    if (window.MediaSource && !/\.(mp4|webm|mp3|ogg|m4v|mkv|avi|mov)$/.test(path)) {
      await library('hls.min.js')
      if (revision !== request) return
      if (!window.Hls.isSupported()) {
        video.src = url
        await video.play()
        return
      }
      engine = new window.Hls({
        capLevelToPlayerSize:true, maxBufferLength:8, maxMaxBufferLength:12,
        maxBufferSize:8 * 1024 * 1024, backBufferLength:3
      })
      engine.on(window.Hls.Events.ERROR, (_, data) => { if (data.fatal) unavailable() })
      engine.loadSource(url)
      engine.attachMedia(video)
    } else video.src = url
    await video.play()
  } catch (error) {
    if (revision !== request) return
    if (error?.name === 'NotAllowedError') $('status').textContent = 'Press play to start.'
    else unavailable()
  }
}

function xmlTime(value) {
  const match = value?.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/)
  if (!match) return NaN
  const [,year,month,day,hour,minute,second='00',zone='Z'] = match
  return Date.parse(year+'-'+month+'-'+day+'T'+hour+':'+minute+':'+second+zone)
}
async function readGuide(blob, items) {
  const bytes = new Uint8Array(await blob.slice(0,2).arrayBuffer())
  const xml = bytes[0] === 31 && bytes[1] === 139
    ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text()
    : await blob.text()
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('Invalid XMLTV file.')
  const ids = new Set(items.map(channel => channel.id).filter(Boolean))
  const result = new Map()
  const now = Date.now()
  for (const node of doc.getElementsByTagName('programme')) {
    const id = node.getAttribute('channel')
    if (!ids.has(id)) continue
    const start = xmlTime(node.getAttribute('start'))
    const end = xmlTime(node.getAttribute('stop'))
    if (!(end > now && start < now + 86400000)) continue
    if (!result.has(id)) result.set(id, [])
    result.get(id).push({start, end, title:node.querySelector('title')?.textContent})
  }
  for (const shows of result.values()) shows.sort((a,b) => a.start - b.start)
  return result
}
function showGuide() {
  $('programs').replaceChildren()
  if (!current) return
  const now = Date.now()
  for (const show of (guide.get(current.id) || []).filter(show => show.end > now).slice(0,2)) {
    const line = document.createElement('p')
    line.textContent = (show.start <= now ? 'Now' : new Date(show.start).toLocaleTimeString()) + ' · ' + show.title
    $('programs').append(line)
  }
}
setInterval(showGuide, 60000)

$('kind').onchange = () => {
  const account = Boolean($('kind').value)
  $('account').hidden = !account
  $('playlist').hidden = account
  $('url').disabled = account
  $('server').disabled = !account
}
$('kind').onchange()

async function loadAccount(kind, signal) {
  const server = http($('server').value)
  if (!server || !$('user').value || !$('password').value) throw new Error('Enter your server, username and password.')
  const {xtream} = await import('./xtream.js')
  const items = await xtream(server, $('user').value, $('password').value, kind, signal)
  for (const item of items) item.logo = http(item.logo, server)
  return items
}

async function loadPlaylist(signal) {
  const file = $('file').files[0]
  let base
  let source = file
  if (!file) {
    const address = http($('url').value)
    if (!address) throw new Error('Enter an HTTP playlist URL or select a file.')
    const response = await fetch(address, {signal})
    if (!response.ok) throw new Error('Playlist request failed ('+response.status+').')
    base = response.url
    source = await response.blob()
  }
  if (source.size > 33554432) throw new Error('Playlist exceeds 32 MiB.')
  const result = await fetch('cgi-bin/catalog', {method:'POST',body:source,signal})
  if (!result.ok) throw new Error('Playlist import failed.')
  const catalog = await result.json()
  const sourceName = base ? new URL(base).host : file.name
  const items = []
  for (const entry of catalog.channels) {
    const url = http(entry.url, base)
    if (!url) continue
    const key = JSON.stringify([sourceName, entry.id || entry.name, entry.group])
    items.push({name:entry.name, group:entry.group, id:entry.id, key, url, logo:http(entry.logo, base), number:items.length+1})
  }
  return items
}

async function load() {
  loading?.abort()
  const controller = new AbortController()
  loading = controller
  const signal = controller.signal
  $('error').textContent = ''
  $('load').disabled = true
  try {
    const kind = $('kind').value
    const items = kind ? await loadAccount(kind, signal) : await loadPlaylist(signal)
    if (!items.length) throw new Error('No HTTP channels in this playlist.')
    const guideFile = $('guide').files[0]
    const programs = guideFile ? await readGuide(guideFile, items) : new Map()
    if (signal.aborted) return
    stop()
    channels = items
    guide = programs
    privateSession = $('private').checked
    $('search').value = ''
    $('group').replaceChildren(new Option('All groups',''))
    for (const name of new Set(items.map(item => item.group))) $('group').add(new Option(name,name))
    tabs[0].click()
    $('load').disabled = false
    dialog.close()
  } catch (error) {
    if (signal.aborted) return
    const message = error instanceof TypeError ? 'Unable to fetch playlist. Try a local file or a URL with CORS enabled.' : error.message
    $('error').textContent = message
    if (!dialog.open) {
      $('name').textContent = 'Could not load channels'
      $('status').textContent = message
    }
  } finally {
    if (controller === loading) $('load').disabled = false
  }
}
$('source').onclick = () => dialog.showModal()
$('close').onclick = () => dialog.close()
dialog.onclose = () => {
  if ($('load').disabled) loading?.abort()
}
dialog.querySelector('form').onsubmit = event => { event.preventDefault(); load() }
load()
