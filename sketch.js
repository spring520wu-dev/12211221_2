// ==================== 全域常數與系統設定 ==================== // 區塊標題：宣告存檔鍵名與離線計算上限
const STORAGE_KEY = "eucalyptus_koala_gif_v3"; // 本機儲存鍵名，保存養成數值與離開時間
const MAX_OFFLINE_SEC = 8 * 60 * 60; // 離線進度最多計算 8 小時（28800 秒）

// ==================== 核心數值與角色狀態變數 ==================== // 區塊標題：宣告數值、活動計時與狀態變數
let hunger = 78; // 飽食度（0~100）
let energy = 64; // 體力（0~100）
let mood = 92; // 心情（0~100）
let toiletNeed = 15; // 廁所需求（0~100）
let expPoints = 0; // 讀書累積經驗值
let foodSnack = 2; // 飼料數量（完成讀書可獲得）

let state = "idle"; // 目前狀態：idle(待機/搖擺)、study(讀書)、eating(吃飽)、toilet(廁所)、play(出去玩)、sleep(睡覺)、angry(生氣)
let isSleeping = false; // 是否處於睡覺狀態（睡覺需手動按「起床」才結束）
let activityRemainingSec = 0; // 固定時長活動的剩餘秒數
let activityTotalSec = 0; // 固定時長活動的總秒數
let pendingHungerAfterStudy = false; // 標記讀書後是否進入飢餓提示
let statusBubbleText = "讀完書肚子餓了，快去餵食吧！"; // 中央氣泡提示文字

let lastFrameTimeMs = 0; // 記錄上一幀的毫秒時間戳記
let saveAccumulatorSec = 0; // 累計秒數以定期存檔

// ==================== 你的 1/ 資料夾 GIF 素材變數 ==================== // 區塊標題：設定你的 GIF 檔名與 DOM 顯示元素
const GIF_FILES = { // 對應 VS Code 專案中 1/ 資料夾內的 GIF 檔名
  idle: "1/搖擺.gif", // 待機搖擺動畫
  angry: "1/生氣.gif", // 生氣動畫
  study: "1/讀書.gif", // 讀書動畫
  eating: "1/吃飽.gif", // 吃飽動畫
  toilet: "1/廁所.gif", // 廁所動畫
  play: "1/開心.gif", // 尚未新增出去玩 GIF 前，先使用「1/開心.gif」呈現出去玩開心狀態
  hungry: "1/生氣.gif", // 尚未新增飢餓 GIF 前的備援路徑
  sleep: "1/睡覺.gif" // 睡覺動畫
}; // 結束 GIF_FILES 對照表

let koalaImgEl = null; // 用於顯示 GIF 動態影格的 HTML <img> 元素
let activeGifPath = ""; // 記錄目前正在顯示的 GIF 路徑，避免重複載入閃爍

// ==================== 手機版面比例與按鈕座標變數 ==================== // 區塊標題：宣告手機版面縮放與按鈕區域
const BASE_W = 390; // 手機畫面基準寬度（px）
const BASE_H = 844; // 手機畫面基準高度（px）
let scaleRatio = 1; // 依視窗大小計算的等比縮放倍率
let offsetX = 0; // 手機畫面水平置中偏移量
let offsetY = 0; // 手機畫面垂直置中偏移量

let actionButtons = []; // 底部 5 顆功能按鈕陣列
let cancelBtnRect = null; // 「✕ 取消活動」按鈕區域
let stageBox = { x: 75, y: 312, w: 240, h: 240 }; // 中央 240x240 GIF 展示舞台區域

// ==================== p5.js 初始化與視窗縮放 ==================== // 區塊標題：setup 與 windowResized
function setup() { // 初始化畫布、你的 GIF 顯示元件、存檔與版面
  createCanvas(windowWidth, windowHeight); // 建立滿版畫布以適應手機與瀏覽器視窗
  pixelDensity(min(window.devicePixelRatio || 2, 3)); // 啟用高 DPI 提升文字與邊框清晰度
  textFont("PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif"); // 設定清晰中文字體

  initYourKoalaGif(); // 建立並設定顯示你 1/*.gif 的 <img> 元素
  loadProgressAndApplyOffline(); // 讀取本機存檔並計算最多 8 小時離線進度
  buildLayoutMetrics(); // 計算手機版面縮放與按鈕座標
  syncYourKoalaGif(); // 依目前狀態套用對應的 GIF 圖片
  lastFrameTimeMs = millis(); // 記錄起始毫秒時間
} // 結束 setup 函式

function windowResized() { // 當手機旋轉或視窗大小改變時重新排版
  resizeCanvas(windowWidth, windowHeight); // 調整畫布尺寸
  buildLayoutMetrics(); // 重新計算按鈕與版面座標
  positionYourKoalaGif(); // 重新對齊 GIF 圖片的位置與大小
} // 結束 windowResized 函式

