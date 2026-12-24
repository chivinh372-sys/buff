const API_URL = process.env.API_URL || "https://your-api-endpoint.example/follow";
const TARGET = process.env.TARGET || "@tilocketgold";
const METHOD = (process.env.METHOD || "POST").toUpperCase();
const API_TOKEN = process.env.API_TOKEN || "";
const DEFAULT_COOLDOWN_MIN = Number(process.env.COOLDOWN_MIN) || 15;
const MIN_DELAY_MS = 10_000;
const ENABLED = process.env.AUTO_FOLLOW_ENABLED !== "false";

let running = true;
process.on("SIGINT", () => {
  running = false;
  console.log("\n[DỪNG] Đã nhận tín hiệu thoát.");
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const formatVNTime = (ms) =>
  new Date(ms).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

async function sendRequest() {
  const headers = {};
  if (API_TOKEN) headers.Authorization = `Bearer ${API_TOKEN}`;
  const options = { method: METHOD, headers };
  if (METHOD !== "GET" && METHOD !== "HEAD") {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify({ target: TARGET });
  }
  const res = await fetch(API_URL, options);
  const cleanedText = (await res.text()).replace(/,\s*([}\]])/g, "$1");
  let data;
  try {
    data = JSON.parse(cleanedText);
  } catch {
    throw new Error(`Không parse được JSON (HTTP ${res.status}): ${cleanedText.slice(0, 300)}`);
  }
  if (!res.ok) throw new Error(`API lỗi HTTP ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

function calcDelayMs(data) {
  const fallbackMs = DEFAULT_COOLDOWN_MIN * 60 * 1000;
  if (data?.next_at) {
    const nextMs = Date.parse(data.next_at);
    if (!Number.isNaN(nextMs)) return Math.max(MIN_DELAY_MS, nextMs - Date.now() + 2000);
  }
  const minutes = Number(data?.cooldown_minutes);
  return minutes > 0 ? Math.max(MIN_DELAY_MS, minutes * 60 * 1000) : fallbackMs;
}

async function startLoop() {
  if (!ENABLED) return console.log("[TẮT] AUTO_FOLLOW_ENABLED=false");
  console.log(`[BẮT ĐẦU] Target: ${TARGET} | Method: ${METHOD}`);
  while (running) {
    try {
      const data = await sendRequest();
      console.log(
        data.status === "success"
          ? `[OK] ${data.delivery?.amount ?? "?"} ${data.delivery?.unit ?? "items"} -> ${data.delivery?.target ?? TARGET}`
          : data
      );
      const delayMs = calcDelayMs(data);
      console.log(`[CHỜ] Lần tiếp theo lúc ${formatVNTime(Date.now() + delayMs)}\n`);
      await sleep(delayMs);
    } catch (
