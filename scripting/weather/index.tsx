import {
  Button,
  HStack,
  List,
  Navigation,
  NavigationStack,
  Picker,
  Script,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useEffect,
  useState,
} from "scripting"

// 晴川观象 Playground 免登录接口（2026-12-28 实测）
// v3.0.1 Material 3 缩小留余量：浅紫 #F7F2FA / 主卡 #EADDFF / 主色深紫 #6750A4，拟人插画，Chip 选中填充
// GET /weather?city=东莞&days=7&hours=24
//   -> { location, model, updated_at, now, warnings[], daily[7], hourly[24], indices[5] }
// GET /cities?keyword=东 -> { query, count, cities[] }
const API_BASE = "https://meteo.weishenai.cn/api/open-api/playground"
const DEFAULT_CITY = "东莞"
const VERSION = "v3.0.1"
const QUICK_CITIES = ["东莞", "深圳", "广州", "佛山", "惠州", "中山", "珠海", "北京", "上海", "成都"]

function iconEmoji(icon: any): string {
  const s = String(icon || "")
  if (s.indexOf("thunder") >= 0) return "⛈️"
  if (s.indexOf("snow") >= 0) return "❄️"
  if (s.indexOf("drizzle") >= 0) return "🌦️"
  if (s.indexOf("rain") >= 0) return "🌧️"
  if (s.indexOf("fog") >= 0 || s.indexOf("mist") >= 0 || s.indexOf("haze") >= 0) return "🌫️"
  if (s === "sunny") return "☀️"
  if (s === "clear_night") return "🌙"
  if (s.indexOf("partly_cloudy_night") >= 0) return "🌙"
  if (s.indexOf("partly_cloudy") >= 0) return "⛅"
  if (s.indexOf("overcast") >= 0) return "☁️"
  if (s.indexOf("cloud") >= 0) return "☁️"
  return "🌡️"
}
function num(v: any, digits: number): string {
  const n = Number(v)
  return isFinite(n) ? n.toFixed(digits) : "--"
}
function hourLabel(time: any): string {
  const s = String(time || "")
  const m = s.match(/T(\d{2}):/)
  return m ? m[1] + "时" : s
}
function dayLabel(date: any, idx: number): string {
  if (idx === 0) return "今天"
  if (idx === 1) return "明天"
  const parts = String(date || "").split("-").map(Number)
  if (parts.length !== 3) return String(date || "")
  const d = new Date(parts[0], parts[1] - 1, parts[2])
  const names = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
  return names[d.getDay()] + " " + parts[1] + "/" + parts[2]
}