// ==================== 版面與按鈕幾何計算 ==================== // 區塊標題：計算手機框與按鈕位置
function buildLayoutMetrics() { // 計算等比縮放後的手機畫面與各按鈕座標
  const margin = width < 450 ? 0 : 14; // 手機窄螢幕貼齊邊緣，桌機預覽留微邊距
  const availW = max(280, width - margin * 2); // 可用寬度
  const availH = max(520, height - margin * 2); // 可用高度
  scaleRatio = min(availW / BASE_W, availH / BASE_H); // 計算等比縮放倍率
  offsetX = (width - BASE_W * scaleRatio) / 2; // 水平置中偏移
  offsetY = (height - BASE_H * scaleRatio) / 2; // 垂直置中偏移

  stageBox = { x: 75, y: 312, w: 240, h: 240 }; // 設定中央 240x240 角色舞台座標

  const labels = ["餵食", "廁所", "讀書", "出去玩", isSleeping ? "起床" : "睡覺"]; // 底部 5 顆按鈕名稱
  const bgColors = ["#F4EAE4", "#E6EFF5", "#E4ECE0", "#F4EFE0", "#ECE6F4"]; // 柔和按鈕背景色
  const startX = 18; // 第一顆按鈕左側起點
  const gap = 8; // 按鈕間距
  const btnW = (BASE_W - startX * 2 - gap * 4) / 5; // 平均計算每顆按鈕寬度
  const btnH = 74; // 按鈕高度
  const btnY = BASE_H - 96; // 按鈕垂直位置

  actionButtons = []; // 清空按鈕陣列
  for (let i = 0; i < labels.length; i++) { // 依序建立 5 顆按鈕資料
    actionButtons.push({ // 加入按鈕物件
      index: i, // 按鈕編號 0~4
      label: labels[i], // 按鈕文字
      bg: bgColors[i], // 按鈕底色
      x: startX + i * (btnW + gap), // 左上角 X
      y: btnY, // 左上角 Y
      w: btnW, // 寬度
      h: btnH // 高度
    }); // 結束按鈕物件
  } // 結束迴圈

  cancelBtnRect = { x: 266, y: 620, w: 88, h: 30 }; // 「✕ 取消活動」按鈕點擊區域
} // 結束 buildLayoutMetrics 函式

// ==================== 你的 GIF 圖片載入與狀態切換 ==================== // 區塊標題：管理 1/*.gif 動態播放與備援
function initYourKoalaGif() { // 建立顯示你 GIF 的 DOM 元素並設定防破圖備援
  koalaImgEl = createImg(GIF_FILES.idle, "無尾熊狀態動畫"); // 初始載入 1/搖擺.gif
  koalaImgEl.style("object-fit", "contain"); // 完整等比顯示你的 GIF，不裁切變形
  koalaImgEl.style("pointer-events", "none"); // 讓點擊穿透圖片交由 p5 畫布判定
  koalaImgEl.style("border-radius", "20px"); // 圓角柔和呈現
  koalaImgEl.elt.onerror = () => { // 若某個尚未建立的 GIF 找不到檔案，自動改用 1/搖擺.gif
    if (koalaImgEl && activeGifPath !== GIF_FILES.idle) { // 避免重複觸發
      activeGifPath = GIF_FILES.idle; // 改用待機搖擺 GIF
      koalaImgEl.elt.src = GIF_FILES.idle; // 套用備援路徑
    } // 結束判斷
  }; // 結束 onerror 事件
  positionYourKoalaGif(); // 立即對齊舞台位置
} // 結束 initYourKoalaGif 函式

function positionYourKoalaGif() { // 同步 GIF 圖片在螢幕上的位置與大小
  if (!koalaImgEl) return; // 若尚未建立則返回
  const pad = 12; // 舞台內縮邊距（px）
  koalaImgEl.position( // 設定螢幕座標
    offsetX + (stageBox.x + pad) * scaleRatio, // 螢幕 X
    offsetY + (stageBox.y + pad) * scaleRatio // 螢幕 Y
  ); // 結束 position 設定
  koalaImgEl.size( // 設定螢幕尺寸
    (stageBox.w - pad * 2) * scaleRatio, // 螢幕寬度
    (stageBox.h - pad * 2) * scaleRatio // 螢幕高度
  ); // 結束 size 設定
} // 結束 positionYourKoalaGif 函式

function syncYourKoalaGif() { // 依目前養成狀態切換你的 1/*.gif
  if (!koalaImgEl) return; // 若無元素則返回
  let key = "idle"; // 預設使用 1/搖擺.gif
  if (isSleeping || state === "sleep") { // 睡覺狀態
    key = "sleep"; // 1/睡覺.gif
  } else if (state === "angry" || hunger <= 0 || energy <= 0 || mood <= 0 || toiletNeed >= 100) { // 生氣或數值歸零/滿溢
    key = "angry"; // 1/生氣.gif
  } else if (state === "study") { // 讀書狀態
    key = "study"; // 1/讀書.gif
  } else if (state === "eating") { // 吃飽/餵食狀態
    key = "eating"; // 1/吃飽.gif
  } else if (state === "toilet") { // 廁所狀態
    key = "toilet"; // 1/廁所.gif
  } else if (state === "play") { // 出去玩/冒險狀態
    key = "play"; // 1/開心.gif
  } else if (mood >= 85 && hunger >= 50 && energy >= 50) { // 狀態良好且心情高
    key = "play"; // 1/開心.gif
  } else { // 一般待機狀態
    key = "idle"; // 1/搖擺.gif
  } // 結束狀態對應

  const targetPath = GIF_FILES[key] || GIF_FILES.idle; // 取得目標 GIF 路徑
  if (targetPath !== activeGifPath) { // 僅在路徑改變時更新 src
    activeGifPath = targetPath; // 記錄新路徑
    koalaImgEl.elt.src = targetPath; // 切換為對應的 GIF 動畫
  } // 結束更新判斷
  positionYourKoalaGif(); // 確保位置同步
} // 結束 syncYourKoalaGif 函式

