import { HStack, Image, Spacer, Text, VStack, Widget } from "scripting"

const API_URL = "https://v2.xxapi.cn/api/oilPrice"
const ADJUST_DATES_2027 = [
  "2027-01-08", "2027-01-22", "2027-02-04", "2027-02-25", "2027-03-11",
  "2027-03-25", "2027-04-09", "2027-04-23", "2027-05-11", "2027-05-25",
  "2027-06-08", "2027-06-23", "2027-07-07", "2027-07-21", "2027-08-04",
  "2027-08-18", "2027-09-01", "2027-09-16", "2027-09-29", "2027-10-19",
  "2027-11-02", "2027-11-16", "2027-11-30", "2027-12-14", "2027-12-28",
]
const BRANDS = [
  { name: "中石油", short: "石油", color: "#D9232E", logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/2/2b/Petrochina_logo.svg/250px-Petrochina_logo.svg.png" },
  { name: "中石化", short: "石化", color: "#E60012", logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/6/6f/Sinopec_logo.svg/250px-Sinopec_logo.svg.png" },
  { name: "中海油", short: "海油", color: "#005BAC", logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/0/00/CNOOC_Logo.svg/250px-CNOOC_Logo.svg.png" },
]

const BG = {
  gradient: [
    { color: "#0B2A4A", location: 0 },
    { color: "#123E63", location: 0.55 },
    { color: "#7A3B12", location: 1 },
  ],
  startPoint: { x: 0, y: 0 },
  endPoint: { x: 1, y: 1 },
}
const CARD = {
  style: "rgba(255,255,255,0.13)",
  shape: { type: "rect", cornerRadius: 12, style: "continuous" },
}
const CHIP = {
  style: "rgba(255,255,255,0.92)",
  shape: { type: "rect", cornerRadius: 8, style: "continuous" },
}
const WHITE = "white"
const DIM = "rgba(255,255,255,0.68)"
const ORANGE = "#FFB340"

function fmt(v: any): string { const n = Number(v); return n > 0 ? n.toFixed(2) : "--" }
function changeText(v: any): string {
  const n = Number(v) || 0
  if (n > 0) return "▲ " + n.toFixed(2)
  if (n < 0) return "▼ " + Math.abs(n).toFixed(2)
  return "持平"
}
function changeColor(v: any): string {
  const n = Number(v) || 0
  if (n > 0) return "#FF7A72"
  if (n < 0) return "#4ADE80"
  return DIM
}
function nextAdjust(): { date: Date; label: string; days: number } {
  const now = new Date()
  for (const s of ADJUST_DATES_2027) {
    const p = s.split("-").map(Number)
    const d = new Date(p[0], p[1] - 1, p[2], 24, 0, 0)
    if (d.getTime() > now.getTime()) {
      return { date: d, label: p[1] + "月" + p[2] + "日24时", days: Math.ceil((d.getTime() - now.getTime()) / 86400000) }
    }
  }
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24, 0, 0)
  let added = 0
  while (added < 10) {
    d.setDate(d.getDate() + 1)
    const wd = d.getDay()
    if (wd !== 0 && wd !== 6) added++
  }
  return { date: d, label: "预计" + (d.getMonth() + 1) + "月" + d.getDate() + "日24时", days: Math.ceil((d.getTime() - now.getTime()) / 86400000) }
}
async function fetchForecast(next: Date): Promise<string> {
  const monthDay = (next.getMonth() + 1) + "月" + next.getDate() + "日"
  const jobs: Promise<string>[] = []
  for (let back = 0; back < 3; back++) {
    const d = new Date()
    d.setDate(d.getDate() - back)
    const stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
    jobs.push((async (): Promise<string> => {
      try {
        const response = await fetch("https://chayoujia.cn/news/" + stamp + "-evening/")
        const html = await response.text()
        if (!html || html.indexOf(monthDay) < 0) return ""
        const m = html.match(/预计(上调|下调)(?:约)?(\d+)元\/吨/)
        if (m) {
          const perLiter = (Number(m[2]) / 1380).toFixed(2)
          const sign = m[1] === "上调" ? "+" : "-"
          return "预计" + m[1] + "约" + m[2] + "元/吨 · 92#约" + sign + perLiter + "/升"
        }
        if (html.indexOf("搁浅") >= 0) return "预计搁浅可能性较大"
      } catch (e) {}
      return ""
    })())
  }
  try {
    const results = await Promise.all(jobs)
    for (const r of results) if (r) return r
  } catch (e) {}
  return "预计涨跌待公布"
}

function PriceCard(props: { label: string; price: any; change: any; subLabel?: string; subPrice?: any; subChange?: any }) {
  return (
    <VStack alignment={"leading"} spacing={1} padding={6} frame={{ maxWidth: "infinity", alignment: "topLeading" }} background={CARD}>
      <HStack spacing={4}>
        <Text font={"caption2"} bold foregroundStyle={ORANGE}>{props.label}</Text>
        <Spacer />
        <Text font={"caption2"} bold foregroundStyle={changeColor(props.change)}>{changeText(props.change)}</Text>
      </HStack>
      <HStack spacing={3}>
        <Text font={26} bold foregroundStyle={WHITE}>{fmt(props.price)}</Text>
        <Text font={"caption2"} foregroundStyle={DIM}>元/升</Text>
      </HStack>
      {props.subLabel ? (
        <HStack spacing={4}>
          <Text font={"caption2"} foregroundStyle={DIM}>{props.subLabel}</Text>
          <Text font={"caption"} bold foregroundStyle={WHITE}>{fmt(props.subPrice)}</Text>
          <Text font={"caption2"} bold foregroundStyle={changeColor(props.subChange)}>{changeText(props.subChange)}</Text>
        </HStack>
      ) : null}
    </VStack>
  )
}
function BrandChip(props: { brand: any; price: any }) {
  const b = props.brand
  return (
    <HStack spacing={5} padding={5} frame={{ maxWidth: "infinity", alignment: "leading" }} background={CARD}>
      <Image
        imageUrl={b.logo}
        resizable
        scaleToFit
        frame={{ width: 22, height: 22 }}
        padding={2}
        background={CHIP}
        placeholder={<Text font={"caption2"} bold foregroundStyle={b.color}>{b.short}</Text>}
      />
      <VStack alignment={"leading"} spacing={0}>
        <Text font={"caption2"} bold foregroundStyle={WHITE}>{b.name}</Text>
        <Text font={"caption2"} foregroundStyle={DIM}>92# {fmt(props.price)}</Text>
      </VStack>
    </HStack>
  )
}
function Header(props: { title: string; date: string }) {
  return (
    <HStack spacing={6}>
      <Text font={"subheadline"} bold foregroundStyle={WHITE}>⛽ {props.title}油价</Text>
      <Spacer />
      <Text font={"caption2"} foregroundStyle={DIM}>{props.date}</Text>
    </HStack>
  )
}
function Footer(props: { forecast: string }) {
  const next = nextAdjust()
  return (
    <HStack spacing={5} padding={5} frame={{ maxWidth: "infinity", alignment: "leading" }} background={CARD}>
      <Text font={"caption2"} bold foregroundStyle={ORANGE}>🗓 下次调价 {next.label} · {String(next.days)}天后</Text>
      <Spacer />
      <Text font={"caption2"} foregroundStyle={WHITE}>{props.forecast}  ·  v1.2.2</Text>
    </HStack>
  )
}

function WidgetView(props: { region: any; forecast: string }) {
  const region = props.region
  const title = region && String(region.regionName).indexOf("广东") >= 0 ? "广东 · 东莞" : region ? String(region.regionName) : "广东 · 东莞"
  const date = region && region.date ? String(region.date) : ""
  if (Widget.family === "systemSmall") {
    return (
      <VStack alignment={"leading"} spacing={5} padding={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
        <Text font={"caption"} bold foregroundStyle={ORANGE}>⛽ {title}油价</Text>
        <HStack spacing={5} frame={{ maxWidth: "infinity" }}>
          <VStack alignment={"leading"} spacing={1} padding={6} frame={{ maxWidth: "infinity", alignment: "topLeading" }} background={CARD}>
            <Text font={"caption2"} bold foregroundStyle={ORANGE}>92 号</Text>
            <Text font={22} bold foregroundStyle={WHITE}>{fmt(region ? region.n92 : null)}</Text>
            <Text font={"caption2"} bold foregroundStyle={changeColor(region ? region.n92Change : null)}>{changeText(region ? region.n92Change : null)}</Text>
          </VStack>
          <VStack alignment={"leading"} spacing={1} padding={6} frame={{ maxWidth: "infinity", alignment: "topLeading" }} background={CARD}>
            <Text font={"caption2"} bold foregroundStyle={ORANGE}>95 号</Text>
            <Text font={22} bold foregroundStyle={WHITE}>{fmt(region ? region.n95 : null)}</Text>
            <Text font={"caption2"} bold foregroundStyle={changeColor(region ? region.n95Change : null)}>{changeText(region ? region.n95Change : null)}</Text>
          </VStack>
        </HStack>
        <Text font={"caption2"} foregroundStyle={DIM}>98 号 {fmt(region ? region.n98 : null)} · 柴油 {fmt(region ? region.n0 : null)}</Text>
        <Text font={"caption2"} bold foregroundStyle={ORANGE}>🗓 {nextAdjust().label}调价 · {String(nextAdjust().days)}天后</Text>
        <Text font={"caption2"} foregroundStyle={WHITE}>{props.forecast}  ·  v1.2.2</Text>
      </VStack>
    )
  }
  return (
    <VStack alignment={"leading"} spacing={5} padding={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
      <Header title={title} date={date} />
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <PriceCard label={"92 号汽油"} price={region ? region.n92 : null} change={region ? region.n92Change : null} subLabel={"98 号"} subPrice={region ? region.n98 : null} subChange={region ? region.n98Change : null} />
        <PriceCard label={"95 号汽油"} price={region ? region.n95 : null} change={region ? region.n95Change : null} subLabel={"0 号柴油"} subPrice={region ? region.n0 : null} subChange={region ? region.n0Change : null} />
      </HStack>
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <BrandChip brand={BRANDS[0]} price={region ? region.n92 : null} />
        <BrandChip brand={BRANDS[1]} price={region ? region.n92 : null} />
        <BrandChip brand={BRANDS[2]} price={region ? region.n92 : null} />
      </HStack>
      <Footer forecast={props.forecast} />
    </VStack>
  )
}

async function run() {
  let province = "广东省"
  try {
    const saved = Storage.get<string>("oilprice_province_v1", { shared: true })
    if (saved) province = saved
  } catch (e) {}
  let region: any = null
  try {
    const response = await fetch(API_URL)
    const json: any = await response.json()
    if (json && json.code === 200 && Array.isArray(json.data)) {
      region = json.data.find((d: any) => d.regionName === province) || json.data.find((d: any) => String(d.regionName).indexOf("广东") >= 0) || null
    }
  } catch (e) {}
  if (!region) {
    try {
      const cache: any = Storage.get("oilprice_cache_v1", { shared: true })
      if (cache && Array.isArray(cache.regions)) {
        region = cache.regions.find((d: any) => d.regionName === province) || null
      }
    } catch (e) {}
  }
  let forecast = "预计涨跌待公布"
  try { forecast = await fetchForecast(nextAdjust().date) } catch (e) {}
  Widget.present(<WidgetView region={region} forecast={forecast} />)
}
run()
