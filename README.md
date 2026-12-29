# SkyWings Travel Agency — BI Analytics Suite

## Project Overview
A dark-themed interactive Business Intelligence dashboard inspired by **IBM Cognos Analytics**, built to analyze booking performance, package revenue, top destinations, monthly revenue trends, and customer age-group demographics for SkyWings Travel Agency. The repository also includes the source Excel workbook (`CS01_Travel_Tourism_SkyWings.xlsx`), a standalone printable HTML report (`cognos_report.html`), and an exported PDF report (`SkyWings_CognosReport.pdf`).

> **Data Note:** The bundled JavaScript dataset (`data.js`, exported from `CS01_Travel_Tourism_SkyWings.xlsx`) contains **200 booking records**.

## Problem Statement
Travel agency analysts need a clear, interactive view of revenue drivers across packages, cities, destinations, seasons, and customer segments without manually pivoting spreadsheets for every stakeholder meeting.

## Key Features
- **Executive Dashboard:** High-level KPI overview, accurate dataset badges (`8 Branch Cities`, `200 Bookings`), and quick module navigation with responsive mobile drawer menu.
- **Q1 – Package Revenue Report:** Filterable by branch city with grouped bookings, revenue, and average booking value.
- **Q2 – Top 10 Destinations:** Ranked destination table with conditional status indicators (High / Moderate / Attention) and average ratings.
- **Q3 – Monthly Revenue Trends:** Interactive monthly trend chart powered by Chart.js (`4.4.0`).
- **Q4 – Age Group Exploration:** Demographic bar chart, heatmap, and analytical findings.
- **Q5 – Executive Interactive Dashboard:** Consolidated visual summary across key dimensions.
- **Q6 – Annual Business Review Story:** Multi-scene narrative presentation with navigation dots.
- **Printable & PDF Reports:** Direct sidebar links to `cognos_report.html` (print-friendly report) and `SkyWings_CognosReport.pdf` (~1.53 MB).

## Technology Stack
- **Frontend:** HTML5, CSS3 (`style.css`), Vanilla JavaScript (`app.js`, `data.js`)
- **Charting:** Chart.js `4.4.0` (loaded via jsDelivr CDN)
- **Typography:** Google Fonts (`Inter`, `Outfit`, `IBM Plex Sans`, `IBM Plex Mono`)
- **Supporting Assets:** Microsoft Excel workbook (`.xlsx`), PDF report (`.pdf`), PNG hero image (`hero_background.png`)

## Project Architecture
```text
CS01_Travel_Tourism_SkyWings.xlsx (Source workbook)
   │ exported to
   ▼
data.js (RAW_DATA: 200 booking records)
   ├── index.html + style.css + app.js  → Interactive Q1–Q6 BI Dashboard (Chart.js)
   └── cognos_report.html               → Print-friendly IBM Cognos-style report
                                           └── Exported as SkyWings_CognosReport.pdf
```

## Folder Structure
```text
SkyWings/
├── .gitignore
├── app.js                               # Charting, filtering & page navigation logic
├── cognos_report.html                   # Standalone printable report
├── CS01_Travel_Tourism_SkyWings.xlsx    # Source dataset workbook
├── data.js                              # 200-record dataset used by HTML pages
├── hero_background.png                  # Dashboard hero banner image
├── index.html                           # Main BI suite SPA
├── README.md
├── SkyWings_CognosReport.pdf            # Exported PDF report (~1.53 MB)
└── style.css                            # Dark-theme styling
```

## Installation Instructions
No npm dependencies or build steps are required:
```bash
git clone https://github.com/Pranesh-07-05/SkyWings.git
cd SkyWings
```

## Environment Variable Setup
No environment variables or API keys are required.

## How to Run the Application
Serve the folder locally using any static web server:
```bash
python -m http.server 8000
```
- Main dashboard: `http://localhost:8000/index.html`
- Printable report: `http://localhost:8000/cognos_report.html`
- PDF report: `http://localhost:8000/SkyWings_CognosReport.pdf`

*(Internet access is required to load Chart.js and Google Fonts from CDNs.)*

## Screenshots
*No standalone screenshots are committed. See `SkyWings_CognosReport.pdf` for rendered report visuals.*

## API Documentation
Not applicable — this is a client-side static BI dashboard powered by `data.js`.

## Future Improvements
- Align the hero summary badge text with the actual embedded dataset size (200 records in `data.js`).
- Bundle Chart.js locally so charts render reliably without internet access.
- Add CSV/Excel upload support so analysts can refresh charts dynamically in the browser.
- Add responsive mobile drawer navigation for smaller viewports.
