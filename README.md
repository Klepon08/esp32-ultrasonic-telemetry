# Hida AIoT: Dashboard Telemetri Ultrasonik ESP32 + HC-SR04

Dashboard pemantauan jarak ultrasonik secara real-time berbasis ESP32, sensor HC-SR04, Firebase Realtime Database (RTDB), dan asisten diagnostik AI. Antarmuka dirancang dengan gaya Adaptive Liquid Glass (Light Mode dan Dark Mode), dilengkapi Demo Simulator agar dapat diuji tanpa perangkat keras aktif, serta tanpa API key yang di-hardcode pada kode klien.

- **Repositori GitHub:** [github.com/Klepon08/esp32-hcsr04-aiot](https://github.com/Klepon08/esp32-hcsr04-aiot)
- **Target Deploy:** Vercel (static assets + serverless function `/api/chat`)

## Arsitektur Sistem

1. **Sensor Ultrasonik HC-SR04:** Memancarkan pulsa pemicu 40 kHz selama 10 us dan mengukur durasi pantulan (`2 sampai 400 cm`, konstanta `SOUND_SPEED = 0.034 cm/us`).
2. **Firmware ESP32 (`esp32_hcsr04.ino`):** Membaca jarak setiap `2000 ms`, memvalidasi rentang `0 < d < 400 cm`, memperbarui nilai terbaru pada `sensor/jarak`, dan menambahkan riwayat ke `sensor/riwayat`. Kredensial Wi-Fi dan Firebase dimuat dari `secrets.h` lokal.
3. **Firebase RTDB:** Menyimpan data telemetri terbaru dan daftar riwayat pada region `asia-southeast1`.
4. **Web Dashboard (`index.html`, `styles.css`, `app.js`):** Menampilkan pembacaan jarak real-time, klasifikasi 3 zona keamanan (`< 10 cm` Collision Risk, `10 sampai 100 cm` Caution Zone, `> 100 cm` Clear Range), grafik Canvas 30 sampel, Demo Simulator, dan asisten diagnostik.
5. **Serverless AI Proxy (`api/chat.js`):** Endpoint Vercel Function opsional yang meneruskan pertanyaan ke model `gemini-3.5-flash-lite` melalui Gemini Interactions API menggunakan environment variable `GEMINI_API_KEY` di sisi server.

## Pinout Perangkat Keras

| Pin HC-SR04 | Pin ESP32 | Catatan |
| --- | --- | --- |
| VCC | 5V / VIN | Catu daya sensor |
| GND | GND | Ground bersama |
| TRIG | GPIO 5 | Output pulsa pemicu 10 us |
| ECHO | GPIO 18 | Input pulsa echo (gunakan pembagi tegangan jika output logika 5V) |

## Struktur Proyek

```text
esp32_hcsr04/
├── api/
│   └── chat.js         # Vercel serverless proxy untuk Gemini Interactions API
├── docs/
│   ├── PRD.md          # Kebutuhan produk dan kriteria penerimaan
│   ├── ARCHITECTURE.md # Arsitektur end-to-end hardware, RTDB, dan proxy
│   └── DESIGN.md       # Spesifikasi token Adaptive Liquid Glass dan interaksi
├── index.html          # Halaman utama dashboard telemetri
├── styles.css          # Token desain Adaptive Liquid Glass dan tata letak responsif
├── app.js              # Logika telemetri, grafik Canvas, Demo/Live, dan asisten AI
├── esp32_hcsr04.ino    # Firmware Arduino untuk ESP32
├── secrets.example.h   # Template kredensial lokal firmware
├── package.json        # Metadata modul ESM dan skrip verifikasi sintaks
├── vercel.json         # Konfigurasi deploy dan header keamanan Vercel
├── .vercelignore       # Pengecualian file non-web saat deploy ke Vercel
├── .gitattributes      # Standarisasi line ending LF lintas platform
├── .gitignore          # Pengecualian kredensial lokal dan artefak build
├── LICENSE             # Lisensi MIT
└── README.md
```

## Menjalankan Secara Lokal

File `index.html` dapat langsung dibuka di browser (`file://`) karena `app.js` dimuat dengan atribut `defer`, atau dijalankan melalui server statis lokal untuk pengalaman penuh (termasuk input suara Web Speech API):

```bash
npx serve .
# atau
python -m http.server 8080
```

Buka `http://localhost:8080`. Dashboard otomatis berjalan pada **Demo Mode** sehingga slider simulasi, preset zona, grafik 30 sampel, dan **Local Telemetry Engine** langsung aktif tanpa perangkat keras. Klik **Live** pada bilah atas untuk membaca data langsung dari Firebase RTDB.

Untuk memverifikasi sintaks JavaScript klien dan serverless proxy:

```bash
npm run verify
```

## Deploy ke Vercel

1. Push repositori ini ke GitHub dan pastikan file lokal sensitif (`secrets.h`, `.env*`) tetap terabaikan.
2. Impor repositori di Vercel dengan **Framework Preset: Other** (tanpa *build command*).
3. Tambahkan environment variable `GEMINI_API_KEY` di **Project Settings > Environment Variables** untuk mengaktifkan mode **Serverless Proxy (`/api/chat`)**.
4. Klik **Deploy**. Header keamanan dan aturan cache diterapkan otomatis melalui `vercel.json`, sementara `.vercelignore` menjaga agar hanya aset web dan fungsi `/api/chat` yang ikut terunggah.

## Catatan Keamanan Firmware

- Salin `secrets.example.h` menjadi `secrets.h` (diabaikan oleh `.gitignore`) dan isi kredensial lokal sebelum kompilasi di Arduino IDE.
- Jangan menyimpan API key, token Firebase, atau password Wi-Fi secara langsung di dalam kode yang di-commit ke repositori publik.

## Lisensi

Proyek ini dirilis di bawah [Lisensi MIT](./LICENSE).
