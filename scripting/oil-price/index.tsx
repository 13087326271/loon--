import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Picker,
  Script,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useState,
} from "scripting"

const API_URL = "https://v2.xxapi.cn/api/oilPrice"
const DEFAULT_PROVINCE = "广东省"

// 2027 年成品油调价日（当天 24 时生效），按每 10 个工作日 + 2027 年放假安排推算
const ADJUST_DATES_2027 = [
  "2027-01-08", "2027-01-22", "2027-02-04", "2027-02-25", "2027-03-11",
  "2027-03-25", "2027-04-09", "2027-04-23", "2027-05-11", "2027-05-25",
  "2027-06-08", "2027-06-23", "2027-07-07", "2027-07-21", "2027-08-04",
  "2027-08-18", "2027-09-01", "2027-09-16", "2027-09-29", "2027-10-19",
  "2027-11-02", "2027-11-16", "2027-11-30", "2027-12-14", "2027-12-28",
]

const BRANDS = [
  {
    name: "中国石油",
    short: "石油",
    color: "#D9232E",
    logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/2/2b/Petrochina_logo.svg/250px-Petrochina_logo.svg.png",
  },
  {
    name: "中国石化",
    short: "石化",
    color: "#E60012",
    logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/6/6f/Sinopec_logo.svg/250px-Sinopec_logo.svg.png",
  },
  {
    name: "中国海油",
    short: "海油",
    color: "#005BAC",
    logo: "https://thumb.wikimedia.org/wikipedia/en/thumb/0/00/CNOOC_Logo.svg/250px-CNOOC_Logo.svg.png",
  },
]

function fmt(v: any): string {
  const n = Number(v)
  return n > 0 ? n.toFixed(2) : "--"
}
function changeText(v: any): string {
  const n = Number(v) || 0
  if (n > 0) return "▲ " + n.toFixed(2)
  if (n < 0) return "▼ " + Math.abs(n).toFixed(2)
  return "持平"
}
function changeColor(v: any): string {
  const n = Number(v) || 0
  if (n > 0) return "systemRed"
  if (n < 0) return "systemGreen"
  return "secondaryLabel"
}

function nextAdjust(): { date: Date; label: string; days: number } {
  const now = new Date()
  for (const s of ADJUST_DATES_2027) {
    const parts = s.split("-").map(Number)
    const d = new Date(parts[0], parts[1] - 1, parts[2], 24, 0, 0)
    if (d.getTime() > now.getTime()) {
      const days = Math.ceil((d.getTime() - now.getTime()) / 86400000)
      return { date: d, label: parts[0] + "年" + parts[1] + "月" + parts[2] + "日 24时", days }
    }
  }
  // 日历用完后按 10 个工作日粗略推算（跳过周末，不含法定节假日）
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 24, 0, 0)
  let added = 0
  while (added < 10) {
    d.setDate(d.getDate() + 1)
    const wd = d.getDay()
    if (wd !== 0 && wd !== 6) added++
  }
  const days = Math.ceil((d.getTime() - now.getTime()) / 86400000)
  return { date: d, label: "预计 " + d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日 24时", days }
}

async function fetchForecast(next: Date): Promise<string> {
  // chayoujia 每晚发布本轮测算，标题含「预计上调/下调约X元/吨」
  const monthDay = (next.getMonth() + 1) + "月" + next.getDate() + "日"
  for (let back = 0; back < 4; back++) {
    const d = new Date()
    d.setDate(d.getDate() - back)
    const stamp =
      d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
    try {
      const response = await fetch("https://chayoujia.cn/news/" + stamp + "-evening/")
      const html = await response.text()
      if (!html || html.indexOf(monthDay) < 0) continue
      const m = html.match(/预计(上调|下调)(?:约)?(\d+)元\/吨/)
      if (m) {
        const perLiter = (Number(m[2]) / 1380).toFixed(2)
        const sign = m[1] === "上调" ? "+" : "-"
        return "机构测算预计" + m[1] + "约 " + m[2] + " 元/吨（92号约 " + sign + perLiter + " 元/升）"
      }
      if (html.indexOf("搁浅") >= 0) return "机构测算预计搁浅（不作调整）可能性较大"
    } catch (e) {}
  }
  return "预计涨跌待公布"
}

function PriceRow(props: { label: string; price: any; change: any }) {
  return (
    <HStack spacing={8}>
      <Text>{props.label}</Text>
      <Spacer />
      <Text font={20} bold>{fmt(props.price)}</Text>
      <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>元/升</Text>
      <Text font={"footnote"} bold foregroundStyle={changeColor(props.change)}>{changeText(props.change)}</Text>
    </HStack>
  )
}

function BrandCard(props: { brand: any; region: any }) {
  const b = props.brand
  const r = props.region
  return (
    <HStack spacing={12} padding={6}>
      <Image
        imageUrl={b.logo}
        resizable
        scaleToFit
        frame={{ width: 46, height: 46 }}
        placeholder={<Text font={"headline"} bold foregroundStyle={b.color}>{b.short}</Text>}
      />
      <VStack alignment={"leading"} spacing={3}>
        <Text font={"headline"}>{b.name}</Text>
        <Text font={"caption"} foregroundStyle={b.color} bold>挂牌指导价</Text>
      </VStack>
      <Spacer />
      <VStack alignment={"trailing"} spacing={3}>
        <HStack spacing={4}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>92#</Text>
          <Text font={19} bold>{r ? fmt(r.n92) : "--"}</Text>
        </HStack>
        <HStack spacing={4}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>95#</Text>
          <Text font={19} bold>{r ? fmt(r.n95) : "--"}</Text>
        </HStack>
      </VStack>
    </HStack>
  )
}

