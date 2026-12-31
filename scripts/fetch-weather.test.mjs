import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import {
  addDays,
  buildHistory,
  dateRange,
  datesToFetch,
  fetchJson,
  jstDateTime,
  parseCurrent,
  parseDaily,
  run,
  serializeHistory,
  toRanges,
} from './fetch-weather.mjs'

const record = (date, extra = {}) => ({
  date,
  weather_code: 1,
  t_max: 10,
  t_min: 2,
  t_mean: 6,
  precipitation: 0,
  ...extra,
})

const dailyBody = (records) => ({
  daily: {
    time: records.map((r) => r.date),
    weather_code: records.map((r) => r.weather_code),
    temperature_2m_max: records.map((r) => r.t_max),
    temperature_2m_min: records.map((r) => r.t_min),
    temperature_2m_mean: records.map((r) => r.t_mean),
    precipitation_sum: records.map((r) => r.precipitation),
  },
})

const reply = (status, body) => new Response(JSON.stringify(body), { status })
const noWait = async () => {}

describe('日付', () => {
  it('JSTに変換する', () => {
    assert.equal(jstDateTime(new Date('2026-12-31T15:30:00Z')), '2027-01-01T00:30')
  })

  it('連続区間を年ごとに分ける', () => {
    assert.deepEqual(toRanges(['2021-12-31', '2022-01-01', '2022-01-02', '2022-01-05']), [
      { start: '2021-12-31', end: '2021-12-31' },
      { start: '2022-01-01', end: '2022-01-02' },
      { start: '2022-01-05', end: '2022-01-05' },
    ])
  })

  it('欠けている日と直近の日を取得対象にする', () => {
    const existing = dateRange('2026-01-01', '2026-01-30')
      .filter((d) => d !== '2026-01-03')
      .map((d) => record(d))
    const dates = datesToFetch(existing, '2026-01-31', '2026-01-01')
    assert.equal(dates[0], '2026-01-03')
    assert.equal(dates[1], '2026-01-18')
    assert.equal(dates.at(-1), '2026-01-31')
    assert.equal(dates.length, 15)
  })
})

describe('parseDaily', () => {
  it('nullを含む日は除外する', () => {
    const body = dailyBody([record('2026-01-01'), record('2026-01-02', { t_mean: null })])
    assert.deepEqual(parseDaily(body), [record('2026-01-01')])
  })

  it('異常値や欠けた項目は例外にする', () => {
    assert.throws(() => parseDaily(dailyBody([record('2026-01-01', { t_max: 999 })])))
    assert.throws(() => parseDaily(dailyBody([record('2026-01-01', { weather_code: '1' })])))
    assert.throws(() => parseDaily({ error: true }))
    const body = dailyBody([record('2026-01-01')])
    delete body.daily.precipitation_sum
    assert.throws(() => parseDaily(body))
  })
})

describe('parseCurrent', () => {
  const now = new Date('2026-01-01T00:00:00Z')
  const body = (extra) => ({
    current: { time: '2026-01-01T09:00', weather_code: 0, temperature_2m: 5, ...extra },
  })

  it('正しい値を変換する', () => {
    assert.deepEqual(parseCurrent(body(), now), {
      time: '2026-01-01T09:00',
      weather_code: 0,
      temperature: 5,
    })
  })

  it('nullや古い値は例外にする', () => {
    assert.throws(() => parseCurrent(body({ temperature_2m: null }), now))
    assert.throws(() => parseCurrent(body({ time: '2025-12-31T09:00' }), now))
    assert.throws(() => parseCurrent({}, now))
  })
})

describe('buildHistory', () => {
  it('後の入力を優先し、昨日より後を含めない', () => {
    const result = buildHistory(
      [[record('2026-01-01')], [record('2026-01-02'), record('2026-01-03')], [record('2026-01-01', { t_max: 11 })]],
      '2026-01-02',
      '2026-01-01',
    )
    assert.deepEqual(result, [record('2026-01-01', { t_max: 11 }), record('2026-01-02')])
  })

  it('欠けがあれば例外にする', () => {
    assert.throws(() => buildHistory([[record('2026-01-02')]], '2026-01-02', '2026-01-01'))
  })

  it('出力はJSONとして読み戻せる', () => {
    const records = [record('2026-01-01'), record('2026-01-02')]
    assert.deepEqual(JSON.parse(serializeHistory(records)), records)
  })
})

