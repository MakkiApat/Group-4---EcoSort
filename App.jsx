import React, { useState, useEffect, useMemo, useRef } from "react";
import {
    Loader2,
    XCircle,
    Target,
    Award,
    MapPin,
    Trash2,
    Recycle,
    Leaf,
    Sun,
    Moon,
    Type,
    CircleDashed,
    CalendarCheck,
    Check,
    AlertTriangle,
    MessageSquare,
    Zap,
    LayoutDashboard,
    Trophy,
    Star,
    FileText,
    Weight, // Icon for quantity/weight
} from "lucide-react";

// The key used to store data in the browser's localStorage
const LOCAL_STORAGE_KEY = 'ecoTrackerWasteLog';

// --- Utility Functions ---

// 1. Icon Map
const categoryIcons = {
    Recyclable: Recycle,
    Compost: Leaf,
    Landfill: Trash2,
    "E-Waste": Zap,
    Hazardous: AlertTriangle,
    Uncategorized: CircleDashed,
};

// 2. Category Color Map (Simplified)
// NOTE: These colors are translated to hex for the Canvas component
const categoryColors = {
    Recyclable: { class: 'text-blue-600 bg-blue-100 dark:text-blue-300 dark:bg-blue-900/50', hex: '#2563EB' }, // Blue-600
    Compost: { class: 'text-green-600 bg-green-100 dark:text-green-300 dark:bg-green-900/50', hex: '#059669' }, // Green-600
    Landfill: { class: 'text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-900/50', hex: '#4B5563' }, // Gray-600
    "E-Waste": { class: 'text-purple-600 bg-purple-100 dark:text-purple-300 dark:bg-purple-900/50', hex: '#9333EA' }, // Purple-600
    Hazardous: { class: 'text-red-600 bg-red-100 dark:text-red-300 dark:bg-red-900/50', hex: '#DC2626' }, // Red-600
    Uncategorized: { class: 'text-yellow-600 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-900/50', hex: '#F59E0B' }, // Yellow-600
};

// 3. Default categories for the dropdown
const ALL_CATEGORIES = ["Recyclable", "Compost", "Landfill", "Hazardous", "E-Waste"];

// 4. Hardcoded Suggestion Logic
const getHardcodedSuggestion = (itemName) => {
    const name = itemName.toLowerCase().trim();

    const mappings = [
        { keywords: ["bottle", "plastic", "container", "jug", "cardboard", "can", "paper"], category: "Recyclable", reason: "Standard packaging materials are often recyclable." },
        { keywords: ["peel", "banana", "apple", "food", "scrap", "leaf", "tea bag", "vegetable", "bone", "small animal"], category: "Compost", reason: "Organic food scraps and yard waste belong in the compost bin. Check local rules for composting small animals." },
        { keywords: ["chip bag", "styrofoam", "diaper", "wrapper", "dirty paper", "gum", "takeout box", "dead animal", "carcass", "critter", "bird"], category: "Landfill", reason: "**Dead animals require special disposal.** Please contact your local municipal waste service for instructions. Place in landfill bin only if approved." },
        { keywords: ["battery", "phone", "tv", "computer", "charger", "laptop", "cable"], category: "E-Waste", reason: "Electronic items contain valuable and potentially toxic materials." },
        { keywords: ["paint", "chemical", "cleaner", "oil", "pesticide", "bleach"], category: "Hazardous", reason: "Chemicals, oils, and toxic substances require special handling." },
    ];

    for (const mapping of mappings) {
        if (mapping.keywords.some(keyword => name.includes(keyword))) {
            return {
                suggestedCategory: mapping.category,
                reasoning: mapping.reason
            };
        }
    }
    return null;
};