// ==================== 企劃數值、離線進度與互動規則 ==================== // 區塊標題：核心養成邏輯
function loadProgressAndApplyOffline() { // 讀取存檔並計算最多 8 小時離線變化
  try { // 包裝 localStorage 讀取
    const raw = localStorage.getItem(STORAGE_KEY); // 讀取存檔字串
    if (!raw) return; // 無存檔則使用初始值
    const d = JSON.parse(raw); // 解析 JSON
    hunger = constrain(Number(d.hunger ?? 78), 0, 100); // 還原飽食度
    energy = constrain(Number(d.energy ?? 64), 0, 100); // 還原體力
    mood = constrain(Number(d.mood ?? 92), 0, 100); // 還原心情
    toiletNeed = constrain(Number(d.toiletNeed ?? 15), 0, 100); // 還原廁所需求
    expPoints = max(0, Number(d.expPoints ?? 0)); // 還原經驗值
    foodSnack = max(0, Number(d.foodSnack ?? 2)); // 還原飼料數
    isSleeping = Boolean(d.isSleeping); // 還原睡覺旗標
    state = d.state || "idle"; // 還原狀態
    activityRemainingSec = max(0, Number(d.activityRemainingSec ?? 0)); // 還原活動剩餘秒數
    activityTotalSec = max(0, Number(d.activityTotalSec ?? 0)); // 還原活動總秒數
    pendingHungerAfterStudy = Boolean(d.pendingHungerAfterStudy); // 還原讀書後飢餓標記

    if (d.savedAtMs) { // 若有離開時間戳記
      const elapsedSec = max(0, (Date.now() - Number(d.savedAtMs)) / 1000); // 計算離線秒數
      const cappedSec = min(elapsedSec, MAX_OFFLINE_SEC); // 最多計算 8 小時
      simulateSeconds(cappedSec); // 套用離線期間變化
      if (elapsedSec > 10) { // 離開超過 10 秒顯示結算提示
        const mins = Math.floor(cappedSec / 60); // 換算分鐘數
        statusBubbleText = `離線結算 ${mins} 分鐘，無尾熊等你好久啦！`; // 更新氣泡文字
      } // 結束提示判斷
    } // 結束離線計算
  } catch (err) { // 忽略儲存錯誤
    console.warn("讀取存檔略過：", err); // 輸出提示
  } // 結束 try-catch
} // 結束 loadProgressAndApplyOffline 函式

function saveProgress() { // 儲存目前狀態與時間戳記至 localStorage
  try { // 包裝寫入
    const payload = { // 要儲存的欄位
      hunger, // 飽食度
      energy, // 體力
      mood, // 心情
      toiletNeed, // 廁所需求
      expPoints, // 經驗值
      foodSnack, // 飼料數
      isSleeping, // 是否睡覺
      state, // 目前狀態
      activityRemainingSec, // 剩餘秒數
      activityTotalSec, // 總秒數
      pendingHungerAfterStudy, // 讀書後飢餓標記
      savedAtMs: Date.now() // 離開/存檔當下時間戳記
    }; // 結束 payload
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); // 寫入本機儲存
  } catch (err) { // 忽略例外
    console.warn("儲存進度略過：", err); // 輸出提示
  } // 結束 try-catch
} // 結束 saveProgress 函式