describe('fetchJson', () => {
  it('429と5xxは再試行する', async () => {
    const replies = [reply(429, {}), reply(503, {}), reply(200, { ok: 1 })]
    const delays = []
    const body = await fetchJson('u', {
      fetchFn: async () => replies.shift(),
      wait: async (ms) => delays.push(ms),
    })
    assert.deepEqual(body, { ok: 1 })
    assert.deepEqual(delays, [60_000, 4_000])
  })

  it('400は再試行しない', async () => {
    let calls = 0
    const fetchFn = async () => (calls++, reply(400, { error: true }))
    await assert.rejects(fetchJson('u', { fetchFn, wait: noWait }), /HTTP 400/)
    assert.equal(calls, 1)
  })

  it('再試行の上限で失敗する', async () => {
    const fetchFn = async () => {
      throw new Error('offline')
    }
    await assert.rejects(fetchJson('u', { fetchFn, wait: noWait, retries: 2 }), /offline/)
  })
})

describe('run', () => {
  const now = new Date('2026-01-04T00:00:00Z')
  const cities = [
    { id: 'a', name: 'A', latitude: 1, longitude: 1 },
    { id: 'b', name: 'B', latitude: 2, longitude: 2 },
  ]

  async function setup(t) {
    const root = await mkdtemp(path.join(tmpdir(), 'weather-'))
    t.after(() => rm(root, { recursive: true, force: true }))
    await mkdir(path.join(root, 'src/data'), { recursive: true })
    await writeFile(path.join(root, 'src/data/cities.json'), JSON.stringify(cities))
    return root
  }

  const api = ({ broken } = {}) => async (input) => {
    const url = new URL(input)
    const q = url.searchParams
    if (broken && q.get('latitude') === broken) return reply(400, { error: true })
    if (q.has('current')) {
      return reply(200, {
        current: { time: '2026-01-04T09:00', weather_code: 0, temperature_2m: 5 },
      })
    }
    const today = jstDateTime(now).slice(0, 10)
    if (url.hostname.startsWith('archive')) {
      // 直近は未反映(null)を返す
      const records = dateRange(q.get('start_date'), q.get('end_date')).map((d) =>
        d < '2026-01-03' ? record(d) : record(d, { t_max: null }),
      )
      return reply(200, dailyBody(records))
    }
    return reply(200, dailyBody(dateRange(addDays(today, -3), today).map((d) => record(d, { t_max: 12 }))))
  }

  const read = async (root, file) =>
    JSON.parse(await readFile(path.join(root, 'public/data', file), 'utf8'))

  it('昨日までを保存し、アーカイブ未反映の日は予報APIで補う', async (t) => {
    const root = await setup(t)
    await run({ root, now, fetchFn: api(), wait: noWait, start: '2026-01-01' })
    const history = await read(root, 'history/a.json')
    assert.deepEqual(
      history.map((r) => [r.date, r.t_max]),
      [
        ['2026-01-01', 10],
        ['2026-01-02', 10],
        ['2026-01-03', 12],
      ],
    )
    const latest = await read(root, 'latest.json')
    assert.equal(latest.updatedAt, '2026-01-04T09:00')
    assert.deepEqual(Object.keys(latest.cities), ['a', 'b'])
  })

  it('1都市でも失敗したら何も書き換えない', async (t) => {
    const root = await setup(t)
    await run({ root, now, fetchFn: api(), wait: noWait, start: '2026-01-01' })
    const file = path.join(root, 'public/data/history/a.json')
    const before = await readFile(file, 'utf8')
    await assert.rejects(
      run({ root, now, fetchFn: api({ broken: '2' }), wait: noWait, start: '2025-12-31' }),
      /B:/,
    )
    assert.equal(await readFile(file, 'utf8'), before)
    assert.deepEqual(await readdir(path.join(root, 'public/data/history')), ['a.json', 'b.json'])
  })
})
