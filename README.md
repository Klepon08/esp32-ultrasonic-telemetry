# Hida AIoT: ESP32 + HC-SR04 Telemetry Dashboard

Real-time ultrasonic distance telemetry dashboard backed by ESP32, Firebase Realtime Database, and an AI diagnostic assistant. Designed with an Adaptive Liquid Glass interface (Light and Dark modes), a built-in Demo Simulator for offline portfolio review, and zero hardcoded API keys in client code.

## Architecture

1. **HC-SR04 Ultrasonic Sensor**: Emits 40 kHz trigger pulse (10 us) and measures echo return duration (`2 to 400 cm`, `SOUND_SPEED = 0.034 cm/us`).
2. **ESP32 Firmware (`esp32_hcsr04.ino`)**: Reads distance every `2000 ms`, filters readings within `0 < d < 400 cm`, updates `sensor/jarak`, and appends history to `sensor/riwayat`.
3. **Firebase RTDB**: Stores latest state and rolling history in `asia-southeast1`.
4. **Web Dashboard (`index.html`, `styles.css`, `app.js`)**: Renders real-time readout, zone classification (`< 10 cm` Collision Risk, `10 to 100 cm` Caution, `> 100 cm` Clear), 30-sample Canvas history chart, Demo Simulator, and AI diagnostics.
5. **Serverless AI Proxy (`api/chat.js`)**: Optional Vercel Function endpoint that keeps `GEMINI_API_KEY` on the server.

## Hardware Pinout

| HC-SR04 Pin | ESP32 Pin | Notes |
| --- | --- | --- |
| VCC | 5V / VIN | Sensor power supply |
| GND | GND | Common ground |
| TRIG | GPIO 5 | 10 us trigger output |
| ECHO | GPIO 18 | Echo pulse input (use voltage divider if 5V logic) |

## Project Structure

```text
esp32_hcsr04/
├── docs/
│   ├── PRD.md          # Product requirements & acceptance criteria
│   ├── ARCHITECTURE.md # End-to-end hardware, RTDB & proxy architecture
│   ├── DESIGN.md       # Adaptive Liquid Glass tokens & interaction spec
│   └── PREFERENCES.md  # Project design, output & verification standards
├── api/
│   └── chat.js         # Vercel serverless proxy for Gemini API
├── index.html          # Portfolio telemetry dashboard
├── styles.css          # Adaptive Liquid Glass tokens & responsive layout
├── app.js              # Telemetry state, Retina Canvas chart, Demo/Live & AI logic
├── esp32_hcsr04.ino    # ESP32 Arduino firmware
├── secrets.example.h   # Credential template for firmware
├── vercel.json         # Vercel deployment & security headers config
├── .gitignore          # Excludes secrets.h, .env*, legacy prototype & internal docs
└── README.md
```

## Running Locally

Serve the folder with any static server (needed for ES modules):

```bash
npx serve .
# or
python -m http.server 8080
```

Open `http://localhost:8080`. The dashboard starts in **Demo Mode** so all controls, threshold alerts, charts, and the local diagnostic engine work immediately without hardware attached. Switch to **Live** in the top bar to poll Firebase RTDB.

## Deploying to Vercel

1. Push this repository to GitHub (verify `hida aiiot.html` and `secrets.h` remain ignored).
2. Import the repository in Vercel with Framework Preset set to **Other** (no build command needed).
3. In **Project Settings > Environment Variables**, add `GEMINI_API_KEY` to enable the `/api/chat` serverless proxy (`api/chat.js`).
4. Deploy. Static assets are served with security headers from `vercel.json`, and `/api/chat` stays cache-free (`Cache-Control: no-store`).

## Security Checklist Before Public Push

- Copy `secrets.example.h` to `secrets.h` (already referenced by `esp32_hcsr04.ino` and ignored by `.gitignore`) before compiling firmware.
- Rotate any previously exposed Gemini API key or Firebase legacy token.
- Set `GEMINI_API_KEY` in your hosting provider environment variables (e.g., Vercel) when using `/api/chat`.
