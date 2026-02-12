// Simple context-aware corporate knowledge assistant

// -----------------------
// Knowledge base
// -----------------------

const knowledgeBase = [
  // HR
  {
    id: "hr-annual-leave",
    question: "How do I apply for annual leave?",
    answer:
      "You can apply for annual leave through the HR portal under 'Time & Attendance' → 'Leave Request'. Submit your dates at least 5 working days in advance and ensure your manager approves the request in the system.\n\nIf your team uses an additional tracker (e.g., project planner), remember to update that as well.",
    category: "HR",
    tags: ["annual leave", "vacation", "time off", "holiday", "hr portal"],
  },
  {
    id: "hr-casual-leave",
    question: "What is the process for casual leave?",
    answer:
      "Casual leave is intended for short, unplanned absences. Inform your manager as soon as possible, then record the leave in the HR portal under 'Time & Attendance' → 'Leave Request' and choose 'Casual Leave' as the type. For same-day requests, please also notify your team via your usual communication channel.",
    category: "HR",
    tags: ["casual leave", "unplanned leave", "time off"],
  },
  {
    id: "hr-sick-leave",
    question: "How do I record sick leave?",
    answer:
      "For sick leave, notify your manager at the start of the day where possible. When you return, submit a sick leave entry in the HR portal under 'Time & Attendance' → 'Leave Request' and attach a medical certificate if your absence was longer than 2 days, or where required by local policy.",
    category: "HR",
    tags: ["sick leave", "medical leave", "illness"],
  },

  // IT
  {
    id: "it-password-reset",
    question: "How can I reset my corporate password?",
    answer:
      "You can reset your corporate password using the self-service password reset portal. From the login page, select 'Forgot Password' and follow the prompts to verify your identity (usually via SMS or email). If you are locked out or the portal fails, contact the IT service desk and provide your employee ID.",
    category: "IT",
    tags: ["password", "reset", "login", "account", "locked out"],
  },
  {
    id: "it-vpn-access",
    question: "How do I get VPN access?",
    answer:
      "VPN access is granted based on role and business need. Raise a request in the IT service desk portal under the 'Access' category, selecting 'VPN/Remote Access'. Your manager will receive an approval request. Once approved, follow the VPN setup guide on the IT portal to install the client and configure your profile.",
    category: "IT",
    tags: ["vpn", "remote", "access", "work from home", "network"],
  },
  {
    id: "it-laptop-issues",
    question: "What should I do if my laptop is not working properly?",
    answer:
      "First, try a full restart and ensure you have installed pending updates. If the issue persists, raise a ticket via the IT service desk with a clear description of the problem, any error messages, and screenshots if possible. For urgent issues that block your work, also call the IT support hotline.",
    category: "IT",
    tags: ["laptop", "hardware", "issue", "support", "it ticket"],
  },

  // Finance
  {
    id: "fin-reimbursements",
    question: "How do I submit an expense reimbursement?",
    answer:
      "Submit reimbursements through the Finance/Expenses portal. Create a new claim, select the appropriate expense category, upload scanned receipts, and provide business justification. Claims should normally be submitted within 30 days of the expense date and approved by your manager before the payroll cutoff.",
    category: "Finance",
    tags: ["reimbursement", "expense", "claim", "finance", "receipt"],
  },
  {
    id: "fin-payroll-date",
    question: "When is the monthly payroll processed?",
    answer:
      "Payroll is typically processed in the last week of each month, with salary credited on the final working day. Any changes to bank details or tax declarations should be submitted at least 10 days before payroll is run.",
    category: "Finance",
    tags: ["payroll", "salary", "pay date", "finance"],
  },

  // General
  {
    id: "gen-working-hours",
    question: "What are the standard working hours?",
    answer:
      "Standard working hours are 9:00–18:00 local time, Monday to Friday, with a typical 1-hour lunch break. Some teams may operate flexible hours; please refer to your team agreement or speak with your manager for specifics.",
    category: "General",
    tags: ["working hours", "office hours", "schedule", "workday"],
  },
  {
    id: "gen-work-from_home",
    question: "What is the work-from-home policy?",
    answer:
      "Work-from-home arrangements depend on your role, location, and team policy. In general, employees may request remote work days through their manager, ensuring coverage for key meetings and customer commitments. For long-term or permanent remote work, a formal arrangement must be documented and approved by HR.",
    category: "General",
    tags: ["work from home", "remote", "hybrid", "policy"],
  },
];

