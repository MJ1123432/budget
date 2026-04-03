const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const API_URL = isLocal ? "http://localhost:3000/api/budget" : "/api/budget";
const VERIFY_URL = isLocal ? "http://localhost:3000/api/verify" : "/api/verify";

let appData = { totalCollected: 0, expenses: [], history: [] };
let isAdmin = false;
let adminPassword = "";

const expenseIconMap = { generic: "🏷️" };
const categoryColors = [
  { text: "#a78bfa", bg: "rgba(167, 139, 250, 0.15)" },
  { text: "#60a5fa", bg: "rgba(96, 165, 250, 0.15)" },
  { text: "#34d399", bg: "rgba(52, 211, 153, 0.15)" },
];

document.addEventListener("DOMContentLoaded", () => {
  fetchData();
  setupPWA();
});

function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerText = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function logActivity(dataObj, message) {
  if (!dataObj.history) dataObj.history = [];

  const dateStr = new Date().toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  dataObj.history.unshift({
    id: Date.now().toString(),
    text: message,
    date: dateStr,
  });
  if (dataObj.history.length > 40) dataObj.history.pop();
}

async function fetchData() {
  try {
    const response = await fetch(API_URL);
    appData = await response.json();
    if (!appData.history) appData.history = [];
    renderUI();
  } catch (error) {
    showToast("Offline Mode: Unable to fetch fresh data", "error");
  }
}

function renderUI() {
  document.getElementById("totalAmount").innerText =
    `₱${appData.totalCollected.toLocaleString()}`;

  const expensesList = document.getElementById("expensesList");
  const expenseSelect = document.getElementById("expenseSelect");
  expensesList.innerHTML = "";
  expenseSelect.innerHTML = '<option value="">-- Select an Expense --</option>';

  appData.expenses.forEach((exp, index) => {
    const percentage = Math.min((exp.current / exp.target) * 100, 100).toFixed(
      1,
    );
    const icon = expenseIconMap[exp.name] || expenseIconMap["generic"];
    const colorSet = categoryColors[index % categoryColors.length];

    let deleteBtnHTML = "";
    if (isAdmin) {
      deleteBtnHTML = `<button class="btn-icon-danger delete-btn" data-id="${exp.id}" title="Delete expense">🗑️</button>`;
    }

    const cardHTML = `
      <div class="category-card" data-id="${exp.id}">
          <div class="left-section">
              <div class="icon-wrap" style="color: ${colorSet.text}; background-color: ${colorSet.bg}">${icon}</div>
              <div class="name-bar-group">
                  <div class="category-name">${exp.name}</div>
                  <div class="progress-bar">
                      <div class="progress-fill" style="width: ${percentage}%"></div>
                  </div>
              </div>
          </div>
          <div class="right-section">
              <div class="category-stats">
                  ${percentage}% | ₱${exp.current.toLocaleString()} / ₱${exp.target.toLocaleString()}
              </div>
              ${deleteBtnHTML}
          </div>
      </div>
    `;

    expensesList.insertAdjacentHTML("beforeend", cardHTML);

    const option = document.createElement("option");
    option.value = exp.id;
    option.innerText = exp.name;
    expenseSelect.appendChild(option);
  });

  const historyList = document.getElementById("historyList");
  const clearBtn = document.getElementById("clearHistoryBtn");
  historyList.innerHTML = "";

  if (appData.history.length === 0) {
    historyList.innerHTML =
      '<div class="history-empty">No recent activity yet.</div>';
    clearBtn.style.display = "none"; // Hide clear button if empty
  } else {
    clearBtn.style.display = "block"; // Show clear button
    appData.history.forEach((item) => {
      historyList.insertAdjacentHTML(
        "beforeend",
        `
              <div class="history-item" data-id="${item.id}">
                  <div class="history-content">
                      <span class="history-text">${item.text}</span>
                      <span class="history-date">${item.date}</span>
                  </div>
                  <button class="delete-history-btn" title="Remove this record">✖</button>
              </div>
          `,
      );
    });
  }
}

async function saveToDatabase(newData, newPassword = null) {
  const backupData = JSON.parse(JSON.stringify(appData));
  appData = newData;
  renderUI();

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: adminPassword, newData, newPassword }),
    });

    const result = await response.json();
    if (result.success) {
      appData = result.record;
      if (!appData.history) appData.history = [];
      return true;
    } else {
      appData = backupData;
      renderUI();
      showToast(result.error, "error");
      return false;
    }
  } catch (error) {
    appData = backupData;
    renderUI();
    showToast("Server error. Reverted changes.", "error");
    return false;
  }
}

