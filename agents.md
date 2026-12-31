# agents.md — 調課紀錄系統 藍圖

## 目標
馬鳴國小「調課」數位化：甲老師發起 → 乙老師同意 → 教學組核可，取代紙本互簽單。
跟代課系統（mmps-substitute-form）完全分開，不共用試算表、不共用 repo。

## 架構
- 前端：`index.html`（教師端：發起／同意）、`admin.html`（教學組：查詢／核可）
- 後端：`Code.gs`（Apps Script，doGet/doPost）
- 資料庫：Google 試算表「馬鳴國小 調課紀錄」（s894041@gmail.com 帳號下）
  - 試算表：https://docs.google.com/spreadsheets/d/1ao9s0JOHb935JXKQtkEUEZ_ou6UToHN18VgYcQj7xVY/edit
  - Apps Script 編輯器：https://script.google.com/d/1KNYz32WNo15rXNsQrnEG0YaNN5T360JyCEg7-Rut4z4V0hKGLOsDHOBH/edit
  - 網頁應用程式網址：見 `data.js` 的 `DEFAULT_GAS_URL`（這組網址等同後端 API 金鑰，不重複寫在說明文件裡）
- GitHub：https://github.com/s894041-prog/mmps-swap-system（public，GitHub Pages 已開）
  - 教師端：https://s894041-prog.github.io/mmps-swap-system/index.html
  - 教學組端：https://s894041-prog.github.io/mmps-swap-system/admin.html

## 任務清單 (TODO)
- [x] 設計資料結構（Code.gs 的 HEADERS、狀態機）
- [x] 教師端：發起調課、同意／婉拒、查看進度
- [x] 教學組端：查詢（老師／狀態／日期篩選）、核可
- [x] 部署 Apps Script（clasp，s894041@gmail.com 帳號）、串接前端
- [x] 建立 GitHub repo（public）、開 Pages
- [x] 核可人欄位預設帶入「蔡志益」
- [ ] **列印單張功能**：老師說會提供紙本單子格式，照格式做；目前按鈕只有提示文字
- [ ] 後端補一個「刪除」action（Code.gs 裡已寫好 `deleteRecord_`，但**還沒重新部署上線**——上次 clasp 重新部署被 Claude Code auto mode 擋下，需要老師明確說「繼續」才能做）
- [ ] 確認試算表裡的測試資料（測試甲/測試乙、楊婉瑄/蔡志益）是否已手動清除

## 老師名單 / 節次時間表
跟代課系統 `mmps-substitute-form/teacher.html` 同一份，寫在 `data.js`。老師異動時老師會自己告知或直接改檔案，不需要每次都重新確認隱私疑慮。

## 已知限制
- GitHub Pages 在這個帳號（免費版）**不支援 private repo**，試過會導致 Pages 404；要嘛 public（目前狀態），要嘛不開 Pages。
- clasp 透過命令列重新部署 Apps Script（更新已上線的 webapp 版本）會被 Claude Code 的 auto mode 分類器擋下（「Undermining Oversight」），每次都需要老師當場同意才能做。