function simulateSeconds(dtSec) { // 即時更新數值變化與固定時長活動
  if (dtSec <= 0) return; // 時間差非正數不處理

  // 1. 固定時長活動倒數（讀書、餵食、廁所、出去玩；睡覺不受自動倒數限制）
  if (!isSleeping && activityRemainingSec > 0 && (state === "study" || state === "eating" || state === "toilet" || state === "play")) { // 進行限時活動中
    const step = min(dtSec, activityRemainingSec); // 本次推進秒數
    activityRemainingSec -= step; // 扣除剩餘秒數

    if (state === "study") { // 讀書累積經驗並消耗飽食度
      expPoints += step * 0.5; // 每秒 +0.5 經驗
      hunger = max(0, hunger - step * 0.25); // 飽食度隨讀書下降
    } else if (state === "play") { // 出去玩提升心情、微耗體力
      mood = min(100, mood + step * 0.55); // 心情上升
      energy = max(0, energy - step * 0.2); // 體力微降
    } // 結束活動期間數值變化

    if (activityRemainingSec <= 0.001) { // 固定時長活動倒數結束
      activityRemainingSec = 0; // 歸零
      completeCurrentActivity(); // 結算並自動回到待機
    } // 結束完成判斷
  } // 結束限時活動處理

  // 2. 日常即時數值變化（睡覺回體力；清醒時數值自然變化）
  if (isSleeping) { // 睡覺中
    energy = min(100, energy + dtSec * 0.75); // 體力恢復
    hunger = max(0, hunger - dtSec * 0.06); // 飽食度緩降
    mood = min(100, mood + dtSec * 0.08); // 心情微升
  } else if (state !== "study" && state !== "play") { // 清醒且非讀書/出去玩時
    hunger = max(0, hunger - dtSec * 0.12); // 飽食度下降
    energy = max(0, energy - dtSec * 0.09); // 體力下降
    mood = max(0, mood - dtSec * 0.08); // 心情下降
    toiletNeed = min(100, toiletNeed + dtSec * 0.14); // 廁所需求上升
  } else { // 讀書或出去玩期間也會累積廁所需求
    toiletNeed = min(100, toiletNeed + dtSec * 0.12); // 廁所需求上升
  } // 結束數值變化

  // 3. 疏於照顧或數值歸零顯示生氣（仍可繼續操作）
  if (!isSleeping) { // 清醒狀態判斷生氣
    const neglected = (hunger <= 0 || energy <= 0 || mood <= 0 || toiletNeed >= 100); // 數值歸零或廁所滿溢
    if (neglected && state !== "eating" && state !== "toilet" && state !== "study" && state !== "play") { // 未在動作中
      state = "angry"; // 切換為生氣狀態
      statusBubbleText = "哼！數值太低或太久沒理我，我生氣囉！"; // 生氣提示
    } else if (!neglected && state === "angry") { // 照顧後脫離危險區
      state = "idle"; // 回到待機
      statusBubbleText = "謝謝你照顧我，我們繼續一起加油吧！"; // 和好提示
    } // 結束生氣判定
  } // 結束清醒判斷

  syncYourKoalaGif(); // 同步更新 GIF 畫面
} // 結束 simulateSeconds 函式

function completeCurrentActivity() { // 固定時長活動結束結算並自動回到待機
  const finished = state; // 記錄完成的活動
  state = "idle"; // 活動結束自動回到待機
  activityTotalSec = 0; // 重設活動總秒數

  if (finished === "study") { // 完成「讀書」
    foodSnack += 1; // 獲得 1 份飼料
    pendingHungerAfterStudy = true; // 進入讀書後飢餓提示
    hunger = max(0, hunger - 12); // 讀書後肚子餓，飽食度再降 12
    toiletNeed = min(100, toiletNeed + 15); // 增加廁所需求
    statusBubbleText = "讀完書肚子餓了，快去餵食吧！"; // 引導餵食
  } else if (finished === "eating") { // 完成「餵食」
    hunger = min(100, hunger + 35); // 提升飽食度 35
    mood = min(100, mood + 10); // 提升心情 10
    toiletNeed = min(100, toiletNeed + 25); // 吃飽後增加廁所需求
    pendingHungerAfterStudy = false; // 解除飢餓標記
    statusBubbleText = "吃得好飽！等等是不是該去上廁所了呢？"; // 引導廁所
  } else if (finished === "toilet") { // 完成「廁所」
    toiletNeed = 0; // 清空廁所需求
    mood = min(100, mood + 12); // 提升心情 12
    statusBubbleText = "上完廁所好舒暢！現在精神滿滿～"; // 完成廁所提示
  } else if (finished === "play") { // 完成「出去玩」
    mood = min(100, mood + 25); // 出去玩冒險心情大增 25
    energy = max(0, energy - 15); // 體力消耗 15
    hunger = max(0, hunger - 10); // 飽食度消耗 10
    statusBubbleText = "出去冒險超開心！發現了尤加利葉小寶藏！"; // 冒險與開心劇情
  } // 結束各活動結算

  syncYourKoalaGif(); // 同步更新 GIF
  saveProgress(); // 儲存結果
} // 結束 completeCurrentActivity 函式

function startTimedActivity(nextState, durationSec, msg) { // 啟動固定時長活動
  if (isSleeping) { // 睡覺中需先按起床
    statusBubbleText = "無尾熊正在睡覺，先按右下角「起床」吧！"; // 提示先起床
    return; // 中止
  } // 結束判斷
  state = nextState; // 設定狀態
  activityTotalSec = durationSec; // 設定總秒數
  activityRemainingSec = durationSec; // 設定剩餘秒數
  statusBubbleText = msg; // 更新氣泡訊息
  syncYourKoalaGif(); // 切換對應 GIF
  saveProgress(); // 儲存狀態
} // 結束 startTimedActivity 函式

function cancelCurrentActivity() { // 中途取消目前進行中的固定時長活動
  if (activityRemainingSec <= 0 || isSleeping) return; // 無進行中活動則忽略
  state = "idle"; // 回到待機
  activityRemainingSec = 0; // 清除剩餘時間
  activityTotalSec = 0; // 清除總時間
  statusBubbleText = "已取消活動，回到小屋待機囉。"; // 取消提示
  syncYourKoalaGif(); // 切換回待機 GIF
  saveProgress(); // 儲存變更
} // 結束 cancelCurrentActivity 函式

