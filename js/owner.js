// =============================================
// LITPAX OWNER DASHBOARD — owner.js
// =============================================

const GAS_URL = CONFIG.GAS_URL;

let currentRequestId = null;
let activeAdvances   = [];
let allRequests      = [];

// =============================================
// INIT
// =============================================
document.addEventListener("DOMContentLoaded", () => {
  loadAll();
});

async function loadAll() {
  const selectedEmp = document.getElementById("recoveryEmpSelect")?.value || "";
  await Promise.all([
    loadDashboard(),
    loadPendingRequests(),
    loadActiveAdvances(),
    loadBalance(),
    loadAllRequests(),
    buildEmpList()
  ]);
  // Restore selected employee after reload
  if (selectedEmp) {
    document.getElementById("recoveryEmpSelect").value = selectedEmp;
    onEmpSelected();
  }
}

// =============================================
// TAB SWITCHING
// =============================================
const TAB_TITLES = {
  dashboard: "Dashboard",
  pending:   "Pending Requests",
  recovery:  "Recovery Entry",
  balance:   "Balance Overview",
  history:   "All Requests",
  empsearch: "Employee History"
};

function showTab(name) {
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById("tab-" + name).classList.add("active");
  document.querySelectorAll(".nav-item")[
    ["dashboard","pending","recovery","balance","history","empsearch"].indexOf(name)
  ].classList.add("active");
  document.getElementById("pageTitle").textContent = TAB_TITLES[name];
}

// =============================================
// DASHBOARD
// =============================================
async function loadDashboard() {
  try {
    const res  = await fetch(GAS_URL + "?action=getBalance");
    const data = await res.json();
    if (!data.success) return;

    const rows = data.data;
    let totalGiven     = 0;
    let totalRecovered = 0;
    let totalPending   = 0;

    rows.forEach(r => {
      totalGiven     += parseFloat(r.totalTaken)     || 0;
      totalRecovered += parseFloat(r.totalRecovered) || 0;
      totalPending   += parseFloat(r.balanceDue)     || 0;
    });

    document.getElementById("dashTotalGiven").textContent     = "₹" + fmtNum(totalGiven);
    document.getElementById("dashTotalRecovered").textContent = "₹" + fmtNum(totalRecovered);
    document.getElementById("dashTotalPending").textContent   = "₹" + fmtNum(totalPending);
  } catch (err) {}
}

// =============================================
// PENDING REQUESTS
// =============================================
async function loadPendingRequests() {
  try {
    const res  = await fetch(GAS_URL + "?action=getAllRequests");
    const data = await res.json();
    if (!data.success) return;

    allRequests = data.data;
    const pending = allRequests.filter(r => r["Status"] === "Pending");

    const badge = document.getElementById("pendingBadge");
    if (pending.length > 0) {
      badge.textContent = pending.length;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }

    const container = document.getElementById("pendingList");
    if (pending.length === 0) {
      container.innerHTML = `<div class="empty-state"><span class="empty-icon">✅</span>No pending requests.</div>`;
      return;
    }

    container.innerHTML = pending.map(r => `
      <div class="request-card">
        <div class="req-left">
          <div class="req-id">${r["Request ID"]}</div>
          <div class="req-name">${r["Employee Name"]} <span style="font-size:12px;color:var(--muted)">(${r["Employee ID"]})</span></div>
          <div class="req-meta">🏢 ${r["Department"]} &nbsp;|&nbsp; 🔄 ${r["Repayment Type"]} &nbsp;|&nbsp; 🕐 ${formatDate(r["Timestamp"])}</div>
          <div class="req-reason">📝 ${r["Reason"]}</div>
        </div>
        <div class="req-right">
          <div class="req-amount">₹${fmtNum(r["Amount Requested"])}</div>
          <div class="req-repay">Requested</div>
          <button class="approve-btn" onclick="openApproveModal('${r["Request ID"]}', '${r["Employee Name"]}', '${r["Employee ID"]}', '${r["Department"]}', ${r["Amount Requested"]}, '${r["Reason"]}', '${r["Repayment Type"]}')">
            Review →
          </button>
        </div>
      </div>
    `).join("");

  } catch (err) {
    document.getElementById("pendingList").innerHTML = `<div class="loading-msg">Error loading data.</div>`;
  }
}

