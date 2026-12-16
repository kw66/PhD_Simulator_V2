// Regenerate with node scripts/ai-grad-charts.mjs or verify with --check.
import { readFileSync, writeFileSync } from 'node:fs'
import { standings } from '../public/ai-grad-results.js'

const palettes = {
  dark: {
    paper: '#101720', border: '#293646', ink: '#ecf2fa', soft: '#acbed2', track: '#253343',
    models: '#48cbb2', gpt: '#7cb9fa', deepseek: '#b39aff',
  },
  light: {
    paper: '#fafcfe', border: '#d7e1eb', ink: '#162b40', soft: '#51667b', track: '#e4ebf2',
    models: '#087f74', gpt: '#246bb4', deepseek: '#7150be',
  },
}
const titles = { models: '模型对比', gpt: 'GPT 系列', deepseek: 'DeepSeek V4.1 Flash 1214' }
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const number = n => Number(n.toFixed(2))

function draw(id, colors, mobile) {
  const rows = standings[id]
  const wide = id === 'models' && !mobile
  const width = wide ? 832 : 410
  const listHeight = id === 'models' ? rows.length * (wide ? 34 : 54)
    : Math.max(standings.gpt.length, standings.deepseek.length) * 39
  const step = listHeight / rows.length
  const height = 88 + listHeight
  const accent = colors[id]
  const scoreX = width - (wide ? 100 : 79)
  const phdX = width - 18
  const heading = titles[id]
  const subtitle = id === 'models' ? '每个模型取最高分配置' : rows.filter(row => !row.historical).length + ' 组配置'
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
    `<title id="title">${heading} · 百局平均科研分</title>`,
    `<desc id="desc">${subtitle}，同分并列。百分比为博士毕业率。</desc>`,
    '<style>text{font-family:Arial,"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums}</style>',
    `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="14" fill="${colors.paper}" stroke="${colors.border}"/>`,
  ]
  function label(x, y, value, size = 13, color = colors.soft, weight = 400, anchor = 'start') {
    svg.push(`<text x="${x}" y="${number(y)}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${escape(value)}</text>`)
  }
  function rect(x, y, w, h, fill, radius) {
    svg.push(`<rect x="${x}" y="${number(y)}" width="${number(w)}" height="${h}" rx="${radius}" fill="${fill}"/>`)
  }
  rect(18, 17, 4, 18, accent, 2)
  label(31, 33, heading, 19, colors.ink, 700)
  label(phdX, 32, subtitle, 13, colors.soft, 400, 'end')
  rect(17, 71, width - 34, 1, colors.border, 0)
  label(23, 62, '#', 12, colors.soft, 600, 'middle')
  if (wide) {
    label(46, 62, '模型（AI）')
    label(251, 62, 'Harness')
    label(391, 62, '思考档位')
  } else {
    if (id === 'models') {
      label(42, 62, '模型 / 最佳配置', 12)
    } else {
      if (id === 'gpt') label(42, 62, '模型', 12)
      label(id === 'gpt' ? 126 : 42, 62, 'Harness', 12)
      label(202, 62, '思考档位', 12)
    }
  }
  label(scoreX, 62, wide ? '百局平均科研分' : '百局均分', wide ? 13 : 12, colors.soft, 400, 'end')
  label(phdX, 62, wide ? '博士毕业率' : '毕业率', wide ? 13 : 12, colors.soft, 400, 'end')

  rows.forEach(({ rank, model, harness, effort, score, phd, historical }, i) => {
    const mid = 76 + step * (i + 0.5)
    const y = wide ? mid + 5 : mid - 1
    const best = rank === 1
    const ink = best ? accent : historical ? colors.soft : colors.ink
    svg.push('<g>')
    label(23, y, rank, 13, best ? accent : colors.soft, best ? 700 : 400, 'middle')
    if (wide) {
      label(46, y, model, model.length > 20 ? 14 : 15, ink, 600)
      label(251, y, harness, 14, colors.ink)
      label(391, y, effort, 14)
    } else if (id === 'models') {
      label(42, y - 6, model, 15, ink, 600)
      label(42, y + 10, harness + ' · ' + effort, 13)
    } else if (id === 'gpt') {
      label(42, y, model.replace(/^GPT-/, ''), 14, ink, 600)
      label(126, y, harness, 13, colors.ink)
      label(202, y, effort, 13)
    } else {
      label(42, y, historical ? '1017* · ' + harness : harness, 14, ink, 600)
      label(202, y, effort, 14)
    }
    const barX = wide ? 482 : 42
    const barY = wide ? mid - 5 : mid + (id === 'models' ? 16 : 6)
    const barWidth = scoreX - barX - (wide ? 62 : 59)
    const barHeight = wide ? 10 : 4
    rect(barX, barY, barWidth, barHeight, colors.track, barHeight / 2)
    if (score > 0) rect(barX, barY, barWidth * score / rows[0].score, barHeight, historical ? colors.soft : accent, barHeight / 2)
    label(scoreX, y, score.toFixed(2), 16, ink, 700, 'end')
    label(phdX, y, phd + '%', 14, colors.soft, 400, 'end')
    svg.push('</g>')
  })
  return svg.concat('</svg>', '').join('\n')
}

for (const id of Object.keys(standings)) {
  for (const [theme, colors] of Object.entries(palettes)) {
    for (const mobile of id === 'models' ? [false, true] : [false]) {
      const filename = `ai-grad-${id}-results${theme === 'light' ? '-light' : ''}${mobile ? '-mobile' : ''}.svg`
      const url = new URL('../assets/' + filename, import.meta.url)
      const svg = draw(id, colors, mobile)
      if (process.argv.includes('--check')) {
        if (readFileSync(url, 'utf8').replaceAll('\r\n', '\n') !== svg) throw new Error('Outdated chart: ' + filename)
      } else {
        writeFileSync(url, svg)
      }
    }
  }
}
