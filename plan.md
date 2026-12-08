# Fishboard · 釣魚日和 UI/UX 重新設計與開發進度計劃 (`plan.md`)

> 最後更新：2026-12-08  
> 設計方向：**Midnight Bioluminescent Telemetry（深海微光 × 流線極簡）**  
> 靈感基準：Linear（深色微光 1px 細線極簡）× Flighty（高質感遙測卡片與護照體驗）× Earth Nullschool（發光流體海流粒子）  
> 適用專案：`FishBoard`（Next.js / Vinext · TypeScript · MapLibre GL · Three.js · Firebase / Firestore）

---

## 1. 設計哲學與 Design System

結合 **「Fancy 令人眼前一亮」** 與 **「簡潔實務工具」** 的平衡點：**90% 畫面保持極度克制的深色單色系與留白，把所有光影與色彩集中花在「流線水流、潮汐曲線、像素魚標本」三個視覺主角上**。

### 色彩系統（深海微光預設 + 淺色霧面玻璃切換）
- **深色模式（核心主打 · Midnight Abyss）**
  - 背景畫布：`#05080D`（底層）→ `#0B121B`（Surface）→ `#111B27`（Elevated Glass）
  - 1px 細線微光邊框：`rgba(255, 255, 255, 0.08)`（頂部高光 `rgba(56, 189, 248, 0.22)`）
  - 主文字：`#F8FAFC` / 次要文字：`#94A3B8` / 輔助等寬標籤：`#64748B`
  - **單一視覺主色（海流微光漸層）**：`#22D3EE`（海流青）→ `#34D399`（微光翠），僅用於水流流線、潮汐曲線、Active 進度線與關鍵聚焦點
  - 主 CTA 按鈕：高對比純白膠囊／微圓角 `#FFFFFF`（深墨字 `#05080D`），參考 Linear 單點聚光手法
- **淺色模式（Daylight Glass · 保留切換）**
  - 霧白畫布 `#F6F8FB`、毛玻璃白卡片 `rgba(255,255,255,0.82)`、1px 細邊 `#E2E8F0`、深海青流線 `#0E7490`

### 視覺與互動語言
- **流體發光線條（Luminous Streamlines）**：Landing Hero 背景、香港水域實時水流粒子、24 小時平滑潮汐曲線與 3D 釣組引線，全部使用細緻發光向量線條貫穿。
- **暗面毛玻璃層次（Dark Glassmorphism）**：地圖 HUD、彈出表單與工具列採用 `backdrop-filter: blur(18px)` 配 1px 細邊框，有質感而不雜亂。
- **Flighty 式數據呈現**：大字號 `tabular-nums` 核心數值 + 精簡單色等寬標籤（如 `22.28°N · 114.16°E`、`+1.8m RISING`），一眼掃清關鍵水況。
- **像素魚高反差舞台**：像素魚在深色微光卡片上對比極佳，瞬間具備收藏標本館的高級感。

---

## 2. 各頁面與表格重新設計規格

### A. 主頁 Landing Page（`/` 視覺驚艷入口）
- **極簡透明頂部列**：左側 `Fishboard` 標誌 + 4 個靜音文字入口；右側主題切換與唯一高對比純白 `Google 登入` 按鈕。
- **流線微光 Hero（The Product is the Hero）**：
  - 緊湊有力的大字標題（「在水邊，記下每一次上水。」）+ 頂部一行即時香港潮汐微光膠囊（`LIVE · 維多利亞港 +1.8m 漲潮 · 1.4 kt`）。
  - 背景由細緻發光青翠色 **動態海流流線（Canvas / SVG Streamlines）** 輕柔劃過深色空間。
  - 下方直接以微透視毛玻璃視窗展示真實的香港水域水流地圖與漁獲表，一屏之內展示工具實力。
- **精簡 3 格核心能力帶**：實時水流與潮汐曲線、高效率漁獲資料表、AI 像素魚圖鑑與 3D 釣組。

