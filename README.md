# Let’s Countdown — 倒數計時器

全螢幕倒數計時器：選好時間和音效，按下開始就進入全螢幕倒數。

**線上版：** https://letswritetw.github.io/lets-countdown-timer/

![Let's Countdown](og.jpg)

## 畫面

| 設定頁 | 倒數中 | 時間到 |
| :---: | :---: | :---: |
| ![設定頁：選擇時間與音效](screenshots/setup.jpg) | ![倒數中：月亮往右下沉，太陽從左下升起](screenshots/countdown.jpg) | ![時間到：太陽升到正上方](screenshots/done.jpg) |

| 手機・設定頁 | 手機・倒數中 | 手機・時間到 |
| :---: | :---: | :---: |
| <img src="screenshots/mobile-setup.jpg" width="240" alt="手機設定頁"> | <img src="screenshots/mobile-countdown.jpg" width="240" alt="手機倒數中"> | <img src="screenshots/mobile-done.jpg" width="240" alt="手機時間到"> |

## 功能

- **快速選擇時長**：5、10、15、20 分鐘，鍵盤按 `1`–`9` 也能選。
- **自訂時間**：時／分／秒輸入（支援方向鍵、滾輪、快速加減），確定後**存在本機（localStorage）變成新選項**，下次打開還在；可刪除，也能一鍵復原。
- **時間到的音效**：頌缽、晨鐘、晶瑩、木琴、電子、靜音。全部以 Web Audio API 即時合成，沒有任何音檔，點一下就能試聽；可調音量。
- **最後 10 秒滴答提示**（可關閉）。
- **月落日出的背景**：打開網頁時，月亮淡去、太陽從海面升起。
- **按下開始即進入全螢幕**，計時畫面是一片從夜晚走向清晨的海面（WebGL）：月亮與太陽沿著同一道半圓弧移動：月亮從正上方往右下沉落淡去，太陽從左下的海平面一點一點升到正上方，時間到時正好抵達。
- **計時文字**：倒數時，數字上方以書法字（Yuji Syuku）顯示一段文字，預設是「止語養氣」。可在設定頁「細節」修改（最多 12 個字，留空就不顯示），**存在本機（localStorage）**，下次打開還在；一鍵恢復預設。時間到時淡去。
- **結束文字**：時間到時，畫面以書法字顯示一段大字，預設是「上課了」。一樣在「細節」修改（最多 12 個字，留空就用預設），**存在本機（localStorage）**；一鍵恢復預設。
- 暫停／繼續、加 1 分鐘、直接跳到最後 10 秒、重來；時間到就停在結束文字，不會變成負的時間。
- 一段時間沒動作，控制列會自動隱藏，只留下數字。
- 螢幕保持喚醒（Wake Lock）、分頁標題同步顯示剩餘時間。

## 準確度

- 以實際時鐘（結束時間戳）計算，不會因為 `setInterval` 累積誤差。
- 鈴聲在開始計時的當下就**預先排程在音訊時鐘上**，即使分頁在背景、瀏覽器節流 JavaScript 計時器，也會準時響。

## 鍵盤快捷鍵

| 鍵 | 動作 |
| --- | --- |
| `1`–`9` | 選擇時長（設定頁） |
| `Enter` | 開始計時 |
| `Space` / `K` | 暫停／繼續 |
| `↑` / `+` | 加 1 分鐘 |
| `→` | 直接跳到最後 10 秒 |
| `R` | 重來 |
| `F` | 切換全螢幕 |
| `Esc` | 回到設定 |
| 任意鍵 | 時間到時停止鈴聲 |

## iPhone 小提示

iPhone 的 Safari 不允許網頁進入全螢幕。用 Safari 的「分享 → 加入主畫面」，從主畫面開啟就會以全螢幕執行（PWA）。另外記得關掉靜音模式，或調高音量。

## 技術

純靜態網站，零相依、零建置：HTML + CSS + 原生 ES Modules。

```
index.html
css/style.css
js/main.js      介面、狀態、計時引擎
js/audio.js     Web Audio 合成音效與鬧鈴排程
js/digits.js    數字滾動元件
js/dawn.js      背景：月落日出
sw.js           離線快取（network-first）
bump-version.sh 更新版本號
screenshots/     README 截圖
```

本機預覽：

```bash
python3 -m http.server 8000
```

然後打開 http://localhost:8000 。

### 版本號

所有 CSS、JS、圖示、manifest 與分享縮圖（og.jpg）的網址都帶有 `?v=版本號`，Service Worker 的快取名稱（`lct-v版本號`）也跟著同一個號碼。每次修改後執行：

```bash
./bump-version.sh
```

版本號會加 1，瀏覽器和已安裝的 App 就會抓新檔案，而不是用舊的快取。

## 隱私

不使用任何追蹤或分析。自訂時間、計時文字、結束文字與偏好設定只存在你自己的瀏覽器（localStorage）。
