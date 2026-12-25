# Parcel Penguin Panic

把冰面輸送帶上的包裹，投進顏色與圖案都相符的企鵝郵筒。純 HTML5 Canvas＋原生 JS，無框架、無建置步驟、無外部素材。

## 本機試玩

直接用瀏覽器開 `index.html`，或在專案資料夾執行：

```
python -m http.server 8000
```

開 `http://localhost:8000/`。操作：拖曳包裹到目標；或點一下包裹、再點目標。`Esc`／`P` 暫停。

## 切換平台（只改 `config.js`）

```js
window.PPP_CONFIG = {
  platform: 'none',   // 'none' | 'crazygames' | 'gamedistribution'
  gdGameId: ''        // ← GameDistribution 的 gameId 填這裡
};
```

| 模式 | rewarded | preroll／midroll | 外部連線 |
|---|---|---|---|
| `none` | 直接給獎勵（本機測試） | 略過 | 無 |
| `crazygames` | 所有入口隱藏（Basic Launch） | 略過 | 無 |
| `gamedistribution` | SDK 廣告，收到 `SDK_REWARDED_WATCH_COMPLETE` 才給獎 | 第一次按 Play 播 preroll；結算後、回主選單播 midroll | 只載入 GD SDK |

`platform` 是 `none` 時，可用網址暫時切換來測試：`?platform=crazygames`、`?platform=gamedistribution&gameId=你的ID`。設定成正式平台後，網址參數無效。

**上架前一定要把 `platform` 改掉**，`none` 會免費送獎勵。用打包腳本就不會忘：

```
python tools/pack.py crazygames
python tools/pack.py gamedistribution 你的32碼gameId
```

產出 `dist/<平台>.zip`，`index.html` 在根目錄，可直接上傳。CrazyGames Full Launch 要接 SDK 時，改 `js/platform.js` 的 `showRewarded`、`showMidroll`、`gameplayStart/Stop`、`loadingFinished`、`hasRewarded`。

## 規則

- 「投遞 N 件」關：達標立即過關；撐滿 90 秒沒失去所有心也過關，但只有 1 星。
- 「連擊」「限時」「零失誤」關：時間到仍未達標算失敗。零失誤關只有 1 顆心。
- 星級：0 失誤 3 星、1 失誤 2 星、其餘 1 星；用過復活最高 2 星。
- 第 N 關首次拿 3 星得到第 N 枚郵票＋1 寶石；集滿一個世界 10 枚再送 10 寶石。
- 特殊包裹：Express 第 3 關登場，Fragile 11、Frozen 21、Golden 31、臭魚 41、Mystery 51。
- 每日挑戰通過第 5 關後開放，同一天所有人的包裹順序相同。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 進入點 |
| `config.js` | 平台與 gameId |
| `js/platform.js` | 平台抽象層與廣告 |
| `js/levels.js` | 世界、特殊包裹、60 關與每日挑戰的產生 |
| `js/engine.js` | 遊戲規則（不碰畫面，可單獨測試） |
| `js/save.js` | 存檔、版本、損壞復原、離線時數 |
| `js/audio.js` | WebAudio 合成音樂與音效 |
| `js/art.js` | 所有程式繪製的美術 |
| `js/main.js` | 版面、輸入、介面、主迴圈 |
| `tools/pack.py` | 產生上傳用 zip |
| `test/` | 自動測試，不需上傳 |

存檔在 `localStorage` 的 `parcel-penguin-panic`，另有 `-backup` 備份。

## 測試（Node 22 以上，不需安裝套件）

```
node test/run.js             規則、60 關機器人、存檔
node test/campaign.js 1 60   在真實 Chrome 頁面用指標事件連過 60 關
node test/browser.js         觸控／滑鼠、14 種畫面尺寸、存檔、廣告流程、效能
node test/shots.js           全部畫面截圖到 scratch/
```

`browser.js` 第二個參數可指定瀏覽器，例如 `node test/browser.js all edge`。Firefox 與 Safari 由 GitHub Actions 執行 `test/webdriver.js`。