function rangeBar(d: any, daily: any[]): string {
  let lo = 999, hi = -999
  daily.forEach((x: any) => { lo = Math.min(lo, Number(x.temp_min)); hi = Math.max(hi, Number(x.temp_max)) })
  const span = Math.max(1, hi - lo), total = 10
  const left = Math.round(((Number(d.temp_min) - lo) / span) * total)
  const fill = Math.max(1, Math.round(((Number(d.temp_max) - Number(d.temp_min)) / span) * total))
  return "░".repeat(left) + "█".repeat(fill) + "░".repeat(Math.max(0, total - left - fill))
}
function App() {
  const [city, setCity] = useState(DEFAULT_CITY)
  const [data, setData] = useState<any>(null)
  const [status, setStatus] = useState("正在获取天气…")
  const [input, setInput] = useState("")
  const [results, setResults] = useState<any[]>([])

  async function load(cityName: string) {
    setStatus("正在获取" + cityName + "天气…")
    try {
      const url = API_BASE + "/weather?city=" + encodeURIComponent(cityName) + "&days=7&hours=24"
      const response = await fetch(url)
      const json: any = await response.json()
      if (!response.ok || !json || !json.now) {
        const detail = json && json.detail ? String(json.detail) : "接口返回异常（" + response.status + "）"
        setStatus("获取失败：" + detail + (data ? "（仍显示上次数据）" : ""))
        return
      }
      setData(json)
      const name = json.location && json.location.name ? String(json.location.name) : cityName
      setCity(name)
      setStatus("数据已更新")
      try { Storage.set("weather_city_v1", name, { shared: true }) } catch (e) {}
      try { Storage.set("weather_cache_v1", { fetchedAt: Date.now(), city: name, data: json }, { shared: true }) } catch (e) {}
    } catch (e: any) {
      setStatus("获取失败：" + String(e && e.message ? e.message : e) + (data ? "（仍显示上次数据）" : "，请检查网络后点刷新"))
    }
  }

  async function search() {
    const kw = input.trim()
    if (!kw) {
      setStatus("先输入城市名，如：深圳")
      return
    }
    setStatus("正在搜索「" + kw + "」…")
    try {
      const response = await fetch(API_BASE + "/cities?keyword=" + encodeURIComponent(kw))
      const json: any = await response.json()
      const list = json && Array.isArray(json.cities) ? json.cities.slice(0, 8) : []
      if (list.length > 0) {
        setResults(list)
        setStatus("找到 " + list.length + " 个，点下面选一个")
      } else {
        // 搜索无结果时直接按城市名查一次
        setResults([])
        await load(kw)
      }
    } catch (e: any) {
      setStatus("搜索失败，改为直接查询…")
      await load(kw)
    }
  }

  useEffect(() => {
    let startCity = DEFAULT_CITY
    try {
      const saved = Storage.get<string>("weather_city_v1", { shared: true })
      if (saved) startCity = saved
      const cache: any = Storage.get("weather_cache_v1", { shared: true })
      if (cache && cache.data && cache.data.now) {
        setData(cache.data)
        setStatus("显示缓存数据，正在刷新…")
      }
    } catch (e) {}
    setCity(startCity)
    load(startCity)
  }, [])

  const now = data ? data.now : null
  const today = data && Array.isArray(data.daily) && data.daily.length > 0 ? data.daily[0] : null
  const warnings = data && Array.isArray(data.warnings) ? data.warnings : []
  const hourly = data && Array.isArray(data.hourly) ? data.hourly : []
  const daily = data && Array.isArray(data.daily) ? data.daily : []
  const indices = data && Array.isArray(data.indices) ? data.indices : []
  const place = data && data.location && data.location.display_name ? String(data.location.display_name) : city
  const updated = data && data.updated_at ? String(data.updated_at).replace("T", " ") : ""

  const hourRows: any[][] = []
  for (let i = 0; i < hourly.length; i += 6) hourRows.push(hourly.slice(i, i + 6))

  return (
    <NavigationStack>
      <List navigationTitle={"天气"} navigationBarTitleDisplayMode={"inline"}>
        {warnings.length > 0 ? (
          <Section header={<Text>⚠️ 气象预警</Text>}>
            {warnings.map((w: any, i: number) => (
              <VStack key={String(w.id || i)} alignment={"leading"} spacing={3}>
                <Text bold foregroundStyle={"#6750A4"}>{String(w.type || "")}{String(w.level || "")}预警 · {String(w.title || "")}</Text>
                {w.description ? <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{String(w.description)}</Text> : null}
              </VStack>
            ))}
          </Section>
        ) : null}

        <Section header={<Text>📍 {place}</Text>}>
          <HStack spacing={12} padding={4}>
            <VStack spacing={0} padding={10} background={{ style: "#FFE082", shape: { type: "rect", cornerRadius: 34, style: "continuous" } }}><Text font={40}>{now ? iconEmoji(now.icon) : "☀️"}</Text><Text font={13} bold foregroundStyle={"#5D4037"}>•‿•</Text></VStack>
            <VStack alignment={"leading"} spacing={2}>
              <HStack spacing={2}>
                <Text font={52} bold foregroundStyle={"#21005D"}>{now ? num(now.temp, 0) : "--"}</Text>
                <Text font={22} foregroundStyle={"secondaryLabel"}>°C</Text>
              </HStack>
              <Text font={"headline"}>{now ? String(now.text || "") : status}</Text>
              <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>
                {today ? "今日 " + num(today.temp_min, 0) + "° ~ " + num(today.temp_max, 0) + "°" : ""}
                {now ? " · 体感 " + num(now.feels_like, 0) + "°" : ""}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
          {now ? (
            <HStack spacing={8}>
              <Text font={"footnote"}>💧 湿度 {num(now.humidity, 0)}%</Text>
              <Spacer />
              <Text font={"footnote"}>🍃 {String(now.wind_dir || "")} {String(now.wind_scale || "")}</Text>
              <Spacer />
              <Text font={"footnote"}>气压 {num(now.pressure, 0)}hPa</Text>
            </HStack>
          ) : null}
          {now ? (
            <HStack spacing={8}>
              <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>云量 {num(now.cloud, 0)}%</Text>
              <Spacer />
              <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>降水 {num(now.precipitation, 1)}mm</Text>
              <Spacer />
              <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{today ? "🌅 " + String(today.sunrise || "--") + "  🌇 " + String(today.sunset || "--") : ""}</Text>
            </HStack>
          ) : null}
        </Section>

        {hourly.length > 0 ? (
          <Section header={<Text>🕐 逐时预报（未来24小时）</Text>}>
            {hourRows.map((row: any[], ri: number) => (
              <HStack key={"hr" + ri} spacing={4}>
                {row.map((h: any, ci: number) => (
                  <VStack key={"hc" + ri + "-" + ci} spacing={2} frame={{ maxWidth: "infinity" }}>
                    <Text font={"caption2"} foregroundStyle={"secondaryLabel"}>{hourLabel(h.time)}</Text>
                    <Text font={17}>{iconEmoji(h.icon)}</Text>
                    <Text font={"caption"} bold>{num(h.temp, 0)}°</Text>
                  </VStack>
                ))}
              </HStack>
            ))}
          </Section>
        ) : null}

        {daily.length > 0 ? (
          <Section header={<Text>📅 7天预报</Text>}>
            {daily.map((d: any, i: number) => (
              <HStack key={String(d.date || i)} spacing={8}>
                <VStack alignment={"leading"} spacing={1}>
                  <Text bold={i === 0}>{dayLabel(d.date, i)}</Text>
                  <Text font={"caption2"} foregroundStyle={"secondaryLabel"}>{String(d.wind_dir || "")} {String(d.wind_scale || "")}</Text>
                </VStack>
                <Spacer />
                <Text>{iconEmoji(d.icon)} {String(d.text || "")}</Text>
                <Spacer />
                <Text foregroundStyle={"#6750A4"} bold>{num(d.temp_min, 0)}°</Text>
                <Text foregroundStyle={"#6750A4"}>{rangeBar(d, daily)}</Text>
                <Text foregroundStyle={"#6750A4"} bold>{num(d.temp_max, 0)}°</Text>
              </HStack>
            ))}
          </Section>
        ) : null}

        {indices.length > 0 ? (
          <Section header={<Text>🧭 生活指数</Text>}>
            {indices.map((it: any, i: number) => (
              <VStack key={String(it.id || i)} alignment={"leading"} spacing={2}>
                <HStack spacing={6}>
                  <Text bold>{String(it.name || "")}</Text>
                  <Text bold foregroundStyle={"#6750A4"}>{String(it.level || "")}</Text>
                </HStack>
                {it.advice ? <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{String(it.advice)}</Text> : null}
              </VStack>
            ))}
          </Section>
        ) : null}

        <Section header={<Text>🏙️ 切换城市</Text>}>
          <Picker title={"常用城市"} value={QUICK_CITIES.indexOf(city) >= 0 ? city : "东莞"} pickerStyle={"menu"} onChanged={(v: any) => {
            setResults([])
            load(String(v))
          }}>
            {QUICK_CITIES.map((name: string) => (<Text key={name} tag={name}>{name}</Text>))}
          </Picker>
          <TextField title={"搜索城市"} value={input} prompt={"输入城市名，如：深圳"} onChanged={(v: string) => setInput(v)} />
          <Button title={"搜索"} action={search} />
          {results.map((c: any, i: number) => (
            <Button
              key={String(c.id || i)}
              title={"📍 " + String(c.province || "") + " · " + String(c.city || "") + (c.name && c.name !== c.city ? " · " + String(c.name) : "")}
              action={() => {
                setResults([])
                load(String(c.name || c.city || ""))
              }}
            />
          ))}
        </Section>

        <Section footer={<Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{status}{updated ? " · 数据时间：" + updated : ""}。数据源：晴川观象 Playground 免登录接口，仅供参考，预警以当地气象台发布为准。{VERSION}</Text>}>
          <Button title={"刷新天气"} action={() => load(city)} />
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present({ element: <App /> })
  Script.exit()
}
run()
