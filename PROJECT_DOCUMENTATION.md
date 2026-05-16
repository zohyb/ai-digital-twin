# Digital Behavior Twin - Project Documentation

This document explains all the modules and functions within the **AI Digital Twin** project. It outlines how the backend (Node.js/Express) and frontend (React/Vite) interact to track user behavior, analyze it via AI, and provide interventions.

---

## 1. Backend (Server)

The backend is located in the `server` folder. It uses Express.js, MongoDB for storage, Socket.io for real-time alerts, and Groq API for AI analysis.

### Core Files & Directories:

*   **`server.js`**: The main entry point. It sets up the Express server, connects to MongoDB, initializes Socket.io, configures middleware (CORS, JSON parser), and maps the routes (`/api/auth` and `/api/activity`).

### `src/config/`
*   **`db.js`**: Connects to the MongoDB database using Mongoose.
*   **`socket.js`**: Handles WebSocket connections using Socket.io. 
    *   `initSocket(server)`: Initializes the websocket server.
    *   `sendAlert(userId, data)`: Emits an `alert` event to a specific user's room to trigger real-time AI interventions on the frontend.

### `src/models/` (Database Schemas)
*   **`User.js`**: Defines the user schema (name, email, password, interventionMode). Contains a pre-save hook to hash passwords using bcrypt and a method `comparePassword` to verify logins.
*   **`ActivityLog.js`**: Stores active window tracking logs (userId, appName, windowTitle, timestamp).
*   **`Intervention.js`**: Stores the AI's generated alerts (distractionScore, category, reasoning, interventionMessage, userResponse).

### `src/services/`
*   **`tracker.js`**: Tracks the user's active desktop window.
    *   `startTracking(userId)`: Uses the `active-win` package to check the user's current window every 10 seconds and saves it to the `ActivityLog` collection.
    *   `stopTracking()`: Clears the interval to stop tracking.
*   **`aiService.js`**: Connects to the Groq API (Llama 3.1 model) to analyze behavior.
    *   `analyzeActivity(logs, mode)`: Sends the user's recent app logs to the Groq API. The AI acts as a "Digital Behavior Twin," categorizing apps as Productive/Distracting, assigning a distraction score, and generating a friendly intervention message if the score is high (>= 0.7).

### `src/routes/`
*   **`authRoutes.js`**: Handles user authentication.
    *   `POST /register`: Creates a new user and returns a JWT.
    *   `POST /login`: Authenticates user credentials and returns a JWT.
    *   `GET /me`: Returns the logged-in user's profile.
    *   `PUT /mode`: Updates the user's `interventionMode` (Soft, Strict, Silent).
*   **`activityRoutes.js`**: Handles tracking and AI interventions.
    *   `POST /start` & `POST /stop`: Triggers the tracker service.
    *   `GET /logs`: Fetches the last 100 activity logs for the dashboard.
    *   `POST /analyze`: Fetches the last 15 minutes of logs and passes them to `aiService`. If an intervention is triggered, it saves it to the DB and pushes a real-time alert via `sendAlert`.
    *   `PUT /intervention/:id`: Records the user's response to an alert (e.g., "followed", "ignored").
    *   `GET /stats`: Calculates daily statistics for the frontend dashboard (app usage counts, intervention success rate).

### `src/utils/`
*   **`auth.js`**: Contains JWT utility functions.
    *   `makeToken(userId)`: Generates a JSON Web Token.
    *   `verifyToken(req, res, next)`: Middleware that checks for a valid Bearer token in the request headers and extracts the `userId`.

---

## 2. Frontend (Client)

The frontend is located in the `client` folder. It is built with React and Vite.

### Core Files & Directories:

*   **`App.jsx`**: The main React component that sets up React Router. It defines public routes (Login, Register) and private routes (Dashboard) protected by the `PrivateRoute` wrapper.

### `src/services/`
*   **`api.js`**: An Axios instance configured to communicate with the backend. It uses an interceptor to automatically attach the JWT token from `localStorage` to every request.

### `src/context/` (Global State Management)
*   **`AuthContext.jsx`**: Manages the user's authentication state across the app.
    *   Provides `login`, `register`, `logout`, and `updateMode` functions.
    *   On initial load, it fetches the user's profile (`/auth/me`) using the stored token.
*   **`SocketContext.jsx`**: Manages the WebSocket connection.
    *   Connects to the backend Socket.io server upon user login.
    *   Joins a room specific to the `userId` to receive private intervention alerts in real-time.

### `src/pages/`
*   **`Login.jsx` & `Register.jsx`**: UI pages for user authentication. They communicate with the `AuthContext`.
*   **`Dashboard.jsx`**: The main user interface. It acts as the control center:
    *   **Tracking Controls**: Allows the user to start/stop tracking and manually trigger AI analysis.
    *   **Statistics**: Displays daily logs, app usage counts, and intervention success rates by calling `/activity/stats`.
    *   **Intervention Modals**: Listens for real-time `alert` events from Socket.io and displays popup messages when the AI detects distracting behavior.
    *   **Settings**: Allows the user to change their AI "Intervention Mode" (e.g., Soft vs. Strict).

---

## How It All Works Together (The Workflow)

1.  **Login/Start**: The user logs into the React frontend. The `AuthContext` saves the token, and the `SocketContext` connects to the backend.
2.  **Tracking**: The user clicks "Start Tracking" on the Dashboard. The frontend calls `/api/activity/start`. The backend starts an interval (`tracker.js`) to log the active desktop window every 10 seconds.
3.  **Analysis**: The user clicks "Analyze Behavior" (or it could be automated). The backend pulls the last 15 minutes of logs and sends them to the Groq AI (`aiService.js`).
4.  **Intervention**: If the AI determines the user is distracted (Score >= 0.7), it returns an intervention message. The backend saves this to MongoDB and emits it via WebSockets (`socket.js`).
5.  **Alert**: The frontend (`Dashboard.jsx`) receives the WebSocket event and pops up an alert modal with the AI's friendly warning. The user can choose to follow or ignore it.