// =============================================
// APPROVE MODAL
// =============================================
function openApproveModal(reqId, name, empId, dept, amount, reason, repayType) {
  currentRequestId = reqId;
  document.getElementById("approveModal").classList.remove("hidden");
  document.getElementById("approvedAmount").value = amount;
  document.getElementById("approveRemarks").value = "";

  document.getElementById("modalInfo").innerHTML = `
    <div class="info-item"><div class="info-label">Request ID</div><div class="info-val">${reqId}</div></div>
    <div class="info-item"><div class="info-label">Employee</div><div class="info-val">${name} (${empId})</div></div>
    <div class="info-item"><div class="info-label">Department</div><div class="info-val">${dept}</div></div>
    <div class="info-item"><div class="info-label">Repayment</div><div class="info-val">${repayType}</div></div>
    <div class="info-item" style="grid-column:span 2">
      <div class="info-label">Amount Requested</div>
      <div class="info-val big">₹${fmtNum(amount)}</div>
    </div>
    <div class="info-item" style="grid-column:span 2">
      <div class="info-label">Reason</div>
      <div class="info-val">${reason}</div>
    </div>
  `;
}

function closeModal() {
  document.getElementById("approveModal").classList.add("hidden");
  currentRequestId = null;
}

async function approveRequest() {
  const amount  = parseFloat(document.getElementById("approvedAmount").value);
  const remarks = document.getElementById("approveRemarks").value.trim();

  if (!amount || amount <= 0) { showToast("Enter amount to approve.", "error"); return; }

  const btn = document.querySelector(".btn-primary[onclick='approveRequest()']");
  if (btn) { btn.disabled = true; btn.textContent = "Processing..."; }

  try {
    const res  = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "approveRequest",
        requestId: currentRequestId,
        approvedAmount: amount,
        remarks
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`✅ ${data.status}! ₹${fmtNum(amount)} approved.`, "success");
      closeModal();
      loadAll();
    } else {
      showToast("Error: " + data.error, "error");
    }
  } catch (err) {
    showToast("Server error. Try again.", "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "✅ Approve"; }
  }
}

async function rejectRequest() {
  const remarks = document.getElementById("approveRemarks").value.trim();
  if (!confirm("Reject this request?")) return;

  const btn = document.querySelector(".btn-danger[onclick='rejectRequest()']");
  if (btn) { btn.disabled = true; btn.textContent = "Processing..."; }

  try {
    const res  = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "rejectRequest",
        requestId: currentRequestId,
        remarks
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast("❌ Request rejected.", "error");
      closeModal();
      loadAll();
    }
  } catch (err) {
    showToast("Server error. Try again.", "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "❌ Reject"; }
  }
}

// =============================================
// RECOVERY
// =============================================
async function loadActiveAdvances() {
  try {
    const res  = await fetch(GAS_URL + "?action=getActiveAdvances");
    const data = await res.json();
    if (!data.success) return;

    activeAdvances = data.data;
    const select = document.getElementById("recoveryEmpSelect");
    select.innerHTML = `<option value="">-- Select Employee --</option>`;
    activeAdvances.forEach(emp => {
      select.innerHTML += `<option value="${emp.empId}">${emp.empId} — ${emp.empName} — ₹${fmtNum(emp.balanceDue)} pending</option>`;
    });

    if (activeAdvances.length === 0) {
      select.innerHTML = `<option value="">✅ No pending balance</option>`;
    }
    if (isBulkOpen()) renderBulkTable();
  } catch (err) {}
}

function onEmpSelected() {
  const empId   = document.getElementById("recoveryEmpSelect").value;
  const infoBox = document.getElementById("empBalanceInfo");
  const form    = document.getElementById("recoveryForm");

  if (!empId) {
    infoBox.classList.add("hidden");
    form.classList.add("hidden");
    return;
  }

  const emp = activeAdvances.find(e => String(e.empId).trim() === String(empId).trim());
  if (!emp) return;

  document.getElementById("balEmpId").textContent     = emp.empId + " — " + emp.empName;
  document.getElementById("balTaken").textContent     = "₹" + fmtNum(emp.totalTaken);
  document.getElementById("balRecovered").textContent = "₹" + fmtNum(emp.totalRecovered);
  document.getElementById("balDue").textContent       = "₹" + fmtNum(emp.balanceDue);

  document.getElementById("recoveryAmount").value = "";
  document.getElementById("recoveryRemarks").value = "";
  document.querySelectorAll('input[name="payType"]').forEach(r => r.checked = false);

  infoBox.classList.remove("hidden");
  form.classList.remove("hidden");
}

