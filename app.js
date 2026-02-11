const STORAGE_KEY = "flowbudget-transactions";

const categories = {
  expense: ["식비", "교통", "쇼핑", "구독", "취미", "기타"],
  income: ["월급", "보너스", "부수입", "환급", "기타"],
};

const form = document.getElementById("entryForm");
const typeEl = document.getElementById("type");
const categoryEl = document.getElementById("category");
const amountEl = document.getElementById("amount");
const dateEl = document.getElementById("date");
const noteEl = document.getElementById("note");
const historyList = document.getElementById("historyList");
const filterType = document.getElementById("filterType");
const chart = document.getElementById("chart");
const chartMonth = document.getElementById("chartMonth");
const insight = document.getElementById("insight");

const incomeTotalEl = document.getElementById("incomeTotal");
const expenseTotalEl = document.getElementById("expenseTotal");
const balanceTotalEl = document.getElementById("balanceTotal");
const spendScoreEl = document.getElementById("spendScore");

const seedBtn = document.getElementById("seedDemo");
const clearBtn = document.getElementById("clearAll");
const itemTemplate = document.getElementById("historyItemTemplate");

const money = (value) => `₩${Math.round(value).toLocaleString("ko-KR")}`;

const today = new Date();
dateEl.value = today.toISOString().split("T")[0];

let transactions = loadTransactions();

function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function hydrateCategories(type) {
  categoryEl.innerHTML = "";
  categories[type].forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryEl.append(option);
  });
}

function getCurrentMonthTransactions() {
  const monthKey = new Date().toISOString().slice(0, 7);
  return transactions.filter((tx) => tx.date.startsWith(monthKey));
}

function renderSummary() {
  const monthTransactions = getCurrentMonthTransactions();
  const income = monthTransactions.filter((tx) => tx.type === "income").reduce((sum, tx) => sum + tx.amount, 0);
  const expense = monthTransactions.filter((tx) => tx.type === "expense").reduce((sum, tx) => sum + tx.amount, 0);
  const balance = income - expense;

  incomeTotalEl.textContent = money(income);
  expenseTotalEl.textContent = money(expense);
  balanceTotalEl.textContent = money(balance);
  balanceTotalEl.className = balance >= 0 ? "income" : "expense";

  const todayKey = new Date().toISOString().slice(0, 10);
  const todaySpend = transactions
    .filter((tx) => tx.type === "expense" && tx.date === todayKey)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const score = Math.max(0, Math.min(100, 100 - Math.floor(todaySpend / 1000)));
  spendScoreEl.textContent = `${score}점`;

  if (todaySpend === 0) {
    insight.textContent = "오늘은 아직 지출이 없어요. 좋은 흐름을 시작해보세요 ✨";
  } else if (todaySpend <= 30000) {
    insight.textContent = `오늘 지출 ${money(todaySpend)}! 아주 균형 잡힌 소비를 하고 있어요.`;
  } else if (todaySpend <= 70000) {
    insight.textContent = `오늘 지출 ${money(todaySpend)}. 괜찮지만 저녁 소비를 조금만 줄여보면 더 좋아요.`;
  } else {
    insight.textContent = `오늘 지출 ${money(todaySpend)}. 내일은 목표 예산을 정해 챌린지해보는 건 어떨까요?`;
  }
}

function renderChart() {
  chart.innerHTML = "";
  const monthTransactions = getCurrentMonthTransactions().filter((tx) => tx.type === "expense");

  chartMonth.textContent = `${new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long" })}`;

  if (monthTransactions.length === 0) {
    chart.innerHTML = '<p class="empty">이번 달 지출 데이터가 없어요.</p>';
    return;
  }

  const totals = monthTransactions.reduce((acc, tx) => {
    acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
    return acc;
  }, {});

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const max = entries[0][1];

  entries.forEach(([category, value]) => {
    const row = document.createElement("div");
    row.className = "bar-row";

    const label = document.createElement("span");
    label.textContent = category;

    const track = document.createElement("div");
    track.className = "bar-track";

    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.transform = `scaleX(${value / max})`;

    const amount = document.createElement("strong");
    amount.textContent = `${Math.round((value / max) * 100)}%`;

    track.append(fill);
    row.append(label, track, amount);
    chart.append(row);
  });
}

function renderHistory() {
  historyList.innerHTML = "";
  const selected = filterType.value;

  const filtered = [...transactions]
    .filter((tx) => (selected === "all" ? true : tx.type === selected))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (filtered.length === 0) {
    historyList.innerHTML = '<li class="empty">표시할 거래 내역이 없습니다.</li>';
    return;
  }

  filtered.forEach((tx) => {
    const clone = itemTemplate.content.firstElementChild.cloneNode(true);
    clone.querySelector(".history-title").textContent = `${tx.category} · ${tx.note || "메모 없음"}`;
    clone.querySelector(".history-date").textContent = tx.date;

    const amountNode = clone.querySelector(".history-amount");
    amountNode.textContent = `${tx.type === "income" ? "+" : "-"}${money(tx.amount)}`;
    amountNode.classList.add(tx.type);

    clone.querySelector(".icon-btn").addEventListener("click", () => {
      transactions = transactions.filter((item) => item.id !== tx.id);
      persistAndRender();
    });

    historyList.append(clone);
  });
}

function persistAndRender() {
  saveTransactions();
  renderSummary();
  renderChart();
  renderHistory();
}

typeEl.addEventListener("change", (e) => {
  hydrateCategories(e.target.value);
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const amount = Number(amountEl.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    amountEl.focus();
    return;
  }

  transactions.push({
    id: crypto.randomUUID(),
    type: typeEl.value,
    category: categoryEl.value,
    amount,
    date: dateEl.value,
    note: noteEl.value.trim(),
  });

  noteEl.value = "";
  amountEl.value = "";
  persistAndRender();
});

filterType.addEventListener("change", renderHistory);

seedBtn.addEventListener("click", () => {
  const now = new Date();
  const baseMonth = now.toISOString().slice(0, 7);
  transactions = [
    { id: crypto.randomUUID(), type: "income", category: "월급", amount: 3200000, date: `${baseMonth}-01`, note: "월급" },
    { id: crypto.randomUUID(), type: "expense", category: "식비", amount: 14000, date: `${baseMonth}-02`, note: "샌드위치" },
    { id: crypto.randomUUID(), type: "expense", category: "구독", amount: 10900, date: `${baseMonth}-04`, note: "음악" },
    { id: crypto.randomUUID(), type: "expense", category: "교통", amount: 2700, date: `${baseMonth}-05`, note: "버스" },
    { id: crypto.randomUUID(), type: "expense", category: "쇼핑", amount: 59000, date: `${baseMonth}-06`, note: "운동복" },
    { id: crypto.randomUUID(), type: "income", category: "부수입", amount: 180000, date: `${baseMonth}-07`, note: "프리랜서" },
  ];
  persistAndRender();
});

clearBtn.addEventListener("click", () => {
  transactions = [];
  persistAndRender();
});

hydrateCategories(typeEl.value);
persistAndRender();