function handleActionButton(index) { // 處理底部 5 顆按鈕點擊
  if (index === 0) { // 0：餵食
    if (isSleeping) { // 睡覺中不可餵食
      statusBubbleText = "睡覺中不打擾，先按「起床」再餵食！"; // 提示
      return; // 返回
    } // 結束判斷
    if (foodSnack > 0) { // 有飼料可餵食
      foodSnack -= 1; // 消耗 1 份飼料
      startTimedActivity("eating", 12, "正在享用尤加利飼料（12秒）..."); // 啟動 12 秒吃飽動畫
    } else { // 沒有飼料時引導去讀書賺飼料
      hunger = min(100, hunger + 12); // 小點心補充 12 點
      statusBubbleText = "飼料用完啦！快去「讀書」專注就能賺飼料喔～"; // 引導讀書
      saveProgress(); // 儲存
    } // 結束飼料判斷
  } else if (index === 1) { // 1：廁所
    startTimedActivity("toilet", 10, "正在去尤加利樹下上廁所（10秒）..."); // 啟動 10 秒廁所動畫
  } else if (index === 2) { // 2：讀書
    startTimedActivity("study", 30, "專注讀書中（30秒）！完成可獲得飼料與經驗～"); // 啟動 30 秒讀書動畫
  } else if (index === 3) { // 3：出去玩
    startTimedActivity("play", 20, "出發去尤加利森林冒險囉（20秒）！"); // 啟動 20 秒出去玩動畫
  } else if (index === 4) { // 4：睡覺 / 起床
    if (!isSleeping) { // 進入睡覺（需手動按起床才醒來）
      isSleeping = true; // 開啟睡覺旗標
      state = "sleep"; // 設為 sleep
      activityRemainingSec = 0; // 不設自動喚醒倒數
      activityTotalSec = 0; // 清除總秒數
      statusBubbleText = "晚安～進入夢鄉，想醒來時再按「起床」。"; // 提示需手動按起床
    } else { // 手動按「起床」喚醒
      isSleeping = false; // 關閉睡覺旗標
      state = (hunger <= 0 || energy <= 0 || mood <= 0 || toiletNeed >= 100) ? "angry" : "idle"; // 依數值切回生氣或待機
      statusBubbleText = "早安！伸個懶腰起床，新的一天開始囉！"; // 起床問候
    } // 結束睡覺切換
    buildLayoutMetrics(); // 更新第 5 顆按鈕文字為「起床」或「睡覺」
    syncYourKoalaGif(); // 切換對應 GIF
    saveProgress(); // 儲存
  } // 結束按鈕判斷
} // 結束 handleActionButton 函式

// ==================== 主繪製迴圈與手機介面繪製 ==================== // 區塊標題：每幀更新數值並繪製手機 UI
function draw() { // p5.js 主繪製迴圈
  const nowMs = millis(); // 取得目前毫秒時間
  const dtSec = (nowMs - lastFrameTimeMs) / 1000; // 計算經過秒數
  lastFrameTimeMs = nowMs; // 更新時間戳記

  simulateSeconds(dtSec); // 推進即時數值與活動倒數
  saveAccumulatorSec += dtSec; // 累計存檔秒數
  if (saveAccumulatorSec >= 2) { // 每 2 秒自動存檔一次
    saveProgress(); // 儲存進度
    saveAccumulatorSec = 0; // 重設累計器
  } // 結束自動存檔

  background("#EAE6DC"); // 柔和暖灰背景

  push(); // 儲存座標狀態
  translate(offsetX, offsetY); // 平移至手機畫面起點
  scale(scaleRatio); // 套用等比縮放

  drawPhoneBaseAndForest(); // 繪製手機外框與森林小屋背景
  drawTopHeaderAndStats(); // 繪製標題、日夜標籤、三項進度條與廁所需求
  drawSpeechBubble(); // 繪製氣泡提示框
  drawStageFrame(); // 繪製中央 240x240 GIF 舞台外框（你的 GIF 疊加於其上）
  drawActivityCard(); // 繪製目前活動卡片、倒數時間與「✕ 取消活動」按鈕
  drawBottomNav(); // 繪製底部 5 顆功能按鈕

  pop(); // 還原座標狀態
} // 結束 draw 函式