// -----------------------
// Helpers
// -----------------------

function normalize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function tokensForItem(item) {
  const allText = [
    item.question || "",
    item.answer || "",
    ...(item.tags || []),
  ].join(" ");
  return normalize(allText);
}

// Precompute tokens for each item for performance
const itemTokensCache = new Map();
knowledgeBase.forEach((item) => {
  itemTokensCache.set(item.id, tokensForItem(item));
});

// -----------------------
// Context & history
// -----------------------

const history = {
  questions: [],
  maxItems: 6,
};

let selectedCategory = "all";

function addToHistory(entry) {
  history.questions.unshift(entry);
  if (history.questions.length > history.maxItems) {
    history.questions.length = history.maxItems;
  }
}

function renderHistory() {
  const list = document.getElementById("recent-topics-list");
  if (!list) return;

  list.innerHTML = "";

  if (history.questions.length === 0) {
    const li = document.createElement("li");
    li.className = "recent-list__empty";
    li.textContent = "No questions yet";
    list.appendChild(li);
    return;
  }

  history.questions.forEach((h) => {
    const li = document.createElement("li");
    li.className = "recent-list__item";
    li.textContent = h.query;
    list.appendChild(li);
  });
}

// -----------------------
// Scoring & search
// -----------------------

function computeScore(queryTokens, item) {
  if (!queryTokens.length) return 0;

  const tokens = itemTokensCache.get(item.id) || [];
  let score = 0;

  // Base token matches
  queryTokens.forEach((qt) => {
    if (tokens.includes(qt)) {
      score += 2;
    }
  });

  // Category bonus
  if (selectedCategory !== "all" && item.category === selectedCategory) {
    score += 3;
  }

  // Basic history-based context
  history.questions.forEach((h, index) => {
    const weight = Math.max(0.5, 2 - index * 0.3); // recent items have stronger weight
    if (h.category && h.category === item.category) {
      score += 0.5 * weight;
    }
    if (h.tags && h.tags.some((t) => (item.tags || []).includes(t))) {
      score += 0.5 * weight;
    }
  });

  return score;
}

function searchKnowledge(query) {
  const queryTokens = normalize(query);
  const scored = knowledgeBase.map((item) => ({
    item,
    score: computeScore(queryTokens, item),
  }));

  const filtered = scored.filter((entry) => entry.score > 0);

  filtered.sort((a, b) => b.score - a.score);
  return filtered;
}

function confidenceFromScore(score) {
  if (score >= 10) return "High";
  if (score >= 5) return "Medium";
  if (score > 0) return "Low";
  return "Low";
}

// -----------------------
// Suggestions
// -----------------------

function buildSuggestionChips() {
  const container = document.getElementById("suggestions-container");
  if (!container) return;

  container.innerHTML = "";

  const relevantItems = knowledgeBase.filter(
    (item) => selectedCategory === "all" || item.category === selectedCategory
  );

  const scores = relevantItems.map((item) => {
    let suggestionScore = 0;

    history.questions.forEach((h, index) => {
      const weight = Math.max(0.5, 2 - index * 0.3);
      if (h.category === item.category) {
        suggestionScore += 0.7 * weight;
      }
      if (h.itemId === item.id) {
        suggestionScore += 1.2 * weight;
      }
      if (h.tags && h.tags.some((t) => (item.tags || []).includes(t))) {
        suggestionScore += 0.6 * weight;
      }
    });

    // Small base score so we still get variety when history is empty
    suggestionScore += 0.5;

    return { item, suggestionScore };
  });

  scores.sort((a, b) => b.suggestionScore - a.suggestionScore);

  const top = scores.slice(0, 6);

  top.forEach(({ item }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip chip--suggestion";
    btn.textContent = item.question;
    btn.addEventListener("click", () => {
      const input = document.getElementById("question-input");
      if (!input) return;
      input.value = item.question;
      handleAsk();
    });
    container.appendChild(btn);
  });
}

