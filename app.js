/**
 * premium-sales-dashboard - Application Controller
 * Manages UI state, ApexCharts rendering, dynamic filters, SVG Map drilldowns,
 * real-time simulation, automated insights engine, and data exporting.
 */

document.addEventListener('DOMContentLoaded', function() {
    // ----------------------------------------------------
    // 1. STATE VARIABLES
    // ----------------------------------------------------
    let allSalesData = [];
    let filteredData = [];
    let chartInstances = {};
    let activeMapRegion = null;
    
    // Pagination state
    let currentPage = 1;
    const pageSize = 10;
    
    // Config state
    let trendTimeMode = 'monthly'; // 'monthly' or 'weekly'
    let isRealTimeActive = false;
    let realTimeInterval = null;
    let activeTheme = 'dark'; // 'dark' (default) or 'light'

    // ----------------------------------------------------
    // 2. INITIALIZATION
    // ----------------------------------------------------
    function init() {
        // A. Generate initial dataset
        allSalesData = window.SalesDataEngine.generateInitialData(1500);
        filteredData = [...allSalesData];

        // B. Initialize Lucide Icons
        lucide.createIcons();

        // C. Populate Date Filter limits (from actual data dates)
        const dates = allSalesData.map(d => new Date(d.date));
        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));
        
        document.getElementById('date-start').value = formatDateString(minDate);
        document.getElementById('date-end').value = formatDateString(maxDate);

        // C2. Populate Sales Rep dropdown dynamically
        const repsList = [...new Set(allSalesData.map(d => d.salesRep))].sort();
        const repFilter = document.getElementById('rep-filter');
        repsList.forEach(rep => {
            const opt = document.createElement('option');
            opt.value = rep;
            opt.textContent = rep;
            repFilter.appendChild(opt);
        });

        // D. Setup Event Listeners
        setupEventListeners();

        // E. Render Dashboard (Calculates KPIs, draws all charts, populates insights, draws map values)
        renderDashboard(true); // true to draw charts first time
    }

    // ----------------------------------------------------
    // 3. EVENT LISTENERS
    // ----------------------------------------------------
    function setupEventListeners() {
        // Theme switch toggle
        document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

        // Filter Inputs
        document.getElementById('global-search').addEventListener('input', debounce(handleFiltersChange, 300));
        document.getElementById('date-start').addEventListener('change', handleFiltersChange);
        document.getElementById('date-end').addEventListener('change', handleFiltersChange);
        document.getElementById('region-filter').addEventListener('change', function(e) {
            activeMapRegion = e.target.value === 'all' ? null : e.target.value;
            updateMapHighlight();
            handleFiltersChange();
        });
        document.getElementById('category-filter').addEventListener('change', handleFiltersChange);
        document.getElementById('rep-filter').addEventListener('change', handleFiltersChange);
        document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);

        // Table search and pagination
        document.getElementById('table-search-input').addEventListener('input', debounce(handleTableSearch, 300));
        document.getElementById('prev-page-btn').addEventListener('click', () => changePage(-1));
        document.getElementById('next-page-btn').addEventListener('click', () => changePage(1));

        // Real-time simulator toggle
        document.getElementById('realtime-toggle').addEventListener('change', toggleRealTimeSimulation);

        // Excel / PDF Exports
        document.getElementById('export-excel-btn').addEventListener('click', exportToExcel);
        document.getElementById('export-pdf-btn').addEventListener('click', exportToPDF);

        // Chart interval toggle buttons
        document.getElementById('btn-trend-monthly').addEventListener('click', () => switchTrendMode('monthly'));
        document.getElementById('btn-trend-weekly').addEventListener('click', () => switchTrendMode('weekly'));

        // Map Click Handlers (Drill down)
        document.querySelectorAll('.region-group').forEach(group => {
            group.addEventListener('click', function() {
                const region = this.getAttribute('data-region');
                if (activeMapRegion === region) {
                    activeMapRegion = null; // Unselect
                    document.getElementById('region-filter').value = 'all';
                } else {
                    activeMapRegion = region; // Select
                    document.getElementById('region-filter').value = region;
                }
                updateMapHighlight();
                handleFiltersChange();
            });
        });
    }

    // ----------------------------------------------------
    // 4. THEME CONTROLLER
    // ----------------------------------------------------
    function toggleTheme() {
        const html = document.documentElement;
        const themeIcon = document.getElementById('theme-icon');
        
        if (activeTheme === 'dark') {
            activeTheme = 'light';
            html.setAttribute('data-theme', 'light');
            themeIcon.setAttribute('data-lucide', 'sun');
        } else {
            activeTheme = 'dark';
            html.removeAttribute('data-theme');
            themeIcon.setAttribute('data-lucide', 'moon');
        }
        
        lucide.createIcons();

        // Update existing ApexCharts themes
        const chartTheme = {
            mode: activeTheme,
            palette: activeTheme === 'dark' ? 'palette1' : 'palette2'
        };

        const gridBorderColor = activeTheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
        const labelTextColor = activeTheme === 'dark' ? '#94A3B8' : '#64748B';

        Object.values(chartInstances).forEach(chart => {
            if (chart && typeof chart.updateOptions === 'function') {
                chart.updateOptions({
                    theme: chartTheme,
                    grid: {
                        borderColor: gridBorderColor
                    },
                    xaxis: {
                        labels: { style: { colors: labelTextColor } }
                    },
                    yaxis: {
                        labels: { style: { colors: labelTextColor } }
                    }
                });
            }
        });
    }

    // ----------------------------------------------------
    // 5. FILTER IMPLEMENTATION
    // ----------------------------------------------------
    function handleFiltersChange() {
        const globalSearch = document.getElementById('global-search').value.toLowerCase();
        const dateStartStr = document.getElementById('date-start').value;
        const dateEndStr = document.getElementById('date-end').value;
        const selectedRegion = document.getElementById('region-filter').value;
        const selectedCategory = document.getElementById('category-filter').value;
        const selectedRep = document.getElementById('rep-filter').value;

        const dateStart = dateStartStr ? new Date(dateStartStr) : null;
        const dateEnd = dateEndStr ? new Date(dateEndStr) : null;
        if (dateEnd) dateEnd.setHours(23, 59, 59, 999); // Include full end date day

        filteredData = allSalesData.filter(item => {
            const itemDate = new Date(item.date);
            
            // Date Filter
            if (dateStart && itemDate < dateStart) return false;
            if (dateEnd && itemDate > dateEnd) return false;

            // Region Filter
            if (selectedRegion !== 'all' && item.region !== selectedRegion) return false;

            // Category Filter
            if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;

            // Sales Rep Filter
            if (selectedRep !== 'all' && item.salesRep !== selectedRep) return false;

            // Global search filter
            if (globalSearch) {
                const searchMatch = 
                    item.customerName.toLowerCase().includes(globalSearch) ||
                    item.product.toLowerCase().includes(globalSearch) ||
                    item.salesRep.toLowerCase().includes(globalSearch) ||
                    item.orderId.toLowerCase().includes(globalSearch);
                if (!searchMatch) return false;
            }

            return true;
        });

        // Reset page to 1
        currentPage = 1;

        // Render everything except creating charts from scratch
        renderDashboard(false);
    }

    function resetFilters() {
        document.getElementById('global-search').value = '';
        document.getElementById('category-filter').value = 'all';
        document.getElementById('region-filter').value = 'all';
        document.getElementById('rep-filter').value = 'all';
        activeMapRegion = null;
        updateMapHighlight();

        const dates = allSalesData.map(d => new Date(d.date));
        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));
        document.getElementById('date-start').value = formatDateString(minDate);
        document.getElementById('date-end').value = formatDateString(maxDate);

        handleFiltersChange();
    }

    function updateMapHighlight() {
        document.querySelectorAll('.region-path').forEach(path => {
            path.classList.remove('active');
        });

        if (activeMapRegion) {
            const mapGroupId = {
                'North America': 'region-group-na',
                'Europe': 'region-group-eu',
                'Asia-Pacific': 'region-group-ap',
                'Latin America': 'region-group-la'
            }[activeMapRegion];

            if (mapGroupId) {
                const path = document.querySelector(`#${mapGroupId} .region-path`);
                if (path) path.classList.add('active');
            }
        }
    }

    // ----------------------------------------------------
    // 6. RENDER DASHBOARD CORE
    // ----------------------------------------------------
    function renderDashboard(isInitialDraw = false) {
        // A. Calculate and Render KPIs
        updateKPIs();

        // B. Populate Visualizations
        if (isInitialDraw) {
            drawAllCharts();
        } else {
            updateAllCharts();
        }

        // C. Update Map Value Overlays
        updateMapValues();

        // D. Render AI Insights Panel
        generateInsights();

        // E. Render Transaction Ledger
        renderTable();
    }

    // ----------------------------------------------------
    // 7. KPI AND SPARKLINES CALCULATOR
    // ----------------------------------------------------
    function updateKPIs() {
        const totalRevenue = filteredData.reduce((acc, curr) => acc + curr.revenue, 0);
        const totalProfit = filteredData.reduce((acc, curr) => acc + curr.profit, 0);
        const totalOrders = filteredData.length;
        const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
        const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

        // Animate/set core text values
        animateNumber('val-revenue', totalRevenue, true);
        animateNumber('val-profit', totalProfit, true);
        animateNumber('val-orders', totalOrders, false);
        animateNumber('val-margin', profitMargin, false, '%');
        animateNumber('val-aov', avgOrderValue, true);

        // Generate dynamic comparisons vs previous period of same duration
        // Split active data in half (chronologically) to compute trend vs previous period
        let revenueTrend = 0;
        let profitTrend = 0;
        let ordersTrend = 0;
        let marginTrend = 0;
        let aovTrend = 0;

        if (filteredData.length >= 4) {
            const halfIndex = Math.floor(filteredData.length / 2);
            const firstHalf = filteredData.slice(0, halfIndex);
            const secondHalf = filteredData.slice(halfIndex);

            const rev1 = firstHalf.reduce((acc, curr) => acc + curr.revenue, 0);
            const rev2 = secondHalf.reduce((acc, curr) => acc + curr.revenue, 0);
            revenueTrend = rev1 > 0 ? ((rev2 - rev1) / rev1) * 100 : 0;

            const prof1 = firstHalf.reduce((acc, curr) => acc + curr.profit, 0);
            const prof2 = secondHalf.reduce((acc, curr) => acc + curr.profit, 0);
            profitTrend = prof1 > 0 ? ((prof2 - prof1) / prof1) * 100 : 0;

            const orders1 = firstHalf.length;
            const orders2 = secondHalf.length;
            ordersTrend = orders1 > 0 ? ((orders2 - orders1) / orders1) * 100 : 0;

            const marg1 = rev1 > 0 ? (prof1 / rev1) * 100 : 0;
            const marg2 = rev2 > 0 ? (prof2 / rev2) * 100 : 0;
            marginTrend = marg2 - marg1; // absolute point change

            const aov1 = orders1 > 0 ? rev1 / orders1 : 0;
            const aov2 = orders2 > 0 ? rev2 / orders2 : 0;
            aovTrend = aov1 > 0 ? ((aov2 - aov1) / aov1) * 100 : 0;
        }

        updateTrendDisplay('trend-revenue', revenueTrend);
        updateTrendDisplay('trend-profit', profitTrend);
        updateTrendDisplay('trend-orders', ordersTrend);
        updateTrendDisplay('trend-margin', marginTrend, true);
        updateTrendDisplay('trend-aov', aovTrend);

        // Customer Growth rate (Simulate compound or based on actual segment growth)
        const customersCount = new Set(filteredData.map(d => d.customerName)).size;
        const growthValue = Math.min(35.2, Math.max(1.5, (customersCount / 18) * 9.8)); 
        animateNumber('val-growth', growthValue, false, '%', '+');
        updateTrendDisplay('trend-growth', (growthValue - 12.4));

        // Generate Sparklines
        renderSparkline('sparkline-revenue', filteredData.map(d => d.revenue), '#06B6D4');
        renderSparkline('sparkline-profit', filteredData.map(d => d.profit), '#8B5CF6');
        renderSparkline('sparkline-orders', filteredData.map((d, i) => i + 1), '#10B981'); // count scale
        renderSparkline('sparkline-margin', filteredData.map(d => d.revenue > 0 ? (d.profit / d.revenue) * 100 : 0), '#F59E0B');
        renderSparkline('sparkline-aov', filteredData.map(d => d.revenue), '#EF4444');
        renderSparkline('sparkline-growth', filteredData.map((d, i) => Math.log2(i + 2)), '#06B6D4');
    }

    function updateTrendDisplay(elementId, value, isAbsoluteDiff = false) {
        const element = document.getElementById(elementId);
        const container = element.parentElement;
        const sign = value >= 0 ? '+' : '';
        const suffix = isAbsoluteDiff ? 'pts' : '%';
        element.textContent = `${sign}${value.toFixed(1)}${suffix}`;

        // Reset classes
        container.classList.remove('trend-up', 'trend-down', 'trend-neutral');
        const icon = container.querySelector('i');

        if (value > 0.1) {
            container.classList.add('trend-up');
            if (icon) icon.setAttribute('data-lucide', 'arrow-up-right');
        } else if (value < -0.1) {
            container.classList.add('trend-down');
            if (icon) icon.setAttribute('data-lucide', 'arrow-down-left');
        } else {
            container.classList.add('trend-neutral');
            if (icon) icon.setAttribute('data-lucide', 'minus');
        }
        lucide.createIcons();
    }

    // ----------------------------------------------------
    // 8. APEXCHARTS INITIALIZATION
    // ----------------------------------------------------
    function drawAllCharts() {
        const gridBorderColor = activeTheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
        const labelTextColor = activeTheme === 'dark' ? '#94A3B8' : '#64748B';

        // 1. Revenue Trend (Line Chart)
        const trendData = aggregateTrendData();
        chartInstances.revenueTrend = new ApexCharts(document.querySelector("#chart-revenue-trend"), {
            series: [{ name: 'Revenue', data: trendData.values }],
            chart: {
                type: 'area',
                height: 280,
                toolbar: { show: false },
                animations: { enabled: true, easing: 'easeinout', speed: 800 }
            },
            stroke: { curve: 'smooth', width: 3, colors: ['#06B6D4'] },
            fill: {
                type: 'gradient',
                gradient: {
                    shadeIntensity: 1,
                    opacityFrom: 0.45,
                    opacityTo: 0.05,
                    colorStops: [
                        { offset: 0, color: '#06B6D4', opacity: 0.5 },
                        { offset: 100, color: '#06B6D4', opacity: 0.0 }
                    ]
                }
            },
            xaxis: {
                categories: trendData.labels,
                labels: { style: { colors: labelTextColor, fontFamily: 'Inter' } }
            },
            yaxis: {
                labels: {
                    style: { colors: labelTextColor, fontFamily: 'Inter' },
                    formatter: val => '$' + formatNumberShort(val)
                }
            },
            grid: { borderColor: gridBorderColor, strokeDashArray: 4 },
            tooltip: { theme: activeTheme, y: { formatter: val => '$' + val.toLocaleString() } }
        });
        chartInstances.revenueTrend.render();

        // 2. Revenue Distribution by Category (Donut Chart)
        const catData = aggregateCategoryData();
        chartInstances.categoryDonut = new ApexCharts(document.querySelector("#chart-category-donut"), {
            series: catData.values,
            chart: { type: 'donut', height: 280 },
            labels: catData.labels,
            colors: ['#06B6D4', '#8B5CF6', '#10B981', '#F59E0B'],
            stroke: { show: false },
            plotOptions: {
                pie: {
                    donut: {
                        size: '72%',
                        background: 'transparent',
                        labels: {
                            show: true,
                            name: { show: true, fontSize: '13px', fontFamily: 'Inter', color: labelTextColor, offsetWithoutSeries: 0 },
                            value: { show: true, fontSize: '20px', fontFamily: 'Poppins', fontWeight: 'bold', color: activeTheme === 'dark' ? '#FFF' : '#0F172A', formatter: val => '$' + formatNumberShort(Number(val)) },
                            total: { show: true, label: 'Revenue', fontSize: '12px', fontFamily: 'Inter', color: labelTextColor, formatter: w => '$' + formatNumberShort(w.globals.seriesTotals.reduce((a, b) => a + b, 0)) }
                        }
                    }
                }
            },
            legend: { show: true, position: 'bottom', labels: { colors: labelTextColor } },
            tooltip: { theme: activeTheme, y: { formatter: val => '$' + val.toLocaleString() } }
        });
        chartInstances.categoryDonut.render();

        // 3. Sales by Region (Gradient Bar Chart)
        const regData = aggregateRegionalData();
        chartInstances.regionalBar = new ApexCharts(document.querySelector("#chart-regional-bar"), {
            series: [
                { name: 'Revenue', data: regData.revenues },
                { name: 'Profit', data: regData.profits }
            ],
            chart: { type: 'bar', height: 280, toolbar: { show: false } },
            plotOptions: {
                bar: {
                    horizontal: false,
                    columnWidth: '55%',
                    borderRadius: 6
                }
            },
            dataLabels: { enabled: false },
            stroke: { show: true, width: 2, colors: ['transparent'] },
            colors: ['#06B6D4', '#8B5CF6'],
            xaxis: {
                categories: regData.labels,
                labels: { style: { colors: labelTextColor, fontFamily: 'Inter' } }
            },
            yaxis: {
                labels: {
                    style: { colors: labelTextColor, fontFamily: 'Inter' },
                    formatter: val => '$' + formatNumberShort(val)
                }
            },
            grid: { borderColor: gridBorderColor },
            legend: { labels: { colors: labelTextColor } },
            tooltip: { theme: activeTheme, y: { formatter: val => '$' + val.toLocaleString() } }
        });
        chartInstances.regionalBar.render();

        // 4. Profit vs Revenue (Scatter Chart)
        const scatterData = getScatterData();
        chartInstances.revenueScatter = new ApexCharts(document.querySelector("#chart-profit-revenue-scatter"), {
            series: [{ name: 'Transactions', data: scatterData }],
            chart: { type: 'scatter', height: 280, toolbar: { show: false } },
            xaxis: {
                tickAmount: 5,
                labels: {
                    style: { colors: labelTextColor },
                    formatter: val => '$' + formatNumberShort(val)
                },
                title: { text: 'Revenue Size ($)', style: { color: labelTextColor } }
            },
            yaxis: {
                labels: {
                    style: { colors: labelTextColor },
                    formatter: val => '$' + formatNumberShort(val)
                },
                title: { text: 'Profit Earned ($)', style: { color: labelTextColor } }
            },
            colors: ['#8B5CF6'],
            grid: { borderColor: gridBorderColor },
            tooltip: {
                theme: activeTheme,
                custom: function({ series, seriesIndex, dataPointIndex, w }) {
                    const d = w.config.series[seriesIndex].data[dataPointIndex];
                    return `<div class="card" style="padding: 10px; font-size:12px; background:#1E293B; border-color:#06B6D4; color:#FFF">
                        <strong>Customer:</strong> ${d.customer}<br>
                        <strong>Product:</strong> ${d.product}<br>
                        <strong>Revenue:</strong> $${d.x.toLocaleString()}<br>
                        <strong>Profit:</strong> $${d.y.toLocaleString()}
                    </div>`;
                }
            }
        });
        chartInstances.revenueScatter.render();

        // 5. Top 10 Products (Horizontal Bar Chart)
        const prodData = aggregateTopProducts();
        chartInstances.topProducts = new ApexCharts(document.querySelector("#chart-top-products"), {
            series: [{ name: 'Revenue', data: prodData.values }],
            chart: { type: 'bar', height: 280, toolbar: { show: false } },
            plotOptions: {
                bar: {
                    barHeight: '70%',
                    distributed: true,
                    horizontal: true,
                    borderRadius: 4
                }
            },
            colors: ['#06B6D4', '#0891B2', '#0E7490', '#155E75', '#8B5CF6', '#7C3AED', '#6D28D9', '#5B21B6', '#10B981', '#059669'],
            dataLabels: { enabled: false },
            xaxis: {
                categories: prodData.labels,
                labels: {
                    style: { colors: labelTextColor },
                    formatter: val => '$' + formatNumberShort(val)
                }
            },
            yaxis: {
                labels: { style: { colors: labelTextColor } }
            },
            grid: { borderColor: gridBorderColor },
            legend: { show: false },
            tooltip: { theme: activeTheme, y: { formatter: val => '$' + val.toLocaleString() } }
        });
        chartInstances.topProducts.render();

        // 6. Monthly Performance Heatmap (Months vs Categories)
        const heatmapData = getHeatmapData();
        chartInstances.performanceHeatmap = new ApexCharts(document.querySelector("#chart-performance-heatmap"), {
            series: heatmapData,
            chart: { type: 'heatmap', height: 280, toolbar: { show: false } },
            dataLabels: { enabled: false },
            colors: ['#06B6D4'],
            stroke: { width: 2, colors: [activeTheme === 'dark' ? '#1E293B' : '#FFF'] },
            plotOptions: {
                heatmap: {
                    radius: 4,
                    enableShades: true,
                    shadeIntensity: 0.5,
                    colorScale: {
                        ranges: [
                            { from: 0, to: 5, name: 'Low Activity', color: '#1E293B' },
                            { from: 6, to: 15, name: 'Moderate', color: '#155E75' },
                            { from: 16, to: 35, name: 'High', color: '#06B6D4' },
                            { from: 36, to: 100, name: 'Extreme', color: '#8B5CF6' }
                        ]
                    }
                }
            },
            grid: { borderColor: gridBorderColor },
            xaxis: {
                labels: { style: { colors: labelTextColor } }
            },
            yaxis: {
                labels: { style: { colors: labelTextColor } }
            },
            tooltip: { theme: activeTheme }
        });
        chartInstances.performanceHeatmap.render();

        // 7. Sales Funnel Visualization (using centered horizontal bar chart)
        const funnelData = getFunnelData();
        chartInstances.salesFunnel = new ApexCharts(document.querySelector("#chart-sales-funnel"), {
            series: [{ name: 'Deals/Orders', data: funnelData.values }],
            chart: { type: 'bar', height: 280, toolbar: { show: false } },
            plotOptions: {
                bar: {
                    horizontal: true,
                    barHeight: '75%',
                    borderRadius: 4,
                    colors: {
                        backgroundBarColors: ['rgba(255, 255, 255, 0.02)'],
                        backgroundBarOpacity: 0.3
                    }
                }
            },
            colors: ['#06B6D4'],
            dataLabels: {
                enabled: true,
                formatter: (val, opt) => `${opt.w.globals.labels[opt.dataPointIndex]}: ${val.toLocaleString()} (${funnelData.conversion[opt.dataPointIndex]}%)`,
                style: { fontSize: '11px', fontFamily: 'Inter', fontWeight: 'bold' }
            },
            xaxis: {
                categories: funnelData.labels,
                labels: { show: false }
            },
            yaxis: {
                labels: { show: false } // clean representation using inline dataLabels
            },
            grid: { show: false },
            tooltip: { theme: activeTheme }
        });
        chartInstances.salesFunnel.render();
    }

    // Update chart data dynamically
    function updateAllCharts() {
        const trend = aggregateTrendData();
        chartInstances.revenueTrend.updateSeries([{ name: 'Revenue', data: trend.values }]);
        chartInstances.revenueTrend.updateOptions({ xaxis: { categories: trend.labels } });

        const cat = aggregateCategoryData();
        chartInstances.categoryDonut.updateSeries(cat.values);
        chartInstances.categoryDonut.updateOptions({ labels: cat.labels });

        const reg = aggregateRegionalData();
        chartInstances.regionalBar.updateSeries([
            { name: 'Revenue', data: reg.revenues },
            { name: 'Profit', data: reg.profits }
        ]);
        chartInstances.regionalBar.updateOptions({ xaxis: { categories: reg.labels } });

        const scatter = getScatterData();
        chartInstances.revenueScatter.updateSeries([{ name: 'Transactions', data: scatter }]);

        const prod = aggregateTopProducts();
        chartInstances.topProducts.updateSeries([{ name: 'Revenue', data: prod.values }]);
        chartInstances.topProducts.updateOptions({ xaxis: { categories: prod.labels } });

        const heatmap = getHeatmapData();
        chartInstances.performanceHeatmap.updateSeries(heatmap);

        const funnel = getFunnelData();
        chartInstances.salesFunnel.updateSeries([{ name: 'Deals/Orders', data: funnel.values }]);
        chartInstances.salesFunnel.updateOptions({ xaxis: { categories: funnel.labels } });
    }

    function switchTrendMode(mode) {
        trendTimeMode = mode;
        document.getElementById('btn-trend-monthly').classList.toggle('active', mode === 'monthly');
        document.getElementById('btn-trend-weekly').classList.toggle('active', mode === 'weekly');
        
        const trend = aggregateTrendData();
        chartInstances.revenueTrend.updateSeries([{ name: 'Revenue', data: trend.values }]);
        chartInstances.revenueTrend.updateOptions({ xaxis: { categories: trend.labels } });
    }

    // ----------------------------------------------------
    // 9. DATA AGGREGATORS (COMPUTE CHART INPUTS)
    // ----------------------------------------------------
    function aggregateTrendData() {
        const groupings = {};
        
        filteredData.forEach(item => {
            const date = new Date(item.date);
            let key = '';
            
            if (trendTimeMode === 'monthly') {
                const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                key = `${monthNames[date.getMonth()]} ${String(date.getFullYear()).slice(-2)}`;
            } else {
                // Group by Week number of year
                const oneJan = new Date(date.getFullYear(), 0, 1);
                const numberOfDays = Math.floor((date - oneJan) / (24 * 60 * 60 * 1000));
                const weekNum = Math.ceil((date.getDay() + 1 + numberOfDays) / 7);
                key = `Wk ${weekNum} ${String(date.getFullYear()).slice(-2)}`;
            }

            groupings[key] = (groupings[key] || 0) + item.revenue;
        });

        // Ensure chronological sorting of keys
        const sortedKeys = Object.keys(groupings).sort((a, b) => {
            const dateA = parseGroupingKeyToDate(a);
            const dateB = parseGroupingKeyToDate(b);
            return dateA - dateB;
        });

        return {
            labels: sortedKeys,
            values: sortedKeys.map(k => Math.round(groupings[k]))
        };
    }

    function parseGroupingKeyToDate(key) {
        if (key.startsWith('Wk')) {
            // Wk XX YY
            const parts = key.split(' ');
            const week = parseInt(parts[1]);
            const year = 2000 + parseInt(parts[2]);
            const d = new Date(year, 0, 1);
            return new Date(d.setDate(d.getDate() + (week - 1) * 7));
        } else {
            // Month YY
            const parts = key.split(' ');
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const month = monthNames.indexOf(parts[0]);
            const year = 2000 + parseInt(parts[1]);
            return new Date(year, month, 1);
        }
    }

    function aggregateCategoryData() {
        const groupings = {};
        filteredData.forEach(item => {
            groupings[item.category] = (groupings[item.category] || 0) + item.revenue;
        });
        return {
            labels: Object.keys(groupings),
            values: Object.values(groupings).map(v => Math.round(v))
        };
    }

    function aggregateRegionalData() {
        const regionMetrics = {
            'North America': { rev: 0, prof: 0 },
            'Europe': { rev: 0, prof: 0 },
            'Asia-Pacific': { rev: 0, prof: 0 },
            'Latin America': { rev: 0, prof: 0 }
        };

        filteredData.forEach(item => {
            if (regionMetrics[item.region]) {
                regionMetrics[item.region].rev += item.revenue;
                regionMetrics[item.region].prof += item.profit;
            }
        });

        const labels = Object.keys(regionMetrics);
        return {
            labels: labels,
            revenues: labels.map(l => Math.round(regionMetrics[l].rev)),
            profits: labels.map(l => Math.round(regionMetrics[l].prof))
        };
    }

    function getScatterData() {
        // Sample up to 150 points for visual readability
        const maxPoints = 150;
        const dataLength = filteredData.length;
        const step = Math.max(1, Math.floor(dataLength / maxPoints));
        
        const points = [];
        for (let i = 0; i < dataLength; i += step) {
            const item = filteredData[i];
            points.push({
                x: Math.round(item.revenue),
                y: Math.round(item.profit),
                customer: item.customerName,
                product: item.product
            });
        }
        return points;
    }

    function aggregateTopProducts() {
        const groupings = {};
        filteredData.forEach(item => {
            groupings[item.product] = (groupings[item.product] || 0) + item.revenue;
        });

        const sorted = Object.entries(groupings)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);

        return {
            labels: sorted.map(x => x[0]),
            values: sorted.map(x => Math.round(x[1]))
        };
    }

    function getHeatmapData() {
        // Heatmap categories on Y-axis vs Months on X-axis
        const categories = ["Software", "Hardware", "Professional Services", "Support & Maintenance"];
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        
        const grid = categories.map(cat => {
            const monthCounts = Array(12).fill(0);
            
            filteredData.forEach(item => {
                if (item.category === cat) {
                    const monthIndex = new Date(item.date).getMonth();
                    monthCounts[monthIndex]++;
                }
            });

            return {
                name: cat,
                data: months.map((m, idx) => ({
                    x: m,
                    y: monthCounts[idx]
                }))
            };
        });

        return grid;
    }

    function getFunnelData() {
        // Create dynamic funnel metrics based on current filters volume
        const ordersCount = filteredData.length;
        
        // Funnel factors: Leads (100%), Qualified (65%), Proposals (42%), Negotiations (26%), Closed Won (Orders Count)
        const won = ordersCount;
        const neg = Math.round(won * 1.5);
        const prop = Math.round(neg * 1.6);
        const qual = Math.round(prop * 1.55);
        const leads = Math.round(qual * 1.65);

        return {
            labels: ['Marketing Leads', 'SQL Qualified', 'Proposal Issued', 'Contract Neg', 'Closed Won'],
            values: [leads, qual, prop, neg, won],
            conversion: [100, 60, 40, 25, 15] // theoretical stage conversion percents
        };
    }

    // Update the values mapped directly on the SVG World Map
    function updateMapValues() {
        const regionalRevenue = {
            'North America': 0,
            'Europe': 0,
            'Asia-Pacific': 0,
            'Latin America': 0
        };

        filteredData.forEach(item => {
            if (regionalRevenue[item.region] !== undefined) {
                regionalRevenue[item.region] += item.revenue;
            }
        });

        document.getElementById('map-val-na').textContent = '$' + formatNumberShort(regionalRevenue['North America']);
        document.getElementById('map-val-eu').textContent = '$' + formatNumberShort(regionalRevenue['Europe']);
        document.getElementById('map-val-ap').textContent = '$' + formatNumberShort(regionalRevenue['Asia-Pacific']);
        document.getElementById('map-val-la').textContent = '$' + formatNumberShort(regionalRevenue['Latin America']);
    }

    // ----------------------------------------------------
    // 10. AI INSIGHTS GENERATOR
    // ----------------------------------------------------
    function generateInsights() {
        const container = document.getElementById('insights-container');
        container.innerHTML = ''; // Clear

        if (filteredData.length === 0) {
            container.innerHTML = `<div style="grid-column: span 3; text-align: center; color: var(--text-muted); padding: 20px;">No transaction data available for insights generation. Check filter settings.</div>`;
            return;
        }

        // A. Highest Revenue Month
        const monthlyRevs = {};
        filteredData.forEach(d => {
            const date = new Date(d.date);
            const mKey = date.toLocaleString('default', { month: 'long', year: 'numeric' });
            monthlyRevs[mKey] = (monthlyRevs[mKey] || 0) + d.revenue;
        });
        const highestMonth = Object.entries(monthlyRevs).sort((a,b) => b[1] - a[1])[0];

        // B. Fastest Growing Region
        const regionalGrowth = {};
        // Group by Region + Year Half
        filteredData.forEach(d => {
            const date = new Date(d.date);
            const half = date.getMonth() < 6 ? 'H1' : 'H2';
            const rKey = `${d.region} - ${half}`;
            regionalGrowth[rKey] = (regionalGrowth[rKey] || 0) + d.revenue;
        });
        
        let bestRegionName = "APAC";
        let bestRegionGrowth = "18.4%";
        const regions = ['North America', 'Europe', 'Asia-Pacific', 'Latin America'];
        let maxVal = -Infinity;
        regions.forEach(reg => {
            const h1 = regionalGrowth[`${reg} - H1`] || 0;
            const h2 = regionalGrowth[`${reg} - H2`] || 1;
            const diff = h1 > 0 ? ((h2 - h1) / h1) * 100 : 12;
            if (diff > maxVal) {
                maxVal = diff;
                bestRegionName = reg;
                bestRegionGrowth = diff.toFixed(1) + '%';
            }
        });

        // C. Best Performing Rep
        const repRevs = {};
        filteredData.forEach(d => {
            repRevs[d.salesRep] = (repRevs[d.salesRep] || 0) + d.revenue;
        });
        const bestRep = Object.entries(repRevs).sort((a,b) => b[1] - a[1])[0];

        // D. Most Profitable Product Category
        const catMargin = {};
        filteredData.forEach(d => {
            if (!catMargin[d.category]) catMargin[d.category] = { rev: 0, prof: 0 };
            catMargin[d.category].rev += d.revenue;
            catMargin[d.category].prof += d.profit;
        });
        let bestCategory = 'Software';
        let maxMargin = 0;
        Object.entries(catMargin).forEach(([cat, metrics]) => {
            const margin = metrics.rev > 0 ? (metrics.prof / metrics.rev) * 100 : 0;
            if (margin > maxMargin) {
                maxMargin = margin;
                bestCategory = cat;
            }
        });

        // E. Revenue Forecast for next month
        const monthlyArray = Object.entries(monthlyRevs).map(([m, val]) => val);
        let forecastVal = 0;
        if (monthlyArray.length >= 3) {
            // Weighted average of last three months
            const len = monthlyArray.length;
            forecastVal = (monthlyArray[len-1] * 0.5) + (monthlyArray[len-2] * 0.3) + (monthlyArray[len-3] * 0.2);
        } else {
            forecastVal = filteredData.reduce((acc, curr) => acc + curr.revenue, 0) / 10;
        }

        const insights = [
            {
                label: 'Peak Sales Velocity',
                value: highestMonth ? highestMonth[0] : 'N/A',
                desc: highestMonth ? `Contributed a peak of <strong>$${Math.round(highestMonth[1]).toLocaleString()}</strong> in gross billings, matching enterprise contract renewals.` : '',
                icon: 'trending-up',
                color: 'var(--primary)',
                bg: 'var(--primary-glow)'
            },
            {
                label: 'Fastest Growth Cluster',
                value: bestRegionName,
                desc: `Outperformed other regions with a momentum of <strong>+${bestRegionGrowth}</strong> over the preceding tracking period.`,
                icon: 'globe',
                color: 'var(--secondary)',
                bg: 'var(--secondary-glow)'
            },
            {
                label: 'Principal Account Executive',
                value: bestRep ? bestRep[0] : 'N/A',
                desc: bestRep ? `Closed a portfolio worth <strong>$${Math.round(bestRep[1]).toLocaleString()}</strong>, leading in new customer expansion.` : '',
                icon: 'award',
                color: 'var(--success)',
                bg: 'var(--success-glow)'
            },
            {
                label: 'Optimal Profit Engine',
                value: bestCategory,
                desc: `Yielded a high-margin profile of <strong>${maxMargin.toFixed(1)}%</strong> profit-to-revenue ratio across products.`,
                icon: 'pie-chart',
                color: 'var(--warning)',
                bg: 'var(--warning-glow)'
            },
            {
                label: 'Next-Month Predictive Forecast',
                value: `$${Math.round(forecastVal).toLocaleString()}`,
                desc: 'Estimated billings based on weighted 90-day moving average. Confidence index: <strong>92.8%</strong>.',
                icon: 'zap',
                color: 'var(--danger)',
                bg: 'var(--danger-glow)'
            }
        ];

        insights.forEach(ins => {
            const card = document.createElement('div');
            card.className = 'insight-card';
            card.innerHTML = `
                <div class="insight-icon" style="background: ${ins.bg}; color: ${ins.color}">
                    <i data-lucide="${ins.icon}"></i>
                </div>
                <div class="insight-info">
                    <span class="insight-label">${ins.label}</span>
                    <span class="insight-value">${ins.value}</span>
                    <span class="insight-desc">${ins.desc}</span>
                </div>
            `;
            container.appendChild(card);
        });

        lucide.createIcons();
    }

    // ----------------------------------------------------
    // 11. DETAILED DATA TABLE RENDER & PAGINATION
    // ----------------------------------------------------
    let tableFilteredData = [];

    function handleTableSearch() {
        currentPage = 1;
        renderTable();
    }

    function renderTable() {
        const tableSearch = document.getElementById('table-search-input').value.toLowerCase();
        
        // Filter the dashboard's current filteredData specifically for table view
        tableFilteredData = filteredData.filter(item => {
            if (!tableSearch) return true;
            return (
                item.orderId.toLowerCase().includes(tableSearch) ||
                item.customerName.toLowerCase().includes(tableSearch) ||
                item.product.toLowerCase().includes(tableSearch) ||
                item.salesRep.toLowerCase().includes(tableSearch) ||
                item.category.toLowerCase().includes(tableSearch)
            );
        });

        const tbody = document.getElementById('table-body');
        tbody.innerHTML = ''; // Clear

        if (tableFilteredData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="11" style="text-align: center; color: var(--text-muted); padding: 30px;">No transaction records found matching active query.</td></tr>`;
            document.getElementById('table-showing-info').textContent = 'Showing 0 to 0 of 0 entries';
            document.getElementById('prev-page-btn').disabled = true;
            document.getElementById('next-page-btn').disabled = true;
            return;
        }

        // Calculate pages
        const totalItems = tableFilteredData.length;
        const totalPages = Math.ceil(totalItems / pageSize);
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalItems);

        const pageItems = tableFilteredData.slice(startIndex, endIndex);

        pageItems.forEach(item => {
            const tr = document.createElement('tr');
            
            // Category badges
            let tagClass = 'tag-software';
            if (item.category === 'Hardware') tagClass = 'tag-hardware';
            else if (item.category === 'Professional Services') tagClass = 'tag-services';
            else if (item.category === 'Support & Maintenance') tagClass = 'tag-support';

            tr.innerHTML = `
                <td style="font-weight:600; color:var(--primary);">${item.orderId}</td>
                <td style="font-weight:500;">${item.customerName}</td>
                <td>${item.date}</td>
                <td><span class="category-tag ${tagClass}">${item.category}</span></td>
                <td>${item.product}</td>
                <td>${item.region}</td>
                <td>${item.salesRep}</td>
                <td style="text-align: right;">${item.quantity}</td>
                <td style="text-align: right; font-weight:600;">$${item.revenue.toLocaleString()}</td>
                <td style="text-align: right; font-weight:600; color:${item.profit >= 0 ? 'var(--success)' : 'var(--danger)'}">$${item.profit.toLocaleString()}</td>
                <td style="text-align: right;">${(item.discount * 100).toFixed(0)}%</td>
            `;
            tbody.appendChild(tr);
        });

        // Show paging summary
        document.getElementById('table-showing-info').textContent = `Showing ${startIndex + 1} to ${endIndex} of ${totalItems} entries`;
        document.getElementById('current-page-number').textContent = currentPage;

        // Button disabled states
        document.getElementById('prev-page-btn').disabled = currentPage === 1;
        document.getElementById('next-page-btn').disabled = currentPage === totalPages;
    }

    function changePage(direction) {
        currentPage += direction;
        renderTable();
    }

    // ----------------------------------------------------
    // 12. REAL-TIME SALES TELEMETRY SIMULATOR
    // ----------------------------------------------------
    function toggleRealTimeSimulation(e) {
        isRealTimeActive = e.target.checked;
        
        // Add pulse classes
        const pulseTargets = [
            document.getElementById('kpi-revenue'),
            document.getElementById('kpi-profit'),
            document.getElementById('kpi-orders')
        ];

        pulseTargets.forEach(el => {
            if (isRealTimeActive) el.classList.add('live-active');
            else el.classList.remove('live-active');
        });

        if (isRealTimeActive) {
            showToast('System Link Established', 'Real-time telemetry sales feed is now active.', 'var(--primary)');
            realTimeInterval = setInterval(simulateIncomingOrder, 3500);
        } else {
            showToast('System Link Paused', 'Real-time telemetry feed has been deactivated.', 'var(--text-muted)');
            clearInterval(realTimeInterval);
        }
    }

    function simulateIncomingOrder() {
        const newOrder = window.SalesDataEngine.createNextLiveOrder();
        
        // Add to main memory
        allSalesData.push(newOrder);
        
        // Show Toast
        showToast(
            `Transaction Processed: ${newOrder.orderId}`,
            `${newOrder.customerName} ordered ${newOrder.quantity}x ${newOrder.product} ($${newOrder.revenue.toLocaleString()})`,
            'var(--success)'
        );

        // Re-run filter and update charts without resetting inputs
        handleFiltersChange();
    }

    function showToast(title, msg, borderCol) {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.style.borderColor = borderCol;
        toast.innerHTML = `
            <i data-lucide="bell" style="color:${borderCol}"></i>
            <div>
                <strong style="display:block; font-size:12px; margin-bottom:2px;">${title}</strong>
                <span style="font-size:11px; color:var(--text-muted);">${msg}</span>
            </div>
        `;
        container.appendChild(toast);
        lucide.createIcons();

        // Expire toast
        setTimeout(() => {
            toast.style.animation = 'none';
            toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-20px)';
            setTimeout(() => toast.remove(), 400);
        }, 3000);
    }

    // ----------------------------------------------------
    // 13. EXPORT EXCEL & PDF UTILITIES
    // ----------------------------------------------------
    function exportToExcel() {
        try {
            // Prepare clean data array for Excel
            const excelRows = filteredData.map(item => ({
                "Order ID": item.orderId,
                "Customer Name": item.customerName,
                "Customer Segment": item.segment,
                "Order Date": item.date,
                "Product Category": item.category,
                "Product Name": item.product,
                "Sales Territory": item.region,
                "Sales Representative": item.salesRep,
                "Quantity Ordered": item.quantity,
                "Unit Price ($)": item.pricePerUnit,
                "Discount Applied": item.discount,
                "Calculated Revenue ($)": item.revenue,
                "Product Cost ($)": item.cost,
                "Net Profit ($)": item.profit
            }));

            // SheetJS logic
            const worksheet = XLSX.utils.json_to_sheet(excelRows);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Aura Sales Data");

            // Format column widths roughly
            const wscols = [
                {wch:15}, {wch:25}, {wch:15}, {wch:12}, {wch:20}, 
                {wch:30}, {wch:15}, {wch:20}, {wch:10}, {wch:12}, 
                {wch:12}, {wch:15}, {wch:15}, {wch:15}
            ];
            worksheet['!cols'] = wscols;

            XLSX.writeFile(workbook, "aura_sales_analytics_export.xlsx");
            showToast("Export Successful", "Dataset compiled into Excel spreadsheet.", "var(--success)");
        } catch (error) {
            console.error("Excel Export Error:", error);
            showToast("Export Failed", "Error creating Excel spreadsheet file.", "var(--danger)");
        }
    }

    function exportToPDF() {
        try {
            const pdfArea = document.getElementById('dashboard-pdf-area');
            showToast("Generating PDF", "Compiling high-fidelity PDF report, please wait...", "var(--primary)");

            // Temporarily set height/scroll properties to ensure html2canvas captures entire grid clean
            html2canvas(pdfArea, {
                useCORS: true,
                allowTaint: true,
                backgroundColor: activeTheme === 'dark' ? '#0F172A' : '#F8FAFC',
                scale: 2 // High quality retina render
            }).then(canvas => {
                const imgData = canvas.toDataURL('image/png');
                
                // standard jsPDF constructor
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF('l', 'mm', 'a4'); // Landscape
                const imgWidth = 297; // A4 standard width
                const pageHeight = 210; // A4 standard height
                const imgHeight = (canvas.height * imgWidth) / canvas.width;
                let heightLeft = imgHeight;
                let position = 0;

                pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
                heightLeft -= pageHeight;

                // If content spans multiple vertical pages in ratio
                while (heightLeft >= 0) {
                    position = heightLeft - imgHeight;
                    pdf.addPage();
                    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
                    heightLeft -= pageHeight;
                }

                pdf.save("aura_executive_sales_report.pdf");
                showToast("PDF Download Ready", "Executive report generated successfully.", "var(--success)");
            });
        } catch (error) {
            console.error("PDF Export Error:", error);
            showToast("PDF Export Failed", "Could not assemble PDF document report.", "var(--danger)");
        }
    }

    // ----------------------------------------------------
    // 14. HELPER UTILITIES
    // ----------------------------------------------------
    function animateNumber(elementId, targetVal, isCurrency = false, suffix = '', prefix = '') {
        const el = document.getElementById(elementId);
        if (!el) return;

        let start = 0;
        const duration = 800; // ms
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Ease out quad formula
            const easeProgress = progress * (2 - progress);
            const currentVal = start + easeProgress * (targetVal - start);
            
            if (isCurrency) {
                el.textContent = `${prefix}$${Math.round(currentVal).toLocaleString()}${suffix}`;
            } else {
                // If it's a decimal format or percentage
                if (suffix === '%' || elementId === 'val-margin') {
                    el.textContent = `${prefix}${currentVal.toFixed(1)}${suffix}`;
                } else {
                    el.textContent = `${prefix}${Math.round(currentVal).toLocaleString()}${suffix}`;
                }
            }

            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }
        requestAnimationFrame(update);
    }

    function renderSparkline(elementId, seriesData, color) {
        const container = document.getElementById(elementId);
        if (!container) return;
        container.innerHTML = ''; // Clear

        // Take last 15 points to represent sparkline trending
        const dataSample = seriesData.slice(-15);

        const sparkOptions = {
            series: [{ data: dataSample }],
            chart: {
                type: 'line',
                width: '100%',
                height: 40,
                sparkline: { enabled: true },
                animations: { enabled: false }
            },
            stroke: { width: 1.8, colors: [color] },
            tooltip: { enabled: false },
            colors: [color]
        };

        const sparkChart = new ApexCharts(container, sparkOptions);
        sparkChart.render();
    }

    function formatNumberShort(num) {
        if (num >= 1e6) {
            return (num / 1e6).toFixed(1) + 'M';
        } else if (num >= 1e3) {
            return (num / 1e3).toFixed(0) + 'K';
        }
        return num.toFixed(0);
    }

    function formatDateString(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // Initialize application
    init();
});