// --- Sidebar Menu Logic ---
const adminSidebar = document.getElementById("adminSidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");

function toggleSidebar(forceState) {
  const isOpen =
    typeof forceState === "boolean"
      ? forceState
      : !adminSidebar.classList.contains("open");
  if (isOpen) {
    adminSidebar.classList.add("open");
    sidebarOverlay.classList.add("active");
    document.body.style.overflow = "hidden";
  } else {
    adminSidebar.classList.remove("open");
    sidebarOverlay.classList.remove("active");
    document.body.style.overflow = "";
  }
}

document
  .getElementById("closeSidebarBtn")
  .addEventListener("click", () => toggleSidebar(false));
sidebarOverlay.addEventListener("click", () => toggleSidebar(false));

// --- Login / Password Toggles Logic ---
const loginModal = document.getElementById("loginModal");
const passInput = document.getElementById("adminPasswordInput");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");

togglePasswordBtn.addEventListener("click", () => {
  const type =
    passInput.getAttribute("type") === "password" ? "text" : "password";
  passInput.setAttribute("type", type);
  togglePasswordBtn.innerText = type === "password" ? "👁️" : "🙈";
});

const newAdminPassword = document.getElementById("newAdminPassword");
const toggleNewPasswordBtn = document.getElementById("toggleNewPasswordBtn");

toggleNewPasswordBtn.addEventListener("click", () => {
  const type =
    newAdminPassword.getAttribute("type") === "password" ? "text" : "password";
  newAdminPassword.setAttribute("type", type);
  toggleNewPasswordBtn.innerText = type === "password" ? "👁️" : "🙈";
});

document.getElementById("adminBtn").addEventListener("click", () => {
  if (!isAdmin) {
    loginModal.classList.remove("hidden");
    passInput.value = "";
    passInput.setAttribute("type", "password");
    togglePasswordBtn.innerText = "👁️";
    passInput.focus();
  } else {
    toggleSidebar(true);
  }
});

document.getElementById("cancelLoginBtn").addEventListener("click", () => {
  loginModal.classList.add("hidden");
});

document
  .getElementById("confirmLoginBtn")
  .addEventListener("click", async () => {
    const enteredPass = passInput.value.trim();
    if (!enteredPass) return showToast("Password cannot be empty", "error");

    try {
      const response = await fetch(VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: enteredPass }),
      });
      const result = await response.json();

      if (result.success) {
        isAdmin = true;
        adminPassword = enteredPass;
        loginModal.classList.add("hidden");
        document.getElementById("adminBtnText").innerText = "Menu";
        showToast("Admin access granted", "success");
        renderUI();
      } else {
        showToast("Incorrect password. Access denied.", "error");
        passInput.value = "";
      }
    } catch (error) {
      showToast("Server not responding", "error");
    }
  });

document.getElementById("logoutBtn").addEventListener("click", () => {
  isAdmin = false;
  adminPassword = "";
  toggleSidebar(false);
  document.getElementById("adminBtnText").innerText = "Login";
  showToast("Logged out successfully", "success");
  renderUI();
});

// --- Admin Actions ---

document.getElementById("addExpenseBtn").addEventListener("click", () => {
  const name = document.getElementById("newExpenseName").value.trim();
  const target = parseFloat(document.getElementById("newExpenseTarget").value);

  if (!name || isNaN(target) || target <= 0)
    return showToast("Enter valid name/target.", "error");

  document.getElementById("newExpenseName").value = "";
  document.getElementById("newExpenseTarget").value = "";

  const newData = { ...appData };
  newData.expenses.push({
    id: Date.now().toString(),
    name: name,
    target: target,
    current: 0,
  });
  logActivity(
    newData,
    `Created new expense goal: ${name} (Target: ₱${target.toLocaleString()})`,
  );

  saveToDatabase(newData);
});

document.getElementById("allocateBtn").addEventListener("click", () => {
  const expenseId = document.getElementById("expenseSelect").value;
  const amount = parseFloat(document.getElementById("allocateAmount").value);
  const action = document.getElementById("allocateAction").value;

  if (!expenseId) return showToast("Select an expense.", "error");
  if (isNaN(amount) || amount <= 0)
    return showToast("Enter a valid amount.", "error");

  const newData = { ...appData };
  const index = newData.expenses.findIndex((e) => e.id === expenseId);

  if (index !== -1) {
    const expName = newData.expenses[index].name;

    if (action === "add") {
      if (newData.totalCollected < amount) {
        return showToast("Not enough funds in the Total Pool!", "error");
      }
      newData.totalCollected -= amount;
      newData.expenses[index].current += amount;
      logActivity(
        newData,
        `Allocated ₱${amount.toLocaleString()} to ${expName}`,
      );
    } else if (action === "deduct") {
      const actualDeducted = Math.min(newData.expenses[index].current, amount);
      newData.expenses[index].current -= actualDeducted;
      newData.totalCollected += actualDeducted;
      logActivity(
        newData,
        `Deducted ₱${actualDeducted.toLocaleString()} from ${expName} (Returned to Pool)`,
      );
    }

    document.getElementById("allocateAmount").value = "";
    saveToDatabase(newData);
  }
});