// -----------------------
// Answer rendering
// -----------------------

function setLoading(isLoading) {
  const indicator = document.getElementById("loading-indicator");
  if (!indicator) return;

  if (isLoading) {
    indicator.classList.add("loading-indicator--visible");
    indicator.setAttribute("aria-hidden", "false");
  } else {
    indicator.classList.remove("loading-indicator--visible");
    indicator.setAttribute("aria-hidden", "true");
  }
}

function updateAnswerView(resultEntries, query) {
  const emptyText = document.getElementById("answer-empty-text");
  const answerText = document.getElementById("answer-text");
  const categoryBadge = document.getElementById("answer-category-badge");
  const confidenceBadge = document.getElementById(
    "answer-confidence-badge"
  );
  const relatedList = document.getElementById("related-list");

  if (
    !emptyText ||
    !answerText ||
    !categoryBadge ||
    !confidenceBadge ||
    !relatedList
  ) {
    return;
  }

  relatedList.innerHTML = "";

  if (!resultEntries || resultEntries.length === 0) {
    emptyText.textContent = "No direct match found. Try rephrasing your question or choosing a different category.";
    emptyText.hidden = false;
    answerText.hidden = true;
    categoryBadge.textContent = "";
    confidenceBadge.textContent = "";
    confidenceBadge.className = "badge badge--confidence";

    buildSuggestionChips();
    return;
  }

  const [best, ...rest] = resultEntries;
  const { item, score } = best;

  const confidence = confidenceFromScore(score);

  emptyText.hidden = true;
  answerText.hidden = false;
  answerText.textContent = item.answer;

  categoryBadge.textContent = item.category;

  confidenceBadge.textContent = `${confidence} confidence`;
  confidenceBadge.className = "badge badge--confidence";

  if (confidence === "High") {
    confidenceBadge.classList.add("badge--confidence-high");
  } else if (confidence === "Medium") {
    confidenceBadge.classList.add("badge--confidence-medium");
  } else {
    confidenceBadge.classList.add("badge--confidence-low");
  }

  rest.slice(0, 4).forEach(({ item: relatedItem }) => {
    const li = document.createElement("li");
    li.className = "related-item";

    const q = document.createElement("p");
    q.className = "related-item__question";
    q.textContent = relatedItem.question;

    const meta = document.createElement("span");
    meta.className = "related-item__category";
    meta.textContent = relatedItem.category;

    li.appendChild(q);
    li.appendChild(meta);
    relatedList.appendChild(li);
  });

  addToHistory({
    query,
    category: item.category,
    itemId: item.id,
    tags: item.tags || [],
  });

  renderHistory();
  buildSuggestionChips();
}

// -----------------------
// Event handling
// -----------------------

function handleAsk() {
  const input = document.getElementById("question-input");
  if (!input) return;

  const value = input.value.trim();
  if (!value) {
    updateAnswerView([], "");
    return;
  }

  setLoading(true);

  // Simulate a small delay for UX
  window.setTimeout(() => {
    const results = searchKnowledge(value);
    updateAnswerView(results, value);
    setLoading(false);
  }, 200);
}

function bindCategoryFilters() {
  const buttons = Array.from(
    document.querySelectorAll(".chip--filter[data-category]")
  );

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const category = btn.getAttribute("data-category") || "all";
      selectedCategory = category;

      buttons.forEach((b) => b.classList.remove("chip--active"));
      btn.classList.add("chip--active");

      buildSuggestionChips();
    });
  });
}

function bindAskControls() {
  const askButton = document.getElementById("ask-button");
  const input = document.getElementById("question-input");

  if (askButton) {
    askButton.addEventListener("click", () => {
      handleAsk();
    });
  }

  if (input) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleAsk();
      }
    });
  }
}

// -----------------------
// Initialization
// -----------------------

document.addEventListener("DOMContentLoaded", () => {
  renderHistory();
  bindCategoryFilters();
  bindAskControls();
  buildSuggestionChips();
});

