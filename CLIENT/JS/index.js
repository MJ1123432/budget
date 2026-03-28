const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const API_URL = isLocal ? "http://localhost:3000/api/budget" : "/api/budget";
const VERIFY_URL = isLocal ? "http://localhost:3000/api/verify" : "/api/verify";

let appData = { totalCollected: 0, expenses: [] };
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

async function fetchData() {
  try {
    const response = await fetch(API_URL);
    appData = await response.json();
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
}

async function saveToDatabase(newData, newPassword = null) {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: adminPassword, newData, newPassword }),
    });

    const result = await response.json();
    if (result.success) {
      appData = result.record;
      renderUI();
      showToast("Database updated successfully!", "success");
      return true;
    } else {
      showToast(result.error, "error");
      return false;
    }
  } catch (error) {
    showToast("Server error", "error");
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

// View password for Login Modal
togglePasswordBtn.addEventListener("click", () => {
  const type =
    passInput.getAttribute("type") === "password" ? "text" : "password";
  passInput.setAttribute("type", type);
  togglePasswordBtn.innerText = type === "password" ? "👁️" : "🙈";
});

// View password for Change Password sidebar section
const newAdminPassword = document.getElementById("newAdminPassword");
const toggleNewPasswordBtn = document.getElementById("toggleNewPasswordBtn");

toggleNewPasswordBtn.addEventListener("click", () => {
  const type =
    newAdminPassword.getAttribute("type") === "password" ? "text" : "password";
  newAdminPassword.setAttribute("type", type);
  toggleNewPasswordBtn.innerText = type === "password" ? "👁️" : "🙈";
});

// Main Header Button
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
document.getElementById("addExpenseBtn").addEventListener("click", async () => {
  const name = document.getElementById("newExpenseName").value.trim();
  const target = parseFloat(document.getElementById("newExpenseTarget").value);

  if (!name || isNaN(target) || target <= 0)
    return showToast("Enter valid name/target.", "error");

  const newData = { ...appData };
  newData.expenses.push({
    id: Date.now().toString(),
    name: name,
    target: target,
    current: 0,
  });

  if (await saveToDatabase(newData)) {
    document.getElementById("newExpenseName").value = "";
    document.getElementById("newExpenseTarget").value = "";
  }
});

document.getElementById("allocateBtn").addEventListener("click", async () => {
  const expenseId = document.getElementById("expenseSelect").value;
  const amount = parseFloat(document.getElementById("allocateAmount").value);
  const action = document.getElementById("allocateAction").value;

  if (!expenseId) return showToast("Select an expense.", "error");
  if (isNaN(amount) || amount <= 0)
    return showToast("Enter a valid amount.", "error");

  const newData = { ...appData };
  const index = newData.expenses.findIndex((e) => e.id === expenseId);

  if (index !== -1) {
    if (action === "add") newData.expenses[index].current += amount;
    else
      newData.expenses[index].current = Math.max(
        0,
        newData.expenses[index].current - amount,
      );

    if (await saveToDatabase(newData))
      document.getElementById("allocateAmount").value = "";
  }
});

document
  .getElementById("updateFundsBtn")
  .addEventListener("click", async () => {
    const amount = parseFloat(document.getElementById("addFunds").value);
    const action = document.getElementById("totalAction").value;

    if (isNaN(amount) || amount < 0)
      return showToast("Enter a valid amount.", "error");

    const newData = { ...appData };

    if (action === "add") newData.totalCollected += amount;
    else if (action === "deduct")
      newData.totalCollected = Math.max(0, newData.totalCollected - amount);
    else if (action === "set") newData.totalCollected = Math.max(0, amount);

    if (await saveToDatabase(newData))
      document.getElementById("addFunds").value = "";
  });

document.getElementById("resetTotalBtn").addEventListener("click", async () => {
  if (confirm("Are you sure you want to clear the total amount collected?")) {
    const newData = { ...appData };
    newData.totalCollected = 0;
    if (await saveToDatabase(newData))
      document.getElementById("addFunds").value = "";
  }
});

document.getElementById("expensesList").addEventListener("click", async (e) => {
  const deleteBtn = e.target.closest(".delete-btn");
  if (deleteBtn) {
    const expenseId = deleteBtn.getAttribute("data-id");
    if (confirm("Do you want to delete this?")) {
      const newData = { ...appData };
      newData.expenses = newData.expenses.filter((exp) => exp.id !== expenseId);
      await saveToDatabase(newData);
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
