# Preferensi Desain, Output & Panduan Skill

Dokumen ini merangkum standar kualitas, gaya visual, perilaku interaksi, format output, serta daftar skill yang perlu dipakai pada setiap proyek web/aplikasi agar hasilnya konsisten, siap produksi, dan bebas *AI slop*.

---

## 1. Bahasa & Gaya Komunikasi

- **Penjelasan ke pengguna:** Bahasa Indonesia yang ringkas, langsung ke inti, jujur, tanpa basa-basi dan tanpa karakter *em dash*.
- **Kode & artefak teknis:** Bahasa Inggris standar (`identifiers`, `comments`, `docstrings`, commit message Conventional Commits, dokumentasi API).
- **Kejujuran status:** Pisahkan dengan jelas mana yang sudah diimplementasikan, sudah dites otomatis, sudah dicek visual di browser nyata, terverifikasi sebagian, atau diblokir. Jangan pernah mengarang hasil tes atau angka.
- **Tautan file:** Selalu cantumkan lokasi file yang bisa diklik (`file:baris` saat melakukan audit).

---

## 2. Standar Visual & UI (Anti-AI-Slop)

Referensi kualitas utama: **Apple (HIG / Liquid Glass)**, **Google (Material 3 Expressive)**, dan **Microsoft (Fluent 2)**.

### Yang Diinginkan
- **Adaptive Liquid Glass menyeluruh:**
  - *Light Mode:* *crystal glass* transparan di atas latar *chromatic wash* halus agar pembiasan (`backdrop-filter: blur + saturate`) benar-benar terlihat.
  - *Dark Mode:* *smoked glass* dengan pantulan *specular* lembut dan kontras `WCAG 2.2 AA`.
  - Transparansi konsisten sampai ke isi dalam kartu/well (jangan ditutupi panel putih/abu solid yang mematikan efek kaca).
- **Pure Depth (tanpa outline wireframe):**
  - Gunakan *white bevel hairline*, *inner specular top rim* (`inset 0 1px 0`), dan bayangan elevasi berlapis.
  - **Indikator seleksi/aktif:** cukup gunakan **bayangan warna lembut (*colored ambient shadow hint*)** sesuai warna kategori atau aksen.
  - Badge status dan chip filter memakai pil kaca *borderless* dengan *specular rim* dan *shadow hint*.
- **Tipografi & Hierarki:**
  - Font UI modern yang bersih + monospace `tabular-nums` untuk seluruh angka teknis.
  - Fokus pada hierarki, keterbacaan, dan ruang napas (*whitespace*), bukan dekorasi berlebih.
- **Copy Minimalis:**
  - Hapus teks yang tidak dibutuhkan pengguna (badge versi berulang di samping logo, label *"Aktif"* yang redundan, kalimat petunjuk generik di toolbar, serta pemisah `|` kaku antar KPI).

### Yang Dilarang
- Layout template generik khas AI (kartu ungu gradien, kotak di dalam kotak tanpa fungsi, dekorasi tanpa kaitan produk).
- Outline/border hitam atau abu gelap tipis pada *floating bar*, tombol kaca, chip, maupun badge.
- Strip tepi kiri berbentuk bulan sabit (`inset 3px 0 0`) pada chip/kartu yang dipilih.
- Border wireframe hijau/berwarna pada badge status (seperti `LoS Clear`).
- Elemen `<select>` native kasar di dalam popover kaca ketika chip interaktif lebih bersih dan cepat dipilih.

---

## 3. Interaksi, Transisi & Responsivitas

- **Transisi GPU-composited yang halus:** hanya animasikan `transform` dan `opacity`, patuhi `prefers-reduced-motion`.
- **Slide horizontal *full-viewport* (`100vw`):** konten yang bergeser harus benar-benar keluar/hilang di tepi layar, bukan terpotong di dalam batas kotak sempit.
- **Bebas kedip (*zero blink / zero flash*):**
  - Jangan memakai `AnimatePresence mode="wait"` pada panel inspektur/preview yang menyebabkan jeda putih kosong saat ganti data.
  - Jangan memicu *auto-zoom* atau lompatan domain saat pengguna mengklik item/frekuensi (zoom hanya melalui tombol eksplisit).
  - Cegah kotak fokus browser muncul saat klik mouse (`onMouseDown` `preventDefault()` untuk klik kiri), namun **tetap pertahankan** `focus-visible` untuk keyboard (`Tab`/`Enter`).
  - Lakukan *lazy chunk prefetching* + skeleton ringan agar perpindahan halaman tidak menampilkan layar putih kosong.