### B. 香港水域實況儀表板（`/waters` 或登入後首頁）
- **Earth Nullschool 級深海流線地圖**：深色低干擾底圖配發光青翠色流體粒子（流速愈快亮度與色溫微調），站點為精緻微光圓點。
- **Flighty 風格懸浮遙測 HUD**：
  - 底部精簡玻璃時間條：`實時` / `+3h` / `+6h`、動態開關、個人漁獲點疊加開關。
  - 側邊／底部可收合玻璃卡片：頂部為 **發光平滑 24 小時潮汐波浪曲線**，下方 4 格精準等寬數據（流速、流向羅盤、推算潮高、水況評級），並提供 **「在此水域快速記錄」** 一鍵開表單帶入座標。

### C. 漁獲日誌頁與資料表格（`/journal` & `catch-log.tsx`）
- **上方總覽**：精簡高度的 **深海像素水族箱**（像素魚在微光深水背景中游動，質感大幅提升）+ 右側 3 張極簡玻璃 KPI 卡片（總漁獲、已解鎖魚種、最長 PB），移除跑馬燈。
- **Linear 級漁獲資料表格（Catch Log Data Table）**：
  - **預設桌面表格檢視**：純淨 1px 微光橫線分隔、Sticky 表頭、Hover 微亮行效果。欄位包含：`魚種（像素魚高對比縮圖 + 中英文名）`、`日期／時段`、`地點`、`長度 (cm)`、`重量 (g)`、`釣組標籤`、`操作`。
  - **單行工具列**：即時搜尋框、精簡篩選膠囊（魚種／地點／年份）、表頭點擊排序（日期／長度／重量）、表格／卡片視圖切換與清除按鈕。
  - **手機版**：緊湊深色玻璃行卡片，單手滑動一目了然。

### D. 魚種圖鑑與魚種詳情（`/collection` & `/species/[id]`）
- **深色標本館圖鑑（Specimen Gallery）**：每張魚種卡採微光 1px 細邊 + 頂部柔和徑向底光，令像素魚如發光標本般立體；標示 `NO.01`、總釣獲數與 PB 紀錄；頂部附發光細線解鎖進度條與排序切換。
- **魚種詳情頁**：大尺寸發光標本舞台 + 3 項核心指標 + 下方直接復用新版漁獲資料表格。

### E. 釣獲地圖頁（`/map`）
- **桌面 65 / 35 玻璃分欄**：左側深色微光地圖（發光漁獲群集圓點 + 選中脈衝外環）；右側同步釣點統計卡（總數、常出魚種、PB）與對應漁獲列表。
- **手機版**：上半互動地圖 + 下半暗色毛玻璃 Bottom Sheet。

### F. 漁獲詳情頁（`/catches/[id]`）
- **雙欄收藏卡佈局**：左側大圖展示原始魚相，內建輕量切換鈕檢視像素魚標本；右側以暗色細線卡片呈現出釣時間地點、尺寸重量、當日 3D 釣組快照與水邊筆記。

### G. 設定與 3D 裝備頁（`/settings` & `gear.tsx`）
- **Flighty Passport 風格釣魚證**：精簡橫向高級通行證卡片（微光細邊、頭像、釣手名、總釣數、已解鎖魚種數）。
- **3D 釣組微光工作台**：保留 Three.js GLB 互動模型，背景加入微細網格與青色細線引線標註（Hover／選取配件時該配件高亮發光），並規劃多組釣組 Preset 切換。
- **極簡設定列表**：淺色／深色主題切換、JSON/CSV 匯出備份、Google 帳戶管理。

### H. 新增／編輯漁獲表單（`add-catch.tsx` 流線玻璃版）
改為浮動暗色毛玻璃 **3 步引導式 Modal／Drawer**，頂部配一條 **發光青色水平步驟進度線**（點擊步驟可直接切換）：
1. **Step 1 · 魚相與魚種尺寸**：緊湊虛線拖放／拍照區（新魚種顯示微光 AI 生成提示）+ 可搜尋魚種選單（附像素小圖）+ 並排長度 (`cm`)／重量 (`g`) 細線輸入框。
2. **Step 2 · 時間與釣點**：日期 + 精簡時段分段按鈕 + 強化 `LocationInput`（常用釣點快捷膠囊 + 香港水域站點一鍵帶入座標）。
3. **Step 3 · 釣組快照與筆記**：一鍵套用個人 3D 釣組 Preset + 5 欄緊湊輸入框 + 筆記輸入區。