function drawPhoneBaseAndForest() { // 繪製手機圓角外框與延伸森林背景
  noStroke(); // 無邊框
  fill(0, 0, 0, 20); // 微弱投影
  rect(4, 8, BASE_W, BASE_H, 38); // 陰影矩形

  fill("#F8F5EE"); // 暖米白手機底色
  stroke("#E4DEC9"); // 柔和邊框色
  strokeWeight(2); // 邊框粗細
  rect(0, 0, BASE_W, BASE_H, 36); // 手機外框

  noStroke(); // 無描邊
  fill("#E4ECE0"); // 下半部淡綠森林底色
  rect(2, 340, BASE_W - 4, BASE_H - 440, 0, 0, 24, 24); // 森林底色區

  fill("#CFE0C8"); // 遠景樹冠色
  ellipse(36, 405, 110, 130); // 左遠樹
  ellipse(92, 430, 80, 95); // 左中樹
  ellipse(355, 395, 115, 135); // 右遠樹
  ellipse(298, 425, 85, 95); // 右中樹

  fill("#9E8E7E"); // 樹幹色
  rect(28, 435, 14, 150, 4); // 左樹幹
  rect(346, 430, 14, 155, 4); // 右樹幹

  fill("#C7D9BE"); // 草坡綠
  beginShape(); // 開始草坡形狀
  vertex(2, 540); // 左起點
  bezierVertex(120, 515, 260, 560, BASE_W - 2, 525); // 草坡曲線
  vertex(BASE_W - 2, 740); // 右下
  vertex(2, 740); // 左下
  endShape(CLOSE); // 封閉草坡

  // 右側小木屋裝飾
  push(); // 儲存狀態
  translate(310, 502); // 小木屋座標
  fill("#B68963"); // 牆面棕
  rect(0, 16, 44, 34, 3); // 牆身
  fill("#8C5D3C"); // 屋頂深棕
  triangle(-5, 18, 22, -4, 49, 18); // 屋頂
  fill("#F5EBD6"); // 窗戶暖光
  rect(8, 24, 10, 10, 2); // 左窗
  rect(26, 24, 10, 10, 2); // 右窗
  pop(); // 還原狀態

  if (isSleeping) { // 睡覺時疊加柔和夜色層
    noStroke(); // 無描邊
    fill(32, 38, 58, 50); // 夜色半透明遮罩
    rect(2, 2, BASE_W - 4, BASE_H - 4, 34); // 覆蓋畫面
  } // 結束夜色判斷
} // 結束 drawPhoneBaseAndForest 函式

function drawTopHeaderAndStats() { // 繪製頂部標題與核心數值卡片
  noStroke(); // 無邊框
  fill("#6D846A"); // 鼠尾草綠
  textAlign(LEFT, TOP); // 左上對齊
  textSize(11); // 字級
  textStyle(BOLD); // 粗體
  text("🍃 KOALA CLUB", 24, 24); // 小標

  fill("#2C352D"); // 深墨綠
  textSize(25); // 主標題字級
  text("尤加利小屋", 24, 42); // 主標題
  textStyle(NORMAL); // 恢復字重

  fill(isSleeping ? "#E5DFEE" : "#EFE9D4"); // 日夜膠囊背景
  rect(BASE_W - 102, 43, 78, 28, 14); // 膠囊框
  fill(isSleeping ? "#5A4B73" : "#7A6A43"); // 膠囊文字色
  textAlign(CENTER, CENTER); // 置中
  textSize(12); // 字級
  text(isSleeping ? "🌙 夜晚" : "☀️ 白天", BASE_W - 63, 57); // 日夜文字

  fill("#FCFBF7"); // 數值卡片底色
  stroke("#E6DFCE"); // 邊框色
  strokeWeight(1.5); // 邊框粗細
  rect(20, 84, BASE_W - 40, 126, 20); // 數值卡片

  const rows = [ // 三項進度條資料
    { icon: "♨️", label: "飽食度", val: hunger, color: "#C57B57", y: 105 }, // 飽食度
    { icon: "⚡", label: "體力", val: energy, color: "#D6A84F", y: 141 }, // 體力
    { icon: "💚", label: "心情", val: mood, color: "#7B9A76", y: 177 } // 心情
  ]; // 結束 rows

  for (let i = 0; i < rows.length; i++) { // 繪製三條進度條
    const r = rows[i]; // 單列資料
    noStroke(); // 無邊框
    fill("#4A463E"); // 文字色
    textAlign(LEFT, CENTER); // 左對齊
    textSize(12.5); // 字級
    text(`${r.icon} ${r.label}`, 32, r.y + 7); // 標籤文字

    const barX = 96; // 進度條起點 X
    const barW = 162; // 進度條寬度
    const barH = 9; // 進度條高度
    fill("#ECE7DA"); // 底槽色
    rect(barX, r.y + 2, barW, barH, 5); // 底槽

    fill(r.color); // 進度顏色
    rect(barX, r.y + 2, barW * (constrain(r.val, 0, 100) / 100), barH, 5); // 目前進度

    fill("#4A463E"); // 百分比文字色
    textAlign(RIGHT, CENTER); // 右對齊
    textSize(12); // 字級
    text(`${Math.round(r.val)}%`, 296, r.y + 7); // 百分比數值
  } // 結束迴圈

  stroke("#E6DFCE"); // 分隔線色
  strokeWeight(1); // 線寬
  line(308, 98, 308, 196); // 垂直分隔線

  noStroke(); // 無邊框
  fill(toiletNeed >= 75 ? "#F8E3DA" : "#F3EFE4"); // 廁所需求提示底色
  rect(318, 108, 48, 48, 12); // 圖示方塊
  textAlign(CENTER, CENTER); // 置中
  textSize(20); // 圖示大小
  text("🚽", 342, 132); // 馬桶圖示

  fill("#6D675E"); // 文字色
  textSize(10.5); // 字級
  text("廁所需求", 342, 170); // 標籤
  textStyle(BOLD); // 粗體
  text(`${Math.round(toiletNeed)}%`, 342, 186); // 百分比
  textStyle(NORMAL); // 恢復字重
} // 結束 drawTopHeaderAndStats 函式

