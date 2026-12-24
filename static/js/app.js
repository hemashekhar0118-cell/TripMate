/*
 * TripMate AI — frontend request handling.
 * BACKEND TODO: Set API_BASE_URL and TRAVEL_PLAN_ENDPOINT to the actual FastAPI values.
 */
(() => {
  "use strict";

  const API_BASE_URL = ""; // Example: "http://localhost:8000" — same-origin when empty
  const TRAVEL_PLAN_ENDPOINT = "/api/travel/plan"; // TODO: replace with backend developer's actual route
  const RESULTS_PAGE_URL = "/results";
  const REQUEST_TIMEOUT_MS = 120000;

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const form = $("#tripForm");
  const navToggle = $("#navToggle");
  const navLinks = $("#navLinks");

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const expanded = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!expanded));
      navLinks.classList.toggle("open", !expanded);
      navToggle.innerHTML = expanded ? '<i class="fa-solid fa-bars"></i>' : '<i class="fa-solid fa-xmark"></i>';
    });
    navLinks.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
    }));
  }

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  const departure = $("#departureDate");
  const returnDate = $("#returnDate");
  if (departure) {
    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    departure.min = localToday;
    departure.addEventListener("change", () => {
      if (returnDate) {
        returnDate.min = departure.value;
        if (returnDate.value && returnDate.value < departure.value) returnDate.value = "";
      }
      calculateDaysFromDates();
    });
  }
  if (returnDate) returnDate.addEventListener("change", calculateDaysFromDates);

  function calculateDaysFromDates() {
    if (!departure?.value || !returnDate?.value) return;
    const start = new Date(`${departure.value}T00:00:00`);
    const end = new Date(`${returnDate.value}T00:00:00`);
    const difference = Math.round((end - start) / 86400000);
    if (difference > 0) $("#days").value = difference;
  }

  function showFieldError(input, message) {
    const field = input.closest(".form-field");
    if (!field) return;
    field.classList.toggle("has-error", Boolean(message));
    const error = $(".field-error", field);
    if (error) error.textContent = message || "";
  }

  function validateForm() {
    let valid = true;
    const required = [
      ["source", "Enter your departure city."],
      ["destination", "Enter your destination city."],
      ["departureDate", "Choose a departure date."],
      ["days", "Enter the number of travel days."],
      ["budget", "Enter your total budget."]
    ];
    required.forEach(([id, message]) => {
      const input = $(`#${id}`);
      let error = "";
      if (!input.value.trim()) error = message;
      else if (id === "days" && (!Number.isInteger(Number(input.value)) || Number(input.value) < 1 || Number(input.value) > 60)) error = "Travel days must be between 1 and 60.";
      else if (id === "budget" && Number(input.value) <= 0) error = "Budget must be greater than zero.";
      showFieldError(input, error);
      if (error) valid = false;
    });

    if ($("#source").value.trim().toLowerCase() === $("#destination").value.trim().toLowerCase()) {
      showFieldError($("#destination"), "Source and destination must be different.");
      valid = false;
    }
    if (returnDate?.value && departure?.value && returnDate.value < departure.value) {
      showFieldError(returnDate, "Return date cannot be before departure.");
      valid = false;
    }
    const travellers = $("#travellers");
    if (travellers && (!Number.isInteger(Number(travellers.value)) || Number(travellers.value) < 1)) {
      showFieldError(travellers, "Enter at least one traveller.");
      valid = false;
    }
    return valid;
  }

  function setLoading(loading) {
    const button = $("#generateBtn");
    if (!button) return;
    button.disabled = loading;
    $(".btn-label", button).textContent = loading ? "Coordinating your trip..." : "Generate my travel plan";
    $(".btn-spinner", button).hidden = !loading;
    button.querySelector(".fa-arrow-right").hidden = loading;
  }

  function showAlert(message, type = "error") {
    const alert = $("#formAlert");
    if (!alert) return;
    alert.className = `form-alert visible ${type}`;
    alert.textContent = message;
  }

  async function submitTravelRequest(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${API_BASE_URL}${TRAVEL_PLAN_ENDPOINT}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await response.json() : await response.text();
      if (!response.ok) {
        const detail = typeof data === "object" && data ? (data.detail || data.message || JSON.stringify(data)) : data;
        throw new Error(detail || `Request failed (${response.status})`);
      }
      if (typeof data !== "object" || data === null) throw new Error("The backend returned an unexpected response format.");
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  if (form) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      $("#formAlert").className = "form-alert";
      if (!validateForm()) {
        showAlert("Please check the highlighted fields and try again.");
        const firstError = $(".has-error input, .has-error select");
        firstError?.focus();
        return;
      }

      const payload = {
        source: $("#source").value.trim(),
        destination: $("#destination").value.trim(),
        days: Number($("#days").value),
        budget: Number($("#budget").value),
        preferences: [...form.querySelectorAll('input[name="preferences"]:checked')].map(item => item.value),
        departure_date: departure.value || null,
        return_date: returnDate.value || null,
        travellers: Number($("#travellers").value || 1),
        accommodation: $("#accommodation").value || null,
        additional_requirements: $("#requirements").value.trim() || null
      };

      setLoading(true);
      showAlert("Your request has been sent. Waiting for the travel agents...", "info");
      try {
        const result = await submitTravelRequest(payload);
        // Keep complete response for the results page; this is session-scoped only.
        sessionStorage.setItem("tripmate_last_result", JSON.stringify(result));
        sessionStorage.setItem("tripmate_last_request", JSON.stringify(payload));
        const threadId = result.thread_id || result.threadId || result.session_id || result.sessionId;
        if (threadId) sessionStorage.setItem("tripmate_thread_id", String(threadId));
        window.location.href = RESULTS_PAGE_URL;
      } catch (error) {
        const message = error.name === "AbortError"
          ? "The request took too long. Please try again or check the backend service."
          : (error.message || "Unable to generate your travel plan. Please try again.");
        showAlert(message);
      } finally {
        setLoading(false);
      }
    });
  }

  // Make configuration easy to inspect/change during integration.
  window.TripMateConfig = Object.freeze({ API_BASE_URL, TRAVEL_PLAN_ENDPOINT, RESULTS_PAGE_URL });
})();
