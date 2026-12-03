import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(path.join(process.cwd(), 'package.json'))
const { chromium, devices } = require('@playwright/test')

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}

const BASE = option('base', 'http://localhost:3158')
const LANG = option('lang', 'es')
const RUNS = Number(option('runs', '5'))
const OUT = option('out', '')
const LABEL = option('label', '')
const PROFILE_NAMES = option('profiles', 'mobile,desktop').split(',')
const DEMOS = option('demos', 'R1,A14').split(',').filter(Boolean)
const EXTRA_CSS = option('css', '')
const WINDOW_MS = Number(option('window', '10000'))
const STEADY_FROM_MS = Number(option('steady', '6000'))
const SETTLE_MAX_MS = 25000

const PROFILES = {
  mobile: {
    cpu: 4,
    tap: true,
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent: devices['Pixel 7'].userAgent,
    },
  },
  desktop: {
    cpu: 1,
    tap: false,
    context: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  },
}

function probe() {
  try {
    sessionStorage.setItem('cw-intro-seen', '1')
  } catch {}
  const m = { lcp: 0, lcpEl: '', cls: 0, longtasks: [], events: [], ready: 0, demoReady: 0, frames: [] }
  Object.defineProperty(window, '__cw059', { value: m, configurable: true })
  const tick = (time) => {
    m.frames.push(time)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const observe = (type, callback, extra) => {
    try {
      new PerformanceObserver((list) => callback(list.getEntries())).observe({ type, buffered: true, ...extra })
    } catch {}
  }
  observe('largest-contentful-paint', (entries) => {
    for (const entry of entries) {
      m.lcp = entry.startTime
      const el = entry.element
      m.lcpEl = el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.getAttribute('class') ? `.${el.getAttribute('class').split(' ')[0]}` : ''}` : ''
    }
  })
  let session = 0
  let first = 0
  let last = 0
  observe('layout-shift', (entries) => {
    for (const entry of entries) {
      if (entry.hadRecentInput) continue
      if (session && entry.startTime - last < 1000 && entry.startTime - first < 5000) session += entry.value
      else {
        session = entry.value
        first = entry.startTime
      }
      last = entry.startTime
      m.cls = Math.max(m.cls, session)
    }
  })
  observe('longtask', (entries) => {
    for (const entry of entries) m.longtasks.push({ s: entry.startTime, d: entry.duration })
  })
  observe(
    'event',
    (entries) => {
      for (const entry of entries) {
        if (entry.interactionId) m.events.push({ n: entry.name, id: entry.interactionId, s: entry.startTime, d: entry.duration, ps: entry.processingStart, pe: entry.processingEnd })
      }
    },
    { durationThreshold: 16 },
  )
  const watchReady = () => {
    const done = () => document.querySelector('[data-cw-assistant-button][data-cw-ready]')
    if (done()) {
      m.ready = performance.now()
      return
    }
    const observer = new MutationObserver(() => {
      if (!m.ready && done()) {
        m.ready = performance.now()
        observer.disconnect()
      }
    })
    observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-cw-ready'], childList: true })
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchReady)
  else watchReady()
}

function median(values) {
  const list = values.filter((value) => typeof value === 'number' && Number.isFinite(value)).sort((a, b) => a - b)
  if (list.length === 0) return null
  const mid = Math.floor(list.length / 2)
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
}

async function settle(page) {
  await page.waitForLoadState('load')
  try {
    await page.waitForLoadState('networkidle', { timeout: SETTLE_MAX_MS })
  } catch {}
  await page.waitForFunction((window) => performance.now() >= window, WINDOW_MS, { timeout: SETTLE_MAX_MS + WINDOW_MS, polling: 200 })
}

async function openPage(browser, profile, external) {
  const context = await browser.newContext({ ...profile.context, colorScheme: 'dark', serviceWorkers: 'block' })
  await context.addInitScript(probe)
  if (EXTRA_CSS) {
    await context.addInitScript((css) => {
      const add = () => {
        const style = document.createElement('style')
        style.textContent = css
        document.head.append(style)
      }
      if (document.head) add()
      else document.addEventListener('DOMContentLoaded', add)
    }, EXTRA_CSS)
  }
  if (option('late', '') === '1') {
    await context.addInitScript(() => {
      window.addEventListener('load', () => {
        void document.fonts.ready.then(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.setAttribute('data-late', ''))),
        )
      })
    })
  }
  const page = await context.newPage()
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (!['localhost', '127.0.0.1'].includes(url.hostname) && !url.protocol.startsWith('data') && !url.protocol.startsWith('blob')) external.add(url.origin + url.pathname)
  })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu })
  return { context, page, cdp }
}

async function loadRun(browser, profile, external) {
  const { context, page, cdp } = await openPage(browser, profile, external)
  await page.goto(`${BASE}/${LANG}/ai-lab`, { waitUntil: 'commit' })
  await page.waitForLoadState('load')
  await page.waitForFunction((from) => performance.now() >= from, STEADY_FROM_MS, { timeout: SETTLE_MAX_MS, polling: 100 })
  const readMetrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((metric) => [metric.name, metric.value]))
  const startMetrics = await readMetrics()
  const startFrames = await page.evaluate(() => ({ count: window.__cw059.frames.length, at: performance.now() }))
  await settle(page)
  const metrics = await readMetrics()
  const endFrames = await page.evaluate(() => ({ count: window.__cw059.frames.length, at: performance.now() }))
  const steadyFrames = endFrames.count - startFrames.count
  const steadySeconds = (endFrames.at - startFrames.at) / 1000
  const steady = {
    fps: steadyFrames / steadySeconds,
    cpuPerFrame: steadyFrames ? ((metrics.ThreadTime - startMetrics.ThreadTime) * 1000) / steadyFrames : null,
    busy: (metrics.TaskDuration - startMetrics.TaskDuration) / steadySeconds,
    cpuShare: (metrics.ThreadTime - startMetrics.ThreadTime) / steadySeconds,
  }
  const data = await page.evaluate((horizon) => {
    const m = window.__cw059
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0
    const nav = performance.getEntriesByType('navigation')[0]
    const scripts = performance
      .getEntriesByType('resource')
      .filter((entry) => /\.js(\?|$)/.test(new URL(entry.name).pathname))
      .map((entry) => ({ name: new URL(entry.name).pathname.split('/').pop(), transfer: entry.transferSize, encoded: entry.encodedBodySize, decoded: entry.decodedBodySize, start: Math.round(entry.startTime) }))
    const styles = performance
      .getEntriesByType('resource')
      .filter((entry) => /\.css(\?|$)/.test(new URL(entry.name).pathname))
      .map((entry) => ({ transfer: entry.transferSize, decoded: entry.decodedBodySize }))
    const inWindow = m.longtasks.filter((task) => task.s < horizon).map((task) => ({ s: task.s, d: Math.min(task.d, horizon - task.s) }))
    const tbt = inWindow.filter((task) => task.s >= fcp).reduce((sum, task) => sum + Math.max(0, task.d - 50), 0)
    const blocking = inWindow.reduce((sum, task) => sum + task.d, 0)
    return {
      fcp,
      lcp: m.lcp,
      lcpEl: m.lcpEl,
      cls: m.cls,
      tbt,
      longtasks: inWindow.length,
      longtaskMs: blocking,
      longest: inWindow.reduce((max, task) => Math.max(max, task.d), 0),
      ready: m.ready,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : 0,
      load: nav ? nav.loadEventEnd : 0,
      htmlTransfer: nav ? nav.transferSize : 0,
      htmlDecoded: nav ? nav.decodedBodySize : 0,
      elements: document.getElementsByTagName('*').length,
      height: document.documentElement.scrollHeight,
      scripts,
      styles,
    }
  }, WINDOW_MS)
  await context.close()
  const jsTransfer = data.scripts.reduce((sum, script) => sum + script.transfer, 0)
  const jsDecoded = data.scripts.reduce((sum, script) => sum + script.decoded, 0)
  const biggest = data.scripts.reduce((max, script) => (script.decoded > max.decoded ? script : max), { decoded: 0, transfer: 0, name: '' })
  return {
    fcp: data.fcp,
    lcp: data.lcp,
    lcpEl: data.lcpEl,
    cls: data.cls,
    tbt: data.tbt,
    longtasks: data.longtasks,
    longtaskMs: data.longtaskMs,
    longest: data.longest,
    ready: data.ready,
    domContentLoaded: data.domContentLoaded,
    load: data.load,
    taskMs: metrics.TaskDuration * 1000,
    threadMs: metrics.ThreadTime * 1000,
    fps: steady.fps,
    cpuPerFrame: steady.cpuPerFrame,
    busy: steady.busy,
    cpuShare: steady.cpuShare,
    scriptMs: metrics.ScriptDuration * 1000,
    layoutMs: metrics.LayoutDuration * 1000,
    styleMs: metrics.RecalcStyleDuration * 1000,
    layouts: metrics.LayoutCount,
    styleRecalcs: metrics.RecalcStyleCount,
    nodes: metrics.Nodes,
    heapMb: metrics.JSHeapUsedSize / 1048576,
    elements: data.elements,
    height: data.height,
    htmlTransfer: data.htmlTransfer,
    htmlDecoded: data.htmlDecoded,
    jsFiles: data.scripts.length,
    jsTransfer,
    jsDecoded,
    biggestName: biggest.name,
    biggestTransfer: biggest.transfer,
    biggestDecoded: biggest.decoded,
    cssTransfer: data.styles.reduce((sum, style) => sum + style.transfer, 0),
    scripts: data.scripts,
  }
}

async function demoRun(browser, profile, id, external) {
  const { context, page } = await openPage(browser, profile, external)
  await page.goto(`${BASE}/${LANG}/ai-lab`, { waitUntil: 'commit' })
  await settle(page)
  const card = page.locator(`[data-cw-lab-card="${id}"]`)
  const button = card.locator('[data-cw-lab-open]')
  await button.scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  await settle(page)
  await page.evaluate((demo) => {
    const m = window.__cw059
    m.events = []
    m.demoReady = 0
    const selector = `[data-cw-lab-card="${demo}"]`
    const ready = () => {
      const root = document.querySelector(selector)
      return Boolean(root?.querySelector('[data-cw-lab-stage]') && !root.querySelector('[data-cw-lab-loading]'))
    }
    const observer = new MutationObserver(() => {
      if (!m.demoReady && ready()) {
        m.demoReady = performance.now()
        observer.disconnect()
      }
    })
    observer.observe(document.querySelector(selector), { subtree: true, childList: true, attributes: true })
  }, id)
  const before = await page.evaluate(() => window.__cw059.longtasks.length)
  if (profile.tap) await button.tap()
  else await button.click()
  await page.waitForFunction(() => window.__cw059.demoReady > 0, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  const result = await page.evaluate((count) => {
    const m = window.__cw059
    const byInteraction = new Map()
    for (const entry of m.events) byInteraction.set(entry.id, Math.max(byInteraction.get(entry.id) ?? 0, entry.d))
    const firstInput = m.events.reduce((min, entry) => Math.min(min, entry.s), Infinity)
    const firstId = m.events.find((entry) => entry.s === firstInput)?.id
    const entries = m.events.filter((entry) => entry.id === firstId)
    const worst = entries.reduce((max, entry) => (entry.d > max.d ? entry : max), { d: 0, s: 0, ps: 0, pe: 0, n: '' })
    const tasks = m.longtasks.slice(count)
    return {
      inp: Math.max(0, ...byInteraction.values()),
      interactions: byInteraction.size,
      worstEvent: worst.n,
      inputDelay: worst.ps - worst.s,
      processing: worst.pe - worst.ps,
      presentation: worst.s + worst.d - worst.pe,
      demoReady: m.demoReady - firstInput,
      longtasks: tasks.length,
      longest: tasks.reduce((max, task) => Math.max(max, task.d), 0),
    }
  }, before)
  await context.close()
  return result
}

const summaryKeys = ['fcp', 'lcp', 'cls', 'tbt', 'longtasks', 'longtaskMs', 'longest', 'ready', 'load', 'taskMs', 'threadMs', 'fps', 'cpuPerFrame', 'busy', 'cpuShare', 'scriptMs', 'layoutMs', 'styleMs', 'nodes', 'elements', 'height', 'htmlTransfer', 'htmlDecoded', 'jsFiles', 'jsTransfer', 'jsDecoded', 'biggestTransfer', 'biggestDecoded', 'cssTransfer', 'heapMb']
const demoKeys = ['inp', 'inputDelay', 'processing', 'presentation', 'demoReady', 'longtasks', 'longest']

const browser = await chromium.launch()
const external = new Set()
const report = { label: LABEL, base: BASE, lang: LANG, runs: RUNS, date: new Date().toISOString(), profiles: {} }
for (const name of PROFILE_NAMES) {
  const profile = PROFILES[name]
  const loads = []
  for (let run = 0; run < RUNS; run += 1) {
    const result = await loadRun(browser, profile, external)
    loads.push(result)
    process.stdout.write(
      `${name} carga ${run + 1}: LCP ${result.lcp.toFixed(0)} TBT ${result.tbt.toFixed(0)} fps ${result.fps.toFixed(1)} CPU/cuadro ${result.cpuPerFrame?.toFixed(1)} script ${result.scriptMs.toFixed(0)} nodos ${result.elements}\n`,
    )
  }
  const demos = {}
  for (const id of DEMOS) {
    const runs = []
    for (let run = 0; run < RUNS; run += 1) {
      const result = await demoRun(browser, profile, id, external)
      runs.push(result)
      process.stdout.write(`${name} ${id} ${run + 1}: INP ${result.inp} listo ${result.demoReady.toFixed(0)}\n`)
    }
    demos[id] = { median: Object.fromEntries(demoKeys.map((key) => [key, median(runs.map((run) => run[key]))])), runs }
  }
  const first = loads[0]
  report.profiles[name] = {
    cpu: profile.cpu,
    viewport: profile.context.viewport,
    median: Object.fromEntries(summaryKeys.map((key) => [key, median(loads.map((run) => run[key]))])),
    lcpElement: first.lcpEl,
    biggestChunk: first.biggestName,
    scripts: first.scripts,
    loads: loads.map(({ scripts: _scripts, ...rest }) => rest),
    demos,
  }
}
await browser.close()
report.external = [...external]
if (OUT) writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`)
for (const [name, profile] of Object.entries(report.profiles)) {
  const m = profile.median
  process.stdout.write(
    `\n${name} (CPU ${profile.cpu}x), mediana de ${RUNS}: LCP ${m.lcp.toFixed(0)} ms, CLS ${m.cls.toFixed(3)}, TBT ${m.tbt.toFixed(0)} ms, reposo ${m.fps.toFixed(1)} fps a ${m.cpuPerFrame.toFixed(1)} ms de CPU por cuadro, hilo ${m.taskMs.toFixed(0)} ms (script ${m.scriptMs.toFixed(0)}, layout ${m.layoutMs.toFixed(0)}, estilo ${m.styleMs.toFixed(0)}), listo ${m.ready.toFixed(0)} ms, nodos ${m.elements}, JS ${m.jsFiles} archivos ${(m.jsTransfer / 1024).toFixed(0)} KB / ${(m.jsDecoded / 1024).toFixed(0)} KB, mayor ${(m.biggestTransfer / 1024).toFixed(0)} KB / ${(m.biggestDecoded / 1024).toFixed(0)} KB, HTML ${(m.htmlTransfer / 1024).toFixed(0)} KB / ${(m.htmlDecoded / 1024).toFixed(0)} KB\n`,
  )
  for (const [id, demo] of Object.entries(profile.demos)) {
    const d = demo.median
    process.stdout.write(`  ${id}: INP ${d.inp} ms (espera ${d.inputDelay.toFixed(0)}, proceso ${d.processing.toFixed(0)}, pintura ${d.presentation.toFixed(0)}), demo lista en ${d.demoReady.toFixed(0)} ms\n`)
  }
}
process.stdout.write(`\npedidos fuera del sitio: ${report.external.length ? report.external.join(', ') : 'ninguno'}\n`)
