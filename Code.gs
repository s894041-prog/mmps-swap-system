/**
 * 馬鳴國小 調課紀錄系統 - 後端 Apps Script
 *
 * 試算表分頁需求：建立一個名為「調課紀錄」的工作表，第一列放下面這些欄位標題
 * （順序要一致，程式用欄位名稱對應，不是用固定欄位字母；若舊試算表少了新欄位，
 *   getSheet_() 會自動在最後面補上缺少的標題，不用手動改）：
 *
 * ID | 建立時間 | 發起老師 | 發起老師星期 | 發起老師節次 | 發起老師科目班級 |
 * 對象老師 | 對象老師星期 | 對象老師節次 | 對象老師科目班級 |
 * 調課日期說明 | 原因 | 狀態 | 乙同意時間 | 核可人 | 核可時間 | 備註 |
 * 主任核可人 | 主任核可時間
 *
 * 流程與狀態：
 * 待乙老師同意 → (乙同意) 待教學組核可 → (教學組核可) 待教務主任核可 → (主任核可) 已核可
 *                └(乙婉拒) 乙老師婉拒
 *
 * 部署方式：
 * 1. 開一個新的 Google 試算表，建立上面的工作表與欄位標題。
 * 2. 試算表選單「擴充功能」→「Apps Script」，把這個檔案內容貼進去（取代預設內容）。
 * 3. 上面的 SHEET_NAME 常數要跟你的工作表分頁名稱一致。
 * 4. 部署 →新增部署作業 → 選「網頁應用程式」：
 *    - 執行身分：我 (你自己的帳號)
 *    - 誰可以存取：任何人
 * 5. 部署後複製「網頁應用程式網址」，貼到前端頁面（admin.html）的「設定雲端資料庫 URL」。
 */

const SHEET_NAME = "調課紀錄";
const HEADERS = [
  "ID", "建立時間", "發起老師", "發起老師星期", "發起老師節次", "發起老師科目班級",
  "對象老師", "對象老師星期", "對象老師節次", "對象老師科目班級",
  "調課日期說明", "原因", "狀態", "乙同意時間", "核可人", "核可時間", "備註",
  "主任核可人", "主任核可時間",
];

const STATUS = {
  PENDING_B: "待乙老師同意",
  PENDING_APPROVAL: "待教學組核可",
  PENDING_DIRECTOR: "待教務主任核可",
  APPROVED: "已核可",
  REJECTED: "乙老師婉拒",
};

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  } else {
    // 自動補齊缺少的欄位標題（例如之後新增欄位時，舊試算表不會自動長出新欄）
    const existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const missing = HEADERS.filter((h) => existing.indexOf(h) === -1);
    if (missing.length > 0) {
      sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
    }
  }
  return sheet;
}

function headerIndexMap_(sheet) {
  const headerRow = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headerRow.forEach((h, i) => { map[h] = i; });
  return map;
}

function rowToObject_(row, map) {
  const obj = {};
  Object.keys(map).forEach((key) => { obj[key] = row[map[key]]; });
  return obj;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e.parameter.action || "list");
    if (action === "list") {
      return jsonOut_(listRecords_(e.parameter));
    }
    return jsonOut_({ ok: false, error: "未知的 action: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    let result;
    switch (action) {
      case "create":
        result = createRecord_(body);
        break;
      case "respond":
        result = respondRecord_(body);
        break;
      case "approve":
        result = approveRecord_(body);
        break;
      case "approveDirector":
        result = approveDirectorRecord_(body);
        break;
      case "delete":
        result = deleteRecord_(body);
        break;
      default:
        return jsonOut_({ ok: false, error: "未知的 action: " + action });
    }
    return jsonOut_(result);
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/** 甲老師發起調課 */
function createRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const id = Utilities.getUuid();
  const now = new Date();
  const row = new Array(Object.keys(map).length).fill("");
  const set = (key, val) => { row[map[key]] = val; };
  set("ID", id);
  set("建立時間", now);
  set("發起老師", body.fromTeacher || "");
  set("發起老師星期", body.fromWeekday || "");
  set("發起老師節次", body.fromPeriod || "");
  set("發起老師科目班級", body.fromSubjectClass || "");
  set("對象老師", body.toTeacher || "");
  set("對象老師星期", body.toWeekday || "");
  set("對象老師節次", body.toPeriod || "");
  set("對象老師科目班級", body.toSubjectClass || "");
  set("調課日期說明", body.dateNote || "");
  set("原因", body.reason || "");
  set("狀態", STATUS.PENDING_B);
  set("備註", body.note || "");
  sheet.appendRow(row);
  return { ok: true, id: id, status: STATUS.PENDING_B };
}

function findRow_(sheet, map, id) {
  const data = sheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (data[r][map["ID"]] === id) return r + 1;
  }
  return -1;
}