function App() {
  const [province, setProvince] = useState(DEFAULT_PROVINCE)
  const [regions, setRegions] = useState<any[]>([])
  const [status, setStatus] = useState("正在获取油价…")
  const [forecast, setForecast] = useState("预计涨跌测算获取中…")
  const next = nextAdjust()

  async function load() {
    setStatus("正在获取油价…")
    try {
      const response = await fetch(API_URL)
      const json: any = await response.json()
      if (!json || json.code !== 200 || !Array.isArray(json.data)) {
        setStatus("接口数据异常，请稍后点刷新重试")
      } else {
        const list = json.data.filter((d: any) => d && typeof d.regionName === "string" && Number(d.n92) > 0)
        setRegions(list)
        setStatus("数据已更新")
        try { Storage.set("oilprice_cache_v1", { fetchedAt: Date.now(), regions: list }, { shared: true }) } catch (e) {}
      }
    } catch (e: any) {
      setStatus("获取失败：" + String(e && e.message ? e.message : e))
    }
    try {
      setForecast(await fetchForecast(next.date))
    } catch (e) {
      setForecast("预计涨跌待公布")
    }
  }

  useEffect(() => {
    try {
      const saved = Storage.get<string>("oilprice_province_v1", { shared: true })
      if (saved) setProvince(saved)
      const cache: any = Storage.get("oilprice_cache_v1", { shared: true })
      if (cache && Array.isArray(cache.regions) && cache.regions.length > 0) {
        setRegions(cache.regions)
        setStatus("显示缓存数据，正在刷新…")
      }
    } catch (e) {}
    load()
  }, [])

  const current =
    regions.find((r: any) => r.regionName === province) ||
    regions.find((r: any) => String(r.regionName).indexOf("广东") >= 0) ||
    null
  const names = regions.map((r: any) => String(r.regionName))
  const title = current && String(current.regionName).indexOf("广东") >= 0 ? "广东 · 东莞" : province

  return (
    <NavigationStack>
      <List navigationTitle={"油价查询"} navigationBarTitleDisplayMode={"inline"}>
        <Section header={<Text>⛽ {title}今日油价</Text>}>
          <HStack spacing={10} padding={4}>
            <VStack alignment={"leading"} spacing={2}>
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>92 号汽油</Text>
              <HStack spacing={4}>
                <Text font={34} bold>{current ? fmt(current.n92) : "--"}</Text>
                <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>元/升</Text>
              </HStack>
              <Text font={"footnote"} bold foregroundStyle={current ? changeColor(current.n92Change) : "secondaryLabel"}>
                {current ? "上轮 " + changeText(current.n92Change) : status}
              </Text>
            </VStack>
            <Spacer />
            <VStack alignment={"trailing"} spacing={2}>
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>95 号汽油</Text>
              <HStack spacing={4}>
                <Text font={34} bold>{current ? fmt(current.n95) : "--"}</Text>
                <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>元/升</Text>
              </HStack>
              <Text font={"footnote"} bold foregroundStyle={current ? changeColor(current.n95Change) : "secondaryLabel"}>
                {current ? "上轮 " + changeText(current.n95Change) : ""}
              </Text>
            </VStack>
          </HStack>
          {current ? <PriceRow label={"98 号汽油"} price={current.n98} change={current.n98Change} /> : <Text foregroundStyle={"secondaryLabel"}>{status}</Text>}
          {current ? <PriceRow label={"0 号柴油"} price={current.n0} change={current.n0Change} /> : <Text foregroundStyle={"secondaryLabel"}>点下方刷新重试</Text>}
        </Section>

        <Section
          header={<Text>三桶油挂牌价</Text>}
          footer={<Text font={"footnote"} foregroundStyle={"secondaryLabel"}>国内零售价实行省级最高限价，同省三家挂牌指导价一致，差异在各站优惠活动，实际以加油站挂牌为准。</Text>}
        >
          <BrandCard brand={BRANDS[0]} region={current} />
          <BrandCard brand={BRANDS[1]} region={current} />
          <BrandCard brand={BRANDS[2]} region={current} />
        </Section>

        <Section header={<Text>🗓 下一次调价</Text>}>
          <HStack spacing={8}>
            <VStack alignment={"leading"} spacing={3}>
              <Text font={"headline"}>{next.label}</Text>
              <Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{forecast}</Text>
            </VStack>
            <Spacer />
            <VStack alignment={"trailing"} spacing={1}>
              <Text font={28} bold foregroundStyle={"systemOrange"}>{String(next.days)}</Text>
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>天后</Text>
            </VStack>
          </HStack>
        </Section>

        <Section header={<Text>省份</Text>}>
          {names.length > 0 ? (
            <Picker title={"选择省份"} value={province} pickerStyle={"menu"} onChanged={(v: any) => {
              setProvince(String(v))
              try { Storage.set("oilprice_province_v1", String(v), { shared: true }) } catch (e) {}
            }}>
              {names.map((name: string) => (<Text key={name} tag={name}>{name}</Text>))}
            </Picker>
          ) : (<Text>{province}（东莞）</Text>)}
        </Section>

        <Section footer={<Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{status}{current && current.date ? " · 数据日期：" + String(current.date) : ""}。东莞执行广东全省统一价；调价日期按 10 个工作日推算，预测为机构测算，最终以发改委通知为准。</Text>}>
          <Button title={"刷新油价"} action={load} />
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