---

## 3. 分階段實作計劃與進度追蹤

### Phase 0 · 深海微光 Design System 與統一 App Shell
- [x] 更新 `app/globals.css`、`app/redesign.css` 與 `components/fishlog/theme.tsx`：建立深海微光預設 Token（`#05080D` 階梯表面、1px 微光邊框、毛玻璃變數、青翠發光流線色與淺色玻璃對應表）
- [x] 重構 `components/fishlog/shell.tsx`：桌面版改為固定半透明玻璃頂部導覽列（直接露出 5 個入口 + 微光底線 Active 狀態），手機版維持毛玻璃分離式 Dock 與側欄選單
- [x] 保留 `/` 香港水域入口與 `/login` 訪客 Landing 路徑相容

### Phase 1 · 主頁 Landing Page（深海微光流線改版）
- [x] 重構 `components/fishlog/landing.tsx`：實作發光動態海流流線背景、即時香港潮汐微光膠囊、單點純白主 CTA、以及右側毛玻璃 24h 潮汐曲線與站點預覽
- [ ] 驗證桌面（1440px / 1280px）與手機（390px）深淺色切換及動態減弱（`prefers-reduced-motion`）相容性

### Phase 2 · 流線表單與 Linear 級資料表格升級（核心優先）
- [x] 重構 `components/fishlog/add-catch.tsx`：3 步發光進度線玻璃 Modal／Drawer、緊湊虛線相片上載區、上一步／下一步及任意步驟切換
- [x] 強化 `components/fishlog/location-input.tsx`：香港水域快捷座標一鍵套用
- [x] 重構 `components/fishlog/catch-log.tsx`：Linear 級 1px 微光資料表格（日期／長度／重量排序、表格／列表視圖切換、重量與釣組欄、單行篩選工具列）
- [x] 通過全部既有單元測試（114/114）

### Phase 3 · 漁獲日誌、標本圖鑑與詳情頁改版
- [x] 改版 `components/fishlog/home.tsx`（`/journal`）：精簡深海微光總覽、深海像素水族箱與魚種快捷膠囊（移除跑馬燈）
- [x] 改版 `components/fishlog/pages.tsx`：深色標本館風格 `Collection`（發光進度條、搜尋與排序）、`SpeciesDetail` 與帶相片／標本切換的 `CatchDetail`

### Phase 4 · 香港水域流線地圖與釣獲地圖整合
- [x] 優化 `components/fishlog/hk-waters-dashboard.tsx`：升級深海發光水流粒子視覺、加入 Flighty 風格 24h 發光潮汐曲線 HUD、桌面內嵌導覽列與「於此水域快速記錄漁獲」快捷按鈕
- [x] 改版 `components/fishlog/map.tsx`（`/map`）：桌面 65/35 玻璃分欄 + 釣點統計摘要；手機端響應式檢視

### Phase 5 · 釣魚證、3D 裝備微光工作台與全站驗收
- [x] 改版 `components/fishlog/settings.tsx` 與 3D 裝備工作台樣式：Passport 風格釣魚證（含 PB 指標）、微光網格 3D 釣組舞台、JSON 與 CSV 雙匯出
- [x] 執行完整檢查：`npm test`、`npx tsc --noEmit`、`npm run lint`、`npm run build:vercel`
- [ ] 將設計總覽參考圖存入 `docs/design/redesign-reference.jpg` 並視需要更新 `docs/screenshots/` 與 `README.md`

---

## 4. 驗收標準（Definition of Done）
- 視覺上同時達到「第一眼驚艷（深海微光＋流體流線）」與「極簡耐看（90% 單色克制＋1px 細線結構）」，淺色與深色模式對比度均達標。
- 桌面端資料表格支援一鍵排序與快速掃視，手機端無橫向捲動且新增漁獲可於 30 秒內完成。
- 所有既有 Firebase Auth、Firestore、Cloudinary 及 Workers AI 像素魚生成功能維持正常運作。
