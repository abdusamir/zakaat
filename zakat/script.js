(function () {
  const STORAGE_KEY = "zakat_total_amount_v1";
  const HISTORY_KEY = "zakat_history_v1";
  const PAID_KEY = "zakat_paid_total_v1";
  const CURRENCY = "EGP";

  const amountInput = document.getElementById("amount");
  const addBtn = document.getElementById("addBtn");
  const subBtn = document.getElementById("subBtn");
  const totalDisplay = document.getElementById("totalDisplay");
  const zakatResult = document.getElementById("zakatResult");
  const zakatDue = document.getElementById("zakatDue");
  const paidMeta = document.getElementById("paidMeta");
  const resetBtn = document.getElementById("resetBtn");
  const exportBtn = document.getElementById("exportBtn");
  const importBtn = document.getElementById("importBtn");
  const importFile = document.getElementById("importFile");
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
    const value = parseFloat(String(amountInput.value).replace(",", "."));
    return Number.isFinite(value) && value >= 0 ? value : null;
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
    zakatResult.textContent = "";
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
    zakatResult.textContent = "";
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
    if (zakatResult) zakatResult.textContent = "";
  }

  function resetTotal() {
    if (!confirm("Reset total to 0?")) return;
    saveTotal(0);
    savePaid(0);
    saveHistory([]);
    updateTotalDisplay();
    updateHistoryTable();
    renderBankTotals();
    calculateZakat();
    zakatResult.textContent = "";
  }

  function exportTotal() {
    const total = readTotal();
    const history = readHistory();
    const paid = readPaid();
    const data = { total, paid, history, exportedAt: new Date().toISOString(), version: 2 };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    a.href = url;
    a.download = `zakat-backup-${ts}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function importTotalFromFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        const value = Number(obj?.total);
        if (!Number.isFinite(value)) throw new Error("Invalid total");
        const paid = Number(obj?.paid ?? 0);
        const history = Array.isArray(obj?.history) ? obj.history : [];
        saveTotal(round2(value));
        savePaid(round2(Number.isFinite(paid) ? paid : 0));
        saveHistory(history);
        updateTotalDisplay();
        updateHistoryTable();
        calculateZakat();
        zakatResult.textContent = "Imported successfully.";
      } catch (e) {
        alert("Invalid backup file.");
      }
    };
    reader.readAsText(file);
  }

  // Wire events
  addBtn.addEventListener("click", addAmount);
  subBtn.addEventListener("click", subtractAmount);
  // Auto-calc replaces button
  resetBtn.addEventListener("click", resetTotal);
  exportBtn.addEventListener("click", exportTotal);
  importBtn.addEventListener("click", () => importFile.click());
  importFile.addEventListener("change", () => {
    const file = importFile.files?.[0];
    if (file) importTotalFromFile(file);
    importFile.value = "";
  });

  function parsePayInput() {
    const value = parseFloat(String(payAmountInput?.value ?? "").replace(",", "."));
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

  if (payBtn) payBtn.addEventListener("click", recordPayment);

  amountInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addAmount();
  });

  // Initialize
  updateTotalDisplay();
  updateHistoryTable();
  renderBankTotals();
  calculateZakat();
  // Restore last selected bank if present
  try {
    const last = localStorage.getItem('zakat_last_bank');
    if (last) {
      const radio = bankRadios.find(r => r.value === last);
      if (radio) radio.checked = true;
    }
    bankRadios.forEach(r => r.addEventListener('change', () => {
      if (r.checked) localStorage.setItem('zakat_last_bank', r.value);
    }));
  } catch {}
})();


