// Open-Meteo から天気データを取得して public/data/ を更新する。
//   latest.json          : 各都市の現在の天気 (LatestData)
//   history/<cityId>.json: 2021-01-01 から昨日(JST)までの日次データ (DailyRecord[])
// 全都市の取得と検証に成功した場合のみファイルを書き換える。
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const HISTORY_START = '2021-01-01'
/**
 * 毎回取り直す直近の日数。アーカイブは数日遅れて反映されるため、
 * 予報APIで仮置きした値が、この期間内にアーカイブの値へ置き換わる。
 */
export const REFRESH_DAYS = 14

const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const TIMEZONE = 'Asia/Tokyo'
const DAILY_FIELDS = {
  weather_code: 'weather_code',
  t_max: 'temperature_2m_max',
  t_min: 'temperature_2m_min',
  t_mean: 'temperature_2m_mean',
  precipitation: 'precipitation_sum',
}
const WMO_CODES = new Set([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86,
  95, 96, 99,
])
const DAY_MS = 86_400_000
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

/** JST の現在時刻を "YYYY-MM-DDTHH:mm" で返す */
export function jstDateTime(now = new Date()) {
  return new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 16)
}

export function addDays(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function dateRange(start, end) {
  const dates = []
  for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d)
  return dates
}

/** 昇順の日付を、連続していて同じ年に収まる区間にまとめる */
export function toRanges(dates) {
  const ranges = []
  for (const date of dates) {
    const last = ranges.at(-1)
    if (last && addDays(last.end, 1) === date && last.start.slice(0, 4) === date.slice(0, 4)) {
      last.end = date
    } else {
      ranges.push({ start: date, end: date })
    }
  }
  return ranges
}

/** 取得が必要な日付: 欠けている日 + 直近 REFRESH_DAYS 日 */
export function datesToFetch(existing, yesterday, start = HISTORY_START) {
  const have = new Set(existing.map((r) => r.date))
  const refreshFrom = addDays(yesterday, -(REFRESH_DAYS - 1))
  return dateRange(start, yesterday).filter((d) => d >= refreshFrom || !have.has(d))
}

const isNumberIn = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const isTemperature = (v) => isNumberIn(v, -60, 60)

export function isValidRecord(r) {
  return (
    typeof r?.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    WMO_CODES.has(r.weather_code) &&
    isTemperature(r.t_max) &&
    isTemperature(r.t_min) &&
    isTemperature(r.t_mean) &&
    // 丸め誤差を許容する
    r.t_min <= r.t_mean + 0.1 &&
    r.t_mean <= r.t_max + 0.1 &&
    isNumberIn(r.precipitation, 0, 2000)
  )
}

/**
 * APIの daily 応答を DailyRecord[] にする。
 * null を含む日(未反映)は除外し、null でない異常値は例外にする。
 */
export function parseDaily(body) {
  const daily = body?.daily
  if (!Array.isArray(daily?.time)) throw new Error('daily.time がありません')
  for (const field of Object.values(DAILY_FIELDS)) {
    if (!Array.isArray(daily[field]) || daily[field].length !== daily.time.length) {
      throw new Error(`daily.${field} が不正です`)
    }
  }
  const records = []
  daily.time.forEach((date, i) => {
    const record = { date }
    for (const [key, field] of Object.entries(DAILY_FIELDS)) record[key] = daily[field][i]
    if (Object.values(record).includes(null)) return
    if (!isValidRecord(record)) throw new Error(`異常な値です: ${JSON.stringify(record)}`)
    records.push(record)
  })
  return records
}

export function parseCurrent(body, now = new Date()) {
  const current = body?.current
  const { time, weather_code, temperature_2m: temperature } = current ?? {}
  if (
    typeof time !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time) ||
    !WMO_CODES.has(weather_code) ||
    !isTemperature(temperature)
  ) {
    throw new Error(`current が不正です: ${JSON.stringify(current)}`)
  }
  const ageMs = now.getTime() + JST_OFFSET_MS - Date.parse(`${time}Z`)
  if (Math.abs(ageMs) > 3 * 60 * 60 * 1000) throw new Error(`current.time が古すぎます: ${time}`)
  return { time, weather_code, temperature }
}

/**
 * 後の引数ほど優先してマージし、start〜yesterday の範囲を日付昇順で返す。
 * 欠けや不正な値があれば例外にする。
 */
