# Product Requirements Document (PRD): Hida AIoT

## 1. Overview

**Hida AIoT** is an end-to-end ultrasonic distance telemetry dashboard built around an ESP32 microcontroller, an HC-SR04 ultrasonic sensor, Firebase Realtime Database (RTDB), and an AI diagnostic assistant. The web interface is structured as a portfolio-ready showcase that works both with live hardware and offline via a built-in Demo Simulator.

## 2. Problem Statement

Hardware-backed IoT student prototypes typically fail as public portfolio pieces for three reasons:
1. When the physical ESP32 is powered off, visitors see an empty screen (`0 cm` / `Connecting...`) and cannot evaluate the interface.
2. Historical telemetry pushed by firmware (`sensor/riwayat`) goes unused on the client, leaving only a single static readout.
3. API keys and Wi-Fi/database secrets are hardcoded in client JavaScript or firmware source files, creating security leaks on public repositories.

## 3. Target Audience

- Engineering recruiters and technical interviewers reviewing embedded/IoT and frontend craft.
- Academic supervisors evaluating ESP32 + cloud integration.
- Developers testing real-time ultrasonic telemetry with an AI diagnostic interface.

## 4. Functional Requirements

### 4.1 Telemetry Display & Visualization
- Display current distance in centimeters (`cm`) using monospace `tabular-nums`.
- Classify distance into three safety zones matching firmware and AI thresholds:
  - **Collision Risk:** `< 10 cm`
  - **Caution Zone:** `10 cm to 100 cm`
  - **Clear Range:** `> 100 cm` (up to `400 cm` effective HC-SR04 limit)
- Render a real-time rolling history chart (last `30` samples from `sensor/riwayat` in Live Mode, or simulated stream in Demo Mode) with dashed threshold guides (`10 cm` and `100 cm`) and hover inspection.
- Compute and display session KPIs: **Min**, **Average**, and **Max** distance, plus last-updated timestamp.

### 4.2 Dual Operating Modes (Demo & Live)
- **Demo Mode (Default):** Starts immediately with seeded history, an **Auto Sweep** generator, a **Manual** range slider (`2 to 400 cm`), and one-click zone presets (`6.5 cm`, `48 cm`, `185 cm`).
- **Live Mode:** Polls Firebase RTDB (`sensor/jarak.json` and `sensor/riwayat.json?orderBy="$key"&limitToLast=30`) every `2500 ms` and surfaces explicit `Connecting`, `Live Hardware`, `No Sensor Data`, and `Offline / Blocked` states.

### 4.3 Diagnostic Assistant
- Support three selectable backends via the Settings modal (no secrets hardcoded in source):
  1. **Local Telemetry Engine:** Works offline with zero API keys, answering distance safety, trend analysis, and HC-SR04 physics questions using live telemetry state.
  2. **Serverless Proxy (`/api/chat`):** Calls Vercel Function (`api/chat.js`) backed by server-side `GEMINI_API_KEY`.
  3. **Gemini BYOK:** Accepts a user-supplied API key stored exclusively in `sessionStorage`.
- Provide one-click quick prompt chips, Web Speech API voice input (`id-ID`), and optional Text-to-Speech toggle.
- Render all user and assistant messages via `textContent` to prevent DOM XSS.

### 4.4 Architecture Transparency
- Provide an in-app **System Architecture** modal summarizing the 4-stage hardware-to-web pipeline and exact ESP32 pinout (`GPIO 5` Trig, `GPIO 18` Echo, `2000 ms` polling, `asia-southeast1`).

## 5. Non-Functional Requirements

- **Security:** Zero hardcoded API keys in `index.html`, `app.js`, or `api/chat.js`; firmware credentials isolated via `secrets.example.h` / `.gitignore`.
- **Visual Craft:** Adaptive Liquid Glass across Light and Dark modes, pure depth without wireframe outlines, WCAG 2.2 AA contrast, and `prefers-reduced-motion` support.
- **Responsiveness:** `0px` horizontal overflow across `375px`, `768px`, `1024px`, and `1440px` viewports; minimum `44px` tap targets on primary controls.
- **Zero Build Dependency:** Runs directly as static HTML/CSS/JS (`defer` script for `file://` compatibility) on any static host or Vercel (with ESM serverless function `api/chat.js`).

## 6. Out of Scope (Current Release)

- User authentication / multi-device fleet management.
- Persistent cloud chat history or CSV export.
- Bidirectional hardware actuation (relay/buzzer control from the web UI).

## 7. Acceptance Criteria

1. Opening `index.html` via a static server renders active Demo Mode telemetry, a 30-sample Canvas chart, and a responsive Local Telemetry Engine with zero console or page errors.
2. Clicking `Danger 6.5 cm` immediately updates the hero readout to `6.5 cm`, switches zone status to `Collision Risk`, and reflects the warning in the assistant reply.
3. Switching Light/Dark themes updates all glass surfaces, chart colors, and maintains readable contrast.
4. No horizontal overflow occurs at `375px`, `768px`, `1024px`, or `1440px`.
5. No secret strings appear in tracked portfolio files (`index.html`, `styles.css`, `app.js`, `api/chat.js`, `secrets.example.h`).
