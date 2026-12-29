import { Gauge, HStack, Spacer, Text, VStack, Widget } from "scripting"

// v1.2.0 右侧手机型号信息 深色玻璃拟态，与天气组件统一
// 手机电量: Device.batteryLevel (0~1) / Device.batteryState，官方文档确认
// AirPods: 系统不开放精确电量给第三方；主界面手动 BLE 扫描解析广播(10%步进)后缓存到这里显示
const VERSION = "v1.2.0"
const WHITE = "#F5F7FA"
const DIM = "rgba(245,247,250,0.72)"
const FAINT = "rgba(245,247,250,0.48)"
const GLASS = {
  style: { gradient: [
    { color: "rgba(255,255,255,0.14)", location: 0 },
    { color: "rgba(255,255,255,0.07)", location: 0.45 },
    { color: "rgba(255,255,255,0.04)", location: 1 },
  ], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } },
  shape: { type: "rect", cornerRadius: 16, style: "continuous" },
}
const BG = { gradient: [
  { color: "#232A30", location: 0 }, { color: "#121619", location: 0.42 }, { color: "#080A0C", location: 1 },
], startPoint: { x: 0.15, y: 0 }, endPoint: { x: 0.85, y: 1 } }
const TRACK = { style: "rgba(255,255,255,0.12)", shape: { type: "rect", cornerRadius: 3, style: "continuous" } }

function levelColor(pct: number, charging: boolean): string {
  if (charging) return "#30D158"
  if (pct <= 10) return "#FF453A"
  if (pct <= 20) return "#FF9F0A"
  if (pct <= 50) return "#FFD60A"
  return "#64D2FF"
}
function stateText(state: string, pct: number): string {
  if (state === "full") return "已充满"
  if (state === "charging") return "⚡ 充电中"
  if (state === "unplugged") return pct <= 20 ? "⚠️ 电量偏低" : "使用中"
  return "状态未知"
}
function fmtTime(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => (n < 10 ? "0" + n : "" + n)
  return p(d.getHours()) + ":" + p(d.getMinutes())
}
// 基于本机历史采样估算，不编造：采样不足就明说
function estimate(samples: any[], pct: number, charging: boolean): string {
  const valid = samples.filter((s: any) => s && isFinite(s.t) && isFinite(s.p))
  if (valid.length < 2) return "续航估算：记录积累中"
  const first = valid[0], last = valid[valid.length - 1]
  const hours = (last.t - first.t) / 3600000
  const delta = last.p - first.p
  if (hours < 0.5 || delta === 0) return "续航估算：记录积累中"
  if (charging && delta > 0) {
    const rate = delta / hours
    const remain = (100 - pct) / rate
    return remain > 0 && remain < 24 ? "预计约 " + remain.toFixed(1) + " 小时充满（按近期速度）" : "充电中"
  }
  if (!charging && delta < 0) {
    const rate = -delta / hours
    const remain = pct / rate
    return remain > 0 && remain < 72 ? "预计可用约 " + remain.toFixed(1) + " 小时（按近期耗电）" : "使用中"
  }
  return "续航估算：状态变化中"
}
function Bar(props: { pct: number | null; width: number; charging?: boolean }) {
  const pct = props.pct === null ? 0 : Math.max(0, Math.min(100, props.pct))
  const fill = Math.round((pct / 100) * props.width)
  const rest = props.width - fill
  const color = levelColor(pct, !!props.charging)
  const fillBg = { style: color, shape: { type: "rect", cornerRadius: 3, style: "continuous" } }
  return (
    <HStack spacing={0} frame={{ width: props.width, height: 6 }}>
      {fill > 0 ? <HStack spacing={0} frame={{ width: fill, height: 6 }} background={fillBg}><Text font={1} foregroundStyle={FAINT}> </Text></HStack> : null}
      {rest > 0 ? <HStack spacing={0} frame={{ width: rest, height: 6 }} background={TRACK}><Text font={1} foregroundStyle={FAINT}> </Text></HStack> : null}
    </HStack>
  )
}
function PodRow(props: { label: string; pct: number | null; charging?: boolean; width: number }) {
  return (
    <HStack spacing={6}>
      <Text font={13} foregroundStyle={DIM} frame={{ width: 52, alignment: "leading" }}>{props.label}</Text>
      <Bar pct={props.pct} width={props.width} charging={props.charging} />
      <Text font={13} bold foregroundStyle={WHITE} frame={{ width: 62, alignment: "trailing" }}>
        {props.pct === null ? "--" : props.pct + "%" + (props.charging ? " ⚡" : "")}
      </Text>
    </HStack>
  )
}


