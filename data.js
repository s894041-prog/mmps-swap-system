// 共用資料：老師名單、節次時間表（沿用代課系統同一份資料，保持一致）
// 如果學校老師異動，只要改這個檔案就好，兩個頁面都會跟著更新。

const TEACHERS = [
  "洪辰宗", "紀畇莛", "孫寧穗", "陳俞茜", "黃育貞", "楊硯予", "詹于儂", "謝淑娟",
  "羅梅寧", "朱從瑞", "林沁瑤", "林俐彣", "林桓慶", "林慧芸", "侯駿廉", "紀乃綺",
  "黃國城", "黃敬芸", "楊婉瑄", "蔡志益", "戴綿綿", "羅孟倫",
];

const PERIODS = [
  { name: "早修", time: "07:50~08:20" },
  { name: "打掃", time: "08:20~08:40" },
  { name: "第 1 節", time: "08:40~09:20" },
  { name: "第 2 節", time: "09:30~10:10" },
  { name: "第 3 節", time: "10:25~11:05" },
  { name: "第 4 節", time: "11:15~11:55" },
  { name: "午餐", time: "12:00~12:40" },
  { name: "午休", time: "12:40~13:20" },
  { name: "第 5 節", time: "13:30~14:10" },
  { name: "第 6 節", time: "14:20~15:00" },
  { name: "第 7 節", time: "15:10~15:50" },
  { name: "放學", time: "15:50~16:00" },
];

const WEEKDAYS = ["星期一", "星期二", "星期三", "星期四", "星期五"];

// ---- 雲端資料庫 (GAS) 網址設定，存在瀏覽器 localStorage ----
const GAS_URL_KEY = "mmps_swap_gas_url";
// 預設網址（已部署好的 Apps Script 網頁應用程式）；使用者仍可透過「設定雲端資料庫 URL」覆蓋。
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbwW0jUiCv6VjrO9BSyzCVgj6uer1OXz7EGQmg0IZhGFDPWUuIYZi769NXsWL4-6LzA-/exec";

function getGasUrl() {
  return localStorage.getItem(GAS_URL_KEY) || DEFAULT_GAS_URL;
}

function setGasUrlPrompt() {
  const cur = getGasUrl();
  const url = prompt("請貼上 Apps Script 網頁應用程式網址：", cur || "https://script.google.com/macros/s/.../exec");
  if (url) {
    localStorage.setItem(GAS_URL_KEY, url.trim());
    alert("已儲存，重新整理頁面即可使用。");
    location.reload();
  }
}

async function gasGet(action, params) {
  const url = getGasUrl();
  if (!url) { alert("請先設定雲端資料庫 URL"); throw new Error("no url"); }
  const qs = new URLSearchParams({ action, ...params }).toString();
  const res = await fetch(url + "?" + qs, { method: "GET" });
  return res.json();
}

async function gasPost(action, payload) {
  const url = getGasUrl();
  if (!url) { alert("請先設定雲端資料庫 URL"); throw new Error("no url"); }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" }, // 避免瀏覽器送出預檢請求，Apps Script 收不到
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

function fillSelect(select, options, placeholder) {
  select.innerHTML = "";
  const ph = document.createElement("option");
  ph.value = "";
  ph.textContent = placeholder || "請選擇...";
  select.appendChild(ph);
  options.forEach((opt) => {
    const o = document.createElement("option");
    o.value = opt;
    o.textContent = opt;
    select.appendChild(o);
  });
}
