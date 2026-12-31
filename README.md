# esp32-ultrasonic-telemetry

Sistem pemantauan jarak ultrasonik waktu nyata berbasis mikrokontroler ESP32, sensor HC-SR04, dan Firebase Realtime Database (RTDB). Antarmuka web menyajikan grafik riwayat pengukuran, klasifikasi zona jarak, mode simulasi luring untuk pengujian tanpa perangkat keras aktif, serta modul diagnostik opsional yang terhubung ke Gemini API melalui fungsi sisi server agar kunci API tidak tersimpan pada kode klien.

- **Lingkungan Deploy:** Vercel (aset statis dan fungsi `/api/chat`)

## Arsitektur Sistem

1. **Sensor Ultrasonik HC-SR04:** Memancarkan pulsa pemicu 40 kHz selama 10 us dan mengukur waktu pantulan pada rentang efektif `2` hingga `400 cm` (kecepatan rambat bunyi `SOUND_SPEED = 0.034 cm/us`).
2. **Firmware ESP32 (`esp32_hcsr04.ino`):** Membaca jarak setiap `2000 ms`, menyaring pembacaan valid pada rentang `0 < d < 400 cm`, memperbarui nilai terkini pada jalur `sensor/jarak`, dan menambahkan data riwayat ke `sensor/riwayat`. Kredensial Wi-Fi dan basis data dimuat dari berkas lokal `secrets.h`.
3. **Firebase RTDB:** Menyimpan nilai telemetri terkini dan riwayat pengukuran pada wilayah `asia-southeast1`.
4. **Antarmuka Web (`index.html`, `styles.css`, `app.js`):** Menampilkan nilai jarak terkini, klasifikasi tiga zona (`< 10 cm` bahaya, `10` hingga `100 cm` waspada, `> 100 cm` aman), grafik Canvas 30 sampel terakhir, mode simulasi, dan panel diagnostik.
5. **Proxy API (`api/chat.js`):** Endpoint fungsi Vercel opsional yang meneruskan pertanyaan pengguna ke model `gemini-3.5-flash-lite` melalui Gemini Interactions API dengan variabel lingkungan `GEMINI_API_KEY` di sisi server.

## Konfigurasi Pin Perangkat Keras

| Pin HC-SR04 | Pin ESP32 | Keterangan |
| --- | --- | --- |
| VCC | 5V / VIN | Catu daya sensor |
| GND | GND | Ground bersama |
| TRIG | GPIO 5 | Keluaran pulsa pemicu 10 us |
| ECHO | GPIO 18 | Masukan pulsa pantulan (gunakan pembagi tegangan jika level logika 5V) |

## Struktur Proyek

```text
esp32-ultrasonic-telemetry/
├── api/
│   └── chat.js         # Proxy sisi server Vercel untuk Gemini API
├── docs/
│   └── ARCHITECTURE.md # Dokumentasi arsitektur perangkat keras, RTDB, dan antarmuka
├── index.html          # Halaman utama antarmuka pemantauan
├── styles.css          # Pengaturan tampilan terang, gelap, dan tata letak responsif
├── app.js              # Logika telemetri, grafik Canvas, mode simulasi, dan diagnostik
├── esp32_hcsr04.ino    # Firmware Arduino untuk ESP32
├── secrets.example.h   # Contoh konfigurasi kredensial lokal firmware
├── package.json        # Metadata modul ESM dan skrip pemeriksaan sintaks
├── vercel.json         # Konfigurasi deploy dan header keamanan Vercel
├── .vercelignore       # Daftar berkas yang dikecualikan saat deploy
├── .gitattributes      # Standarisasi akhiran baris LF
├── .gitignore          # Daftar berkas lokal dan kredensial yang diabaikan Git
├── LICENSE             # Lisensi MIT
└── README.md
```

## Menjalankan Secara Lokal

Berkas `index.html` dapat dibuka langsung melalui peramban (`file://`), atau dijalankan memakai server statis lokal agar fitur penuh (termasuk masukan suara Web Speech API) berfungsi normal:

```bash
npx serve .
# atau
python -m http.server 8080
```

Buka `http://localhost:8080`. Secara bawaan, aplikasi berjalan pada **Demo Mode** sehingga penggeser jarak, tombol preset zona, grafik 30 sampel, dan mode diagnostik lokal langsung aktif tanpa perangkat keras. Pilih **Live** pada bilah atas untuk membaca data langsung dari Firebase RTDB.

Untuk memeriksa sintaks JavaScript klien dan fungsi server:

```bash
npm run verify
```

## Deploy ke Vercel

1. Unggah repositori ke GitHub dan pastikan berkas kredensial lokal (`secrets.h`, `.env*`) tidak ikut terlacak.
2. Impor repositori di Vercel dengan **Framework Preset: Other** (tanpa perintah build).
3. Tambahkan variabel lingkungan `GEMINI_API_KEY` pada **Project Settings > Environment Variables** jika ingin mengaktifkan endpoint `/api/chat`.
4. Jalankan **Deploy**. Header keamanan dan aturan cache diterapkan melalui `vercel.json`, sedangkan `.vercelignore` membatasi unggahan hanya pada berkas web dan fungsi `/api/chat`.

## Keamanan Kredensial Firmware

- Salin `secrets.example.h` menjadi `secrets.h` (diabaikan oleh `.gitignore`), lalu isi SSID Wi-Fi, kata sandi, URL basis data, dan token sebelum kompilasi di Arduino IDE.
- Jangan menuliskan kunci API, token Firebase, atau kata sandi Wi-Fi secara langsung di berkas sumber yang masuk ke repositori publik.

## Lisensi

Proyek ini dirilis dengan [Lisensi MIT](./LICENSE).
