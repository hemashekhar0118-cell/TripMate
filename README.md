# TripMate AI — Frontend

A responsive HTML/CSS/vanilla JavaScript frontend for the TripMate AI multi-agent travel planning project.

## 1. Folder structure

```text
TripMate-AI-Frontend/
├── templates/
│   ├── index.html
│   ├── results.html
│   └── monitoring.html
├── static/
│   ├── css/style.css
│   ├── js/app.js
│   ├── js/results.js
│   ├── js/monitoring.js
│   └── images/
└── README.md
```

## 2. Important backend integration tasks

The backend developer must confirm the actual endpoint names and response JSON schema. The frontend intentionally does not invent API routes or successful monitoring statuses.

Update these constants:

- `static/js/app.js`: `API_BASE_URL` and `TRAVEL_PLAN_ENDPOINT`
- `static/js/monitoring.js`: `API_BASE_URL` and `MONITORING_ENDPOINTS`
- `static/js/results.js`: `API_BASE_URL` is reserved for future result-fetch integration; current results are rendered from the response stored in the browser session after form submission.

The travel request sends these fields:
`source`, `destination`, `days`, `budget`, `preferences`, `departure_date`, `return_date`, `travellers`, `accommodation`, `additional_requirements`.

The required core fields match the agreed request shape. Optional fields may be ignored by the backend if not supported.

## 3. Run with FastAPI + Jinja2

This frontend expects the FastAPI application to serve the templates and static directory. In the backend project, the backend developer can mount the frontend like this (integration example only; do not replace existing backend code blindly):

```python
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

app = FastAPI()
app.mount("/static", StaticFiles(directory="TripMate-AI-Frontend/static"), name="static")
templates = Jinja2Templates(directory="TripMate-AI-Frontend/templates")

@app.get("/")
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/results")
async def results(request: Request):
    return templates.TemplateResponse("results.html", {"request": request})

@app.get("/monitoring")
async def monitoring(request: Request):
    return templates.TemplateResponse("monitoring.html", {"request": request})
```

Run the backend from the directory where its configured module is importable, for example:

```bash
uvicorn main:app --reload
```

Open the local URL printed by Uvicorn, commonly `http://127.0.0.1:8000`.

## 4. Backend CORS

If frontend pages and API are served from different origins, configure FastAPI CORS for the frontend origin. If the frontend is served by the same FastAPI app and origin, CORS is normally not needed.

## 5. Response shape notes

The results renderer recognises common aliases such as `flights` / `flight_options`, `hotels` / `hotel_recommendations`, `itinerary` / `daily_itinerary`, and `budget_breakdown` / `budget`. Align the normaliser functions in `static/js/results.js` with the exact response schema supplied by the backend developer.

Monitoring expects JSON objects for workflow overview, agent states, service health, and logs. Adjust `updateOverview`, `updateAgentCards`, `updateServiceCards`, and `updateLogs` in `static/js/monitoring.js` if the backend uses a different schema.

## 6. Testing without backend

You can inspect the landing page and responsive styling by serving the templates through FastAPI. The form intentionally displays an API error if the configured endpoint is unavailable. No fake flight, hotel, price, agent-success, or health data is inserted.

For isolated frontend layout testing, a developer may temporarily place clearly labelled sample JSON in browser session storage using DevTools. Do not present sample data as live backend results.

## 7. Notes

- No React, Angular, Vue, or frontend framework is used.
- Font Awesome and Google Fonts are loaded from CDNs; internet access is needed for those assets.
- Travel request state and latest response are stored in `sessionStorage` for the results page in the same browser tab/session.
- Never put API secrets or provider keys in frontend JavaScript. Keep Groq, Tavily, AviationStack, and database credentials on the backend.