async function submitRecovery() {
  const empId   = document.getElementById("recoveryEmpSelect").value;
  const amount  = parseFloat(document.getElementById("recoveryAmount").value);
  const payType = document.querySelector('input[name="payType"]:checked');
  const remarks = document.getElementById("recoveryRemarks").value.trim();

  if (!empId)              { showToast("Please select an employee.", "error"); return; }
  if (!amount || amount <= 0) { showToast("Please enter a valid amount.", "error"); return; }
  if (!payType)            { showToast("Please select payment type.", "error"); return; }

  const emp = activeAdvances.find(e => String(e.empId).trim() === String(empId).trim());
  if (!emp) { showToast("Employee not found.", "error"); return; }

  if (amount > parseFloat(emp.balanceDue)) {
    showToast(`Amount exceeds balance! Max: ₹${fmtNum(emp.balanceDue)}`, "error");
    return;
  }

  const btn = document.querySelector(".btn-primary[onclick='submitRecovery()']");
  if (btn) { btn.disabled = true; btn.textContent = "Recording..."; }

  try {
    const res  = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "addRecovery",
        empId:       String(empId),
        amount:      amount,
        paymentType: payType.value,
        remarks:     remarks
      })
    });
    const data = await res.json();

    if (data.success) {
      if (data.cleared) {
        showToast(`🎉 ₹${fmtNum(amount)} recorded! Balance cleared — ${emp.empName} removed from list.`, "success");
      } else {
        showToast(`✅ ₹${fmtNum(amount)} recorded! Remaining balance: ₹${fmtNum(data.balanceDue)}`, "success");
      }
      document.getElementById("recoveryEmpSelect").value = "";
      document.getElementById("empBalanceInfo").classList.add("hidden");
      document.getElementById("recoveryForm").classList.add("hidden");
      loadAll();
    } else {
      showToast("Error: " + (data.error || "Something went wrong."), "error");
    }
  } catch (err) {
    showToast("Server error. Try again.", "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "✅ Record Recovery"; }
  }
}

// =============================================
// BULK RECOVERY
// =============================================
function setRecoveryMode(mode) {
  document.getElementById("recoverySingle").classList.toggle("hidden", mode !== "single");
  document.getElementById("recoveryBulk").classList.toggle("hidden", mode !== "bulk");
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  if (mode === "bulk") renderBulkTable();
}

function isBulkOpen() {
  const el = document.getElementById("recoveryBulk");
  return el && !el.classList.contains("hidden");
}

function escHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderBulkTable() {
  const box = document.getElementById("bulkTable");
  if (!activeAdvances.length) {
    box.innerHTML = `<div class="empty-state"><span class="empty-icon">✅</span>No pending balance.</div>`;
    updateBulkTotal();
    return;
  }
  const defType = document.getElementById("bulkPayTypeAll").value;
  box.innerHTML = `
    <table class="data-table bulk-table">
      <thead>
        <tr>
          <th><input type="checkbox" id="bulkCheckAll" onchange="toggleAllBulk(this.checked)" /></th>
          <th>Emp ID</th><th>Name</th><th>Balance Due</th>
          <th>Amount (₹)</th><th>Payment Type</th><th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${activeAdvances.map((e, i) => `
          <tr data-idx="${i}">
            <td><input type="checkbox" class="bulk-check" /></td>
            <td><strong>${escHtml(e.empId)}</strong></td>
            <td>${escHtml(e.empName)}</td>
            <td class="bal-due">₹${fmtNum(e.balanceDue)}</td>
            <td><input type="number" class="form-input bulk-amt" min="1" placeholder="0" oninput="updateBulkTotal()" /></td>
            <td>
              <select class="form-input form-select bulk-type">
                <option value="Salary Deduct" ${defType === "Salary Deduct" ? "selected" : ""}>Salary Deduct</option>
                <option value="Cash" ${defType === "Cash" ? "selected" : ""}>Cash</option>
              </select>
            </td>
            <td><input type="text" class="form-input bulk-remarks" placeholder="Optional..." /></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
  updateBulkTotal();
}

