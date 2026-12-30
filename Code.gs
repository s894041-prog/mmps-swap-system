/**
 * 馬鳴國小 調課紀錄系統 - 後端 Apps Script
 *
 * 試算表分頁需求：建立一個名為「調課紀錄」的工作表，第一列放下面這些欄位標題
 * （順序要一致，程式用欄位名稱對應，不是用固定欄位字母，所以順序其實可以調，
 *   但「標題文字」要完全一樣）：
 *
 * ID | 建立時間 | 發起老師 | 發起老師星期 | 發起老師節次 | 發起老師科目班級 |
 * 對象老師 | 對象老師星期 | 對象老師節次 | 對象老師科目班級 |
 * 調課日期說明 | 原因 | 狀態 | 乙同意時間 | 核可人 | 核可時間 | 備註
 *
 * 狀態的可能值：待乙老師同意 / 待教學組核可 / 已核可 / 乙老師婉拒
 *
 * 部署方式：
 * 1. 開一個新的 Google 試算表，建立上面的工作表與欄位標題。
 * 2. 試算表選單「擴充功能」→「Apps Script」，把這個檔案內容貼進去（取代預設內容）。
 * 3. 上面的 SHEET_NAME 常數要跟你的工作表分頁名稱一致。
 * 4. 部署 →新增部署作業 → 選「網頁應用程式」：
 *    - 執行身分：我 (你自己的帳號)
 *    - 誰可以存取：任何人
 * 5. 部署後複製「網頁應用程式網址」，貼到前端頁面的「設定雲端資料庫 URL」。
 */

const SHEET_NAME = "調課紀錄";
const HEADERS = [
  "ID", "建立時間", "發起老師", "發起老師星期", "發起老師節次", "發起老師科目班級",
  "對象老師", "對象老師星期", "對象老師節次", "對象老師科目班級",
  "調課日期說明", "原因", "狀態", "乙同意時間", "核可人", "核可時間", "備註",
];

const STATUS = {
  PENDING_B: "待乙老師同意",
  PENDING_APPROVAL: "待教學組核可",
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
  const id = Utilities.getUuid();
  const now = new Date();
  const row = [
    id,
    now,
    body.fromTeacher || "",
    body.fromWeekday || "",
    body.fromPeriod || "",
    body.fromSubjectClass || "",
    body.toTeacher || "",
    body.toWeekday || "",
    body.toPeriod || "",
    body.toSubjectClass || "",
    body.dateNote || "",
    body.reason || "",
    STATUS.PENDING_B,
    "",
    "",
    "",
    body.note || "",
  ];
  sheet.appendRow(row);
  return { ok: true, id: id, status: STATUS.PENDING_B };
}

/** 乙老師同意或婉拒 */
function respondRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const data = sheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (data[r][map["ID"]] === body.id) {
      const rowNum = r + 1;
      const decision = body.decision; // "agree" | "reject"
      const newStatus = decision === "agree" ? STATUS.PENDING_APPROVAL : STATUS.REJECTED;
      sheet.getRange(rowNum, map["狀態"] + 1).setValue(newStatus);
      sheet.getRange(rowNum, map["乙同意時間"] + 1).setValue(new Date());
      return { ok: true, id: body.id, status: newStatus };
    }
  }
  return { ok: false, error: "找不到這筆紀錄" };
}

/** 教學組核可 */
function approveRecord_(body) {
  const sheet = getSheet_();
  const map = headerIndexMap_(sheet);
  const data = sheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (data[r][map["ID"]] === body.id) {
      const rowNum = r + 1;
      sheet.getRange(rowNum, map["狀態"] + 1).setValue(STATUS.APPROVED);
      sheet.getRange(rowNum, map["核可人"] + 1).setValue(body.approver || "");
      sheet.getRange(rowNum, map["核可時間"] + 1).setValue(new Date());
      return { ok: true, id: body.id, status: STATUS.APPROVED };
    }
  }
  return { ok: false, error: "找不到這筆紀錄" };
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
    records.push(obj);
  }
  records.sort((a, b) => (a["建立時間"] < b["建立時間"] ? 1 : -1));
  return { ok: true, records: records };
}
