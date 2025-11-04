import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

// REMOVED: import './style.css'; // This line was deleted as the file no longer exists.

// Find the root element where the application will be injected
const rootElement = document.getElementById("root");

if (rootElement) {
    // Use ReactDOM.createRoot to bootstrap the React application
    ReactDOM.createRoot(rootElement).render(
        <React.StrictMode>
            <App />
        </React.StrictMode>
    );
} else {
    console.error("Root element with ID 'root' not found in the HTML.");
}
