import { HStack, Spacer, Text, VStack, Widget } from "scripting"

// 晴川观象 Playground 免登录接口（字段同 index.tsx）
// v3.0.1 Material 3 缩小留余量：浅紫灰底 #F7F2FA，主卡浅紫 #EADDFF 大圆角24，
// 主色深紫 #6750A4 选中填充白字，拟人太阳/月亮插画，Chip/胶囊，同色系明度分层无边框重投影
const API_BASE = "https://meteo.weishenai.cn/api/open-api/playground"
const DEFAULT_CITY = "东莞"
const VERSION = "v3.0.1"

const BG = "#F7F2FA"
const PRIMARY = "#6750A4"
const ON_PRIMARY = "#FFFFFF"
const PRIMARY_CONTAINER = "#EADDFF"
const ON_PC = "#21005D"
const SURFACE = "#FEF7FF"
const SURFACE_C = "#F3EDF7"
const SURFACE_CH = "#ECE6F0"
const TEXT = "#1D1B20"
const DIM = "#49454F"
const FAINT = "#79747E"
const SUN_BG = "#FFE082"
const WARN_BG_C = "#F9DEDC"
const WARN_TEXT = "#410E0B"

function card(color: string, radius: number) {
  return { style: color, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }
}
const MAIN_CARD = card(PRIMARY_CONTAINER, 24)
const SURFACE_CARD = card(SURFACE, 20)
const CONTAINER_CARD = card(SURFACE_C, 20)
const CHIP = card(SURFACE_CH, 14)
const CHIP_SEL = card(PRIMARY, 14)
const NAV_SEL = card(PRIMARY_CONTAINER, 16)
const MASCOT_BG = card(SUN_BG, 30)
const WARN_CARD = card(WARN_BG_C, 16)
const TRACK = card("rgba(103,80,164,0.18)", 3)
const FILL = card(PRIMARY, 3)
const FILL_WARM = card("#E65100", 3)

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
  if (s.indexOf("cloud") >= 0) return "☁️"
  return "🌡️"
}
// 拟人插画：暖黄圆底 + 天气图标 + 笑脸，夜间月亮、雨雪换表情
function mascotFace(icon: any): string {
  const s = String(icon || "")
  if (s.indexOf("thunder") >= 0) return "•﹏•"
  if (s.indexOf("rain") >= 0 || s.indexOf("drizzle") >= 0) return "•︵•"
  if (s.indexOf("snow") >= 0) return "•‿•"
  if (s.indexOf("fog") >= 0 || s.indexOf("mist") >= 0) return "•_•"
  if (s.indexOf("night") >= 0) return "˘‿˘"
  return "•‿•"
}
function num(v: any, digits: number): string {
  const n = Number(v)
  return isFinite(n) ? n.toFixed(digits) : "--"
}
function hourLabel(time: any): string {
  const m = String(time || "").match(/T(\d{2}):/)
  return m ? m[1] + "时" : ""
}
function dayLabel(date: any, idx: number): string {
  if (idx === 0) return "今天"
  if (idx === 1) return "明天"
  if (idx === 2) return "后天"
  const parts = String(date || "").split("-").map(Number)
  if (parts.length !== 3) return String(date || "")
  const names = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
  return names[new Date(parts[0], parts[1] - 1, parts[2]).getDay()]
}
function shortText(t: any): string {
  const s = String(t || "")
  const map: any = { "晴间多云": "晴多云", "多云间晴": "多云晴", "小毛毛雨": "毛毛雨", "阴天": "阴", "多云": "多云", "晴天": "晴" }
  if (map[s]) return map[s]
  return s.length > 3 ? s.slice(0, 3) : s
}
function dayLength(today: any): string {
  const a = String(today && today.sunrise || "").split(":").map(Number)
  const b = String(today && today.sunset || "").split(":").map(Number)
  if (a.length !== 2 || b.length !== 2 || !isFinite(a[0]) || !isFinite(b[0])) return "--"
  const mins = (b[0] * 60 + b[1]) - (a[0] * 60 + a[1])
  return mins > 0 ? Math.floor(mins / 60) + "时" + (mins % 60) + "分" : "--"
}
function trendText(daily: any[], hourly: any[]): string {
  const parts: string[] = []
  if (daily.length > 1) {
    const diff = Math.round(Number(daily[1].temp_max) - Number(daily[0].temp_max))
    parts.push("明日最高" + num(daily[1].temp_max, 0) + "°" + (diff > 0 ? "，比今日升" + diff + "°" : diff < 0 ? "，比今日降" + Math.abs(diff) + "°" : "，与今日持平"))
  }
  const rainHour = hourly.find((h: any) => Number(h.precipitation) > 0)
  if (rainHour) parts.push(hourLabel(rainHour.time) + "起有降水" + num(rainHour.precipitation, 1) + "mm")
  else {
    const rainDay = daily.findIndex((d: any, i: number) => i > 0 && (Number(d.precipitation) > 0 || String(d.text || "").indexOf("雨") >= 0))
    parts.push(rainDay > 0 ? dayLabel(daily[rainDay].date, rainDay) + "有" + String(daily[rainDay].text || "雨") : "未来7天无明显降水")
  }
  return parts.join(" · ")
}

