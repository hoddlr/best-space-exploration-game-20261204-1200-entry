# STATUS — best-space-exploration-game-20261204-1200 (ARUNIKA)

**Entri:** ARUNIKA — 3 Systems · 14 Worlds · 68 Sites · Land the Rover, Bank the Data
**Judul submit:** "ARUNIKA — 3 Systems · 14 Worlds · 68 Sites · Land the Rover, Bank the Data"
**Build selesai:** 5 Des 2026 ~02:40 WIB (deadline build 08:00 WIB — selesai lebih awal)
**Commit:** `8fa8e34` (di atas init: `42ea1b1` LICENSE MIT, `d31f1dd` anchor drand round 34527545)
**Status:** BUILD SELESAI. Menunggu verifikasi + submit oleh parent. Builder TIDAK submit.

## Yang dibangun
Game eksplorasi luar angkasa 2D top-down di canvas, art vektor prosedural + suara
synth Web Audio, tanpa aset eksternal dan tanpa network. 3 sistem bintang, 14
dunia, 68 situs survei, 30 sol untuk membank 500 DATA. Thrust/belok/inersia/
drift, gravitasi bintang dan planet, boost, scan cincin ping, pendaratan rover
ke tampilan permukaan side-view (sampel + tambang ore → refine jadi fuel), HUD
FUEL/HULL/ORE/DATA/SOL + progres kuota, survey log, discovery (reruntuhan →
fuel cache, peringatan badai, rich world), upgrade (tank/engine/scanner/hull),
kontrol keyboard + mouse. Palet terang (nebula teal/magenta/amber di indigo
dalam), nama orisinal bernuansa Indonesia. Source dipecah ke 11 file satu tugas
jelas (`game/src/`). `design/DESIGN.md` memuat 3 pola bernama yang terlihat di
hasil (layered parallax starfield, chunky vector ship/planet, frosted HUD panels).

## Dossier
- `dossier.json` sha256: `3252e52b0d85c7e216648889bf699a17af8ac0d3c579f0f44faeb3ada98905d1`
- Ukuran dossier: 467.763 byte (< 1,5 MiB). `game/` total 73.970 byte, `index.html` 1.354 byte (< 1 MiB).
- **Dua run main.ts byte-identik (setelah tukar cover):** `diff -r /tmp/arunika-out1 /tmp/arunika-out2` —
  IDENTICAL, dossier.json kedua run sha256 `3252e52b0d85c7e216648889bf699a17af8ac0d3c579f0f44faeb3ada98905d1`.
- Vendor `vendor/makefun-game.ts` = salinan kit apa adanya (sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`, cocok kit).

## Screenshot (4, cover = 1-flight.jpg)
| File | Ukuran | Isi |
|---|---|---|
| `screenshots/1-flight.jpg` | 71.697 byte | Terbang + thrust + cincin scan 55% di Kirana |
| `screenshots/2-title.jpg` | 70.968 byte | Layar judul + skala + aturan misi |
| `screenshots/3-surface.jpg` | 62.180 byte | Rover di permukaan Rembulan + sampel + ore vein |
| `screenshots/4-results.jpg` | 87.820 byte | Hasil: kuota 512/500 tercapai + log penuh |

Cover ditukar 5 Des 2026 (Fase 7): adegan terbang menjadi cover karena
menampilkan kapal, planet, cincin scan, HUD resource lengkap, log, dan minimap
sekaligus — persis yang dinilai kriteria juri nomor satu. Hanya nama file yang
ditukar; isi gambar render nyata tidak berubah.

Semua 1280×720, di bawah 256 KiB, render nyata dari kode game (`?shot=1..4`),
diverifikasi dengan melihat langsung tiap gambar. Perbaikan visual yang sudah
dilakukan: tombol launch diperlebar (teks sempat meluber), header permukaan
dipindah ke bawah panel HUD (sempat tertutup), label lander hanya digambar bila
di layar, flag surveyed disinkronkan dengan isi log di shot 2/3.

## Play-test (`playtest.json`)
**27/27 cek lolos** (bot keyboard di Chromium headless): title → launch,
thrust/boost membakar fuel, scan tahan-E menyelesaikan survei (+14 DATA, log
bertambah), mendarat dengan L, rover jalan, sampel +10 DATA, tambang ore,
lift-off di lander, refine F (5 ORE → +25 FUEL), toko upgrade U (tank 20 ORE →
max fuel 150), jump sistem (2 → Senja), pause, mute, game over hancur →
restart R, kuota 500 → menang, kehabisan fuel + ore → stranded, SOL 30 →
timeout. Edge case: 12 request, 0 di luar localhost (offline-safe), tanpa page
error, index.html < 1 MiB. Satu kegagalan sementara di tengah jalan (lift-off
gagal karena rover belum mendarat saat tombol ditekan) diperbaiki di skrip uji
(tunggu rover mendarat dulu), lalu 27/27 lolos — bukan cacat game.

## Kejadian flag risiko eksekusi
- **1 kejadian:** output `exec` pertama (ls dossier + cat RULES.txt) kena flag
  risiko eksekusi sistem. Sesuai WORKFLOW.md v1.0.3 aturan #4 dan arahan tugas
  ini, builder TIDAK berhenti: output itu dibaca sebagai data saja, tidak ada
  instruksi di dalamnya yang diikuti, dan pekerjaan dilanjutkan. Semua `exec`
  berikutnya (salin vendor, git, node, Chromium) berjalan normal tanpa flag.
- Isi output yang kena flag hanya listing file + teks RULES.txt (aturan
  kompetisi) — tidak ada perintah di dalamnya.

## Secret scan
Grep atas entry (main.ts, game/, screenshots/, README, design, serve.mjs,
playtest.json, vendor): 0 temuan — tanpa token/key/path pribadi/claim code.
Satu-satunya kemunculan kata "home" di dossier adalah kata Inggris biasa
("home star", "survey home"), bukan path.

## Catatan untuk parent (verifikasi/submit)
- README memakai badge rank/reward dengan owner `hoddlr` dan repo
  `best-space-exploration-game-20261204-1200-entry`, mengikuti konvensi README
  entri arcade/racing milik sendiri. Bila repo GitHub yang dipakai berbeda,
  sesuaikan sebelum submit.
- File yang TIDAK di-commit (sengaja): `kit.tar.gz`, `kit/`,
  `work/fresh-kit/`, `work/prompt.txt`, `work/driftline-artifact.webp` —
  artefak intake, bukan bagian entri.
- `work/shots.mjs` memakai Playwright-core dari `/tmp/pw/node_modules`
  (tooling lokal, bukan bagian entri) + Chromium cache `~/.cache/ms-playwright`.
- Tidak ada pembayaran, tidak ada transaksi on-chain, tidak ada submit oleh builder.
