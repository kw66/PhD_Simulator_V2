// 每个配置只保留核验通过的最高分提交。更新后运行 node scripts/ai-grad-charts.mjs
// 模型、Harness、思考档位、百局平均科研分、博士毕业局数、Fast
const results = [
  ['GPT-6.3 Astra', 'Codex', 'high', 33.03, 100],
  ['GPT-6.3 Astra', 'Pi', 'xhigh', 32.34, 100],
  ['GPT-6.3 Astra', 'Codex', 'xhigh', 31.91, 100],
  ['GPT-6.3 Astra', 'Codex', 'high', 31.71, 100, true],
  ['GPT-6.3 Astra', 'Codex', 'max', 29.45, 100],
  ['GPT-6.2 Astra', 'Codex', 'xhigh', 29.25, 100],
  ['GPT-6.3 Astra', 'OpenCode', 'xhigh', 26.83, 100],
  ['GPT-6.3 Astra', 'Codex', 'medium', 23.47, 98],
  ['GPT-6.2 Sol', 'Codex', 'xhigh', 16.96, 98],
  ['GPT-6 Astra', 'Codex', 'xhigh', 15.29, 96],
  ['GPT-6.1 Terra', 'Codex', 'max', 15.25, 93],
  ['GPT-6 Sol', 'Codex', 'xhigh', 9.66, 79],
  ['GPT-5.6 Sol', 'Codex', 'xhigh', 9.08, 97],
  ['GPT-6 Luna', 'Codex', 'max', 0.00, 0],
  ['DeepSeek V4.1 Flash 1214', 'Kimi Code', 'max', 13.43, 90],
  ['DeepSeek V4.1 Flash 1214', 'DeepSeek Harness', 'max', 8.83, 85],
  ['DeepSeek V4.1 Flash 1214', 'Pi', 'high', 5.96, 76],
  ['DeepSeek V4.1 Flash 1214', 'Codex', 'high', 5.33, 49],
  ['DeepSeek V4.1 Flash 1214', 'Pi', 'max', 4.82, 53],
  ['DeepSeek V4.1 Flash 1214', 'Claude Code', 'high', 4.73, 46],
  ['DeepSeek V4.1 Flash 1214', 'Claude Code', 'max', 2.90, 37],
  ['DeepSeek V4.1 Flash 1214', 'Codex', 'max', 2.23, 31],
  ['DeepSeek V4.1 Flash 1214', 'ZCode', 'max', 1.61, 23],
  ['DeepSeek V4.1 Flash 1214', 'DeepSeek Harness', 'high', 1.61, 22],
  ['DeepSeek V4.1 Flash 1214', 'Grok Build', 'max', 1.02, 9],
  ['DeepSeek V4.1 Flash 1214', 'OpenCode', 'max', 0.49, 5],
  ['豆包 Seed Evolving', 'TRAE', 'high', 7.26, 67],
  ['Claude Opus 5.5', 'Claude Code', 'xhigh', 7.02, 51],
  ['Gemini 4 Carbon', 'Antigravity', 'high', 6.95, 68],
  ['混元 Hy4', 'CodeBuddy Code', 'high', 5.06, 46],
  ['Qwen4 Max', 'Qwen Code', 'xhigh', 4.77, 49],
  ['Gemini 4 Neon', 'Antigravity', 'high', 3.54, 34],
  ['Gemini 4 Hydrogen', 'Antigravity', 'high', 3.47, 35],
  ['MiniMax M4', 'MiniMax Code', 'max', 2.58, 28],
  ['Claude Sonnet 5.5', 'Claude Code', 'xhigh', 1.57, 16],
  ['MiMo V2.6 Pro', 'MiMo Code', '开启', 1.15, 13],
  ['Kimi K3.1 Pro', 'Kimi Code', 'max', 0.07, 1],
  ['GLM 5.4', 'ZCode', 'max', 0.00, 0],
  ['Grok 4.7', 'Grok Build', 'xhigh', 0.00, 0],
].map(([model, harness, effort, score, phd, fast]) => ({
  model, harness, effort: fast ? effort + ' · Fast' : effort, score, phd,
}))

function ranking(rows) {
  const sorted = rows.slice().sort((a, b) => b.score - a.score)
  let rank = 0
  return sorted.map((row, i) => {
    if (i === 0 || row.score !== sorted[i - 1].score) rank = i + 1
    return { ...row, rank }
  })
}

const modelEntries = [
  ...results,
  { model: 'Claude Opus 5.6', harness: 'Claude Code', effort: 'xhigh', score: 28.62, phd: 99 },
  { model: 'Claude Fable 5.2', harness: 'Claude Code', effort: 'xhigh', score: 19.13, phd: 97 },
]

const best = new Map()
for (const row of modelEntries) {
  if (!best.has(row.model) || row.score > best.get(row.model).score) best.set(row.model, row)
}

export const standings = {
  models: ranking([...best.values()]),
  gpt: ranking(results.filter(row => row.model.startsWith('GPT-'))),
  deepseek: ranking(results.filter(row => row.model === 'DeepSeek V4.1 Flash 1214')),
}
