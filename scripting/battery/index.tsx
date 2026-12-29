import { Button, HStack, List, Navigation, NavigationStack, Picker, Script, Section, Spacer, Text, VStack, useEffect, useState } from "scripting"

// v1.2.0 右侧手机型号信息 手机电量 + AirPods BLE 广播扫描
// AirPods 广播解析（公开逆向事实）：manufacturerData 含 Apple 0x004C，proximity pairing TLV type 0x07 len 0x19
// byte6 两耳电量 nibble(0-10 -> 0-100%, 15=未知)，byte7 高nibble充电位+低nibble盒电量，byte5 bit5 左右翻转
const VERSION = "v1.2.0"

function nibbleLevel(n: number): number | null {
  return n >= 0 && n <= 10 ? n * 10 : null
}
function parseAirPods(bytes: number[]): any | null {
  for (let i = 0; i + 8 < bytes.length; i++) {
    if (bytes[i] !== 0x07 || bytes[i + 1] !== 0x19) continue
    const d = bytes.slice(i)
    if (d.length < 11 || d[2] !== 0x01) continue
    const model = d[3] | (d[4] << 8)
    const leftBroadcasts = (d[5] & 0x20) !== 0
    const cur = d[6] & 0x0f, other = (d[6] >> 4) & 0x0f
    const chg = (d[7] >> 4) & 0x0f
    const left = nibbleLevel(leftBroadcasts ? cur : other)
    const right = nibbleLevel(leftBroadcasts ? other : cur)
    const box = nibbleLevel(d[7] & 0x0f)
    if (left === null && right === null && box === null) continue
    return {
      model: model,
      left: left, right: right, case: box,
      leftChg: left !== null && (chg & (leftBroadcasts ? 0x01 : 0x02)) !== 0,
      rightChg: right !== null && (chg & (leftBroadcasts ? 0x02 : 0x01)) !== 0,
      caseChg: box !== null && (chg & 0x04) !== 0,
      t: Date.now(),
    }
  }
  return null
}
function modelName(model: number): string {
  const map: any = {
    0x2002: "AirPods 1", 0x200f: "AirPods 2", 0x2013: "AirPods 3", 0x2019: "AirPods 4",
    0x201b: "AirPods 4 ANC", 0x200e: "AirPods Pro", 0x2014: "AirPods Pro 2", 0x2420: "AirPods Pro 2 USB-C",
    0x200a: "AirPods Max", 0x201f: "AirPods Max USB-C",
  }
  return map[model] || "AirPods / Beats"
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
function UnusedOutline(props: { pct: number; color: string; tall: boolean }) {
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

function App() {
  const [pct, setPct] = useState(-1)
  const [state, setState] = useState("unknown")
  const [pods, setPods] = useState<any>(null)
  const [status, setStatus] = useState("打开耳机盒或戴上耳机，点扫描")
  const [manualModel, setManualModel] = useState("iPhone 14 Pro Max")

  function readPhone() {
    try {
      const lvl = Number((Device as any).batteryLevel)
      if (isFinite(lvl) && lvl >= 0) setPct(Math.round(lvl * 100))
      setState(String((Device as any).batteryState || "unknown"))
    } catch (e: any) {
      setStatus("读取手机电量失败：" + String(e && e.message ? e.message : e))
    }
  }
  useEffect(() => {
    readPhone()
    let hasCache = false
    try {
      const cached: any = Storage.get("airpods_cache_v1", { shared: true })
      if (cached) { setPods(cached); hasCache = true }
      const mm: any = Storage.get("phone_model_v1", { shared: true })
      if (mm) setManualModel(String(mm))
      else Storage.set("phone_model_v1", "iPhone 14 Pro Max", { shared: true })
    } catch (e) {}
    if (!hasCache) scan()
  }, [])

  async function scan() {
    setStatus("扫描中…请打开耳机盒或戴上耳机，靠近手机")
    let best: any = null
    let bestRssi = -999
    try {
      const mgr: any = (globalThis as any).BluetoothCentralManager
      if (!mgr || !mgr.startScan) {
        setStatus("此版本 Scripting 不支持蓝牙扫描，请更新 App")
        return
      }
      await mgr.startScan((_peripheral: any, adv: any, rssi: number) => {
        try {
          const md = adv && adv.manufacturerData
          if (!md) return
          const bytes: number[] = md.toIntArray ? md.toIntArray() : []
          const parsed = parseAirPods(bytes)
          if (parsed && rssi > bestRssi) { best = parsed; bestRssi = rssi }
        } catch (e) {}
      }, { allowDuplicates: true })
      await new Promise((resolve) => setTimeout(resolve, 8000))
      try { await mgr.stopScan() } catch (e) {}
    } catch (e: any) {
      setStatus("扫描失败：" + String(e && e.message ? e.message : e) + "（检查蓝牙权限：设置-Scripting-蓝牙）")
      return
    }
    if (best) {
      setPods(best)
      try { Storage.set("airpods_cache_v1", best, { shared: true }) } catch (e) {}
      setStatus("扫描成功，已缓存到小组件。电量 10% 一档，是广播精度上限")
    } else {
      setStatus("没扫到 AirPods 广播：打开耳机盒、戴上耳机、靠近手机再试；附近有别人的 AirPods 时取信号最强的")
    }
  }

  const dev = deviceInfo()
  const stateLabel = state === "full" ? "已充满" : state === "charging" ? "⚡ 充电中" : state === "unplugged" ? "使用中" : "状态未知"
  return (
    <NavigationStack>
      <List navigationTitle={"电量"} navigationBarTitleDisplayMode={"inline"}>
        <Section header={<Text>📱 {dev.name}</Text>}>
          <HStack>
            <Text font={34} bold>{pct >= 0 ? pct + "%" : "--"}</Text>
            <Spacer />
            <VStack alignment={"trailing"} spacing={2}>
              <Text bold>{stateLabel}</Text>
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{pct >= 0 && pct <= 20 && state !== "charging" ? "⚠️ 电量偏低" : "实时读取"}</Text>
            </VStack>
          </HStack>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>{[dev.id, dev.os, dev.screen ? "屏幕 " + dev.screen : "", dev.ram].filter(Boolean).join(" · ")}</Text>
          <Button title={"刷新手机电量"} action={readPhone} />
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>电量说明：iOS 给第三方的是 5% 步进值（如状态栏 28% 这里显示 30%），最多差 2%，系统限制无法更精确；小组件还有刷新滞后，点开这里是当前步进值。</Text>
          {dev.auto ? <Text font={"caption"} foregroundStyle={"secondaryLabel"}>型号自动识别：{dev.auto}</Text> : (
            <Picker title={"手机型号（手动选择）"} value={manualModel} pickerStyle={"menu"} onChanged={(v: any) => { setManualModel(String(v)); try { Storage.set("phone_model_v1", String(v), { shared: true }) } catch (e) {} }}>
              {["iPhone 14 Pro Max","iPhone 14 Pro","iPhone 15 Pro Max","iPhone 15 Pro","iPhone 16 Pro Max","iPhone 16 Pro","iPhone 17 Pro Max","iPhone 18 Pro Max","iPhone 14","iPhone 15","iPhone 16","iPhone 17"].map((n: string) => (<Text key={n} tag={n}>{n}</Text>))}
            </Picker>
          )}
          {!dev.auto ? <Text font={"caption"} foregroundStyle={"secondaryLabel"}>系统没给出硬件标识，当前显示{dev.manual ? "手动选择" : "按屏幕分辨率+内存推断"}的型号，选错了在上面改，小组件同步。</Text> : null}
        </Section>
        <Section header={<Text>🎧 AirPods</Text>}>
          {pods ? (
            <VStack alignment={"leading"} spacing={4}>
              <Text bold>{modelName(pods.model)}</Text>
              <Text>左耳 {pods.left === null ? "--" : pods.left + "%"}{pods.leftChg ? " ⚡" : ""} · 右耳 {pods.right === null ? "--" : pods.right + "%"}{pods.rightChg ? " ⚡" : ""} · 充电盒 {pods.case === null ? "--" : pods.case + "%"}{pods.caseChg ? " ⚡" : ""}</Text>
              <Text font={"caption"} foregroundStyle={"secondaryLabel"}>上次扫描 {new Date(pods.t).toLocaleTimeString()} · 10% 一档</Text>
            </VStack>
          ) : (
            <Text foregroundStyle={"secondaryLabel"}>暂无 AirPods 数据，先扫描一次</Text>
          )}
          <Button title={"扫描 AirPods（8 秒）"} action={scan} />
        </Section>
        <Section footer={<Text font={"footnote"} foregroundStyle={"secondaryLabel"}>{status}。说明：iOS 不开放 AirPods 精确电量给第三方，广播解析只有 10% 步进且需耳机在附近广播；小组件显示上次扫描缓存并标注时间。手机电量为实时值，小组件刷新由系统调度约 15-60 分钟。{VERSION}</Text>}>
          <Text font={"caption"} foregroundStyle={"secondaryLabel"}>深色玻璃拟态 · 与天气组件统一风格</Text>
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