- **Anti-overlap secara arsitektur:** pilih aliran CSS (*flex-flow* / *Dual-Deck*) daripada menumpuk banyak `position: absolute` yang rawan bertabrakan.
- **Responsif penuh:** wajib bebas *horizontal overflow* (`0px`) pada viewport `375px`, `768px`, `1024px`, dan `1440px`. Gunakan *floating dock* dan *bottom sheet* pada mobile dengan area sentuh minimal `44px`.

---

## 4. Disiplin Engineering & Keamanan

- **Baca sebelum menulis:** periksa file, tipe, *call site*, dan *timestamp/diff* agar tidak menimpa perbaikan valid lain.
- **Perbaikan akar masalah (*root-cause*):** perbaiki sumber bug (termasuk mengecek cache HMR dev server jika tampilan nyata tidak cocok dengan file di disk/`dist/`).
- **Arsitektur proporsional:** pilih solusi paling sederhana dan modular; hindari abstraksi prematur dan dependensi tambahan yang tidak perlu.
- **Validasi batas sistem & keamanan:** sanitasi input/ekspor (contoh: proteksi *CSV formula injection* tanpa merusak angka negatif, batas ukuran/skema payload JSON), tanpa secret hardcoded.
- **State eksplisit:** tangani *loading*, *empty*, *error*, dan *success* secara jelas di UI.

---

## 5. Standar Output & Verifikasi

Setiap perubahan besar dianggap selesai hanya jika melewati:

1. **Automated checks:** unit test (mis. `npm test`), *typecheck* (`tsc --noEmit`), dan *build* produksi (`npm run build`).
2. **Inspeksi browser nyata (bukan hanya build):**
   - Cek `console_errors: []` dan `page_errors: []`.
   - Cek `0px` horizontal overflow di `375 / 768 / 1024 / 1440px`.
   - Cek `0` tabrakan elemen (*overlap*), kestabilan opacity, dan *computed CSS* (`backdrop-filter`, `border-width`, `box-shadow`).
   - Buka dan periksa tangkapan layar aktual (Light Mode, Dark Mode, popover/modal, mobile).
3. **Output Audit / Release Review:** status `PASS` / `FAIL` / `BLOCKED`, temuan bernomor (`HIGH` / `MEDIUM` / `LOW`) dengan lokasi `file:baris` dan bukti verifikasi nyata.
4. **Output GitHub & Repo:**
   - Filter file internal/revisian/AI (`.agent/`, `.agents/`, `.vscode/`, `docs/HANDOFF_*.md`, `docs/MEMORY.md`, `docs/TASKS.md`, `node_modules/`, `dist/`, `.env*`, screenshot audit mentah) via `.gitignore` dan `git rm --cached` tanpa menghapus file lokal.
   - Lakukan *secret scan* sebelum commit, gunakan Conventional Commits, dan jangan menjalankan perintah destruktif atau push sepihak tanpa konfirmasi.
   - Pastikan `README.md` 100% akurat sesuai kondisi aktual kode (jumlah data, versi library, font, pohon direktori, dan screenshot teroptimasi ringan tanpa placeholder).
5. **Output PDF Portofolio (jika diminta):**
   - Format A4 siap cetak (ideal 2 halaman), `overflow: 0` di tiap halaman, screenshot 2x Retina dari build produksi `dist/`, metrik dan tautan terverifikasi, tanpa klaim atau URL demo palsu.

---

## 6. Peta Skill yang Digunakan & Pembagian Peran

Setiap skill punya tanggung jawab terpisah agar tidak tumpang tindih:

