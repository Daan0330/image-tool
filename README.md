# Image Toolbox

隱私優先的瀏覽器圖片工具。第一階段提供本機圖片壓縮。

## 功能
- JPG、PNG、WebP 等圖片載入與拖放
- WebP / JPEG / PNG 輸出
- JPEG / WebP 品質調整
- 指定目標檔案大小，自動尋找可達標的較高品質
- 可選擇在品質不足以達標時逐步縮小解析度
- 顯示原始與輸出檔案大小、壓縮比例及尺寸

## 隱私設計
- 不使用後端、不呼叫圖片上傳 API、不載入第三方分析或追蹤程式碼。
- 圖片透過瀏覽器 File API、Canvas 和 Blob 在本機處理。
- 重新編碼輸出會移除原圖 EXIF 等中繼資料；輸出不保留原始 EXIF。
- 圖片物件 URL 在移除或離開頁面時釋放。

注意：部署在 GitHub Pages 的網站程式碼是公開可檢視的。請只部署自己信任的程式碼，並確認正式網站沒有被加入外部腳本。任何網站都無法防範已遭入侵的裝置或惡意瀏覽器擴充功能。

## 已知限制
- PNG 使用無損輸出，Canvas 不提供 PNG 有損品質滑桿；若要大幅縮小 PNG，請選 WebP（透明背景可保留）。
- GIF 會以解碼後的單張影格輸出，不保留動畫。請勿用此版本處理需要保留動畫的 GIF。
- 目前單張檔案上限 80 MB，實際可處理尺寸仍受裝置記憶體限制。
- 目標大小是盡力達成；如果低品質或縮小尺寸仍無法達標，介面會提示。

## 部署到 GitHub Pages
1. 將本專案檔案放在 repository 的 `main` 分支根目錄。
2. GitHub Repository → Settings → Pages。
3. Build and deployment → Source 選 `Deploy from a branch`。
4. Branch 選 `main`，Folder 選 `/ (root)`，按 Save。
5. 等待 Pages 部署完成。

## 本機測試
直接以靜態伺服器開啟 `index.html`。例如：
`python -m http.server 8000`
再開啟 `http://localhost:8000`。