function toggleAllBulk(checked) {
  document.querySelectorAll(".bulk-check").forEach(c => c.checked = checked);
}

function applyPayTypeAll() {
  const v = document.getElementById("bulkPayTypeAll").value;
  document.querySelectorAll(".bulk-type").forEach(s => s.value = v);
}

function fillFullBalance() {
  const rows = [...document.querySelectorAll(".bulk-table tbody tr")].filter(tr => tr.querySelector(".bulk-check").checked);
  if (!rows.length) { showToast("Pehle employees tick karo.", "error"); return; }
  rows.forEach(tr => {
    const emp = activeAdvances[tr.dataset.idx];
    tr.querySelector(".bulk-amt").value = parseFloat(emp.balanceDue) || 0;
  });
  updateBulkTotal();
}

// Validate + total — har input change pe chalta hai
function updateBulkTotal() {
  let total = 0, count = 0;
  const errors = [];

  document.querySelectorAll(".bulk-table tbody tr").forEach(tr => {
    const emp = activeAdvances[tr.dataset.idx];
    const raw = tr.querySelector(".bulk-amt").value.trim();
    const amt = parseFloat(raw);
    let bad = false;

    if (raw !== "") {
      if (!(amt > 0)) { bad = true; errors.push(`${emp.empId}: amount galat`); }
      else if (amt > parseFloat(emp.balanceDue)) { bad = true; errors.push(`${emp.empId}: balance ₹${fmtNum(emp.balanceDue)} se zyada`); }
      else { total += amt; count++; }
    }
    tr.classList.toggle("row-error", bad);
  });

  document.getElementById("bulkTotal").textContent = "₹" + fmtNum(total);
  document.getElementById("bulkCount").textContent = count ? `(${count} employees)` : "";
  document.getElementById("bulkError").textContent = errors.join(" | ");
  document.getElementById("bulkSubmitBtn").disabled = errors.length > 0 || count === 0;
  return { total, count, ok: errors.length === 0 };
}

function getBulkEntries() {
  const entries = [];
  document.querySelectorAll(".bulk-table tbody tr").forEach(tr => {
    const raw = tr.querySelector(".bulk-amt").value.trim();
    if (raw === "") return;
    const emp = activeAdvances[tr.dataset.idx];
    entries.push({
      empId:       String(emp.empId),
      amount:      parseFloat(raw),
      paymentType: tr.querySelector(".bulk-type").value,
      remarks:     tr.querySelector(".bulk-remarks").value.trim()
    });
  });
  return entries;
}

async function submitBulkRecovery() {
  const { total, count, ok } = updateBulkTotal();
  if (!ok || !count) return;
  if (!confirm(`${count} employees ki recovery, total ₹${fmtNum(total)} — record karein?`)) return;

  const btn = document.getElementById("bulkSubmitBtn");
  btn.disabled = true; btn.textContent = "Recording...";

  try {
    const res = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "addRecoveryBulk", entries: getBulkEntries() })
    });
    const data = await res.json();

    if (data.success) {
      let msg = `✅ ${data.count} entries recorded — ₹${fmtNum(data.total)}`;
      if (data.cleared && data.cleared.length) msg += ` | 🎉 Clear: ${data.cleared.join(", ")}`;
      showToast(msg, "success");
      await loadAll();          // loadActiveAdvances bulk table ko fresh render kar dega
    } else {
      const extra = data.errors && data.errors.length ? " — " + data.errors.join(" | ") : "";
      showToast("Error: " + (data.error || "Something went wrong.") + extra, "error");
    }
  } catch (err) {
    showToast("Server error. Try again.", "error");
  } finally {
    btn.textContent = "✅ Record All";
    updateBulkTotal();
  }
}