function drawSpeechBubble() { // 繪製上方對話提示氣泡
  const bx = 46; // 氣泡 X
  const by = 228; // 氣泡 Y
  const bw = BASE_W - 92; // 氣泡寬
  const bh = 44; // 氣泡高

  fill("#FCFBF7"); // 氣泡底色
  stroke("#E4DEC9"); // 邊框色
  strokeWeight(1.5); // 邊框粗細
  rect(bx, by, bw, bh, 22); // 圓角氣泡

  noStroke(); // 無邊框
  fill("#FCFBF7"); // 氣泡尖角填色
  triangle(BASE_W / 2 - 8, by + bh - 1, BASE_W / 2 + 8, by + bh - 1, BASE_W / 2, by + bh + 9); // 小尖角

  let msg = statusBubbleText; // 預設氣泡文字
  if (pendingHungerAfterStudy && state === "idle" && !isSleeping) { // 剛讀完書還沒餵食
    msg = "✨ 讀完書肚子餓了，快去餵食吧！"; // 提示訊息
  } // 結束判斷

  fill("#3F3B34"); // 文字色
  textAlign(CENTER, CENTER); // 置中
  textSize(12.5); // 字級
  text(msg, bx + bw / 2, by + bh / 2); // 繪製文字
} // 結束 drawSpeechBubble 函式

function drawStageFrame() { // 繪製中央 240x240 GIF 舞台框
  push(); // 儲存狀態
  translate(stageBox.x, stageBox.y); // 移至舞台左上角

  fill("#E7EFE1"); // 舞台淡綠底色
  stroke("#BACDB1"); // 舞台邊框色
  strokeWeight(2); // 邊框粗細
  rect(0, 0, stageBox.w, stageBox.h, 24); // 舞台框

  noStroke(); // 無邊框
  fill("#CDE0C4"); // 舞台下方草地色
  rect(2, 178, stageBox.w - 4, stageBox.h - 180, 0, 0, 22, 22); // 草地條

  noFill(); // 不填色
  stroke("#9CB5D6"); // 外圍淡藍虛線色
  strokeWeight(1.5); // 虛線粗細
  drawingContext.setLineDash([6, 5]); // 設定虛線
  rect(-8, -8, stageBox.w + 16, stageBox.h + 16, 28); // 外圍虛線框
  drawingContext.setLineDash([]); // 還原實線

  pop(); // 還原狀態
} // 結束 drawStageFrame 函式

function drawActivityCard() { // 繪製目前活動卡片與「✕ 取消活動」按鈕
  const cx = 20; // 卡片 X
  const cy = 574; // 卡片 Y
  const cw = BASE_W - 40; // 卡片寬
  const ch = 96; // 卡片高

  noStroke(); // 無邊框
  fill(0, 0, 0, 12); // 微陰影
  rect(cx + 2, cy + 4, cw, ch, 22); // 陰影矩形

  fill("#FCFBF7"); // 卡片底色
  stroke("#E6DFCE"); // 邊框色
  strokeWeight(1.5); // 邊框粗細
  rect(cx, cy, cw, ch, 22); // 卡片外框

  noStroke(); // 無邊框
  fill("#E7EFE1"); // 左側圖示方塊底色
  rect(cx + 16, cy + 20, 54, 54, 14); // 左側方塊
  textAlign(CENTER, CENTER); // 置中
  textSize(24); // 圖示大小
  const iconDict = { idle: "🌿", eating: "🥣", toilet: "🚽", study: "📖", play: "🌲", sleep: "💤", angry: "💢" }; // 狀態圖示
  text(iconDict[state] || "🌿", cx + 43, cy + 47); // 繪製圖示

  textAlign(LEFT, TOP); // 左上對齊
  fill("#8B857B"); // 副標色
  textSize(11.5); // 字級
  text("目前活動", cx + 82, cy + 20); // 副標文字

  const nameDict = { // 狀態中文名稱
    idle: `待機中（飼料 ${foodSnack}｜經驗 ${Math.floor(expPoints)}）`, // 待機顯示飼料與經驗
    eating: "正在吃飽進食", // 吃飽
    toilet: "正在上廁所", // 廁所
    study: "正在讀書", // 讀書
    play: "正在出去玩冒險", // 出去玩
    sleep: "正在香甜睡覺", // 睡覺
    angry: "生氣鬧脾氣中" // 生氣
  }; // 結束 nameDict

  fill("#2C352D"); // 主狀態色
  textSize(16.5); // 字級
  textStyle(BOLD); // 粗體
  text(nameDict[state] || "待機中", cx + 82, cy + 40); // 主狀態文字
  textStyle(NORMAL); // 恢復字重

  if (activityRemainingSec > 0) { // 有固定時長活動倒數中
    const secCeil = Math.ceil(activityRemainingSec); // 剩餘整數秒
    const mm = String(Math.floor(secCeil / 60)).padStart(2, "0"); // 分鐘補零
    const ss = String(secCeil % 60).padStart(2, "0"); // 秒數補零

    textAlign(RIGHT, TOP); // 右上對齊
    fill("#2C352D"); // 時間文字色
    textSize(20); // 字級
    textStyle(BOLD); // 粗體
    text(`⏱ ${mm}:${ss}`, cx + cw - 16, cy + 16); // 顯示倒數時間
    textStyle(NORMAL); // 恢復字重

    fill("#F3EFE4"); // 取消按鈕底色
    stroke("#DFD8C5"); // 邊框色
    strokeWeight(1); // 線寬
    rect(cancelBtnRect.x, cancelBtnRect.y, cancelBtnRect.w, cancelBtnRect.h, 15); // 取消按鈕
    noStroke(); // 無邊框
    fill("#6E675C"); // 按鈕文字色
    textAlign(CENTER, CENTER); // 置中
    textSize(11); // 字級
    text("✕ 取消活動", cancelBtnRect.x + cancelBtnRect.w / 2, cancelBtnRect.y + cancelBtnRect.h / 2); // 取消文字
  } else { // 非固定時長倒數時
    textAlign(RIGHT, CENTER); // 右側置中
    fill("#6E856B"); // 鼠尾草綠
    textSize(12.5); // 字級
    textStyle(BOLD); // 粗體
    text(isSleeping ? "💤 按起床喚醒" : "🍃 隨時可互動", cx + cw - 16, cy + ch / 2); // 狀態提示
    textStyle(NORMAL); // 恢復字重
  } // 結束右側區塊判斷
} // 結束 drawActivityCard 函式

