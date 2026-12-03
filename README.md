# 影像處理工具

從圖片擷取像素，用自訂調色盤重新著色、依亮度套用漸層，或縮成像素圖，再匯出 PNG 或 SVG。

## 網頁版

用瀏覽器開啟 [docs/index.html](docs/index.html) 即可使用。可以按「載入範例」試做一次，或選擇自己的 PNG、JPEG、GIF 或 BMP 圖片。GIF 會以靜態圖片處理。

1. 在「調整顏色」頁籤輸入 `#RRGGBB`、用選色器挑色，或匯入 Excel 檔。Excel 使用第一張工作表的 A 欄，每列一個色碼，空白列可略過。
2. 「重新著色」會將每個像素替換成最接近的色票。「漸層映射」需要至少兩個色票，依色票順序從暗到亮對應原圖。
3. 切換到「像素化」頁籤。像素化會使用左側輸入圖片。輸入 1–2048 的橫向格數，格數不得超過來源寬度，縱向格數會按比例計算。
4. 下載 PNG 或 SVG。高解析度的 SVG 可能很大，想輸出小型像素圖時可先像素化。

四個工具都使用左側輸入圖片。想接著處理右側結果時，按「繼續處理」將它設為左側輸入，再套用下一個操作。

## ASCII 點陣

載入圖片後切換到「ASCII 點陣」，輸入一個英文字母、數字或可見的 ASCII 符號，例如 `a`、`/`、`\` 或 `*`。調整橫向格數、字級、字距、行距、字色和字重，再按「產生點陣」。使用透明底圖片可保留物件輪廓。每格以取樣後的透明度決定是否繪製，保留的格子使用同一個字元和顏色。

結果可下載為透明 PNG 或向量 SVG。SVG 使用字形輪廓，在其他裝置開啟時無需安裝字型。字形取自 Noto Sans Mono，授權為 [SIL Open Font License 1.1](docs/vendor/noto-sans-mono-OFL.txt)。

## 半色調

載入圖片後切換到「半色調」，調整橫向網點數、亮度臨界值、最大圓點直徑和網點顏色，再按「產生半色調」。工具從左側輸入圖片取樣，暗部圓點較大，亮度達到臨界值的區域不畫點。透明像素以白色計算亮度，成品底色透明。

可下載透明 PNG 或向量 SVG。SVG 的每個網點都是獨立的正圓，可在向量編輯軟體中調整。

網頁用 HTML、CSS 和 JavaScript 實作。圖片與色票在瀏覽器內處理，支援透明 PNG。Excel 由隨附的 [SheetJS CE 0.20.3](https://docs.sheetjs.com/docs/getting-started/installation/standalone/) 讀取，授權檔在 [docs/vendor/LICENSE.txt](docs/vendor/LICENSE.txt)。

## GitHub Pages

1. 把專案推到 GitHub 儲存庫。
2. 到儲存庫的 **Settings → Pages**。
3. 在 **Build and deployment** 選 **Deploy from a branch**，選你推送的分支（例如 `main`）和 **/docs** 資料夾，按 **Save**。
4. 等待部署完成後，到 Pages 設定頁開啟網站網址。

[GitHub Pages 官方設定說明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 專案結構

- `docs/` 存放可直接部署的網頁、範例圖片及 Excel 讀取元件。

## 授權

MIT License