function RangeBar(props: { lo: number; hi: number; weekLo: number; weekHi: number; width: number }) {
  const span = Math.max(1, props.weekHi - props.weekLo)
  const left = Math.max(0, Math.round(((props.lo - props.weekLo) / span) * props.width))
  const fill = Math.max(8, Math.round(((props.hi - props.lo) / span) * props.width))
  const right = Math.max(0, props.width - left - fill)
  return (
    <HStack spacing={0} frame={{ width: props.width, height: 6 }}>
      {left > 0 ? <HStack spacing={0} frame={{ width: left, height: 6 }} background={TRACK}><Text font={1} foregroundStyle={FAINT}> </Text></HStack> : null}
      <HStack spacing={0} frame={{ width: fill, height: 6 }} background={props.hi >= 25 ? FILL_WARM : FILL}><Text font={1} foregroundStyle={FAINT}> </Text></HStack>
      {right > 0 ? <HStack spacing={0} frame={{ width: right, height: 6 }} background={TRACK}><Text font={1} foregroundStyle={FAINT}> </Text></HStack> : null}
    </HStack>
  )
}

// 主卡三区：左信息 / 中拟人插画 / 右三日预报（今日深紫选中填充白字）
function MainCard(props: { data: any; place: string; compact: boolean }) {
  const data = props.data
  const now = data ? data.now : null
  const daily = data && Array.isArray(data.daily) ? data.daily.slice(0, 3) : []
  const today = daily.length > 0 ? daily[0] : null
  const tempSize = props.compact ? 34 : 46
  return (
    <HStack spacing={6} padding={10} frame={{ maxWidth: "infinity" }} background={MAIN_CARD}>
      <VStack alignment={"leading"} spacing={1} frame={{ width: 84, alignment: "leading" }}>
        <Text font={12} bold foregroundStyle={PRIMARY}>📍 {props.place}</Text>
        <Text font={tempSize} bold foregroundStyle={ON_PC}>{now ? num(now.temp, 0) + "°" : "--"}</Text>
        <Text font={13} bold foregroundStyle={TEXT}>{now ? shortText(now.text) : "暂无数据"}</Text>
        <Text font={11} foregroundStyle={DIM}>{today ? num(today.temp_min, 0) + "~" + num(today.temp_max, 0) + "°" : "--"}{now ? " 体感" + num(now.feels_like, 0) + "°" : ""}</Text>
      </VStack>
      <Spacer />
      <VStack spacing={0} padding={6} frame={{ width: props.compact ? 54 : 62 }} background={MASCOT_BG}>
        <Text font={props.compact ? 24 : 30}>{now ? iconEmoji(now.icon) : "☀️"}</Text>
        <Text font={10} bold foregroundStyle={"#5D4037"}>{mascotFace(now ? now.icon : "")}</Text>
      </VStack>
      <Spacer />
      <VStack spacing={4}>
        {daily.map((d: any, i: number) => (
          <HStack key={String(d.date || i)} spacing={3} padding={5} frame={{ width: 116 }} background={i === 0 ? CHIP_SEL : card(SURFACE, 12)}>
            <Text font={11} bold foregroundStyle={i === 0 ? ON_PRIMARY : TEXT} frame={{ width: 26, alignment: "leading" }}>{dayLabel(d.date, i)}</Text>
            <Text font={11} frame={{ width: 18, alignment: "leading" }}>{iconEmoji(d.icon)}</Text>
            <Spacer />
            <Text font={11} bold foregroundStyle={i === 0 ? ON_PRIMARY : PRIMARY} frame={{ width: 48, alignment: "trailing" }}>{num(d.temp_min, 0)}~{num(d.temp_max, 0)}°</Text>
          </HStack>
        ))}
      </VStack>
    </HStack>
  )
}

