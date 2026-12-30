# System Architecture: Hida AIoT

## 1. End-to-End Pipeline

```text
[HC-SR04 Ultrasonic Sensor]
        |  40 kHz pulse (Trig: GPIO 5, Echo: GPIO 18)
        v
[ESP32 Microcontroller]  (esp32_hcsr04.ino)
        |  HTTPS every 2000 ms (validates 0 < d < 400 cm)
        v
[Firebase Realtime Database]  (asia-southeast1)
        |-- sensor/jarak    (float: latest reading, setFloat)
        |-- sensor/riwayat  (push list: rolling history, pushFloat)
        v
[Static Web Dashboard]  (index.html + styles.css + app.js)
        |-- Demo Simulator (offline fallback & interactive slider/presets)
        |-- Retina Canvas Chart (last 30 samples + 10 cm / 100 cm guides)
        |-- Diagnostic Assistant
                |-- Local Telemetry Engine (offline, zero key)
                |-- POST /api/chat -> [Vercel Serverless Proxy] (api/chat.js) -> Gemini 3.5 Flash-Lite
                |-- Optional BYOK (sessionStorage only) -> Gemini 3.5 Flash-Lite
```

## 2. Hardware Layer (`esp32_hcsr04.ino`)

| Parameter | Value | Source |
| --- | --- | --- |
| Microcontroller | ESP32 | `esp32_hcsr04.ino` |
| Trigger Pin | `GPIO 5` (`OUTPUT`) | `esp32_hcsr04.ino:6` |
| Echo Pin | `GPIO 18` (`INPUT`) | `esp32_hcsr04.ino:7` |
| Sound Speed Constant | `0.034 cm/us` | `esp32_hcsr04.ino:8` |
| Distance Formula | `duration * 0.034 / 2` | `esp32_hcsr04.ino:26` |
| Polling Interval | `2000 ms` (`0.5 Hz`) | `esp32_hcsr04.ino:56` |
| Valid Range Filter | `0 < distanceCm < 400` | `esp32_hcsr04.ino:61` |

**Hardware note:** HC-SR04 outputs a 5V echo signal on many boards. Use a resistive voltage divider (for example `1 kOhm` + `2 kOhm`) on `GPIO 18` to protect the 3.3V ESP32 input pin.

## 3. Cloud Data Schema (Firebase RTDB)

```json
{
  "sensor": {
    "jarak": 142.4,
    "riwayat": {
      "-Oabc123...": 138.2,
      "-Oabc124...": 142.4
    }
  }
}
```

- **Read path in Live Mode (`app.js`):** REST `GET` requests to `/sensor/jarak.json` and `/sensor/riwayat.json?orderBy="$key"&limitToLast=30` every `2500 ms`. Using REST polling avoids embedding Firebase Web SDK credentials in public static code.
- **Recommended RTDB Rules:** Allow `.read: true` on `/sensor` if public live viewing is desired, and restrict `.write` strictly to authenticated firmware clients.

## 4. Frontend Module Structure

- **`index.html`:** Semantic layout (`header`, `main`, two `section` decks, two accessible `role="dialog"` modals for Architecture and Settings).
- **`styles.css`:** CSS custom properties for Light/Dark Adaptive Liquid Glass, responsive CSS Grid (`1.06fr / 0.94fr` desktop, single-column `< 1024px`), and GPU-composited transitions.
- **`app.js`:** Single-state store (`state`) managing:
  - Theme persistence (`localStorage`: `hida_theme`).
  - Session AI/endpoint config (`sessionStorage`: `hida_ai_mode`, `hida_proxy_url`, `hida_gemini_key`, `hida_firebase_url`).
  - Retina (`devicePixelRatio`) Canvas chart renderer with pointer hover readout.
  - Safe DOM chat rendering (`document.createElement` + `textContent`).
  - Web Speech API recognition (`SpeechRecognition` / `webkitSpeechRecognition`) and `speechSynthesis`.

## 5. Serverless AI Proxy (`api/chat.js`)

- Accepts `POST` JSON `{ question, distanceCm, zone, historyCount }`.
- Validates payload types and caps `question` at `400` characters.
- Reads `process.env.GEMINI_API_KEY` on the server and forwards the grounded prompt to `gemini-3.5-flash-lite` via the Interactions API (`x-goog-api-key` header).
- Returns `{ reply }` on success or structured HTTP `400/405/500/502` errors without leaking server keys.

## 6. Security Boundaries

- **Client code (`index.html`, `app.js`):** Contains zero API keys or database secrets.
- **Firmware (`esp32_hcsr04.ino`):** Loads Wi-Fi and Firebase credentials from local `secrets.h` (copied from `secrets.example.h` and ignored by `.gitignore`).
- **Legacy prototype (`hida aiiot.html`):** Excluded via `.gitignore` and kept local-only as reference.
