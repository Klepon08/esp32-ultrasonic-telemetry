# Arsitektur Sistem: esp32-ultrasonic-telemetry

## 1. Alur Data Sistem

```text
[Sensor Ultrasonik HC-SR04]
        |  pulsa 40 kHz (Trig: GPIO 5, Echo: GPIO 18)
        v
[Mikrokontroler ESP32]  (esp32_hcsr04.ino)
        |  HTTPS tiap 2000 ms (filter 0 < d < 400 cm)
        v
[Firebase Realtime Database]  (asia-southeast1)
        |-- sensor/jarak    (float: nilai pembacaan terkini, setFloat)
        |-- sensor/riwayat  (daftar push: riwayat pengukuran, pushFloat)
        v
[Antarmuka Web Statis]  (index.html + styles.css + app.js)
        |-- Mode Simulasi (pengujian luring dengan slider dan preset)
        |-- Grafik Canvas (30 sampel terakhir dengan garis batas 10 cm dan 100 cm)
        |-- Panel Diagnostik
                |-- Mode Lokal (luring, tanpa kunci API)
                |-- POST /api/chat -> [Fungsi Vercel] (api/chat.js) -> Gemini 3.5 Flash-Lite
                |-- Mode BYOK opsional (tersimpan pada sessionStorage) -> Gemini 3.5 Flash-Lite
```

## 2. Lapisan Perangkat Keras (`esp32_hcsr04.ino`)

| Parameter | Nilai |
| --- | --- |
| Mikrokontroler | ESP32 |
| Pin Trigger | `GPIO 5` (`OUTPUT`) |
| Pin Echo | `GPIO 18` (`INPUT`) |
| Konstanta Kecepatan Bunyi | `0,034 cm/us` |
| Persamaan Jarak | `duration * 0.034 / 2` |
| Interval Pengambilan Sampel | `2000 ms` (`0,5 Hz`) |
| Rentang Valid | `0 < distanceCm < 400` |

**Catatan perangkat keras:** Modul HC-SR04 umumnya mengeluarkan sinyal echo 5V. Gunakan pembagi tegangan resistif (misalnya `1 kOhm` dan `2 kOhm`) pada `GPIO 18` untuk melindungi pin masukan ESP32 yang bekerja pada level logika 3,3V.

## 3. Skema Basis Data (Firebase RTDB)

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

- **Pembacaan pada Mode Live (`app.js`):** Menggunakan permintaan REST `GET` ke `/sensor/jarak.json` dan `/sensor/riwayat.json?orderBy="$key"&limitToLast=30` setiap `2500 ms`. Pendekatan REST dipilih agar kredensial Firebase Web SDK tidak perlu ditanam pada kode klien statis.
- **Aturan Akses RTDB:** Atur `.read: true` pada `/sensor` bila pemantauan publik diperlukan, dan batasi `.write` hanya untuk perangkat firmware yang terautentikasi.

## 4. Struktur Frontend

- **`index.html`:** Tata letak semantik terdiri atas bilah atas, dua panel utama (telemetri dan panel diagnostik), serta dua dialog (`role="dialog"`) untuk ringkasan arsitektur dan pengaturan koneksi.
- **`styles.css`:** Variabel CSS untuk tema terang dan gelap, tata letak CSS Grid responsif (dua kolom pada layar `>= 1024px`, satu kolom di bawahnya), serta dukungan `prefers-reduced-motion`.
- **`app.js`:** Mengelola status aplikasi, penyimpanan preferensi tema (`localStorage`), konfigurasi sesi (`sessionStorage`), penggambaran grafik Canvas berbasis `devicePixelRatio`, penyusunan pesan DOM melalui `textContent`, serta antarmuka Web Speech API.

## 5. Proxy API (`api/chat.js`)

- Menerima permintaan `POST` JSON dengan bidang `{ question, distanceCm, zone, historyCount }`.
- Memvalidasi tipe data masukan dan membatasi panjang `question` maksimal `400` karakter.
- Membaca `process.env.GEMINI_API_KEY` di sisi server dan meneruskan permintaan ke `gemini-3.5-flash-lite` melalui Interactions API.
- Mengembalikan `{ reply }` saat berhasil atau kode status `400`, `405`, `500`, `502`, dan `504` tanpa membocorkan kunci server.

## 6. Batasan Keamanan

- **Kode klien (`index.html`, `app.js`):** Tidak menyimpan kunci API maupun kredensial basis data.
- **Firmware (`esp32_hcsr04.ino`):** Memuat kredensial Wi-Fi dan Firebase dari berkas lokal `secrets.h` yang diabaikan oleh `.gitignore`.
