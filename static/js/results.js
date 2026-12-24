/*
 * TripMate AI — render only values actually returned by the backend.
 * Adapt the normalisers below if the backend response schema differs.
 */
(() => {
  "use strict";
  const API_BASE_URL = ""; // TODO: keep in sync with app.js if backend is on another origin
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const safe = value => value === null || value === undefined || value === "" ? "" : String(value);
  const money = value => {
    const number = Number(value);
    return Number.isFinite(number) ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(number) : safe(value);
  };
  const escapeHTML = value => safe(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const asArray = value => Array.isArray(value) ? value : value ? [value] : [];
  const first = (object, keys) => {
    for (const key of keys) if (object && object[key] !== undefined && object[key] !== null) return object[key];
    return undefined;
  };
  const setHTML = (id, html, emptyText) => {
    const element = $(`#${id}`);
    if (element) {
      element.classList.toggle("empty-state", !html);
      element.innerHTML = html || escapeHTML(emptyText);
    }
  };
  const field = (label, value) => value === undefined || value === null || value === "" ? "" : `<div class="detail-pair"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`;

  function renderFlights(data) {
    const flights = asArray(first(data, ["flights", "flight_options", "flight_information", "flight"]));
    if (!flights.length) return "";
    return flights.map((flight, index) => {
      if (typeof flight !== "object") return `<div class="simple-item">${escapeHTML(flight)}</div>`;
      const airline = first(flight, ["airline", "airline_name", "carrier"]);
      const departure = first(flight, ["departure", "departure_time", "departure_airport"]);
      const arrival = first(flight, ["arrival", "arrival_time", "arrival_airport"]);
      const details = first(flight, ["details", "flight_number", "description", "route"]);
      const price = first(flight, ["price", "estimated_price", "cost"]);
      return `<article class="data-card"><div class="data-card-title"><strong>${escapeHTML(airline || `Flight option ${index + 1}`)}</strong>${price !== undefined ? `<span class="price-tag">${escapeHTML(money(price))}</span>` : ""}</div>${field("Departure", departure)}${field("Arrival", arrival)}${field("Flight details", details)}</article>`;
    }).join("");
  }

  function renderHotels(data) {
    const hotels = asArray(first(data, ["hotels", "hotel_recommendations", "accommodations", "hotel"]));
    if (!hotels.length) return "";
    return hotels.map((hotel, index) => {
      if (typeof hotel !== "object") return `<div class="simple-item">${escapeHTML(hotel)}</div>`;
      const name = first(hotel, ["name", "hotel_name", "title"]) || `Accommodation ${index + 1}`;
      const location = first(hotel, ["location", "address", "area"]);
      const price = first(hotel, ["price_estimate", "price", "estimated_price", "cost"]);
      const rating = first(hotel, ["rating", "stars"]);
      const description = first(hotel, ["description", "summary"]);
      return `<article class="data-card"><div class="data-card-title"><strong>${escapeHTML(name)}</strong>${price !== undefined ? `<span class="price-tag">${escapeHTML(money(price))}</span>` : ""}</div>${field("Location", location)}${rating !== undefined ? field("Rating", rating) : ""}${description ? `<p class="data-description">${escapeHTML(description)}</p>` : ""}</article>`;
    }).join("");
  }

  function renderItinerary(data) {
    const itinerary = first(data, ["itinerary", "daily_itinerary", "schedule", "days_plan"]);
    const days = Array.isArray(itinerary) ? itinerary : (itinerary && typeof itinerary === "object" ? Object.entries(itinerary).map(([day, value]) => ({ day, ...(typeof value === "object" ? value : { activities: value }) })) : []);
    if (!days.length) return "";
    return days.map((day, index) => {
      const dayName = first(day, ["day", "day_number", "title"]) || `Day ${index + 1}`;
      const activities = asArray(first(day, ["activities", "events", "schedule", "places", "suggestions"]));
      const description = first(day, ["description", "summary"]);
      const activityHTML = activities.map(activity => {
        if (typeof activity !== "object") return `<li>${escapeHTML(activity)}</li>`;
        const time = first(activity, ["time", "start_time", "period"]);
        const name = first(activity, ["activity", "name", "place", "title", "description"]);
        const location = first(activity, ["location", "address"]);
        return `<li>${time ? `<span class="activity-time">${escapeHTML(time)}</span>` : ""}<span><strong>${escapeHTML(name || "Suggested activity")}</strong>${location ? `<small>${escapeHTML(location)}</small>` : ""}</span></li>`;
      }).join("");
      return `<article class="day-card"><div class="day-marker">${escapeHTML(dayName)}</div>${description ? `<p>${escapeHTML(description)}</p>` : ""}<ul class="activity-list">${activityHTML || "<li>Activity details were not included for this day.</li>"}</ul></article>`;
    }).join("");
  }

  function renderBudget(data) {
    const budget = first(data, ["budget_breakdown", "budget", "cost_breakdown", "expenses"]);
    if (!budget || typeof budget !== "object") return "";
    const labels = {
      flight: ["Flight expenses", "flight", "flights", "flight_expenses"],
      accommodation: ["Accommodation", "accommodation", "hotel", "hotel_expenses"],
      food: ["Food", "food", "food_expenses"],
      transport: ["Local transportation", "transportation", "transport", "local_transportation"],
      activities: ["Activities", "activities", "activity_expenses"]
    };
    let rows = "";
    Object.values(labels).forEach(([label, ...keys]) => {
      const value = first(budget, keys);
      if (value !== undefined) rows += `<div class="budget-row"><span>${escapeHTML(label)}</span><strong>${escapeHTML(money(value))}</strong></div>`;
    });
    const total = first(budget, ["total", "total_estimated_expenses", "estimated_total"]);
    const remaining = first(budget, ["remaining", "remaining_budget", "balance"]);
    const budgetLimit = first(budget, ["budget_limit", "total_budget", "user_budget"]);
    if (total !== undefined) rows += `<div class="budget-row budget-total"><span>Total estimated expenses</span><strong>${escapeHTML(money(total))}</strong></div>`;
    if (remaining !== undefined) rows += `<div class="budget-row"><span>Remaining budget</span><strong>${escapeHTML(money(remaining))}</strong></div>`;
    if (budgetLimit !== undefined) rows += `<div class="budget-row"><span>Trip budget</span><strong>${escapeHTML(money(budgetLimit))}</strong></div>`;
    return rows ? `<div class="budget-list">${rows}</div>` : "";
  }

  function renderRecommendations(data) {
    const recommendations = first(data, ["recommendations", "final_recommendations", "travel_tips", "tips"]);
    if (!recommendations) return "";
    const items = asArray(recommendations);
    return `<ul class="recommendation-list">${items.map(item => `<li><i class="fa-solid fa-check"></i><span>${escapeHTML(typeof item === "object" ? first(item, ["text", "tip", "recommendation", "description"]) || JSON.stringify(item) : item)}</span></li>`).join("")}</ul>`;
  }

  function loadResults() {
    let result;
    try { result = JSON.parse(sessionStorage.getItem("tripmate_last_result") || "null"); } catch (_) { result = null; }
    let request;
    try { request = JSON.parse(sessionStorage.getItem("tripmate_last_request") || "null"); } catch (_) { request = null; }

    if (!result) {
      $("#resultsNotice").innerHTML = '<i class="fa-solid fa-circle-info"></i><span>No trip response is stored in this browser session. Submit a travel request from the <a href="/#plan">planning form</a> first.</span>';
      return;
    }

    const source = request?.source || result.source;
    const destination = request?.destination || result.destination;
    $("#tripSubtitle").textContent = source && destination ? `${source} to ${destination}${request?.days ? ` · ${request.days} days` : ""}` : "Your latest backend-generated travel plan";
    const errors = first(result, ["errors", "agent_errors", "failed_agents"]);
    const partial = Boolean(errors && (Array.isArray(errors) ? errors.length : true));
    $("#resultsNotice").innerHTML = partial
      ? '<i class="fa-solid fa-triangle-exclamation"></i><span>Partial results received. Some agents may have failed; review the available sections and backend error information.</span>'
      : '<i class="fa-solid fa-circle-check"></i><span>Backend response received. Sections below show only information returned by your service.</span>';
    $("#resultsNotice").classList.toggle("notice-warning", partial);

    setHTML("flightContent", renderFlights(result), "Flight details have not been provided by the backend.");
    setHTML("hotelContent", renderHotels(result), "Hotel recommendations have not been provided by the backend.");
    setHTML("itineraryContent", renderItinerary(result), "Your itinerary has not been provided by the backend.");
    setHTML("budgetContent", renderBudget(result), "Budget details have not been provided by the backend.");
    setHTML("recommendationsContent", renderRecommendations(result), "Recommendations have not been provided by the backend.");
    $("#rawResponse").textContent = JSON.stringify(result, null, 2);
  }

  document.querySelectorAll(".year").forEach(element => element.textContent = new Date().getFullYear());
  const toggle = $("#navToggle"), links = $("#navLinks");
  toggle?.addEventListener("click", () => { const open = links.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(open)); });
  loadResults();
})();