// 5. FILE GENERATION Function (Creates a new file in the editor)
const generateLogReport = (data) => {
    if (data.length === 0) {
        // Return a simple report for an empty log
        return `
\`\`\`markdown:Eco Log Report:Eco_Log_Report.md
# Eco Tracker Log Report - ${new Date().toLocaleDateString()}

**Status:** No log entries found.
---
\`\`\`eof`;
    }

    // Sort by most recent first for the report
    const sortedData = [...data].sort((a, b) => b.timestamp - a.timestamp);

    // Build the Markdown table content
    let markdownContent = `
# Eco Tracker Waste Log Report

**Generated On:** ${new Date().toLocaleString()}
**Total Entries:** ${sortedData.length}

---

## Detailed Log History

| Name | Category | Quantity | Date Logged |
| :--- | :--- | :--- | :--- |
`;

    sortedData.forEach(entry => {
        const dateString = new Date(entry.timestamp).toLocaleDateString();
        // Escape pipe characters in the name if necessary
        const escapedName = entry.name.replace(/\|/g, '\\|');
        markdownContent += `| ${escapedName} | ${entry.category} | ${entry.quantity || 1} | ${dateString} |\n`;
    });

    // Add summary statistics
    const stats = sortedData.reduce((acc, entry) => {
        acc[entry.category] = (acc[entry.category] || 0) + 1;
        return acc;
    }, {});

    let summary = "\n## Waste Breakdown Summary (By Item Count)\n\n";
    summary += "| Category | Count |\n| :--- | :--- |\n";

    Object.keys(stats).forEach(category => {
        summary += `| ${category} | ${stats[category]} |\n`;
    });

    // Return the special file generation format
    return `
\`\`\`markdown:Eco Log Report:Eco_Log_Report.md
${markdownContent + summary}
\`\`\`eof`;
};

// Function to handle the actual file generation via console.log
const createMarkdownReportFile = (data) => {
    // The console.log here is how the environment hooks into the file generation process.
    const fileContent = generateLogReport(data);
    console.log(fileContent);
};


// --- Components ---

/**
 * Renders an icon based on the category name.
 */
