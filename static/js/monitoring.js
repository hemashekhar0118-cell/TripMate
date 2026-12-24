/*
 * TripMate AI — monitoring integration.
 * BACKEND TODO: replace endpoint placeholders with actual FastAPI routes and adapt response mapping.
 */
(() => {
  "use strict";
  const API_BASE_URL = ""; // Example: "http://localhost:8000"
  const MONITORING_ENDPOINTS = {
    overview: "/api/monitoring/overview", // TODO: actual overall workflow/status endpoint
    agents: "/api/monitoring/agents",     // TODO: actual agent status endpoint (optional if overview includes agents)
    services: "/api/monitoring/health",   // TODO: actual external service/database health endpoint
    logs: "/api/monitoring/logs"           // TODO: actual execution logs endpoint
  };
  const $ = selector => document.querySelector(selector);
  const statusAliases = { success: "completed", done: "completed", complete: "completed", ok: "completed", healthy: "completed", error: "failed", failure: "failed", in_progress: "running", processing: "running", waiting: "pending" };
  const normaliseStatus = value => {
    const status = String(value || "unknown").toLowerCase().replace(/\s+/g, "_");
    return statusAliases[status] || (["pending", "running", "completed", "failed"].includes(status) ? status : "unknown");
  };
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const statusBadge = status => `<span class="status-badge status-${normaliseStatus(status)}">${escapeHTML(normaliseStatus(status).replace("_", " "))}</span>`;

  async function getJSON(path) {
    const response = await fetch(`${API_BASE_URL}${path}`, { headers: { "Accept": "application/json" } });
    const type = response.headers.get("content-type") || "";
    const data = type.includes("application/json") ? await response.json() : await response.text();
    if (!response.ok) throw new Error(typeof data === "object" ? (data.detail || data.message || `HTTP ${response.status}`) : (data || `HTTP ${response.status}`));
    return data;
  }

  function updateAgentCards(data) {
    const agents = data?.agents || data?.agent_statuses || data || {};
    document.querySelectorAll(".agent-card").forEach(card => {
      const key = card.dataset.agent;
      const agent = agents[key] || agents[`${key}_agent`] || {};
      const status = typeof agent === "string" ? agent : (agent.status || agent.state || "unknown");
      const badge = card.querySelector(".status-badge");
      badge.outerHTML = statusBadge(status);
      card.querySelector(".agent-meta").textContent = typeof agent === "object" ? (agent.message || agent.updated_at || agent.duration || "Status supplied by backend") : "Status supplied by backend";
    });
  }

  function updateServiceCards(data) {
    const services = data?.services || data?.health || data || {};
    const aliases = { database: "postgresql", postgres: "postgresql", aviation_stack: "aviationstack" };
    document.querySelectorAll(".service-card").forEach(card => {
      const key = card.dataset.service;
      const service = services[key] || services[Object.keys(aliases).find(alias => aliases[alias] === key)] || {};
      const status = typeof service === "string" ? service : (service.status || service.state || (service.healthy === true ? "completed" : "unknown"));
      const badge = card.querySelector(".status-badge");
      badge.outerHTML = statusBadge(status);
      if (typeof service === "object" && service.message) card.querySelector("p").textContent = service.message;
    });
  }

  function updateLogs(data) {
    const logs = Array.isArray(data) ? data : (data?.logs || data?.entries || []);
    $("#logCount").textContent = `${logs.length} ${logs.length === 1 ? "entry" : "entries"}`;
    $("#executionLogs").innerHTML = logs.length ? logs.map(log => {
      const time = log.timestamp || log.time || "";
      const level = log.level || log.status || "INFO";
      const message = log.message || log.event || JSON.stringify(log);
      const agent = log.agent || log.agent_name || "workflow";
      return `<div class="log-entry"><time>${escapeHTML(time)}</time><span class="log-level">${escapeHTML(level)}</span><strong>${escapeHTML(agent)}</strong><span>${escapeHTML(message)}</span></div>`;
    }).join("") : '<div class="logs-empty"><i class="fa-solid fa-terminal"></i><p>No execution logs have been received.</p></div>';
  }

  function updateErrors(data) {
    const errors = Array.isArray(data) ? data : (data?.errors || data?.agent_errors || []);
    $("#errorList").innerHTML = errors.length ? errors.map(error => {
      const message = typeof error === "string" ? error : (error.message || error.detail || JSON.stringify(error));
      const source = typeof error === "object" ? (error.agent || error.source || "Backend") : "Backend";
      return `<article class="error-item"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>${escapeHTML(source)}</strong><p>${escapeHTML(message)}</p></div></article>`;
    }).join("") : '<p class="empty-state">No error information has been received.</p>';
  }

  function updateOverview(data) {
    const status = data?.status || data?.workflow_status || "unknown";
    const progress = Number(data?.progress ?? data?.progress_percent);
    $("#workflowStatus").textContent = `Status: ${status}`;
    if (Number.isFinite(progress)) {
      const bounded = Math.max(0, Math.min(100, progress));
      $("#workflowProgress").style.width = `${bounded}%`;
      $("#workflowPercent").textContent = `${bounded}%`;
      $("#progressLabel").textContent = `${bounded}% complete`;
    } else {
      $("#workflowProgress").style.width = "0%";
      $("#workflowPercent").textContent = "Not reported";
      $("#progressLabel").textContent = "Not reported";
    }
    const thread = data?.thread_id || data?.threadId || data?.session_id || data?.sessionId;
    if (thread) {
      $("#threadId").textContent = thread;
      $("#threadId").dataset.value = thread;
    }
    if (data?.agents || data?.agent_statuses) updateAgentCards(data);
    if (data?.services || data?.health) updateServiceCards(data);
    if (data?.logs || data?.entries) updateLogs(data);
    if (data?.errors || data?.agent_errors) updateErrors(data);
  }

  async function refreshMonitoring() {
    const notice = $("#monitorNotice");
    notice.className = "notice";
    notice.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Fetching monitoring information from the backend...</span>';
    const results = await Promise.allSettled([
      getJSON(MONITORING_ENDPOINTS.overview),
      getJSON(MONITORING_ENDPOINTS.agents),
      getJSON(MONITORING_ENDPOINTS.services),
      getJSON(MONITORING_ENDPOINTS.logs)
    ]);
    const labels = ["overview", "agents", "services", "logs"];
    const received = {};
    const failures = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") received[labels[index]] = result.value;
      else failures.push(`${labels[index]}: ${result.reason.message}`);
    });
    if (received.overview) updateOverview(received.overview);
    if (received.agents) updateAgentCards(received.agents);
    if (received.services) updateServiceCards(received.services);
    if (received.logs) updateLogs(received.logs);
    if (received.overview?.errors || received.overview?.agent_errors) updateErrors(received.overview);
    else if (failures.length) updateErrors(failures);

    $("#lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString()}`;
    if (failures.length === 4) {
      notice.className = "notice notice-warning";
      notice.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>Monitoring data could not be loaded. Check the configured endpoint paths and backend availability. ${escapeHTML(failures.join(" · "))}</span>`;
    } else if (failures.length) {
      notice.className = "notice notice-warning";
      notice.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i><span>Some monitoring information is unavailable: ${escapeHTML(failures.join(" · "))}</span>`;
    } else {
      notice.className = "notice notice-success";
      notice.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>Monitoring data refreshed from backend endpoints.</span>';
    }
  }

  $("#refreshMonitoring")?.addEventListener("click", refreshMonitoring);
  $("#copyThread")?.addEventListener("click", async () => {
    const value = $("#threadId").dataset.value || "";
    if (!value) return;
    try { await navigator.clipboard.writeText(value); $("#copyThread").innerHTML = '<i class="fa-solid fa-check"></i>'; }
    catch (_) { $("#copyThread").title = "Clipboard access unavailable"; }
  });
  document.querySelectorAll(".year").forEach(element => element.textContent = new Date().getFullYear());
  const toggle = $("#navToggle"), links = $("#navLinks");
  toggle?.addEventListener("click", () => { const open = links.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(open)); });
  refreshMonitoring();
  // Optional polling. Set to 0 to disable automatic refresh.
  const POLL_INTERVAL_MS = 30000;
  if (POLL_INTERVAL_MS > 0) window.setInterval(refreshMonitoring, POLL_INTERVAL_MS);
})();