// =============================================
// BALANCE TABLE
// =============================================
async function loadBalance() {
  try {
    const res  = await fetch(GAS_URL + "?action=getBalance");
    const data = await res.json();
    if (!data.success) return;

    const rows = data.data;
    const container = document.getElementById("balanceTable");

    if (rows.length === 0) {
      container.innerHTML = `<div class="loading-msg">No data found.</div>`;
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Emp ID</th><th>Name</th><th>Department</th>
            <th>Total Advance</th><th>Total Recovered</th><th>Balance Due</th><th>Last Updated</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${r.empId}</td>
              <td><strong>${r.empName}</strong></td>
              <td>${r.dept}</td>
              <td>₹${fmtNum(r.totalTaken)}</td>
              <td>₹${fmtNum(r.totalRecovered)}</td>
              <td class="${parseFloat(r.balanceDue) > 0 ? 'bal-due' : 'bal-nil'}">
                ${parseFloat(r.balanceDue) > 0 ? '₹' + fmtNum(r.balanceDue) : '✅ NIL'}
              </td>
              <td>${formatDate(r.lastUpdated)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } catch (err) {}
}

// =============================================
// ALL REQUESTS TABLE
// =============================================
async function loadAllRequests() {
  try {
    const res  = await fetch(GAS_URL + "?action=getAllRequests");
    const data = await res.json();
    if (!data.success) return;

    const rows = data.data;
    const container = document.getElementById("historyTable");

    if (rows.length === 0) {
      container.innerHTML = `<div class="loading-msg">No requests found.</div>`;
      return;
    }

    const statusPill = s => {
      if (s === "Approved")         return `<span class="pill pill-approved">Approved</span>`;
      if (s === "Partial Approved") return `<span class="pill pill-partial">Partial</span>`;
      if (s === "Rejected")         return `<span class="pill pill-rejected">Rejected</span>`;
      return `<span class="pill pill-pending">Pending</span>`;
    };

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th><th>Date</th><th>Name</th><th>Dept</th>
            <th>Requested</th><th>Approved</th><th>Status</th><th>Remarks</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td><strong>${r["Request ID"]}</strong></td>
              <td>${formatDate(r["Timestamp"])}</td>
              <td>${r["Employee Name"]}<br><span style="font-size:11px;color:var(--muted)">${r["Employee ID"]}</span></td>
              <td>${r["Department"]}</td>
              <td>₹${fmtNum(r["Amount Requested"])}</td>
              <td>${r["Approved Amount"] ? "₹" + fmtNum(r["Approved Amount"]) : "—"}</td>
              <td>${statusPill(r["Status"])}</td>
              <td style="max-width:150px;white-space:normal;font-size:12px">${r["Remarks"] || "—"}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  } catch (err) {}
}

// =============================================
// HELPERS
// =============================================
function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-IN");
}

function formatDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d)) return val;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function showToast(msg, type = "") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast" + (type ? " " + type : "");
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 4000);
}

document.getElementById("approveModal").addEventListener("click", function(e) {
  if (e.target === this) closeModal();
});

// =============================================
// EMPLOYEE SEARCH TAB
// =============================================
let EMP_ROWS = [];

// Balance data se datalist bharo (loadBalance ke saath refresh hota rahega)
async function buildEmpList() {
  try {
    const res  = await fetch(GAS_URL + "?action=getBalance");
    const data = await res.json();
    if (!data.success) return;
    EMP_ROWS = data.data || [];
    const dl = document.getElementById("empList");
    if (dl) dl.innerHTML = EMP_ROWS.map(r =>
      `<option value="${r.empId} — ${r.empName}"></option>`).join("");
  } catch (err) {}
}

function resolveEmpId(raw) {
  raw = (raw || "").trim();
  if (!raw) return null;
  const first = raw.split("—")[0].trim();
  let row = EMP_ROWS.find(r => String(r.empId).trim().toLowerCase() === first.toLowerCase());
  if (row) return row.empId;
  row = EMP_ROWS.find(r => String(r.empId).trim().toLowerCase() === raw.toLowerCase());
  if (row) return row.empId;
  row = EMP_ROWS.find(r => String(r.empName).trim().toLowerCase() === raw.toLowerCase());
  if (row) return row.empId;
  row = EMP_ROWS.find(r => String(r.empName).toLowerCase().includes(raw.toLowerCase()));
  return row ? row.empId : null;
}

async function searchEmployee() {
  const empId = resolveEmpId(document.getElementById("empSearch").value);
  if (!empId) { showToast("Employee nahi mila.", "error"); return; }
  const detail = document.getElementById("empDetail");
  detail.classList.remove("hidden");
  detail.innerHTML = `<div class="loading-msg">Loading history...</div>`;
  try {
    const res  = await fetch(GAS_URL + "?action=getEmployeeDetail&empId=" + encodeURIComponent(empId));
    const data = await res.json();
    if (!data.success) { showToast("History load nahi hui.", "error"); return; }
    renderEmpDetail(data);
  } catch (err) {
    showToast("Server error.", "error");
    detail.innerHTML = `<div class="loading-msg">Error loading history.</div>`;
  }
}