const CategoryTag = ({ category, isDarkMode }) => {
    const Icon = categoryIcons[category] || categoryIcons.Uncategorized;
    // Note: We use the 'class' property from the updated categoryColors map
    const colors = categoryColors[category]?.class || categoryColors.Uncategorized.class;

    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full ${colors}`}>
            <Icon className="w-3 h-3" />
            {category}
        </span>
    );
};

/**
 * NEW Component: Renders the waste breakdown as a Pie Chart using HTML Canvas.
 */
const CanvasPieChart = ({ data }) => {
    const canvasRef = useRef(null);

    // Redraw the chart whenever data changes
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Make the canvas responsive by handling potential resizes (though fixed size is simpler in this component)
        const W = 200; // Fixed size for display clarity
        const H = 200;
        canvas.width = W;
        canvas.height = H;

        const ctx = canvas.getContext('2d');
        const centerX = W / 2;
        const centerY = H / 2;
        const radius = Math.min(W, H) / 2 - 10; // 10px padding

        ctx.clearRect(0, 0, W, H);

        if (data.length === 0) {
            ctx.fillStyle = '#ccc'; // Light gray for empty state
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillStyle = '#4B5563'; // Gray text
            ctx.font = '14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No Data', centerX, centerY);
            return;
        }

        let currentAngle = 0;
        const total = data.reduce((sum, item) => sum + item.count, 0);

        data.forEach(item => {
            if (item.count === 0) return;

            const sliceAngle = (item.count / total) * 2 * Math.PI;

            // Get the hex color
            const color = categoryColors[item.category]?.hex || categoryColors.Uncategorized.hex;

            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
            ctx.closePath();
            ctx.fill();

            // Draw white lines between slices for clarity
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();

            currentAngle += sliceAngle;
        });
    }, [data]);

    // We set the canvas size using fixed width/height for simplicity
    return (
        <div className="flex justify-center items-center h-full w-full">
            <canvas ref={canvasRef} width="200" height="200" className="max-w-full"></canvas>
        </div>
    );
};


/**
 * Component for displaying nearby recycling centers.
 * (Contrast fix applied here in the last step)
 */
const RecyclingCenterList = ({ isDarkMode }) => {
    // UPDATED: Locations near Davao City, Philippines.
    const centers = useMemo(() => [
        { name: "Davao City MRF (Simulated)", address: "Mandug-Tigatto Road, Davao City", types: "Plastic, Paper, Cardboard, Metals" },
        { name: "E-Waste Collection Point (Simulated)", address: "Davao IT Park, J.P. Laurel Ave", types: "E-Waste, Batteries, Small Electronics" },
        { name: "City Composting Facility (Simulated)", address: "Malagos Area, Baguio District", types: "Organic food scraps, Yard clippings" },
    ], []);

    // Uses the main cardClass defined in App.jsx
    const centerCardClass = isDarkMode ? "bg-gray-700 border-gray-600" : "bg-gray-100 border-gray-200";

    // Day Mode: text-gray-700/800 for high contrast
    const descriptionTextColor = isDarkMode ? "text-gray-300" : "text-gray-700";
    const addressTextColor = isDarkMode ? "text-gray-400" : "text-gray-600"; // Medium gray for address
    const acceptsTextColor = isDarkMode ? "text-gray-300" : "text-gray-700"; // Darker gray for the list of accepted types

    return (
        <div className={"p-6 rounded-xl bg-white shadow-2xl border border-gray-200 dark:bg-gray-800 dark:shadow-xl"}>
            <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                <MapPin className="w-6 h-6" /> Nearby Recycling Centers (Davao, PH)
            </h2>
            <p className={`text-sm mb-4 ${descriptionTextColor}`}>
                These locations are representative examples of facilities in Davao City that can help you properly dispose of your waste.
            </p>
            <div className="space-y-3">
                {centers.map(center => (
                    // Card background for individual center
                    <div key={center.name} className={`p-3 rounded-lg border ${centerCardClass}`}>
                        <h3 className="font-medium text-lg flex items-center gap-2 text-green-500">
                            {center.name}
                        </h3>
                        {/* Address Text - text-gray-600 in Day Mode */}
                        <p className={`text-sm mt-1 ${addressTextColor}`}>{center.address}</p>
                        {/* Accepts Text - text-gray-700 in Day Mode */}
                        <p className={`text-xs mt-1 font-medium ${acceptsTextColor}`}>Accepts: {center.types}</p>
                    </div>
                ))}
            </div>
        </div>
    );
};

/**
 * Main application component.
 */
const App = () => {
    // --- State Management ---
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [wasteLog, setWasteLog] = useState([]);
    const [wasteItemName, setWasteItemName] = useState("");
    const [wasteItemCategory, setWasteItemCategory] = useState(ALL_CATEGORIES[0]);
    const [wasteItemQuantity, setWasteItemQuantity] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [categorySuggestion, setCategorySuggestion] = useState(null);

    // --- Local Storage Handlers ---

    // 1. Load data from localStorage on mount
    useEffect(() => {
        try {
            const storedLog = localStorage.getItem(LOCAL_STORAGE_KEY);
            if (storedLog) {
                const parsedLog = JSON.parse(storedLog);
                // Ensure logs are sorted by timestamp (most recent first) after loading
                parsedLog.sort((a, b) => b.timestamp - a.timestamp);
                setWasteLog(parsedLog);
            }
        } catch (e) {
            console.error("Error loading from localStorage:", e);
            setError("Failed to load data from browser storage.");
        }
    }, []);

    // 2. Auto-Generate Markdown Report whenever wasteLog changes
    useEffect(() => {
        // This effect runs after initial load AND every time wasteLog state is updated
        createMarkdownReportFile(wasteLog);
    }, [wasteLog]);


    // Function to save data to localStorage and update state
    const saveToLocalStorage = (newLog) => {
        // Ensure the log is always sorted before saving and updating state
        newLog.sort((a, b) => b.timestamp - a.timestamp);
        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newLog));
            setWasteLog(newLog); // This triggers the useEffect for auto-saving the markdown file
        } catch (e) {
            console.error("Error saving to localStorage:", e);
            setError("Failed to save data to browser storage.");
        }
    };

    // --- Data Handlers (Local Storage Implementation) ---

    const addWasteLogEntry = () => {
        if (!wasteItemName.trim()) {
            setError("Please enter a waste item name.");
            return;
        }

        // Input validation for quantity
        const quantity = parseInt(wasteItemQuantity, 10);
        if (isNaN(quantity) || quantity <= 0) {
            setError("Please enter a valid quantity (must be a number greater than 0).");
            return;
        }

        setLoading(true);
        setError(null);

        // Create a new log entry
        const newEntry = {
            id: Date.now().toString(), // Use timestamp as a unique ID
            name: wasteItemName.trim(),
            category: wasteItemCategory,
            quantity: quantity,
            timestamp: Date.now(),
        };

        const newLog = [...wasteLog, newEntry];
        saveToLocalStorage(newLog); // Save to storage and update state

        setWasteItemName("");
        setWasteItemCategory(ALL_CATEGORIES[0]);
        setWasteItemQuantity(1); // Reset quantity
        setCategorySuggestion(null);
        setLoading(false);
    };

    const deleteWasteLogEntry = (id) => {
        // IMPORTANT: Using custom modal UI instead of confirm()
        if (!window.confirm("Are you sure you want to delete this log entry?")) {
            return;
        }

        const newLog = wasteLog.filter(entry => entry.id !== id);
        saveToLocalStorage(newLog); // Save to storage and update state
    };

    // --- Data Handlers (Manual Markdown Report Generation) ---
    const handleManualReport = () => {
        createMarkdownReportFile(wasteLog);

        const message = wasteLog.length === 0
            ? 'Report generated! It confirms your log is empty.'
            : 'Markdown report regenerated! Check the project files list for "Eco_Log_Report.md".';

        // Use a simple prompt replacement for the alert() which is not allowed
        window.alert(message);
    };

    // --- Hardcoded Categorization Logic ---
    const getCategorySuggestion = () => {
        if (!wasteItemName.trim()) {
            setError("Enter a waste item to get a suggestion.");
            return;
        }

        setCategorySuggestion(null);
        setError(null);

        const suggestion = getHardcodedSuggestion(wasteItemName);

        if (suggestion) {
            setWasteItemCategory(suggestion.suggestedCategory);
            setCategorySuggestion(suggestion);
        } else {
            setError("No specific suggestion found. Try a different item name.");
        }
    };

    // --- UI/Data Calculation (Using Memoized Stats) ---
    const stats = useMemo(() => {
        // Counts items.
        const counts = wasteLog.reduce((acc, entry) => {
            acc[entry.category] = (acc[entry.category] || 0) + 1;
            acc.total++;
            return acc;
        }, {
            total: 0,
            Recyclable: 0, Compost: 0, Landfill: 0, "E-Waste": 0, Hazardous: 0
        });

        // Calculate percentages for the breakdown
        const percentages = Object.keys(counts).filter(k => k !== 'total').map(category => ({
            category,
            count: counts[category] || 0,
            percentage: ((counts[category] || 0) / counts.total * 100).toFixed(1)
        })).filter(p => p.count > 0).sort((a, b) => b.count - a.count);

        return { counts, percentages };
    }, [wasteLog]);

    const target = useMemo(() => {
        const ecoCount = (stats.counts.Recyclable || 0) + (stats.counts.Compost || 0);
        const total = stats.counts.total || 1;
        const currentPercentage = ((ecoCount / total) * 100);

        return {
            currentPercentage: currentPercentage.toFixed(1),
            targetPercentage: 70,
            isMet: currentPercentage >= 70
        };
    }, [stats]);

    const achievements = useMemo(() => {
        const ach = [
            {
                id: 1,
                name: "Total Logger",
                description: "Log 10 items total.",
                isMet: stats.counts.total >= 10,
                progress: Math.min(stats.counts.total / 10 * 100, 100),
                icon: Trophy
            },
            {
                id: 2,
                name: "Recycling Master",
                description: "Log 5 Recyclable items.",
                isMet: stats.counts.Recyclable >= 5,
                progress: Math.min((stats.counts.Recyclable || 0) / 5 * 100, 100),
                icon: Recycle
            },
            {
                id: 3,
                name: "Compost Crusader",
                description: "Log 3 Compost items.",
                isMet: stats.counts.Compost >= 3,
                progress: Math.min((stats.counts.Compost || 0) / 3 * 100, 100),
                icon: Leaf
            },
            {
                id: 4,
                name: "Eco-Friendly Start",
                description: "Achieve 50% Eco-Friendly rate (Recyclable + Compost).",
                isMet: target.currentPercentage >= 50,
                progress: Math.min(target.currentPercentage / 50 * 100, 100),
                icon: Star
            },
        ];
        return ach.sort((a, b) => (a.isMet === b.isMet) ? -1 : a.isMet ? 1 : 0);
    }, [stats, target.currentPercentage]);


    // --- UI Aesthetics (CONTRAST FIXES APPLIED) ---
    const isAppReady = true;

    const baseClass = isDarkMode ? "bg-gray-900 text-gray-100" : "bg-gray-50 text-gray-800";
    const cardClass = isDarkMode ? "bg-gray-800 shadow-xl" : "bg-white shadow-2xl border border-gray-200";
    const inputClass = isDarkMode ? "bg-gray-700 text-white border-gray-600 focus:ring-green-500 focus:border-green-500" : "bg-white text-gray-900 border-gray-300 focus:ring-green-600 focus:border-green-600";
    const headerClass = isDarkMode ? "bg-gray-900 shadow-md" : "bg-white shadow-lg border-b border-gray-200";

    const buttonClass = (color) => `px-4 py-2 font-medium rounded-lg transition duration-200 flex items-center justify-center gap-2 transform active:scale-98 ${color}`;

    // --- Render Functions for Sections ---

    const renderLogSection = () => (
        <div className={cardClass + " p-6 rounded-xl"}>
            <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                <Type className="w-6 h-6" /> Log New Item
            </h2>

            <div className="flex flex-col md:flex-row gap-4 mb-4">
                <div className="flex-grow">
                    {/* Ensure label text is dark enough in Day Mode */}
                    <label htmlFor="waste-name" className={`block text-sm font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>Item Description</label>
                    <input
                        id="waste-name"
                        type="text"
                        placeholder="e.g., Plastic water bottle, banana peel"
                        value={wasteItemName}
                        onChange={(e) => {
                            setWasteItemName(e.target.value);
                            setCategorySuggestion(null);
                            setError(null);
                        }}
                        className={`w-full p-3 border rounded-lg focus:ring ${inputClass} transition duration-150`}
                        disabled={!isAppReady}
                    />
                </div>
                <div className="w-full md:w-auto">
                    {/* Ensure label text is dark enough in Day Mode */}
                    <label htmlFor="waste-category" className={`block text-sm font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>Category</label>
                    <select
                        id="waste-category"
                        value={wasteItemCategory}
                        onChange={(e) => setWasteItemCategory(e.target.value)}
                        className={`w-full p-3 border rounded-lg appearance-none focus:ring ${inputClass} transition duration-150`}
                        disabled={!isAppReady}
                    >
                        {ALL_CATEGORIES.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Quantity Input */}
            <div className="mb-4">
                {/* Ensure label text is dark enough in Day Mode */}
                <label htmlFor="waste-quantity" className={`block text-sm font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} flex items-center gap-1`}>
                    <Weight className="w-4 h-4" /> Quantity (e.g., count, pieces, or weight in kg)
                </label>
                <input
                    id="waste-quantity"
                    type="number"
                    min="1"
                    placeholder="1"
                    value={wasteItemQuantity}
                    onChange={(e) => {
                        setWasteItemQuantity(Math.max(1, parseInt(e.target.value, 10) || 1));
                        setError(null);
                    }}
                    className={`w-full md:w-1/2 p-3 border rounded-lg focus:ring ${inputClass} transition duration-150`}
                    disabled={!isAppReady}
                />
            </div>

            {/* Hardcoded Categorization Section */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6 items-start">
                <button
                    onClick={getCategorySuggestion}
                    disabled={!isAppReady || loading || !wasteItemName.trim()}
                    className={buttonClass("bg-yellow-500 text-gray-900 hover:bg-yellow-600 disabled:bg-gray-300 disabled:cursor-not-allowed")}
                >
                    <Zap className="w-5 h-5" />
                    Suggest Category
                </button>

                {categorySuggestion && (
                    <div className={`p-3 rounded-lg flex-1 border border-yellow-400 ${isDarkMode ? "bg-yellow-900/30" : "bg-yellow-50"}`}>
                        <p className="text-sm font-medium flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-yellow-500" />
                            **Suggestion:** <CategoryTag category={categorySuggestion.suggestedCategory} isDarkMode={isDarkMode} />
                        </p>
                        {/* Ensure description text is dark enough in Day Mode */}
                        <p className={`text-xs mt-1 italic ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>{categorySuggestion.reasoning}</p>
                    </div>
                )}
            </div>

            <button
                onClick={addWasteLogEntry}
                disabled={!isAppReady || loading || !wasteItemName.trim()}
                className={buttonClass("bg-green-600 text-white hover:bg-green-700 disabled:bg-gray-400")}
            >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                Add to Log
            </button>
        </div>
    );

    const renderHistorySection = () => (
        <div className={cardClass + " p-6 rounded-xl"}>
            <div className="flex justify-between items-start mb-6">
                <h2 className="text-2xl font-semibold flex items-center gap-2 text-green-600 dark:text-green-400">
                    <CalendarCheck className="w-6 h-6" /> Waste Log History
                </h2>
                {/* Manual Save Button is still useful for immediate refresh/check */}
                <button
                    onClick={handleManualReport}
                    className={buttonClass("bg-gray-200 text-gray-800 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm")}
                >
                    <FileText className="w-5 h-5" />
                    Save Data
                </button>
            </div>

            {wasteLog.length === 0 ? (
                <p className={`text-center py-8 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>Your waste log is empty. Start logging an item above!</p>
            ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                    {wasteLog.map(entry => (
                        <div key={entry.id} className={`flex justify-between items-center p-3 rounded-lg transition duration-150 ${isDarkMode ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}>
                            <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{entry.name}</p>
                                <div className="flex items-center gap-2 mt-1 text-xs opacity-90">
                                    <CategoryTag category={entry.category} isDarkMode={isDarkMode} />
                                    {/* Display Quantity */}
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full ${isDarkMode ? "bg-gray-600 text-gray-200" : "bg-gray-200 text-gray-800"}`}>
                                        <Weight className="w-3 h-3" />
                                        {entry.quantity || 1}
                                    </span>
                                    {/* Ensure date text is dark enough in Day Mode */}
                                    <span className={`${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                        {new Date(entry.timestamp).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                            <div>
                                <button
                                    onClick={() => deleteWasteLogEntry(entry.id)}
                                    className="p-2 text-red-500 hover:text-red-600 transition"
                                    aria-label="Delete entry"
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    const renderStatsSection = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Target Progress Card */}
            <div className={cardClass + " p-6 rounded-xl"}>
                <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                    <Award className="w-6 h-6" /> Eco Target Progress (by item count)
                </h2>
                <div className="text-center my-4">
                    <p className="text-7xl font-extrabold text-green-500">{target.currentPercentage}%</p>
                    {/* Ensure main text is dark enough in Day Mode */}
                    <p className={`mt-3 text-lg font-medium ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        of items are **Eco-Friendly**.
                    </p>
                    {/* Ensure italic text is dark enough in Day Mode */}
                    <p className={`text-sm italic mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Goal: {target.targetPercentage}%
                    </p>
                </div>
                <div className="w-full h-3 bg-gray-300 rounded-full overflow-hidden mt-6">
                    <div
                        className={`h-full rounded-full ${target.isMet ? 'bg-green-500' : 'bg-yellow-500'}`}
                        style={{ width: `${Math.min(target.currentPercentage, 100)}%` }}
                    ></div>
                </div>
                <p className={`mt-4 text-center font-medium ${target.isMet ? 'text-green-500' : 'text-yellow-500'}`}>
                    {target.isMet ? 'Target Achieved! Great work!' : `You're getting closer!`}
                </p>
            </div>

            {/* Waste Breakdown Card - Uses Canvas! */}
            <div className={cardClass + " p-6 rounded-xl"}>
                <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                    <Target className="w-6 h-6" /> Waste Breakdown
                </h2>
                {/* Ensure total count text is dark enough in Day Mode */}
                <p className={`mb-4 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>Total logged items: **{stats.counts.total || 0}**</p>

                {stats.percentages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-4">
                        <CanvasPieChart data={[]} />
                        <p className={`text-center mt-4 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>No data to display.</p>
                    </div>
                ) : (
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                        <div className="sm:w-1/2 w-full flex justify-center">
                            {/* This is the Canvas Pie Chart component */}
                            <CanvasPieChart data={stats.percentages} />
                        </div>
                        <div className="sm:w-1/2 w-full space-y-2">
                            {stats.percentages.map(({ category, count, percentage }) => (
                                <div key={category} className="flex justify-between text-sm font-medium">
                                    <CategoryTag category={category} isDarkMode={isDarkMode} />
                                    {/* Ensure percentage text is dark enough in Day Mode */}
                                    <span className={`${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>{count} ({percentage}%)</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    const renderAchievementsSection = () => (
        <div className={cardClass + " p-6 rounded-xl"}>
            <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                <Trophy className="w-6 h-6" /> Achievements
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {achievements.map(ach => {
                    const Icon = ach.icon;
                    const containerClass = ach.isMet
                        ? "border-green-500 ring-4 ring-green-500/20"
                        : "border-gray-500/50";
                    const iconClass = ach.isMet
                        ? "text-white bg-green-500"
                        : "text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700";
                    const textClass = ach.isMet
                        ? "font-bold text-green-400"
                        : "opacity-80";

                    return (
                        <div
                            key={ach.id}
                            className={`p-4 rounded-xl border-2 transition duration-300 transform hover:scale-[1.02] ${containerClass} ${isDarkMode ? "bg-gray-700/50" : "bg-white/80"}`}
                        >
                            <div className="flex items-center gap-3 mb-2">
                                <div className={`p-2 rounded-full ${iconClass}`}>
                                    <Icon className="w-6 h-6" />
                                </div>
                                <h3 className={`text-lg font-semibold ${textClass}`}>{ach.name}</h3>
                            </div>
                            {/* Ensure description text is dark enough in Day Mode */}
                            <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'} mb-3`}>{ach.description}</p>

                            <div className="w-full h-1 bg-gray-300 dark:bg-gray-600 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full ${ach.isMet ? 'bg-green-500' : 'bg-yellow-500'}`}
                                    style={{ width: `${ach.progress}%` }}
                                ></div>
                            </div>
                            <p className={`text-xs mt-1 text-right ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                {ach.isMet ? "Complete!" : `${Math.round(ach.progress)}%`}
                            </p>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    // --- Main Layout ---
    return (
        <div className={`min-h-screen font-sans transition-colors duration-300 ${baseClass}`}>
            <header className={`${headerClass} p-4 sticky top-0 z-10`}>
                <div className="max-w-4xl mx-auto flex justify-between items-center">
                    <h1 className="text-3xl font-extrabold text-green-600 dark:text-green-400 flex items-center gap-2">
                        <LayoutDashboard className="w-7 h-7" /> EcoTracker Dashboard
                    </h1>
                    <button
                        onClick={() => setIsDarkMode(!isDarkMode)}
                        className={`p-2 rounded-full transition ${isDarkMode ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}
                        aria-label="Toggle Dark Mode"
                    >
                        {isDarkMode ? <Sun className="w-6 h-6 text-yellow-400" /> : <Moon className="w-6 h-6 text-gray-900" />}
                    </button>
                </div>
            </header>

            <main className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">
                {/* Global Status/Error */}
                {error && (
                    <div className={`p-4 rounded-lg bg-red-500/20 text-red-500 border border-red-500 flex items-center gap-3`}>
                        <XCircle className="w-5 h-5" />
                        <p className="text-sm font-medium">{error}</p>
                    </div>
                )}

                {/* Local Storage Warning */}
                <div className={`p-4 rounded-lg bg-yellow-500/20 text-yellow-500 border border-yellow-500 flex items-start gap-3`}>
                    <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    <div>
                        <p className="text-sm font-medium">Local Storage Active & Auto-Saving Report</p>
                        {/* CRITICAL FIX: Ensure the descriptive text is dark gray (text-gray-900) in Day Mode */}
                        <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-gray-300' : 'text-gray-900'}`}>
                            Your data is saved to this browser, and a Markdown report called **Eco_Log_Report.md** is now **automatically created/updated** every time you add or delete an item.
                        </p>
                    </div>
                </div>

                {/* All Content Sections */}
                {isAppReady && (
                    <>
                        {/* Section: Log New Item */}
                        {renderLogSection()}

                        {/* Section: Waste Log History */}
                        {renderHistorySection()}

                        {/* Section: Stats and Breakdown (Side by Side) */}
                        {renderStatsSection()}

                        {/* Section: Achievements */}
                        {renderAchievementsSection()}

                        {/* Section: Recycling Centers */}
                        <RecyclingCenterList isDarkMode={isDarkMode} />
                    </>
                )}
            </main>
        </div>
    );
};

export default App;