const MODEL_MAP: any = {
  "iPhone12,1":"iPhone 11","iPhone12,3":"iPhone 11 Pro","iPhone12,5":"iPhone 11 Pro Max","iPhone12,8":"iPhone SE (2代)",
  "iPhone13,1":"iPhone 12 mini","iPhone13,2":"iPhone 12","iPhone13,3":"iPhone 12 Pro","iPhone13,4":"iPhone 12 Pro Max",
  "iPhone14,2":"iPhone 13 Pro","iPhone14,3":"iPhone 13 Pro Max","iPhone14,4":"iPhone 13 mini","iPhone14,5":"iPhone 13","iPhone14,6":"iPhone SE (3代)","iPhone14,7":"iPhone 14","iPhone14,8":"iPhone 14 Plus",
  "iPhone15,2":"iPhone 14 Pro","iPhone15,3":"iPhone 14 Pro Max","iPhone15,4":"iPhone 15","iPhone15,5":"iPhone 15 Plus",
  "iPhone16,1":"iPhone 15 Pro","iPhone16,2":"iPhone 15 Pro Max",
  "iPhone17,1":"iPhone 16 Pro","iPhone17,2":"iPhone 16 Pro Max","iPhone17,3":"iPhone 16","iPhone17,4":"iPhone 16 Plus","iPhone17,5":"iPhone 16e",
  "iPhone18,1":"iPhone 17 Pro","iPhone18,2":"iPhone 17 Pro Max","iPhone18,3":"iPhone 17","iPhone18,4":"iPhone Air","iPhone18,5":"iPhone 17e",
  "iPhone19,2":"iPhone 18 Pro","iPhone19,3":"iPhone 18 Pro Max","iPhone19,7":"iPhone 18 Pro Max","iPhone19,4":"iPhone Duo",
}
function deviceInfo(): any {
  const info: any = { name: "iPhone", id: "", os: "", screen: "", ram: "" }
  try {
    const d: any = Device as any
    info.id = String(d.hardwareModel || "")
    info.auto = MODEL_MAP[info.id] || ""
    info.name = info.auto || String(d.localizedModel || d.model || "iPhone")
    if (d.systemName || d.systemVersion) info.os = String(d.systemName || "iOS") + " " + String(d.systemVersion || "")
    const sc = d.nativeScreen || d.screen
    if (sc && sc.width && sc.height) {
      const scale = Number(sc.scale || sc.nativeScale || 1)
      const w = d.nativeScreen ? Math.round(sc.width) : Math.round(sc.width * scale)
      const h = d.nativeScreen ? Math.round(sc.height) : Math.round(sc.height * scale)
      info.screen = w + "×" + h
    }
    const mem = Number(d.physicalMemory)
    if (isFinite(mem) && mem > 0) info.ram = Math.round(mem / 1073741824) + "GB 内存"
    // hardwareModel 读不到时：手动选择优先，其次分辨率+内存推断候选（标注推断，不假装识别）
    let manual = ""
    try { manual = String(Storage.get("phone_model_v1", { shared: true }) || "") } catch (e) {}
    if (!info.auto && manual) { info.name = manual; info.manual = true }
    else if (!info.auto) {
      const gb = isFinite(mem) ? Math.round(mem / 1073741824) : 0
      if (info.screen === "1290×2796" && gb === 6) { info.name = "iPhone 14 Pro Max"; info.inferred = true }
      else if (info.screen === "1290×2796") { info.name = "iPhone 14/15 Pro Max 类"; info.inferred = true }
      else if (info.screen === "1179×2556" && gb === 6) { info.name = "iPhone 14/15 Pro 类"; info.inferred = true }
    }
  } catch (e) {}
  return info
}
function PhoneOutline(props: { pct: number; color: string; tall: boolean }) {
  const w = props.tall ? 52 : 42, h = props.tall ? 104 : 84
  const body = { style: { gradient: [{ color: "rgba(255,255,255,0.22)", location: 0 }, { color: "rgba(255,255,255,0.05)", location: 1 }], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }, shape: { type: "rect", cornerRadius: 12, style: "continuous" } }
  const island = { style: "rgba(0,0,0,0.75)", shape: { type: "rect", cornerRadius: 4, style: "continuous" } }
  return (
    <VStack alignment={"center"} spacing={props.tall ? 22 : 16} padding={6} frame={{ width: w, height: h }} background={body}>
      <HStack spacing={0} frame={{ width: Math.round(w * 0.42), height: 7 }} background={island}><Text font={1} foregroundStyle={FAINT}> </Text></HStack>
      <Text font={props.tall ? 15 : 13} bold foregroundStyle={props.color}>{props.pct}%</Text>
    </VStack>
  )
}