document.getElementById("updateFundsBtn").addEventListener("click", () => {
  const amount = parseFloat(document.getElementById("addFunds").value);
  const action = document.getElementById("totalAction").value;

  if (isNaN(amount) || amount < 0)
    return showToast("Enter a valid amount.", "error");

  document.getElementById("addFunds").value = "";

  const newData = { ...appData };

  if (action === "add") {
    newData.totalCollected += amount;
    logActivity(newData, `Added ₱${amount.toLocaleString()} to the Total Pool`);
  } else if (action === "deduct") {
    const actualDeducted = Math.min(newData.totalCollected, amount);
    newData.totalCollected -= actualDeducted;
    logActivity(
      newData,
      `Deducted ₱${actualDeducted.toLocaleString()} from the Total Pool`,
    );
  } else if (action === "set") {
    newData.totalCollected = Math.max(0, amount);
    logActivity(
      newData,
      `Set Total Pool to exactly ₱${amount.toLocaleString()}`,
    );
  }

  saveToDatabase(newData);
});

document.getElementById("resetTotalBtn").addEventListener("click", () => {
  if (confirm("Are you sure you want to clear the total amount collected?")) {
    document.getElementById("addFunds").value = "";
    const newData = { ...appData };
    newData.totalCollected = 0;
    logActivity(newData, `Cleared the Total Pool back to ₱0`);
    saveToDatabase(newData);
  }
});

document.getElementById("expensesList").addEventListener("click", (e) => {
  const deleteBtn = e.target.closest(".delete-btn");
  if (deleteBtn) {
    const expenseId = deleteBtn.getAttribute("data-id");
    if (confirm("Do you want to delete this expense goal?")) {
      const newData = { ...appData };
      const expName =
        newData.expenses.find((exp) => exp.id === expenseId)?.name || "Unknown";
      newData.expenses = newData.expenses.filter((exp) => exp.id !== expenseId);
      logActivity(newData, `Deleted expense goal: ${expName}`);
      saveToDatabase(newData);
    }
  }
});

// --- NEW: History Deletion & Clearing Logic ---

// 1. Delete INDIVIDUAL history item
document.getElementById("historyList").addEventListener("click", (e) => {
  const deleteBtn = e.target.closest(".delete-history-btn");
  if (deleteBtn) {
    const historyItem = deleteBtn.closest(".history-item");
    const historyId = historyItem.getAttribute("data-id");

    if (confirm("Remove this record from your history?")) {
      const newData = { ...appData };
      newData.history = newData.history.filter((item) => item.id !== historyId);

      if (isAdmin) {
        // Admin saves it for everyone
        saveToDatabase(newData);
      } else {
        // Member only clears it from their own screen
        appData.history = newData.history;
        renderUI();
        showToast("Record removed from your screen.", "success");
      }
    }
  }
});

// 2. Clear ALL history items
document.getElementById("clearHistoryBtn").addEventListener("click", () => {
  if (appData.history.length === 0) return;

  if (confirm("Are you sure you want to clear the entire history log?")) {
    const newData = { ...appData };
    newData.history = []; // Empty the history array

    if (isAdmin) {
      // Admin saves it for everyone
      saveToDatabase(newData);
    } else {
      // Member only clears it from their own screen
      appData.history = [];
      renderUI();
      showToast("History cleared from your screen.", "success");
    }
  }
});

// Secure Password Change
document
  .getElementById("changePasswordBtn")
  .addEventListener("click", async () => {
    const newPass = newAdminPassword.value.trim();
    if (!newPass) return showToast("Please enter a new password.", "error");

    if (
      confirm(
        "Change master password? You will use this new password next time you log in.",
      )
    ) {
      if (await saveToDatabase(appData, newPass)) {
        adminPassword = newPass;
        newAdminPassword.value = "";
        showToast("Password changed successfully!", "success");
      }
    }
  });

function setupPWA() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("../sw.js")
      .catch((err) => console.log("SW error", err));
  }
}