/** 乙老師同意或婉拒 */
function respondRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const rowNum = findRow_(sheet, map, body.id);
  if (rowNum === -1) return { ok: false, error: "找不到這筆紀錄" };
  const decision = body.decision; // "agree" | "reject"
  const newStatus = decision === "agree" ? STATUS.PENDING_APPROVAL : STATUS.REJECTED;
  sheet.getRange(rowNum, map["狀態"] + 1).setValue(newStatus);
  sheet.getRange(rowNum, map["乙同意時間"] + 1).setValue(new Date());
  return { ok: true, id: body.id, status: newStatus };
}

/** 教學組核可 → 進入「待教務主任核可」 */
function approveRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const rowNum = findRow_(sheet, map, body.id);
  if (rowNum === -1) return { ok: false, error: "找不到這筆紀錄" };
  sheet.getRange(rowNum, map["狀態"] + 1).setValue(STATUS.PENDING_DIRECTOR);
  sheet.getRange(rowNum, map["核可人"] + 1).setValue(body.approver || "");
  sheet.getRange(rowNum, map["核可時間"] + 1).setValue(new Date());
  return { ok: true, id: body.id, status: STATUS.PENDING_DIRECTOR };
}

/** 教務主任核可 → 完成 */
function approveDirectorRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const rowNum = findRow_(sheet, map, body.id);
  if (rowNum === -1) return { ok: false, error: "找不到這筆紀錄" };
  sheet.getRange(rowNum, map["狀態"] + 1).setValue(STATUS.APPROVED);
  sheet.getRange(rowNum, map["主任核可人"] + 1).setValue(body.approver || "");
  sheet.getRange(rowNum, map["主任核可時間"] + 1).setValue(new Date());
  return { ok: true, id: body.id, status: STATUS.APPROVED };
}

/** 刪除一筆紀錄（目前只給管理用途，前端未提供按鈕，要刪請直接呼叫 API） */
function deleteRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const rowNum = findRow_(sheet, map, body.id);
  if (rowNum === -1) return { ok: false, error: "找不到這筆紀錄" };
  sheet.deleteRow(rowNum);
  return { ok: true, id: body.id, deleted: true };
}

/** 查詢清單：可用 teacher / status / dateFrom / dateTo 篩選（都可省略） */
function listRecords_(params) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const data = sheet.getDataRange().getValues();
  const records = [];
  for (let r = 1; r < data.length; r++) {
    const obj = rowToObject_(data[r], map);
    if (!obj["ID"]) continue;

    if (params.teacher) {
      const t = params.teacher;
      if (obj["發起老師"] !== t && obj["對象老師"] !== t) continue;
    }
    if (params.status && obj["狀態"] !== params.status) continue;
    if (params.dateFrom) {
      const created = new Date(obj["建立時間"]);
      if (created < new Date(params.dateFrom)) continue;
    }
    if (params.dateTo) {
      const created = new Date(obj["建立時間"]);
      if (created > new Date(params.dateTo + "T23:59:59")) continue;
    }
    obj["建立時間"] = obj["建立時間"] ? new Date(obj["建立時間"]).toISOString() : "";
    obj["乙同意時間"] = obj["乙同意時間"] ? new Date(obj["乙同意時間"]).toISOString() : "";
    obj["核可時間"] = obj["核可時間"] ? new Date(obj["核可時間"]).toISOString() : "";
    obj["主任核可時間"] = obj["主任核可時間"] ? new Date(obj["主任核可時間"]).toISOString() : "";
    records.push(obj);
  }
  records.sort((a, b) => (a["建立時間"] < b["建立時間"] ? 1 : -1));
  return { ok: true, records: records };
}
