/**
 * premium-sales-dashboard - Data Generator
 * Generates realistic enterprise-grade sales data with seasonal trends,
 * products, reps, discount structures, and real-time simulator capabilities.
 */

(function() {
    // Configuration options for B2B Enterprise Data
    const PRODUCTS = {
        'Software': [
            { name: 'Enterprise Cloud Suite', basePrice: 12000, costPercentage: 0.15 },
            { name: 'AI Predictive Analytics Platform', basePrice: 8500, costPercentage: 0.20 },
            { name: 'Quantum Cybersecurity Core', basePrice: 15000, costPercentage: 0.25 },
            { name: 'BigData Compute Engine License', basePrice: 9500, costPercentage: 0.18 }
        ],
        'Hardware': [
            { name: 'Apex Edge Core Router', basePrice: 4500, costPercentage: 0.55 },
            { name: 'IoT Telemetry Gateway Node', basePrice: 850, costPercentage: 0.40 },
            { name: 'Quantum Hashing Accelerator v2', basePrice: 7200, costPercentage: 0.60 },
            { name: 'Neural Processing Cluster Rack', basePrice: 24000, costPercentage: 0.65 }
        ],
        'Professional Services': [
            { name: 'Strategic Architecture Review', basePrice: 5000, costPercentage: 0.35 },
            { name: 'Enterprise Cloud Migration Delivery', basePrice: 18000, costPercentage: 0.45 },
            { name: 'Custom AI Model Training Boot', basePrice: 12500, costPercentage: 0.30 }
        ],
        'Support & Maintenance': [
            { name: '24/7 Platinum Mission-Critical Support', basePrice: 3500, costPercentage: 0.25 },
            { name: 'Dedicated Principal TAM Retainer', basePrice: 6000, costPercentage: 0.20 }
        ]
    };

    const CUSTOMERS = [
        { name: 'Acme Global Holdings', segment: 'Enterprise' },
        { name: 'Globex Industries Inc.', segment: 'Enterprise' },
        { name: 'Stark Advanced Systems', segment: 'Enterprise' },
        { name: 'Wayne Capital Partners', segment: 'Enterprise' },
        { name: 'Tyrell Bio-Logic Group', segment: 'Mid-Market' },
        { name: 'Cyberdyne Systems Corp', segment: 'Enterprise' },
        { name: 'Hooli Technology Corp', segment: 'Enterprise' },
        { name: 'Vehement Capital Partners', segment: 'Mid-Market' },
        { name: 'Pied Piper Tech Solutions', segment: 'Mid-Market' },
        { name: 'Initech Software Systems', segment: 'Mid-Market' },
        { name: 'Umbrella Corporation', segment: 'Enterprise' },
        { name: 'Soylent Foods Corp', segment: 'Mid-Market' },
        { name: 'Virtucon B2B Logistics', segment: 'Mid-Market' },
        { name: 'Massive Dynamic Inc', segment: 'Enterprise' },
        { name: 'Delos Destination Systems', segment: 'Enterprise' },
        { name: 'Buy n Large Retail Group', segment: 'Enterprise' },
        { name: 'Shinra Electric Power Co', segment: 'Enterprise' },
        { name: 'Weyland-Yutani Logistics', segment: 'Enterprise' }
    ];

    const REGIONS = ['North America', 'Europe', 'Asia-Pacific', 'Latin America'];

    const REPS_BY_REGION = {
        'North America': ['Sarah Jenkins', 'Marcus Vance', 'David Miller'],
        'Europe': ['Elena Rostova', 'Christian Dubois', 'Sophie Becker'],
        'Asia-Pacific': ['Aiko Tanaka', 'Li Wei', 'Rajesh Patel'],
        'Latin America': ['Carlos Mendez', 'Isabella Gomez', 'Mateo Silva']
    };

    const DISCOUNTS = [0, 0.05, 0.10, 0.15, 0.20, 0.25]; // up to 25% discounts

    // Helper to generate a random number within a range
    function randomRange(min, max) {
        return Math.random() * (max - min) + min;
    }

    // Helper to choose a random item from an array
    function choose(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    // Helper to format date as YYYY-MM-DD
    function formatDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    let orderCounter = 1000;

    /**
     * Generates a single sales order
     * @param {Date} date - Specific date for the order
     * @returns {Object} A realistic sales order
     */
    function createSalesOrder(date) {
        orderCounter++;
        const id = `ORD-2025-${orderCounter}`;

        // Select Customer
        const customer = choose(CUSTOMERS);

        // Select Category & Product
        const categories = Object.keys(PRODUCTS);
        const category = choose(categories);
        const productInfo = choose(PRODUCTS[category]);

        // Select Region and Rep
        const region = choose(REGIONS);
        const reps = REPS_BY_REGION[region];
        const salesRep = choose(reps);

        // Select Quantity & Discount
        // Hardware & Software can have higher quantities
        let qty = Math.floor(randomRange(1, 10));
        if (category === 'Support & Maintenance') {
            qty = Math.floor(randomRange(1, 4));
        } else if (category === 'Hardware') {
            qty = Math.floor(randomRange(1, 25));
        }
        
        // Dynamic price with a slight variance
        const priceVariance = randomRange(0.95, 1.05);
        const actualPrice = parseFloat((productInfo.basePrice * priceVariance).toFixed(2));
        
        // Discount selection (large enterprise gets higher probability of discount)
        let discount = 0;
        if (customer.segment === 'Enterprise' && Math.random() < 0.65) {
            discount = choose(DISCOUNTS);
        } else if (Math.random() < 0.3) {
            discount = choose(DISCOUNTS.slice(0, 3)); // up to 10%
        }

        // Calculate Revenue, Cost, Profit
        const revenue = parseFloat((qty * actualPrice * (1 - discount)).toFixed(2));
        const costBase = qty * actualPrice * productInfo.costPercentage;
        const costVariance = randomRange(0.98, 1.02);
        const cost = parseFloat((costBase * costVariance).toFixed(2));
        const profit = parseFloat((revenue - cost).toFixed(2));

        return {
            orderId: id,
            customerName: customer.name,
            segment: customer.segment,
            date: formatDate(date),
            product: productInfo.name,
            category: category,
            region: region,
            salesRep: salesRep,
            quantity: qty,
            pricePerUnit: actualPrice,
            discount: discount,
            revenue: revenue,
            cost: cost,
            profit: profit
        };
    }

    /**
     * Generates a list of initial orders from January 1, 2025 to Current Date
     * Seed is deterministic or highly shaped to create beautiful trends.
     */
    function generateInitialData(count = 1200) {
        const data = [];
        const startDate = new Date(2025, 0, 1);
        const endDate = new Date(2026, 5, 8); // Current date is Jun 8, 2026
        const totalDays = Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24));

        for (let i = 0; i < count; i++) {
            // Distribute dates with a linear trend upwards
            // Higher index -> higher probability of being near end date (to simulate growth)
            const progress = i / count;
            const randBias = Math.pow(Math.random(), 0.85); // slight bias towards recent dates
            const dayOffset = Math.floor(progress * totalDays * 0.95 + randBias * totalDays * 0.05);
            
            const orderDate = new Date(startDate.getTime());
            orderDate.setDate(startDate.getDate() + dayOffset);

            // Seasonality Adjustment
            // Q4 spike (Oct, Nov, Dec)
            // Summer slow down (July, Aug)
            const month = orderDate.getMonth();
            let seasonalFactor = 1.0;
            if (month === 10 || month === 11) { // Nov, Dec
                seasonalFactor = 1.35; // +35% activity
            } else if (month === 0) { // Jan
                seasonalFactor = 0.75; // -25% activity post-holidays
            } else if (month === 6 || month === 7) { // July, Aug
                seasonalFactor = 0.85; // Summer slowdown
            }

            // Let's decide if this order gets skipped based on seasonality
            if (Math.random() > seasonalFactor) {
                // If seasonal factor is low, skip some items or recreate
                // Just add standard order but reduce revenue slightly
            }

            const order = createSalesOrder(orderDate);
            
            // Adjust order numbers to shape seasonality
            if (month === 10 || month === 11) {
                order.revenue = parseFloat((order.revenue * 1.25).toFixed(2));
                order.profit = parseFloat((order.revenue - order.cost).toFixed(2));
            } else if (month === 0) {
                order.revenue = parseFloat((order.revenue * 0.85).toFixed(2));
                order.profit = parseFloat((order.revenue - order.cost).toFixed(2));
            }

            data.push(order);
        }

        // Sort data chronologically by date
        data.sort((a, b) => new Date(a.date) - new Date(b.date));

        // Re-assign order IDs to match chronological order
        data.forEach((item, index) => {
            item.orderId = `ORD-2025-${1000 + index}`;
        });

        orderCounter = 1000 + data.length;
        return data;
    }

    // Export functions to global window namespace
    window.SalesDataEngine = {
        generateInitialData: generateInitialData,
        createNextLiveOrder: function() {
            // Create a live order on current date (Jun 8, 2026) or incremental dates
            const currentDate = new Date(2026, 5, 8);
            return createSalesOrder(currentDate);
        }
    };
})();
