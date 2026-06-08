# Aura Analytics - Premium B2B Enterprise Sales Dashboard

Aura Analytics is a premium, enterprise-grade Sales Analytics Dashboard designed for startups, Fortune 500 board meetings, and high-stakes executive valuation presentations. It incorporates modern glassmorphism + neumorphism aesthetics with lightning-fast local performance.

Built completely using native HTML5, CSS3, and JavaScript, it leverages powerful charting and data libraries loaded via CDN to deliver a seamless, zero-dependency installation experience.

---

## Key Features

1. **Fortune 500 Aesthetic**: High-end glassmorphism styling utilizing backdrop filters, translucent borders, glowing dropshadows, and a responsive grid layout resembling premium applications like Stripe, Linear, and Vercel.
2. **Dynamic Dark & Light Modes**: Seamless real-time toggle between deep slate dark default mode (`#0F172A`) and clean light slate theme, modifying chart axis labels, tooltips, grid borders, and elements instantly.
3. **8 Interactive Visualizations (ApexCharts)**:
   - **Revenue Trend Analysis**: High-fidelity gradient area/line chart with monthly or weekly toggle.
   - **Category Distribution**: Premium donut chart displaying sales contribution split.
   - **Regional Performance Summary**: Double-gradient bar chart comparing billing and profit by territory.
   - **Profitability Analysis Matrix**: Advanced scatter plot tracking individual order sizes against their net profitability.
   - **Top 10 Products**: Color-coded horizontal bar chart ranking the highest billing products.
   - **Activity Heatmap**: Density grid visualization showing transaction volumes across months and categories.
   - **Pipeline Conversion Funnel**: Centered bar visualization representing Deal pipeline stages and drop-offs.
   - **Interactive World Map (SVG)**: A customized, vector region map allowing users to click geographical territories directly to filter the entire dashboard.
4. **Interactive Filters**: Instant updates across all charts, tables, KPIs, and maps upon editing the Date Range Picker, Region, Category, Sales Representative, or Global Search.
5. **Heuristics AI Insights Engine**: Automatically computes and highlights core corporate findings on current filtered datasets, including top sales reps, highest revenue months, fastest-growing regions, and a next-month predictive forecasting metric.
6. **Real-time Live Telemetry Simulator**: Simulate a real-time transactional pipeline. Adds new random orders every 3.5 seconds with glowing KPI number counters, active charts animation, and custom toast alerts.
7. **Executive Export Utility**:
   - **XLSX Export**: Generates clean, pre-formatted Excel spreadsheets of the filtered dataset using SheetJS.
   - **PDF Export**: Generates a high-quality vector print layout of active dashboard visualizations using html2canvas and jsPDF.

---

## Code Architecture

- [index.html](file:///index.html) - Structural framework, filter dropdowns, SVG world map, cards container, insights panel, transaction table layout, and external CDN scripts.
- [styles.css](file:///styles.css) - Custom design system tokens, CSS variables, glassmorphic layout, hover transition effects, tables styling, and dark/light responsive media queries.
- [data.js](file:///data.js) - B2B retail engine generating realistic sales records (ORD-2025-XXXX) containing: Customer Names, Products, Region, Quantities, Unit Prices, Revenue, Costs, Profits, and Discounts.
- [app.js](file:///app.js) - Main application controller managing client-side state, event listeners, dynamic analytics calculation, ApexCharts updates, map drilldowns, live order telemetry, and file exports.

---

## Technical Stack & Libraries

- **Google Fonts** - Inter & Poppins typography.
- **Lucide Icons** - Responsive crisp SVG outlines.
- **ApexCharts** - Multi-functional canvas/SVG charting.
- **SheetJS (xlsx.full.min.js)** - Client-side Excel builder.
- **html2canvas & jsPDF** - Capture and wrap DOM vector graphs into print-ready PDF reports.

---

## Getting Started

Since Aura Analytics uses clean vanilla technologies without a build step or package dependencies, launching is simple:

### Local Development
Double-click [index.html](file:///index.html) in your browser, or spin up a quick local static server using:
```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx http-server .
```
Access the dashboard via `http://localhost:8000` or the corresponding host URL.