export function buildHistory(sources, yesterday, start = HISTORY_START) {
  const byDate = new Map()
  for (const records of sources) for (const r of records) byDate.set(r.date, r)
  return dateRange(start, yesterday).map((date) => {
    const record = byDate.get(date)
    if (!record) throw new Error(`${date} のデータがありません`)
    if (!isValidRecord(record)) throw new Error(`異常な値です: ${JSON.stringify(record)}`)
    return record
  })
}

/** 差分が読みやすいように1日1行で出力する */
export function serializeHistory(records) {
  return `[\n${records.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 429 / 5xx / 通信エラーは待ち時間を伸ばしながら再試行する */
export async function fetchJson(url, { fetchFn = fetch, wait = sleep, retries = 4 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let status = 0
    let reason
    try {
      const response = await fetchFn(url, { signal: AbortSignal.timeout(30_000) })
      status = response.status
      if (response.ok) return await response.json()
      reason = `HTTP ${status}: ${(await response.text()).slice(0, 200)}`
    } catch (error) {
      reason = error.message
    }
    const retryable = status === 0 || status === 429 || status >= 500 || status === 200
    if (!retryable || attempt >= retries) throw new Error(`取得に失敗しました (${reason}) ${url}`)
    // 429 は分単位の上限のことがあるので60秒以上待つ
    const delay = (status === 429 ? 60_000 : 2_000) * 2 ** attempt
    console.warn(`再試行します (${delay / 1000}秒後): ${reason}`)
    await wait(delay)
  }
}

function buildUrl(base, city, params) {
  const query = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: TIMEZONE,
    ...params,
  })
  return `${base}?${query}`
}

async function readHistory(file) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  const records = JSON.parse(text)
  if (!Array.isArray(records) || !records.every(isValidRecord)) {
    throw new Error(`既存の履歴が不正です: ${file}`)
  }
  return records
}

async function writeAtomic(file, content) {
  await writeFile(`${file}.tmp`, content)
  await rename(`${file}.tmp`, file)
}

export async function run({
  root = fileURLToPath(new URL('..', import.meta.url)),
  now = new Date(),
  fetchFn = fetch,
  wait = sleep,
  start = HISTORY_START,
} = {}) {
  const cities = JSON.parse(await readFile(path.join(root, 'src/data/cities.json'), 'utf8'))
  const dataDir = path.join(root, 'public/data')
  const historyDir = path.join(dataDir, 'history')
  const updatedAt = jstDateTime(now)
  const yesterday = addDays(updatedAt.slice(0, 10), -1)
  const refreshFrom = addDays(yesterday, -(REFRESH_DAYS - 1))
  const daily = Object.values(DAILY_FIELDS).join(',')

  // 順番に取得し、長い期間の取得後は長めに待つ(無料APIは期間が長いほど多く数えられる)
  const request = async (url, pause = 500) => {
    const body = await fetchJson(url, { fetchFn, wait })
    await wait(pause)
    return body
  }

  const latest = { updatedAt, cities: {} }
  const histories = []
  for (const city of cities) {
    try {
      const current = await request(
        buildUrl(FORECAST_URL, city, { current: 'temperature_2m,weather_code' }),
      )
      latest.cities[city.id] = parseCurrent(current, now)

      const existing = await readHistory(path.join(historyDir, `${city.id}.json`))
      const archived = []
      for (const range of toRanges(datesToFetch(existing, yesterday, start))) {
        const body = await request(
          buildUrl(ARCHIVE_URL, city, { daily, start_date: range.start, end_date: range.end }),
          dateRange(range.start, range.end).length > 31 ? 4_000 : 500,
        )
        archived.push(...parseDaily(body))
      }
      // past_days の結果には今日が含まれるが、buildHistory が昨日までに絞る
      const recent = await request(
        buildUrl(FORECAST_URL, city, { daily, past_days: REFRESH_DAYS, forecast_days: 1 }),
      )
      const recentRecords = parseDaily(recent).filter((r) => r.date >= refreshFrom)
      // 優先順位: アーカイブ > 予報APIの過去分 > 既存の値
      const records = buildHistory([existing, recentRecords, archived], yesterday, start)
      histories.push({ id: city.id, records })
      console.log(`${city.name}: ${records.length}日分`)
    } catch (error) {
      throw new Error(`${city.name}: ${error.message}`, { cause: error })
    }
  }

  await mkdir(historyDir, { recursive: true })
  for (const { id, records } of histories) {
    await writeAtomic(path.join(historyDir, `${id}.json`), serializeHistory(records))
  }
  await writeAtomic(path.join(dataDir, 'latest.json'), `${JSON.stringify(latest, null, 2)}\n`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