### A. Arah Visual, UI/UX & Gerak
| Skill | Kapan Dipakai | Peran Utama |
| --- | --- | --- |
| `ui-ux-pro-max` | Membuat UI baru atau perombakan besar | Arah visual, palet warna, pairing tipografi, *design tokens*, struktur layout, chart/ikon |
| `apple-hig` | Mendesain kualitas kelas flagship / Liquid Glass | Prinsip *two-layer model*, material kaca, kontras, mode gelap, navigasi, dan ukuran sentuh |
| `web-motion-effects` | Membangun atau merapikan animasi & depth | Transisi GPU-composited, *spring physics*, efek kedalaman/cahaya terkendali, `prefers-reduced-motion`, dan kelengkapan state UI |
| `antislop` + `antislop-ui` | Sebelum/sesudah implementasi UI | Guardrail anti-slop, audit hierarki visual, kedalaman, bayangan, dan kebersihan kaca |
| `antislop-human` | Audit aksesibilitas | Pemeriksaan kontras, keyboard navigation, *focus ring*, ARIA, dan *affordance* |
| `antislop-layoutmobile` | Audit responsif | Grid, *overflow*, reflow `375px` sampai desktop, dan ukuran *tap target* |
| `antislop-copywriting` | Audit & perapian teks UI | Memangkas teks pengisi, memperbaiki *headline*/CTA, menghindari gaya tulisan AI |
| `antislop-code` | Audit komentar kode | Membersihkan komentar generik AI tanpa mengubah logika kode |
| `antislop-pixel` | Meniru referensi visual 1:1 / ekstrak `design.md` | Verifikasi kesesuaian piksel dan struktur dari screenshot/link/rekaman layar |

### B. Perencanaan, Arsitektur & Kode
| Skill | Kapan Dipakai | Peran Utama |
| --- | --- | --- |
| `project-discovery` | Awal masuk ke repo / proyek baru | Memahami struktur, pola eksisting, dan batas proyek |
| `architecture-review` | Sebelum refactor atau fitur besar | Evaluasi batas modul, dependensi, aliran data, dan skalabilitas |
| `implementation-planning` | Sebelum eksekusi bertahap | Memecah requirement menjadi tugas terukur yang bisa diverifikasi |
| `vercel-composition-patterns` | Refactor komponen React 19 | Pola komposisi bersih tanpa ledakan *boolean props* |
| `react-best-practices` | Optimasi komponen & rendering React | Menghindari *waterfall*, *re-render* berlebih, dan pembengkakan bundle |

### C. Performa, Review, Debug & Testing
| Skill | Kapan Dipakai | Peran Utama |
| --- | --- | --- |
| `web-perf` | Audit performa & produksi | Core Web Vitals, Lighthouse, *code splitting*, dan stabilitas frame |
| `pro-root-cause-debug` | Saat ada crash, flicker, atau bug misterius | Reproduksi dan isolasi akar masalah sebelum menulis perbaikan |
| `pro-code-review` | Audit kualitas sebelum commit/merge | Cek bug, kebersihan kode, dan kelengkapan tes |
| `differential-review` | Audit perubahan/PR/diff terbaru | Fokus keamanan, *blast radius*, regresi, dan celah cakupan tes |
| `pro-test-strategy` | Menambah atau memperkuat unit test | Strategi tes inti, *edge case*, dan pencegahan regresi |
| `e2e-playwright-testing` | Verifikasi end-to-end di browser nyata | Uji alur pengguna, error console, responsivitas multi-viewport, dan tangkapan layar |
| `release-review` | Penutupan sebelum rilis/upload | Putusan `PASS` / `FAIL` / `BLOCKED` berbasis bukti nyata |

### D. Dokumen, Repo & Deployment
| Skill | Kapan Dipakai | Peran Utama |
| --- | --- | --- |
| `humanize-writing` | Merapikan README, case study, atau prosa | Menghilangkan pola kalimat kaku/promosional khas AI |
| `github` | Operasi GitHub (`gh` CLI) | Buat repo, cek isi remote, PR, issue, Actions, dan sanitasi file |
| `deployments-cicd` / `vercel-cli` | Saat siap deploy produksi | Konfigurasi build, preview URL, dan verifikasi deployment |

---

## 7. Contoh Prompt Siap Pakai untuk Proyek Berikutnya

```text
Bangun/rombak UI proyek ini mengikuti docs/PREFERENCES.md:
- Gunakan ui-ux-pro-max, apple-hig, web-motion-effects, dan antislop (ui, human, layoutmobile, copywriting, code).
- Desain adaptive Liquid Glass (crystal di Light, smoked di Dark) dengan pure depth tanpa wireframe outline atau strip kiri bulan sabit; seleksi cukup shadow hint warna lembut.
- Pastikan transisi halus tanpa blink, zero overlap, zero horizontal overflow (375/768/1024/1440px), dan teks UI minimalis.
- Verifikasi dengan unit test, typecheck, build, lalu Playwright browser nyata + inspeksi screenshot.
- Tutup dengan release-review (PASS/FAIL/BLOCKED, temuan bernomor file:baris).
```