function renderEmpDetail(d) {
  const s = d.summary || {}, reqs = d.requests || [], recs = d.recovery || [];
  const detail = document.getElementById("empDetail");

  const summaryHTML = `
    <div class="emp-summary">
      <div class="box"><div class="l">Employee</div><div class="v">${s.empName || "—"}</div></div>
      <div class="box"><div class="l">Emp ID</div><div class="v">${s.empId || "—"}</div></div>
      <div class="box"><div class="l">Department</div><div class="v">${s.dept || "—"}</div></div>
      <div class="box"><div class="l">Total Advance</div><div class="v">₹${fmtNum(s.totalTaken)}</div></div>
      <div class="box"><div class="l">Recovered</div><div class="v">₹${fmtNum(s.totalRecovered)}</div></div>
      <div class="box"><div class="l">Balance Due</div><div class="v" style="color:${(parseFloat(s.balanceDue)||0)>0?'var(--red,#e02424)':'var(--green,#0e9f6e)'}">₹${fmtNum(s.balanceDue)}</div></div>
    </div>`;

  const pill = st => {
    st = String(st || "").trim();
    if (st === "Approved")         return `<span class="pill pill-approved">Approved</span>`;
    if (st === "Partial Approved") return `<span class="pill pill-partial">Partial</span>`;
    if (st === "Rejected")         return `<span class="pill pill-rejected">Rejected</span>`;
    return `<span class="pill pill-pending">Pending</span>`;
  };

  let advHTML = `<div class="detail-section"><h4>💰 Advance Liya (Requests)</h4>`;
  if (reqs.length) {
    advHTML += `<div class="table-wrap"><table class="data-table"><thead><tr>
      <th>Req ID</th><th>Date</th><th>Requested</th><th>Approved</th><th>Status</th><th>Reason</th>
      </tr></thead><tbody>` +
      reqs.map(r => `<tr>
        <td>${r.requestId}</td>
        <td>${formatDate(r.timestamp)}</td>
        <td>₹${fmtNum(r.amountRequested)}</td>
        <td>${(r.approvedAmount !== "" && r.approvedAmount != null) ? "₹" + fmtNum(r.approvedAmount) : "—"}</td>
        <td>${pill(r.status)}</td>
        <td style="max-width:200px;white-space:normal;font-size:12px">${r.reason || "—"}</td>
      </tr>`).join("") + `</tbody></table></div>`;
  } else { advHTML += `<div class="loading-msg">Koi advance request nahi.</div>`; }
  advHTML += `</div>`;

  let depHTML = `<div class="detail-section"><h4>✅ Deposit / Recovery</h4>`;
  if (recs.length) {
    depHTML += `<div class="table-wrap"><table class="data-table"><thead><tr>
      <th>Rec ID</th><th>Date</th><th>Amount Paid</th><th>Payment Type</th><th>Against Req</th><th>Remarks</th>
      </tr></thead><tbody>` +
      recs.map(r => `<tr>
        <td>${r.recoveryId}</td>
        <td>${formatDate(r.date)}</td>
        <td>₹${fmtNum(r.amountPaid)}</td>
        <td>${r.paymentType || "—"}</td>
        <td>${r.requestId || "—"}</td>
        <td style="max-width:200px;white-space:normal;font-size:12px">${r.remarks || "—"}</td>
      </tr>`).join("") + `</tbody></table></div>`;
  } else { depHTML += `<div class="loading-msg">Koi deposit nahi hua abhi.</div>`; }
  depHTML += `</div>`;

  detail.innerHTML = summaryHTML + advHTML + depHTML;
}

function clearEmpSearch() {
  document.getElementById("empSearch").value = "";
  const detail = document.getElementById("empDetail");
  detail.classList.add("hidden");
  detail.innerHTML = "";
}

document.addEventListener("keydown", e => {
  if (e.key === "Enter" && document.getElementById("tab-empsearch")?.classList.contains("active")) {
    searchEmployee();
  }
});
