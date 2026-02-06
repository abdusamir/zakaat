(function () {
  const STORAGE_KEY = "zakat_simple_total_v1";
  const HISTORY_KEY = "zakat_simple_history_v1";
  const PAID_KEY = "zakat_simple_paid_v1";
  const CURRENCY = "EGP";

  const amountInput = document.getElementById("amount");
  const addBtn = document.getElementById("addBtn");
  const subBtn = document.getElementById("subBtn");
  const totalDisplay = document.getElementById("totalDisplay");
  const zakatDue = document.getElementById("zakatDue");
  const paidMeta = document.getElementById("paidMeta");
  const resetBtn = document.getElementById("resetBtn");
  const bankRadios = Array.from(document.querySelectorAll("input[name='bank']"));
  const payAmountInput = document.getElementById("payAmount");
  const payBtn = document.getElementById("payBtn");
  const payNoteInput = document.getElementById("payNote");
  const historyBody = document.getElementById("historyBody");
  const bankSummary = document.getElementById("bankSummary");

  function readTotal() {
    const raw = localStorage.getItem(STORAGE_KEY);
    const value = raw ? parseFloat(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  }

  function saveTotal(value) {
    localStorage.setItem(STORAGE_KEY, String(value));
  }

  function readPaid() {
    const raw = localStorage.getItem(PAID_KEY);
    const value = raw ? parseFloat(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  }

  function savePaid(value) {
    localStorage.setItem(PAID_KEY, String(value));
  }

  function readHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveHistory(list) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  }

  function formatCurrency(value) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: CURRENCY,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `EGP ${value.toFixed(2)}`;
    }
  }

  function updateTotalDisplay() {
    const total = readTotal();
    totalDisplay.textContent = formatCurrency(total);
  }

  function updateHistoryTable() {
    if (!historyBody) return;
    const list = readHistory();
    historyBody.innerHTML = "";
    for (const item of list) {
      const tr = document.createElement("tr");
      const dateTd = document.createElement("td");
      const actionTd = document.createElement("td");
      const amountTd = document.createElement("td");
      const bankTd = document.createElement("td");
      const noteTd = document.createElement("td");
      dateTd.textContent = new Date(item.date).toLocaleString();
      actionTd.textContent = item.type;
      const cls = item.type === "add" ? "amount-pos" : item.type === "subtract" ? "amount-neg" : "amount-pay";
      amountTd.textContent = (item.type === "subtract" ? "-" : "") + formatCurrency(item.amount);
      amountTd.className = cls;
      bankTd.textContent = item.bank || "";
      noteTd.textContent = item.note || "";
      tr.append(dateTd, actionTd, amountTd, bankTd, noteTd);
      historyBody.appendChild(tr);
    }
  }

  function computeBankTotals() {
    const list = readHistory();
    const totals = { AAIB: 0, CIB: 0, NBE: 0 };
    for (const item of list) {
      if (item.type === "add" || item.type === "subtract") {
        const bank = item.bank;
        if (!(bank in totals)) continue;
        const signed = item.type === "subtract" ? -Math.abs(item.amount) : Math.abs(item.amount);
        totals[bank] = Math.round((totals[bank] + signed) * 100) / 100;
      }
    }
    return totals;
  }

  function renderBankTotals() {
    if (!bankSummary) return;
    const totals = computeBankTotals();
    bankSummary.innerHTML = "";
    for (const [bank, amount] of Object.entries(totals)) {
      const row = document.createElement("div");
      row.className = "row";
      const nameEl = document.createElement("div");
      const amtEl = document.createElement("div");
      nameEl.textContent = bank;
      amtEl.textContent = formatCurrency(amount);
      row.append(nameEl, amtEl);
      bankSummary.appendChild(row);
    }
  }

  function parseAmountInput() {
    const raw = String(amountInput.value).replace(/,/g, "");
    const value = parseFloat(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function formatThousandsInput(el) {
    if (!el) return;
    let raw = el.value.replace(/,/g, "").replace(/[^\d.]/g, "");
    const parts = raw.split(".");
    if (parts.length > 2) raw = parts[0] + "." + parts.slice(1).join("");
    if (raw === "" || raw === ".") {
      if (el.value !== raw) { el.value = raw; el.setSelectionRange(raw.length, raw.length); }
      return;
    }
    const num = parseFloat(raw);
    let newVal = Number.isFinite(num) ? num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : raw;
    if (raw.endsWith(".")) newVal = (Number.isFinite(num) ? num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : raw) + ".";
    if (el.value !== newVal) {
      el.value = newVal;
      el.setSelectionRange(newVal.length, newVal.length);
    }
  }

  function nudgeInputInvalid() {
    amountInput.focus();
    amountInput.select?.();
    amountInput.animate?.([
      { transform: "translateX(0)" },
      { transform: "translateX(-3px)" },
      { transform: "translateX(3px)" },
      { transform: "translateX(0)" },
    ], { duration: 150, iterations: 1 });
  }

  function addAmount() {
    const amt = parseAmountInput();
    if (amt === null) return nudgeInputInvalid();
    const next = readTotal() + amt;
    saveTotal(round2(next));
    const list = readHistory();
    const bank = String((bankRadios.find(r => r.checked)?.value) || "");
    list.unshift({ type: "add", amount: round2(amt), bank, date: new Date().toISOString() });
    saveHistory(list);
    updateTotalDisplay();
    updateHistoryTable();
    renderBankTotals();
    calculateZakat();
    amountInput.value = "";
  }

  function subtractAmount() {
    const amt = parseAmountInput();
    if (amt === null) return nudgeInputInvalid();
    const next = readTotal() - amt;
    saveTotal(round2(next));
    const list = readHistory();
    const bank = String((bankRadios.find(r => r.checked)?.value) || "");
    list.unshift({ type: "subtract", amount: round2(amt), bank, date: new Date().toISOString() });
    saveHistory(list);
    updateTotalDisplay();
    updateHistoryTable();
    renderBankTotals();
    calculateZakat();
    amountInput.value = "";
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function calculateZakat() {
    const total = readTotal();
    const base = round2(total * 0.025);
    const paid = readPaid();
    const due = Math.max(0, round2(base - paid));
    if (zakatDue) zakatDue.textContent = formatCurrency(due);
    if (paidMeta) paidMeta.textContent = `Paid so far: ${formatCurrency(paid)}`;
  }

  const resetModal = document.getElementById("resetModal");
  const resetModalCancel = document.getElementById("resetModalCancel");
  const resetModalConfirm = document.getElementById("resetModalConfirm");

  function showResetModal() {
    if (resetModal) resetModal.removeAttribute("hidden");
  }
  function hideResetModal() {
    if (resetModal) resetModal.setAttribute("hidden", "");
  }
  function doReset() {
    saveTotal(0);
    savePaid(0);
    saveHistory([]);
    updateTotalDisplay();
    updateHistoryTable();
    renderBankTotals();
    calculateZakat();
    if (amountInput) amountInput.value = "";
    if (payAmountInput) payAmountInput.value = "";
    if (payNoteInput) payNoteInput.value = "";
    hideResetModal();
    if (amountInput) amountInput.focus();
  }

  function resetAll() {
    showResetModal();
  }

  function parsePayInput() {
    const raw = String(payAmountInput?.value ?? "").replace(/,/g, "");
    const value = parseFloat(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function recordPayment() {
    const amt = parsePayInput();
    if (amt === null) {
      payAmountInput?.focus();
      payAmountInput?.select?.();
      return;
    }
    const note = String(payNoteInput?.value || "").trim();
    if (!note) {
      payNoteInput?.focus();
      return;
    }
    const nextPaid = round2(readPaid() + amt);
    savePaid(nextPaid);
    const list = readHistory();
    list.unshift({ type: "paid", amount: round2(amt), note, date: new Date().toISOString() });
    saveHistory(list);
    if (payAmountInput) payAmountInput.value = "";
    if (payNoteInput) payNoteInput.value = "";
    calculateZakat();
    updateHistoryTable();
    renderBankTotals();
  }

  addBtn.addEventListener("click", addAmount);
  subBtn.addEventListener("click", subtractAmount);
  resetBtn.addEventListener("click", resetAll);
  if (resetModalCancel) resetModalCancel.addEventListener("click", hideResetModal);
  if (resetModalConfirm) resetModalConfirm.addEventListener("click", doReset);
  const resetModalBackdrop = resetModal && resetModal.querySelector(".modal-backdrop");
  if (resetModalBackdrop) resetModalBackdrop.addEventListener("click", hideResetModal);
  if (payBtn) payBtn.addEventListener("click", recordPayment);

  amountInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addAmount();
  });
  amountInput.addEventListener("input", function () { formatThousandsInput(amountInput); });
  if (payAmountInput) payAmountInput.addEventListener("input", function () { formatThousandsInput(payAmountInput); });

  function scrollInputToCaret(el) {
    if (!el) return;
    requestAnimationFrame(function () {
      el.scrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    });
  }
  amountInput.addEventListener("input", function () { scrollInputToCaret(amountInput); });
  amountInput.addEventListener("focus", function () { scrollInputToCaret(amountInput); });
  if (payAmountInput) {
    payAmountInput.addEventListener("input", function () { scrollInputToCaret(payAmountInput); });
    payAmountInput.addEventListener("focus", function () { scrollInputToCaret(payAmountInput); });
  }
  if (payNoteInput) {
    payNoteInput.addEventListener("input", function () { scrollInputToCaret(payNoteInput); });
  }

  updateTotalDisplay();
  updateHistoryTable();
  renderBankTotals();
  calculateZakat();

  try {
    const last = localStorage.getItem("zakat_simple_last_bank");
    if (last) {
      const radio = bankRadios.find(r => r.value === last);
      if (radio) radio.checked = true;
    }
    bankRadios.forEach(r => r.addEventListener("change", () => {
      if (r.checked) localStorage.setItem("zakat_simple_last_bank", r.value);
    }));
  } catch {}
})();
