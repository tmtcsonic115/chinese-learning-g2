# 作業監視器自動更新流程（給排程用）

這個 repository 用 GitHub Pages 發布作業監視器。家長把資料放進 Google 雲端硬碟「作業監視器資料」資料夾後，
排程會照下面的步驟檢查、整理、推上 main。`tools/state.json` 記錄雲端硬碟的資料夾 ID 和已經處理過的檔案。

## 0. 準備
- `pip install --break-system-packages pymupdf pypinyin`
- `npm i --prefix /tmp/hw hanzi-writer-data`，之後用 `HW_DATA=/tmp/hw/node_modules/hanzi-writer-data`

## 1. 家長設定試算表 → remote.json（每次都做）
1. 用 Google Sheets 連接器的 get_values 讀 `state.drive.sheet` 的「獎勵!A1:C200」「規則!A1:C100」「加減分!A1:C2000」「英語單字!A1:D2000」「數學題目!A1:C2000」。
2. 存成 `/tmp/sheet.json`：`{"獎勵":values,"規則":values,"加減分":values,"英語單字":values,"數學題目":values}`。
3. `python3 tools/sheet2remote.py /tmp/sheet.json remote.json`（結束代碼 3 代表沒有變動）。

## 2. 課本教冊 PDF → 生字複習新的學期
1. search_files：`parentId = '<state.drive.pdf>' and trashed = false`（子資料夾也要看）。
2. 跳過 `state.processed` 裡已經有、而且 modifiedTime 一樣的檔案。
3. 從檔名判斷：版本（康軒／南一／翰林）、年級學期（例如「國語2下」→ `2b`、「3上」→ `3a`）、第幾課、教冊或課本。
   只需要「教冊（資料篇）」逐課檔；「全」的大檔跳過。學年度：二上、三上是 115；之後的學期依檔名或資料夾名，沒寫就用目前學年（8 月起算）。
4. 同一個學期的教冊逐課下載（download_file_content，超過 10 MB 的跳過並在通知裡說明），存成 `/tmp/<code>/J01.pdf`…。
5. `python3 tools/build_grade.py /tmp/<code> data-<code>.json`（例如 data-2b.json），看輸出的 warn，
   標題抓不到、生字少於 5 個的課要特別說明。
6. 更新 `grades.json`（陣列）：`{"id":"k116-2b","ver":"康軒","yr":116,"g":"2b","file":"data-2b.json"}`。
   已內建：k115-2a（data.json）、k115-3a（data-3a.json），不用寫進 grades.json。

## 3. ㄋ本照片 → hw-extra.json
1. search_files：`parentId = '<state.drive.photos>' and trashed = false`，找新的或改過的照片。
2. 下載照片、用眼睛看內容，依「第幾課」整理成跟 hw.html 裡 DATA 一樣格式的物件（id 用 `l<課>w` 詞語、`l<課>s` 造句，
   name 用「第X課詞語／第X課造句」，sub 用課名）。造句答案要換詞、整句至少 24 字（`{+24}`），照 hw.html 第十課的寫法。
3. 已經在 hw.html 內建的 id（l10w、l10s、l11w、l11s、l12w、l12s）不要重複；新的放進 `hw-extra.json`（陣列）。

## 4. 推上 GitHub 並通知
1. 只有在 remote.json、data-*.json、grades.json、hw-extra.json 真的有變動時才 commit：
   `git add -A && git commit -m "自動更新：…" && git push origin HEAD:main`。
2. 更新 `tools/state.json` 的 processed（fileId → modifiedTime）也一起 commit。
3. 通知：讀雲端硬碟備份檔 `state.drive.backup`（作業監視器紀錄.json）裡 `data["gy-push"]` 的 topic，
   POST 到 https://ntfy.sh ，內容例如「作業監視器已更新：新增二下 12 課生字、加減分 2 筆」。沒有變動就不要通知。