// 底部导航式页脚：浅紫胶囊指示选中项
function NavFooter(props: { note: string }) {
  const items = [["🏠", "今日"], ["🕐", "逐时"], ["📅", "7天"], ["🧭", "指数"]]
  return (
    <HStack spacing={3} padding={4} frame={{ maxWidth: "infinity" }} background={SURFACE_CARD}>
      {items.map((it: string[], i: number) => (
        <VStack key={it[1]} spacing={0} padding={3} frame={{ maxWidth: "infinity" }} background={i === 0 ? NAV_SEL : card(SURFACE, 14)}>
          <Text font={12}>{it[0]}</Text>
          <Text font={9} bold={i === 0} foregroundStyle={i === 0 ? ON_PC : FAINT}>{it[1]}</Text>
        </VStack>
      ))}
      <Text font={9} foregroundStyle={FAINT} frame={{ width: 62, alignment: "trailing" }}>{props.note} {VERSION}</Text>
    </HStack>
  )
}

function WidgetView(props: { data: any; note: string }) {
  const data = props.data
  const now = data ? data.now : null
  const today = data && Array.isArray(data.daily) && data.daily.length > 0 ? data.daily[0] : null
  const hourlyAll = data && Array.isArray(data.hourly) ? data.hourly : []
  const daily = data && Array.isArray(data.daily) ? data.daily.slice(0, 7) : []
  const indices = data && Array.isArray(data.indices) ? data.indices.slice(0, 5) : []
  const warnings = data && Array.isArray(data.warnings) ? data.warnings : []
  const place = data && data.location && data.location.name ? String(data.location.name) : DEFAULT_CITY
  const warnText = warnings.length > 0 ? "⚠️ " + String(warnings[0].type || "") + String(warnings[0].level || "") + "预警" : ""
  let weekLo = 999
  let weekHi = -999
  daily.forEach((d: any) => {
    if (Number(d.temp_min) < weekLo) weekLo = Number(d.temp_min)
    if (Number(d.temp_max) > weekHi) weekHi = Number(d.temp_max)
  })
  if (weekLo === 999) { weekLo = 0; weekHi = 30 }

  if (Widget.family === "systemSmall") {
    // 小号 ~170pt：pad16 + 主卡约112 + 提示14 + 页脚12 + 间距8 ≈ 162，留余量
    return (
      <VStack alignment={"leading"} spacing={4} padding={8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
        <VStack alignment={"leading"} spacing={2} padding={8} frame={{ maxWidth: "infinity", alignment: "leading" }} background={MAIN_CARD}>
          <HStack spacing={4}>
            <Text font={12} bold foregroundStyle={PRIMARY}>📍 {place}</Text>
            <Spacer />
            <Text font={18}>{now ? iconEmoji(now.icon) : "☀️"}</Text>
          </HStack>
          <Text font={38} bold foregroundStyle={ON_PC}>{now ? num(now.temp, 0) + "°" : "--"}</Text>
          <Text font={13} bold foregroundStyle={TEXT}>{now ? shortText(now.text) : "暂无数据"}</Text>
          <Text font={11} foregroundStyle={DIM}>{today ? num(today.temp_min, 0) + "° ~ " + num(today.temp_max, 0) + "°" : "--"}{now ? " · 体感" + num(now.feels_like, 0) + "°" : ""}</Text>
        </VStack>
        <Text font={10} bold={!!warnText} foregroundStyle={warnText ? WARN_TEXT : DIM}>{warnText || (now ? "💧" + num(now.humidity, 0) + "% · 🍃" + String(now.wind_dir || "") + String(now.wind_scale || "") : props.note)}</Text>
        <Spacer />
        <Text font={9} foregroundStyle={FAINT}>{props.note} {VERSION}</Text>
      </VStack>
    )
  }

  if (Widget.family === "systemMedium") {
    // 中号 ~170pt：pad14 + 主卡约88 + 逐时Chip约42 + 间距4 ≈ 148，留余量
    const hourly = hourlyAll.slice(0, 8)
    return (
      <VStack alignment={"leading"} spacing={4} padding={7} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
        <MainCard data={data} place={place} compact={true} />
        {hourly.length > 0 ? (
          <HStack spacing={4}>
            {hourly.map((h: any, i: number) => (
              <VStack key={"h" + i} spacing={0} padding={3} frame={{ maxWidth: "infinity" }} background={i === 0 ? CHIP_SEL : CHIP}>
                <Text font={9} foregroundStyle={i === 0 ? ON_PRIMARY : DIM}>{i === 0 ? "现在" : hourLabel(h.time)}</Text>
                <Text font={12}>{iconEmoji(h.icon)}</Text>
                <Text font={11} bold foregroundStyle={i === 0 ? ON_PRIMARY : TEXT}>{num(h.temp, 0)}°</Text>
              </VStack>
            ))}
          </HStack>
        ) : (
          <Text font={12} foregroundStyle={DIM}>{props.note}，点开脚本刷新 · {VERSION}</Text>
        )}
      </VStack>
    )
  }

  // 大号 v3.0.1 M3 缩小留余量。真机约373x605pt，v3.0.0实测上下裁切(实际>605)。
  // tall目标~560: pad20 + 主卡~104 + 预警28 + 逐时Chip~58 + 明细双卡~80 + 7天~132
  //   + 指数Chip~38 + 趋势15 + 导航页脚~38 + 间距4*8=32 => ~545，留约60余量吸收字体度量误差
  // compact(~382): pad20 + 主卡~92 + 预警26 + 逐时~48 + 7天~122 + 导航36 + 间距20 = ~364，留余量
  const ds: any = (Widget as any).displaySize || {}
  const W = Number(ds.width) > 0 ? Number(ds.width) : 364
  const H = Number(ds.height) > 0 ? Number(ds.height) : 382
  const tall = H >= 480
  const pad = 10
  const barW = Math.max(60, Math.round(W - pad * 2 - 16 - 36 - 60 - 26 - 26 - 20))
  const hourly = hourlyAll.slice(0, 8)
  const advice = indices.length > 0 && indices[0].advice ? String(indices[0].advice) : ""
  const detailLeft: any[] = now ? [
    ["💧 湿度", num(now.humidity, 0) + "%"],
    ["🌡️ 体感", num(now.feels_like, 0) + "°"],
    ["🍃 风", String(now.wind_dir || "--") + String(now.wind_scale || "")],
    ["气压", num(now.pressure, 0) + "hPa"],
  ] : []
  const detailRight: any[] = now ? [
    ["🌅 日出", today ? String(today.sunrise || "--") : "--"],
    ["🌇 日落", today ? String(today.sunset || "--") : "--"],
    ["☀️ 昼长", dayLength(today)],
    ["☁️ 云/雨", num(now.cloud, 0) + "%·" + num(now.precipitation, 1) + "mm"],
  ] : []
  return (
    <VStack alignment={"leading"} spacing={4} padding={pad} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
      <MainCard data={data} place={place} compact={!tall} />
      {warnText ? (
        <HStack spacing={5} padding={6} frame={{ maxWidth: "infinity", alignment: "leading" }} background={WARN_CARD}>
          <Text font={12} bold foregroundStyle={WARN_TEXT}>{warnText}{warnings[0] && warnings[0].issuer ? " · " + String(warnings[0].issuer) : ""}</Text>
        </HStack>
      ) : (
        <HStack spacing={5} padding={6} frame={{ maxWidth: "infinity", alignment: "leading" }} background={CONTAINER_CARD}>
          <Text font={12} foregroundStyle={DIM}>✅ 无气象预警{advice ? " · " + advice : ""}</Text>
        </HStack>
      )}
      {hourly.length > 0 ? (
        <HStack spacing={4}>
          {hourly.map((h: any, i: number) => (
            <VStack key={"h" + i} spacing={0} padding={4} frame={{ maxWidth: "infinity" }} background={i === 0 ? CHIP_SEL : CHIP}>
              <Text font={10} foregroundStyle={i === 0 ? ON_PRIMARY : DIM}>{i === 0 ? "现在" : hourLabel(h.time)}</Text>
              <Text font={13}>{iconEmoji(h.icon)}</Text>
              <Text font={12} bold foregroundStyle={i === 0 ? ON_PRIMARY : TEXT}>{num(h.temp, 0)}°</Text>
              {tall ? <Text font={9} foregroundStyle={i === 0 ? ON_PRIMARY : FAINT}>{Number(h.precipitation) > 0 ? num(h.precipitation, 1) + "mm" : num(h.cloud, 0) + "%"}</Text> : null}
            </VStack>
          ))}
        </HStack>
      ) : null}
      {tall && detailLeft.length > 0 ? (
        <HStack spacing={6}>
          <VStack alignment={"leading"} spacing={3} padding={8} frame={{ maxWidth: "infinity", alignment: "leading" }} background={SURFACE_CARD}>
            {detailLeft.map((cell: any, i: number) => (
              <HStack key={"dl" + i} spacing={4}>
                <Text font={11} foregroundStyle={DIM} frame={{ width: 52, alignment: "leading" }}>{cell[0]}</Text>
                <Spacer />
                <Text font={12} bold foregroundStyle={TEXT}>{cell[1]}</Text>
              </HStack>
            ))}
          </VStack>
          <VStack alignment={"leading"} spacing={3} padding={8} frame={{ maxWidth: "infinity", alignment: "leading" }} background={SURFACE_CARD}>
            {detailRight.map((cell: any, i: number) => (
              <HStack key={"dr" + i} spacing={4}>
                <Text font={11} foregroundStyle={DIM} frame={{ width: 52, alignment: "leading" }}>{cell[0]}</Text>
                <Spacer />
                <Text font={12} bold foregroundStyle={TEXT}>{cell[1]}</Text>
              </HStack>
            ))}
          </VStack>
        </HStack>
      ) : null}
      {daily.length > 0 ? (
        <VStack alignment={"leading"} spacing={tall ? 2 : 1} padding={8} frame={{ maxWidth: "infinity", alignment: "leading" }} background={SURFACE_CARD}>
          {daily.map((d: any, i: number) => (
            <HStack key={String(d.date || i)} spacing={4} padding={i === 0 ? 3 : 0} background={i === 0 ? NAV_SEL : card(SURFACE, 12)}>
              <Text font={12} bold={i === 0} foregroundStyle={i === 0 ? ON_PC : TEXT} frame={{ width: 36, alignment: "leading" }}>{dayLabel(d.date, i)}</Text>
              <Text font={11} foregroundStyle={DIM} frame={{ width: 60, alignment: "leading" }}>{iconEmoji(d.icon)} {shortText(d.text)}</Text>
              <Text font={12} bold foregroundStyle={DIM} frame={{ width: 26, alignment: "trailing" }}>{num(d.temp_min, 0)}°</Text>
              <RangeBar lo={Number(d.temp_min)} hi={Number(d.temp_max)} weekLo={weekLo} weekHi={weekHi} width={barW} />
              <Text font={12} bold foregroundStyle={TEXT} frame={{ width: 26, alignment: "leading" }}>{num(d.temp_max, 0)}°</Text>
            </HStack>
          ))}
        </VStack>
      ) : null}
      {tall && indices.length > 0 ? (
        <HStack spacing={4}>
          {indices.map((it: any, i: number) => (
            <VStack key={String(it.id || i)} spacing={0} padding={5} frame={{ maxWidth: "infinity" }} background={i === 0 ? CHIP_SEL : CHIP}>
              <Text font={10} foregroundStyle={i === 0 ? ON_PRIMARY : DIM}>{String(it.name || "")}</Text>
              <Text font={12} bold foregroundStyle={i === 0 ? ON_PRIMARY : TEXT}>{String(it.level || "")}</Text>
            </VStack>
          ))}
        </HStack>
      ) : null}
      {tall ? <Text font={11} foregroundStyle={DIM}>📈 {trendText(daily, hourlyAll)}</Text> : null}
      <Spacer />
      <NavFooter note={props.note} />
    </VStack>
  )
}

async function run() {
  let city = DEFAULT_CITY
  try {
    const saved = Storage.get<string>("weather_city_v1", { shared: true })
    if (saved) city = saved
  } catch (e) {}
  let data: any = null
  let note = "晴川观象"
  try {
    const response = await fetch(API_BASE + "/weather?city=" + encodeURIComponent(city) + "&days=7&hours=24")
    const json: any = await response.json()
    if (response.ok && json && json.now) {
      data = json
      try { Storage.set("weather_cache_v1", { fetchedAt: Date.now(), city: city, data: json }, { shared: true }) } catch (e) {}
    }
  } catch (e) {}
  if (!data) {
    try {
      const cache: any = Storage.get("weather_cache_v1", { shared: true })
      if (cache && cache.data && cache.data.now) {
        data = cache.data
        note = "缓存数据"
      } else {
        note = "获取失败"
      }
    } catch (e) {
      note = "获取失败"
    }
  }
  Widget.present(<WidgetView data={data} note={note} />)
}
run()