function podModelName(model: any): string {
  const map: any = {
    0x2002: "AirPods 1", 0x200f: "AirPods 2", 0x2013: "AirPods 3", 0x2019: "AirPods 4",
    0x201b: "AirPods 4 ANC", 0x200e: "AirPods Pro", 0x2014: "AirPods Pro 2", 0x2420: "AirPods Pro 2 USB-C",
    0x200a: "AirPods Max", 0x201f: "AirPods Max USB-C",
  }
  return map[Number(model)] || "AirPods"
}

function WidgetView(props: { pct: number; state: string; pods: any; est: string; dev: any }) {
  const pct = props.pct
  const charging = props.state === "charging" || props.state === "full"
  const color = levelColor(pct, charging)
  const pods = props.pods
  const ds: any = (Widget as any).displaySize || {}
  const W = Number(ds.width) > 0 ? Number(ds.width) : 364
  const barW = Math.max(70, Math.round(W - 24 - 16 - 52 - 62 - 18))

  if (Widget.family === "systemSmall") {
    return (
      <VStack alignment={"leading"} spacing={4} padding={12} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
        <HStack spacing={4}>
          <Text font={12} bold foregroundStyle={WHITE}>📱 {props.dev.name}</Text>
          <Spacer />
          <Text font={11} foregroundStyle={FAINT}>{VERSION}</Text>
        </HStack>
        <Gauge value={pct / 100} min={0} max={1} gaugeStyle={"accessoryCircularCapacity"}
          label={<Text font={11} foregroundStyle={DIM}>{charging ? "⚡" : "🔋"}</Text>}
          currentValueLabel={<Text font={20} bold foregroundStyle={color}>{pct}%</Text>}
          tint={color} frame={{ width: 92, height: 92 }} />
        <Text font={13} bold foregroundStyle={color}>{stateText(props.state, pct)}</Text>
        <Text font={11} foregroundStyle={DIM}>{pods ? "🎧 " + podModelName(pods.model) + " 左" + (pods.left ?? "--") + "% 右" + (pods.right ?? "--") + "% 盒" + (pods.case ?? "--") + "%" : "🎧 点开扫描 AirPods"}</Text>
        <Spacer />
      </VStack>
    )
  }

  const tall = Widget.family !== "systemMedium"
  const dev = props.dev
  return (
    <VStack alignment={"leading"} spacing={6} padding={12} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={BG}>
      <HStack spacing={5}>
        <Text font={15} bold foregroundStyle={WHITE}>🔋 电量</Text>
        <Spacer />
        <Text font={11} foregroundStyle={FAINT}>{fmtTime(Date.now())} 更新 · {VERSION}</Text>
      </HStack>
      <HStack spacing={12} padding={10} frame={{ maxWidth: "infinity" }} background={GLASS}>
        <Gauge value={pct / 100} min={0} max={1} gaugeStyle={"accessoryCircularCapacity"}
          label={<Text font={12} foregroundStyle={DIM}>{charging ? "⚡" : "📱"}</Text>}
          currentValueLabel={<Text font={tall ? 24 : 19} bold foregroundStyle={color}>{pct}%</Text>}
          tint={color} frame={{ width: tall ? 104 : 80, height: tall ? 104 : 80 }} />
        <VStack alignment={"leading"} spacing={3}>
          <Text font={16} bold foregroundStyle={WHITE}>{dev.name}</Text>
          {dev.id ? <Text font={11} foregroundStyle={FAINT}>{dev.id}</Text> : dev.manual ? <Text font={11} foregroundStyle={FAINT}>手动选择 · 可在脚本内改</Text> : dev.inferred ? <Text font={11} foregroundStyle={FAINT}>按屏幕/内存推断 · 可在脚本内改</Text> : null}
          {dev.os ? <Text font={12} foregroundStyle={DIM}>{dev.os}</Text> : null}
          {dev.screen ? <Text font={12} foregroundStyle={DIM}>屏幕 {dev.screen}</Text> : null}
          {tall && dev.ram ? <Text font={12} foregroundStyle={DIM}>{dev.ram}</Text> : null}
          <Text font={13} bold foregroundStyle={color}>{stateText(props.state, pct)}</Text>
          <Text font={11} foregroundStyle={DIM}>{props.est}</Text>
        </VStack>
        <Spacer />
        <PhoneOutline pct={pct} color={color} tall={tall} />
      </HStack>
      {tall ? (
      <VStack alignment={"leading"} spacing={6} padding={10} frame={{ maxWidth: "infinity", alignment: "leading" }} background={GLASS}>
        <HStack spacing={5}>
          <Text font={14} bold foregroundStyle={WHITE}>🎧 {pods ? podModelName(pods.model) : "AirPods"}</Text>
          <Spacer />
          <Text font={11} foregroundStyle={FAINT}>{pods ? fmtTime(pods.t) + " 扫描 · 10%步进" : "未扫描"}</Text>
        </HStack>
        {pods ? (
          <VStack alignment={"leading"} spacing={5}>
            <PodRow label={"左耳"} pct={pods.left} charging={pods.leftChg} width={barW} />
            <PodRow label={"右耳"} pct={pods.right} charging={pods.rightChg} width={barW} />
            <PodRow label={"充电盒"} pct={pods.case} charging={pods.caseChg} width={barW} />
          </VStack>
        ) : (
          <Text font={13} bold foregroundStyle={"#FFB340"}>👉 点开脚本 → 打开耳机盒 → 点「扫描 AirPods」</Text>
        )}
      </VStack>
      ) : (
      <HStack spacing={8} padding={8} frame={{ maxWidth: "infinity" }} background={GLASS}>
        <Text font={13} bold foregroundStyle={WHITE}>🎧 {pods ? podModelName(pods.model) : "AirPods"}</Text>
        <Spacer />
        <Text font={12} foregroundStyle={DIM}>{pods ? "左 " + (pods.left ?? "--") + "% · 右 " + (pods.right ?? "--") + "% · 盒 " + (pods.case ?? "--") + "%" : "👉 点开扫描耳机"}</Text>
      </HStack>
      )}
      {tall ? <Text font={11} foregroundStyle={FAINT}>手机电量为系统 5% 步进值（iOS 限制），与状态栏可差 2% 以内；AirPods 10% 一档。小组件刷新由系统调度，点开脚本立即看。</Text> : null}
      <Spacer />
      <HStack spacing={5}>
        <Text font={11} foregroundStyle={FAINT}>深色玻璃拟态</Text>
        <Spacer />
        <Text font={11} foregroundStyle={FAINT}>{VERSION}</Text>
      </HStack>
    </VStack>
  )
}

function run() {
  let pct = -1
  let state = "unknown"
  try {
    const lvl = Number((Device as any).batteryLevel)
    if (isFinite(lvl) && lvl >= 0) pct = Math.round(lvl * 100)
    state = String((Device as any).batteryState || "unknown")
  } catch (e) {}
  if (pct < 0) pct = 0
  let pods: any = null
  let samples: any[] = []
  try { pods = Storage.get("airpods_cache_v1", { shared: true }) } catch (e) {}
  try {
    const saved: any = Storage.get("battery_samples_v1", { shared: true })
    if (Array.isArray(saved)) samples = saved
    const now = Date.now()
    if (samples.length === 0 || now - samples[samples.length - 1].t > 30 * 60000) {
      samples.push({ t: now, p: pct, s: state })
      samples = samples.slice(-48)
      Storage.set("battery_samples_v1", samples, { shared: true })
    }
  } catch (e) {}
  Widget.present(<WidgetView pct={pct} state={state} pods={pods} est={estimate(samples, pct, state === "charging")} dev={deviceInfo()} />)
}
run()
