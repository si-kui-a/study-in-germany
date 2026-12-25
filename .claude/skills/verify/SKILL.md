---
name: verify
description: 改完留德站（sig）程式或內容後，用這份確認真的能跑、沒壞。
---

# 驗證：留學德國社群網站

## 啟動
- `npm run dev` → http://localhost:5173/（或雙擊 `start-hidden.vbs` 背景啟動）

## 必跑（依序）
1. `npm run typecheck`
2. `npm run lint`
3. `npm test`
4. 改到內容／資料／樣式時加跑：`npm run check:data`、`check:content`、`check:style`、`check:scope`
5. 最後 `npm run build`（含預渲染與 SEO 檢查）；完整一次跑 `npm run check`

## 要親眼看
- 開 dev server，打開你改到的頁面，桌機與約 390px 寬各看一次。
- 有登入／貼文／審核分支時，帶真實狀態（登入、訪客、舊 localStorage）各走一次，不只靠讀碼。

## 算失敗
- 任一指令非 0 結束；build 的 check-seo 報錯；瀏覽器 console 有紅字；頁面空白或版面跑掉。
- 不要為了通過而放寬檢查或改測試預期。