function drawBottomNav() { // 繪製底部 5 顆功能按鈕列
  noStroke(); // 無邊框
  fill("#FCFBF7"); // 底部導覽底色
  rect(8, BASE_H - 110, BASE_W - 16, 102, 26); // 底部圓角底板

  fill("#D8D2C5"); // 頂部小橫槓
  rect(BASE_W / 2 - 18, BASE_H - 103, 36, 4, 2); // 橫槓

  const emojiIcons = ["🥣", "🚽", "📖", "🌲", isSleeping ? "☀️" : "🌙"]; // 五顆按鈕圖示

  for (let i = 0; i < actionButtons.length; i++) { // 逐一繪製按鈕
    const btn = actionButtons[i]; // 按鈕資料
    const isActive = (i === 0 && state === "eating") || // 餵食中
                     (i === 1 && state === "toilet") || // 廁所中
                     (i === 2 && state === "study") || // 讀書中
                     (i === 3 && state === "play") || // 出去玩中
                     (i === 4 && isSleeping); // 睡覺中

    fill(btn.bg); // 按鈕背景色
    stroke(isActive ? "#6E856B" : "transparent"); // 作用中框線
    strokeWeight(isActive ? 2 : 0); // 框線粗細
    rect(btn.x, btn.y, btn.w, btn.h, 16); // 圓角按鈕

    noStroke(); // 無邊框
    fill("#3E3A34"); // 文字與圖示色
    textAlign(CENTER, CENTER); // 置中
    textSize(20); // 圖示大小
    text(emojiIcons[i], btn.x + btn.w / 2, btn.y + 26); // 圖示

    textSize(11.5); // 標籤字級
    textStyle(isActive ? BOLD : NORMAL); // 作用中加粗
    text(btn.label, btn.x + btn.w / 2, btn.y + 54); // 按鈕名稱
    textStyle(NORMAL); // 恢復字重
  } // 結束迴圈
} // 結束 drawBottomNav 函式

// ==================== 觸控與滑鼠點擊互動 ==================== // 區塊標題：處理點擊判定
function mousePressed() { // 手機觸控或滑鼠點擊時觸發
  const lx = (mouseX - offsetX) / scaleRatio; // 換算回 390 基準 X
  const ly = (mouseY - offsetY) / scaleRatio; // 換算回 844 基準 Y

  if (lx < 0 || lx > BASE_W || ly < 0 || ly > BASE_H) return; // 超出手機畫面範圍不處理

  // 1. 檢查是否點擊「✕ 取消活動」
  if (activityRemainingSec > 0 && cancelBtnRect && // 有倒數中活動時
      lx >= cancelBtnRect.x && lx <= cancelBtnRect.x + cancelBtnRect.w && // 水平範圍
      ly >= cancelBtnRect.y && ly <= cancelBtnRect.y + cancelBtnRect.h) { // 垂直範圍
    cancelCurrentActivity(); // 取消活動
    return; // 結束處理
  } // 結束取消按鈕檢查

  // 2. 檢查是否點擊底部 5 顆按鈕
  for (let i = 0; i < actionButtons.length; i++) { // 走訪按鈕
    const b = actionButtons[i]; // 單一按鈕
    if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) { // 範圍內
      handleActionButton(i); // 執行功能
      return; // 結束處理
    } // 結束範圍判斷
  } // 結束迴圈
} // 結束 mousePressed 函式