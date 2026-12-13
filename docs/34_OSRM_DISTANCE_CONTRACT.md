# 34 — OSRM DISTANCE CONTRACT

**Status — 2026-11-28.** Phase 3B menyediakan adapter dan penyimpanan frozen snapshot. Migration `0005` berstatus SUCCESS + VERIFIED di Testing. Generasi tetap nonaktif. Arsitektur Multi-Provider OSRM masih berupa rencana.

**Kandidat offline — 2026-12-13.** Kebijakan rilis akademik dan batas bersama Testing/Production tercatat pada [bagian 23](#23-production-akademik-dengan-satu-key-justrouting). Bagian 18–22 mencatat rencana dan bukti historis pilot, termasuk batas dan fallback lama.
Keputusan: [ADR-012](04_TECH_STACK_ADRS.md#adr-012--osrm-road-network-distance-matrix-for-formal-research-benchmark), [research decisions](32_RESEARCH_DECISIONS.md).

## 1. Purpose

Membentuk satu frozen road-network distance matrix yang dipakai bersama oleh baseline Nearest Neighbor dan hasil Hybrid NN + 2-Opt.

## 2. OSRM role

```text
Depot + Customer Coordinates
→ road-network validation
→ OSRM Table Service
→ validate + hash + freeze directed distance matrix
→ baseline NN → best-improvement 2-Opt
```

OSRM Table Service adalah approved core infrastructure untuk input formal.

## 3. OSRM is NOT the research algorithm

MVP memakai Hybrid NN + 2-Opt untuk urutan customer dengan rute awal NN sebagai baseline. OSRM tidak menggantikan optimizer dengan shortest-path A→B atau OSRM Trip. Domain hanya menerima matrix, tidak memanggil OSRM.

## 4. Table Service responsibility

Adapter menghasilkan full square table untuk ordered depot+customers dan meminta distance annotation secara eksplisit. Request/response mapping, provider/profile, options, dan versi dicatat. Durations tidak boleh dipakai sebagai distance.

API OSRM v5.24 mendokumentasikan distance table sebagai jarak pada rute tercepat menurut profile, dalam meter; ini tidak otomatis merupakan shortest-distance path secara matematis. Endpoint yang dipilih harus diverifikasi kompatibilitas dan kemampuannya sebelum generation. [Official Table Service reference](https://project-osrm.org/docs/v5.24.0/api/#table-service).

## 5. Route / Geometry Service responsibility

```text
Optimizer route sequence → OSRM Route geometry → Leaflet visualization
```

Route Service menerima urutan hasil optimizer untuk visualisasi jalan. Geometri tidak mengubah urutan atau menggantikan totalDistanceM dari frozen matrix. Geometry failure tidak membatalkan hasil algoritma yang valid; UI menampilkan kegagalan geometry secara terpisah. Geometry boleh menjadi pekerjaan visualisasi tahap berikutnya. [Official Route Service reference](https://project-osrm.org/docs/v5.24.0/api/#route-service).

## 6. Coordinate validation / routability

- Latitude/longitude finite dan dalam range [-90,90]/[-180,180]. Jangan perlakukan raw lat/lng sebagai Cartesian kilometer.
- Validasi identitas customer dan tepat satu depot; duplicate identity ditolak.
- Periksa road snapping/routability sebelum freeze matrix; coordinate range valid saja tidak menjamin jalur antar semua node.
- Simpan original coordinates dan bukti returned/snapped coordinates bila tersedia. Toleransi snapping, study area, sampling/replacement rule harus ditetapkan dan dicatat sebelum data formal dibuat; jangan menebak threshold ilmiah pada implementasi.
- Laporkan zero-cost pair dan pertahankan nilainya pada matriks. Kriteria sampling dan routability formal masih menunggu validasi akademik. [Kontrak algoritma](33_ALGORITHM_SPECIFICATION.md)

OSRM request memakai urutan longitude,latitude; adapter wajib mencegah tertukarnya lat/lng. [Official request format](https://project-osrm.org/docs/v5.24.0/api/#general-options).

## 7. Node ordering

Depot index=0. Customer memiliki stable indices 1..n dari urutan snapshot yang disimpan sebagai node_order_json. Urutan ini dibekukan sekali, dipakai untuk request rows/columns, optimizer, route reconstruction, dan hash. Jangan re-sort menggunakan live orders setelah freeze. N pada matrix adalah customer count+1.

## 8. Distance unit = meter

Canonical storage dan optimizer unit adalah **meter**. Validasi matrix NxN, diagonal 0, finite nonnegative values. Jangan round untuk display sebelum hashing/optimasi. Unit kilometer hanya konversi presentasi.

## 9. Directed / asymmetric semantics

D[i][j] adalah cost dari node i ke j. One-way roads, restrictions, dan network structure dapat membuat D[i][j] != D[j][i]. Jangan symmetrize dengan average/min/max, mirror triangular table, atau mengharuskan equality. Directed pheromone dan asymmetric-safe 2-Opt wajib mengikuti semantics yang sama.

## 10. Unreachable pair handling

Null/missing/unreachable pair, incomplete response, non-finite/negative value, wrong shape, atau nonzero diagonal membuat matrix gagal validasi dan tidak eligible untuk formal benchmark. Dilarang mengganti dengan nol, garis lurus, duration, atau fallback speed estimate. Tidak boleh menghapus customer dari snapshot diam-diam. Perbaikan coordinates menghasilkan snapshot baru; log rejection dan alasannya. Jangan lanjut satu algoritma dengan matrix lain karena provider gagal.

## 11. Input hash and matrix hash

- input_hash (coordinate/input hash): SHA-256 canonical serialization dari ordered depot/customer identities + original coordinate snapshots + configuration input yang relevan.
- matrix_hash: SHA-256 canonical serialization yang mengikat input_hash, node order, provider/profile/options, unit=meter, directed semantics, matrix values, dan serialization/contract version.
- Tetapkan satu serializer berversi dengan key order dan representasi angka deterministik; larang NaN/Infinity, normalisasi -0 menjadi 0, pertahankan array order. generated_at adalah provenance, tidak mengubah content identity.
- Hash dihitung dari actual content; jangan mengarang hash atau memakai ID DB sebagai pengganti. Perubahan value/order/unit/config harus mengubah hash yang bersangkutan.

Serializer `distance-matrix/v1` mengikat versi, provider, profile, URL endpoint, opsi, unit, directed semantics, input hash, node order, nilai matriks, dan bukti snapping dalam urutan key tetap. Timestamp generate dan metadata provenance observasional berada di luar preimage. [Golden vector dan integrity tests](../tests/unit/distance-matrix-domain.test.ts)

## 12. Freeze / immutability

Editable Scenario → immutable Benchmark Case/points → validated, frozen distance_matrices snapshot. Minimal metadata: id, benchmark_case_id, provider, profile, node_order_json, distance_matrix_json, input_hash, matrix_hash, generated_at. Detail konseptual di [database design](08_DATABASE_DESIGN.md).

Simpan juga unit/contract version dan provider/network provenance jika tersedia. Frozen matrix tidak diedit/rebuilt in place. Regeneration membentuk snapshot baru, mempertahankan history lama. Simpan snapshot sekali dan referensikan dari experiments, bukan meminta OSRM ulang untuk setiap run.

## 13. Same-matrix fairness rule

Baseline NN dan hasil Hybrid memakai exact matrix values, input hash, node order, matrix hash, dan actual provider provenance yang sama. Runner memverifikasi hash setelah load dan mencatat referensinya pada setiap experiment/export. Hash mismatch menghentikan evaluasi. Pengulangan timing memakai snapshot tersimpan.

## 14. Timing exclusion

OSRM request, road validation, matrix generation/load/hash, DB, HTTP/network, serialization, route geometry, serta Leaflet/rendering berada di luar formal algorithm timer. Frozen matrix dan params sudah siap di memory sebelum measured solver call. Timer formal berjalan pada environment terkontrol, tidak bergantung pada Vercel.

## 15. Reproducibility concerns

Catat generation time, endpoint identity tanpa credential, profile/options, provider/software version, dataset/OSM extract date/hash dan returned data version bila tersedia, node order, original/snapped points, input/matrix hashes, serta generation code SHA. Metadata yang tidak tersedia ditandai unavailable, tidak diisi tebakan.

Network/profile/provider dapat berubah; coordinates yang sama belum tentu menghasilkan matrix yang sama saat diminta ulang. Reproduksi **algorithm results** memakai matrix tersimpan. Reproduksi **matrix generation** membutuhkan provider/network provenance lebih lengkap dan merupakan batas reproducibility terpisah.

## 16. Phase 3B — kontrak provider dan validasi

Generasi default nonaktif. Adapter formal dan konfigurasi Multi-Provider dijelaskan pada bagian 20. Setiap provider harus membuktikan dukungan distance annotation, kapasitas N+1, provenance yang tersedia, dan kepatuhan kebijakan sebelum aktivasi.

Untuk Phase 3B, ukuran utama 10, 25, dan 50 Order memerlukan masing-masing 11, 26, dan 51 titik termasuk Depot. Satu Table request menghasilkan 121, 676, dan 2.601 sel berarah. Ketiga ukuran lulus dengan respons sintetis. Batas `--max-table-size` OSRM dapat dikonfigurasi operator. Sebelum generasi formal, provider terpilih harus membuktikan dukungan `annotations=distance`, ukuran target, dan kebijakan pemakaian. FOSSGIS membatasi satu request per detik, melarang penggunaan berat, dan menyimpan permintaan di log. [Konfigurasi OSRM](https://project-osrm.org/docs/v26.4.0/tools) · [Kebijakan FOSSGIS](https://routing.openstreetmap.de/about.html#usage-policy)

Server meminta `annotations=distance` dengan radius meter per titik. Bukti snap sumber dan tujuan harus tersedia, menunjuk koordinat yang sama untuk indeks tersebut, dan berada dalam radius. Pemeriksaan batas bawah geometris membantu menolak waypoint yang terkait ke indeks salah. Toleransi satu meter menampung kuantisasi koordinat. Pemeriksaan ini tidak menentukan nilai matriks. Versi data, software, atau network extract tanpa bukti ditampilkan sebagai tidak tersedia.

## 17. Failure handling

Adapter membedakan coordinate/routability error, timeout/network error, provider error, unsupported distance response, invalid matrix, hash mismatch, dan storage/freeze failure. Mode operasional dapat memilih provider berikutnya untuk kegagalan yang dibatasi pada bagian 20. Setiap provider mendapat paling banyak satu percobaan per operasi. Kegagalan tidak menghasilkan snapshot sukses. Geometry error ditangani terpisah dari matrix/algorithm errors.

Di Phase 3B, kode kegagalan generasi dicatat di log aplikasi tanpa koordinat atau payload provider. Kegagalan validasi tidak membuat snapshot. Jika hasil penyimpanan belum pasti, cari UUID request melalui recovery read-only. Hasil kosong tetap belum terkonfirmasi. Matriks dengan nol di luar diagonal dapat ditinjau dan memuat daftar pasangan berarah yang bermasalah. Perlakukan zero off-diagonal sebagai temuan kualitas data untuk direview sebelum evaluasi formal.

Panel Distance Matrix berada di detail Benchmark Case. Route admin `/api/benchmark-cases/[id]/distance-matrices` memakai POST untuk generasi dan GET untuk riwayat. Query `requestId` melakukan recovery read-only. GET `/api/benchmark-cases/[id]/distance-matrices/[matrixId]` membaca snapshot tersimpan.

## 18. Bukti acceptance dan riwayat rilis Testing

- **Phase 3A UAT di Testing lulus menurut konfirmasi owner.** Baseline `8fecbb0` mencakup [PR #72](https://github.com/ArdhanKurniawan/courier-route-planner/pull/72). Benchmark Case Testing #90001 menyimpan satu Depot dan 10 Order untuk total 11 titik. [Bukti acceptance persistence](14_TESTING_QA.md#26-live-acceptance-benchmark-case-persistence-di-testing-2026-11-25)
- **Phase 3B offline lulus.** Kandidat mencatat 284/284 tes terfokus dan 1.297/1.297 tes penuh. ESLint, typecheck, `db:check`, dan `git diff --check` lulus. Mock OSRM mencakup 11, 26, dan 51 titik. Build Turbopack lokal dihentikan saat kompilasi. Percobaan webpack gagal pada loader `icon.svg` yang tetap sama. Build standar diperiksa lewat Quality Gate.
- **Kompatibilitas sebelum `0005` berdasarkan review kode.** Detail Benchmark Case memakai pembacaan Phase 3A. Panel riwayat matriks memuat secara terpisah dan menampilkan status tidak tersedia saat tabel belum ada. Tombol generasi tetap nonaktif. Endpoint baru dapat mengembalikan `503 UNAVAILABLE` pada lookup storage sebelum sempat memanggil OSRM.

Urutan rilis historis mencatat verifikasi Quality Gate, migrasi `0005` dengan persetujuan tersendiri, verifikasi ledger/schema, dan generasi default nonaktif. PR #73 sudah merged dan migration `0005` terverifikasi di Testing. Aktivasi provider menunggu bukti kesiapan.

## 19. Evaluasi awal FOSSGIS — historis dan superseded

Catatan berikut menyimpan evaluasi saat FOSSGIS masih menjadi kandidat utama. Prioritas tersebut diganti oleh rencana pada bagian 20. Bukti teknis, kebijakan, dan pertanyaan kepada operator tetap relevan jika FOSSGIS dipilih sebagai provider opsional.

Kandidat gratis adalah layanan FOSSGIS dengan base URL `https://routing.openstreetmap.de/routed-car`. `router.project-osrm.org` memakai backend mobil FOSSGIS yang sama. API upstream mendokumentasikan `annotations=distance` dalam meter pada rute tercepat. Konfigurasi publik FOSSGIS memakai CH. Batas default upstream adalah 100 titik, tetapi kapasitas Table aktif untuk 11, 26, dan 51 titik, opsi `radiuses`, dan bukti waypoint yang dibutuhkan aplikasi masih perlu dikonfirmasi ke operator. [Wiki demo OSRM](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) · [Konfigurasi FOSSGIS](https://github.com/fossgis-routing-server/ansible_openstreetmap.de/blob/master/group_vars/osrm.yml#L98-L116) · [API OSRM v5.27.1](https://github.com/Project-OSRM/osrm-backend/blob/v5.27.1/docs/http.md#table-service) · [Default Table OSRM](https://github.com/Project-OSRM/osrm-backend/blob/v5.27.1/src/tools/routed.cpp#L120-L132)

Rancangan historis menghitung 30 Table request sukses dari 10 kasus per ukuran, dengan pilot, kalibrasi terpisah, dan percobaan gagal di luar hitungan. Volume sebenarnya mengikuti rancangan revisi setelah validasi akademik. Pengulangan algoritma membaca matriks yang sudah disimpan. Penggunaan demo harus ringan dan nonkomersial. Kebijakan umum menetapkan maksimum satu request per detik dan satu koneksi untuk skrip. Konfigurasi publik Nginx menetapkan 6 request per menit per IP untuk kelompok Table, Match, dan Trip. Batas teknis itu tidak menetapkan jatah penelitian. Konfirmasi jadwal, volume, dan ukuran matriks ke operator sebelum uji. Kirim hanya koordinat sintetis atau titik referensi publik yang disetujui karena server mencatat request. [Protokol penelitian](15_RESEARCH_BENCHMARK_PROTOCOL.md) · [Ketentuan FOSSGIS](https://github.com/fossgis/fossgis-webseite/blob/master/content/arbeitsgruppen/osm-server/nutzungsbedingungen.md#english-version) · [Rate limit Table](https://github.com/fossgis-routing-server/ansible_openstreetmap.de/blob/master/roles/osrm/templates/nginx-ratelimit.conf.jinja#L10-L38) · [Kontak dan privasi layanan](https://routing.openstreetmap.de/about.html)

Usulan FOSSGIS saat itu membatasi pengecualian guard ke endpoint HTTPS dan profil mobil yang disetujui pada Vercel Preview branch `testing`. Pasang reservasi Redis yang juga dipakai Map Testing pada dispatch Table baru, setelah pemeriksaan input dan lookup request tersimpan. Pertahankan satu reservasi lintas instance per 60 detik, fail-closed saat Redis gagal, dan tanpa retry otomatis. Gunakan User-Agent proyek yang sudah ada dan `Referer` dari `AUTH_ORIGIN` Testing yang tepercaya. Tampilkan sumber OSRM/FOSSGIS, kredit OpenStreetMap dan lisensi ODbL, [Perbaiki peta](https://www.openstreetmap.org/fixthemap), serta kontak operator aplikasi. [Atribusi OpenStreetMap](https://www.openstreetmap.org/copyright)

Tabel berikut adalah usulan konfigurasi historis untuk FOSSGIS. Konfirmasi operator dan perubahan kode menjadi prasyarat jika opsi ini diteruskan. Generasi tetap nonaktif selama evaluasi.

| Environment variable | Nilai Testing yang direncanakan |
|---|---|
| `APP_ENV` | `testing` pada Preview branch `testing`. Metadata branch dan target berasal dari Vercel. |
| `DISTANCE_MATRIX_GENERATION` | Kosong atau `0` saat ini. `1` setelah persetujuan dan pengujian. |
| `DISTANCE_MATRIX_OSRM_URL` | `https://routing.openstreetmap.de/routed-car` |
| `DISTANCE_MATRIX_OSRM_PROFILE` | `driving`, sesuai profil mobil yang diuji. |
| `DISTANCE_MATRIX_OSRM_MAX_POINTS` | `11` untuk pilot awal. Naikkan ke `26` dan `51` setelah ukuran terkait dikonfirmasi dan lulus uji. |
| `DISTANCE_MATRIX_OSRM_SNAP_RADIUS_M` | Radius meter positif yang ditetapkan pada protokol sebelum pengumpulan data. |
| `AUTH_ORIGIN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Pakai origin Testing dan Redis Testing yang sama dengan Map. |
| `DISTANCE_MATRIX_OSRM_SOFTWARE_VERSION`, `DISTANCE_MATRIX_OSRM_EXTRACT_SHA256` | Opsional. Isi jika bukti untuk instance aktif tersedia. |

## 20. Multi-Provider OSRM — implementasi offline

| Prioritas | Provider | Bukti dan batas aktivasi |
|---|---|---|
| Primary | Just Routing Free | Dokumentasi mencakup Indonesia, satu negara per request, 100 × 100 sel per matriks, 100 request/hari, dan 5 request/detik. Satu matriks memakai satu request. Ukuran 11/26/51 berada dalam batas yang dipublikasikan. Lihat bukti izin dan reset harian bertanggal di [bagian 21](#21-izin-akademik-just-routing-dan-rencana-pilot-11-titik). |
| Secondary | OSRMPlus Free | Owner mengamati Table 3 × 3 dan Route Semarang pada Playground serta kuota akun 50.000 elemen dan 1.000 routing calls per bulan. Satu Table menggunakan satu routing call dan N × N elemen. Dokumentasi memakai reset awal bulan kalender dan menyebut batas harian serta burst per detik/menit. Timezone reset, angka batas harian/burst, kapasitas per request Free, dan dukungan `radiuses` dengan `annotations=distance` saja masih memerlukan bukti akun atau pilot. |
| Optional | FOSSGIS | Tetap nonaktif untuk matriks formal. |

Just Routing memakai `https://api.justrouting.tech/table/v1/driving/{coordinates}` dengan `Authorization: Bearer`. Review dokumentasi sebelumnya mencatat jarak berarah dalam meter, `radiuses` per titik, waypoint sumber/tujuan, dan caching matriks. Batas Directions yang dipublikasikan adalah 100 koordinat. Bukti tertulis tentang retensi koordinat dan publikasi hasil tersedia di bagian 21. [Table](https://docs.justrouting.tech/api-reference/distance-matrix) · [Directions](https://docs.justrouting.tech/api-reference/directions) · [Coverage](https://docs.justrouting.tech/coverage) · [Limit Free](https://justrouting.tech/#pricing)

OSRMPlus memakai `https://api.osrmplus.com/table/v1/driving/{coordinates}` dengan `x-api-key`. API memakai satu region berlisensi per request dan mendokumentasikan bentuk OSRM dengan jarak meter, termasuk contoh distance bersama duration. Batas numerik koordinat Route pada Free belum terverifikasi. Ketentuan mengizinkan penggunaan hasil routing dan menyatakan koordinat request tidak dicatat. Pertahankan kredit OpenStreetMap pada panel dan keluaran riset yang relevan. [API OSRMPlus](https://osrmplus.com/docs) · [Terms](https://osrmplus.com/terms) · [Atribusi OSM](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines#Routing_engines)

### Operational Mode

Manager memprioritaskan Just Routing dan hanya mempertimbangkan konfigurasi terverifikasi yang mampu menangani ukuran matriks. Capacity dari Redis, respons kuota/rate limit, timeout, jaringan, dan HTTP 5xx dapat memilih OSRMPlus. Kegagalan autentikasi, lisensi region, validasi input atau respons, pair unreachable, snapping, dan storage menghentikan operasi. Setiap provider mendapat paling banyak satu percobaan, dengan batas 8 detik per Table dan anggaran manager 20 detik.

Redis mereservasi setiap percobaan secara atomik setelah input dan lookup UUID lolos. Reservasi tetap dihitung jika hasil upstream ambigu. Just Routing memakai jendela bergulir 24 jam. OSRMPlus memakai jendela aplikasi 31 hari yang konservatif untuk kuota bulanan, disertai batas harian dan burst. Hitungan Redis hanya mencakup aplikasi. Akun yang juga dipakai dari Playground atau client lain mungkin mencapai kuota vendor lebih awal. Respons vendor dan `Retry-After` diutamakan. Redis yang tidak dapat diverifikasi menghentikan dispatch. Request baru mengevaluasi ulang primary setelah cooldown atau kuota bergulir kembali tersedia. Failback tidak mengubah request berjalan atau snapshot historis.

### Research Mode

Operator memilih **Research Provider Lock** sebelum generasi. Seluruh sel berasal dari satu provider dan kegagalan provider terkunci menghentikan operasi. Sebelum dispatch, Redis mengikat mode dan provider riset ke pasangan Benchmark Case dan UUID secara atomik. Pengikatan tetap disimpan setelah kegagalan dan tidak memakai TTL kuota. Preview harus memakai Redis Testing bersama yang mempertahankan key pengikatan. Replay dengan pilihan berbeda ditolak, termasuk bila snapshot pertama belum tersimpan. Snapshot baru mencatat `provenance.actualProvider` dan `provenance.generationMode`. Kolom database `provider` tetap `osrm` dan `distance-matrix/v1` tetap mengikat endpoint provider pada hash. Readback memeriksa kecocokan endpoint dengan identitas provider ketika tersedia, dan tetap menerima snapshot legacy tanpa field baru. Pada hasil penyimpanan ambigu, gunakan UUID yang sama di endpoint recovery read-only. Baseline NN dan Hybrid memakai frozen matrix, hash, dan node order yang sama. Operator harus mempertahankan pilihan yang sama sepanjang batch riset. Penyimpanan lock untuk formal batch masih menunggu Experiments.

Estimasi satu matriks sukses per Benchmark Case adalah `d11 + d26 + d51` request dan `121 × d11 + 676 × d26 + 2.601 × d51` elemen. Sebagai contoh historis, 10 kasus per ukuran memerlukan 30 request dan 33.980 elemen, sebelum pilot, kegagalan, atau regenerasi. Jumlah dataset evaluasi tetap mengikuti validasi akademik. Repetisi solver tidak menambah request OSRM. [Protokol penelitian](15_RESEARCH_BENCHMARK_PROTOCOL.md)

### Konfigurasi Testing Preview

| Variabel | Ketentuan |
|---|---|
| `APP_ENV`, metadata Vercel | `testing` pada Preview branch `testing`. |
| `DISTANCE_MATRIX_GENERATION` | Default kosong atau `0`. Gunakan `1` setelah persetujuan pilot. |
| `DISTANCE_MATRIX_OSRM_SNAP_RADIUS_M` | Radius meter positif sesuai protokol. |
| `DISTANCE_MATRIX_JUST_ROUTING_VERIFIED`, `DISTANCE_MATRIX_OSRM_PLUS_VERIFIED` | Set `1` per provider setelah kontrak, akun, wilayah, batas ukuran, dan penggunaan data disetujui. |
| `DISTANCE_MATRIX_JUST_ROUTING_API_KEY`, `DISTANCE_MATRIX_OSRM_PLUS_API_KEY` | Secret aplikasi server-side. Endpoint HTTPS dan profile `driving` ditetapkan di kode. |
| `DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS`, `DISTANCE_MATRIX_OSRM_PLUS_MAX_POINTS` | Batas kuadrat terverifikasi termasuk Depot, dengan maksimum aplikasi 51. Gunakan batas yang mematuhi limit titik dan elemen provider. |
| `DISTANCE_MATRIX_OSRM_PLUS_REQUESTS_PER_SECOND`, `DISTANCE_MATRIX_OSRM_PLUS_REQUESTS_PER_MINUTE`, `DISTANCE_MATRIX_OSRM_PLUS_REQUESTS_PER_DAY` | Cap aplikasi positif berdasarkan batas akun yang sudah diverifikasi. |
| `DISTANCE_MATRIX_JUST_ROUTING_SOFTWARE_VERSION`, `DISTANCE_MATRIX_JUST_ROUTING_EXTRACT_SHA256`, `DISTANCE_MATRIX_OSRM_PLUS_SOFTWARE_VERSION`, `DISTANCE_MATRIX_OSRM_PLUS_EXTRACT_SHA256` | Opsional, isi berdasarkan bukti. |
| `AUTH_ORIGIN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Konfigurasi autentikasi dan shared quota Testing yang sudah ada. |

Pilot yang disetujui sebaiknya memakai fixture sintetis dan satu provider terkunci. Mulai dari matriks terkecil yang sudah dikonfirmasi, periksa directed distances, bukti snapping, quota usage, provenance, dan readback dari storage. Naikkan ukuran hanya setelah bukti sebelumnya lengkap. FOSSGIS Map demo tetap terpisah.

## 21. Izin akademik Just Routing dan rencana pilot 11 titik

Bagian ini menyimpan rencana sebelum probe. Lihat [hasil probe dan syarat aktivasi mutakhir](#22-bukti-probe-justrouting-dan-aktivasi-testing) untuk status terbaru.

### Bukti izin 28 November 2026

Owner menyampaikan ringkasan respons JustRouting untuk **Just Routing Free API for Undergraduate Academic Research**. Menurut korespondensi tersebut, ukuran **11 × 11, 26 × 26, dan 51 × 51** didukung dalam Free Plan dengan batas **100 × 100**. Penyimpanan permanen matriks untuk riset akademik nonkomersial dan reproducibility diizinkan. Hasil turunan dan data matriks terpilih dapat dipublikasikan dalam laporan atau publikasi akademik. Provider menyatakan koordinat yang dikirim tidak dicatat atau disimpan. Provider mengatur reset kuota pukul **00.00 UTC / 07.00 WIB**. Institusi pendidikan, organisasi nonprofit, atau proyek open source yang memenuhi syarat dapat meminta tambahan kuota. Status tambahan kuota **belum diberikan**. Email dan screenshot asli disimpan secara privat oleh owner.

Gunakan atribusi yang diminta provider dan pertahankan kredit OpenStreetMap pada keluaran yang relevan.

> Distance matrix data was obtained using the JustRouting API (https://justrouting.tech).

Izin memiliki cakupan akademik nonkomersial sesuai korespondensi. Halaman produk publik mencantumkan Free Plan 100 × 100, 100 request/hari, 5 request/detik, dan cakupan Indonesia. Kontrak Table rinci yang dirujuk di bagian 20 belum dapat dibaca ulang dalam review ini. Status akun, sisa kuota, cakupan jalan untuk koordinat yang dipilih, kompatibilitas path dan opsi request, hasil snapping, respons error, dan nilai matriks aktual tetap **NOT VERIFIED**. Batas aplikasi tetap **51 titik**. Ukuran riset aktif tetap **10, 25, dan 50 customer** ditambah Depot. Just Routing tetap primary, OSRMPlus secondary, dan FOSSGIS optional. [Free Plan dan coverage](https://justrouting.tech/#pricing)

### Probe kontrak terpisah sebelum aktivasi

Setelah persetujuan terpisah, verifikasi kesiapan akun dan sisa kuota secara privat sebelum operator lokal mengirim **satu** `GET` nonpersisten ke endpoint Table yang dikunci adapter, `https://api.justrouting.tech/table/v1/driving/{coordinates}`. Gunakan 11 titik publik atau sintetis non-sensitif di jalan yang jelas dapat dilalui mobil dalam satu wilayah Indonesia. Gunakan urutan `longitude,latitude`, `Authorization: Bearer` melalui secret privat operator, `annotations=distance`, `generate_hints=false`, dan 11 nilai `radiuses` dalam meter. Pertahankan TLS dan host tetap, tolak redirect, gunakan timeout 8 detik. Satu dispatch yang gagal atau ambigu tetap menghabiskan jatah percobaan. Jalur operator terisolasi hanya melakukan GET dan validasi di memori, dengan guard runtime dan writer tetap utuh.

Usulan radius **20 m untuk probe** mengikuti fixture adapter yang sudah diuji offline. Usulan berlaku setelah owner memilih titik dekat centerline jalan mobil yang jelas di Semarang dan memeriksa agar persimpangan, jalan paralel, serta akses privat tidak membuat snap ambigu. Nilai kecil membatasi perpindahan titik. Tetapkan radius pilot dan evaluasi melalui persetujuan masing-masing. Jika gagal snapping, hentikan operasi untuk review titik atau radius sebelum persetujuan berikutnya. [Fixture adapter](../tests/unit/osrm-distance-matrix.test.ts)

Gunakan adapter dan validator existing, `createOsrmDistanceMatrixProvider` dengan `getOrderedDistanceTable` dan `buildDistanceMatrixSnapshot`, melalui jalur operator yang dibatasi pada satu dispatch. Periksa `code: "Ok"`, matriks 11 × 11 sesuai urutan, diagonal nol, nilai finite nonnegative, dan seluruh pair reachable tanpa fallback. Wajib ada 11 `sources` dan 11 `destinations`. Pada tiap indeks, koordinat snap source dan destination harus sama dan masing-masing jarak snap harus finite, nonnegative, serta di dalam radius. Validator juga memeriksa batas bawah geometris dari titik asli ke lokasi snap dengan toleransi satu meter. Catat hanya status HTTP/kategori error yang disanitasi, dimensi, jumlah zero pair, ringkasan snap, waktu UTC, dan provenance yang tersedia. Satu respons sukses memverifikasi request yang dicoba. Error aktual lainnya tetap pending. Probe gagal menghentikan rencana sebelum `VERIFIED=1`. [Adapter Table](../src/infrastructure/osrm-distance-matrix.ts) · [Validator matriks dan snapping](../src/domain/distance-matrix.ts)

### Aktivasi hanya untuk Testing Preview

| Konfigurasi | Nilai atau syarat untuk pilot |
|---|---|
| `APP_ENV`, `NODE_ENV` | `testing` dan `production`. |
| Metadata platform Vercel | `VERCEL=1`, `VERCEL_ENV=preview`, `VERCEL_TARGET_ENV=preview`, `VERCEL_GIT_COMMIT_REF=testing`. Periksa nilai bawaan deployment. |
| `DISTANCE_MATRIX_GENERATION` | Tetap `0` atau unset. Set `1` pada Preview **khusus branch `testing`** setelah approval aktivasi dan bukti probe. |
| `DISTANCE_MATRIX_JUST_ROUTING_VERIFIED` | Tetap `0` atau unset sampai akun, kuota, wilayah, dan kontrak probe diverifikasi. |
| `DISTANCE_MATRIX_JUST_ROUTING_API_KEY` | Secret server-side untuk Preview branch `testing`, dimasukkan owner secara privat setelah approval. |
| `DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS` | `11` untuk pilot awal. Ini batas titik per operasi. |
| `DISTANCE_MATRIX_OSRM_SNAP_RADIUS_M` | Radius pilot yang disetujui setelah review titik. Usulan 20 m hanya untuk probe. |
| `DISTANCE_MATRIX_OSRM_PLUS_VERIFIED` | `0` atau unset. Route geometry tetap nonaktif. |
| `AUTH_ORIGIN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Pertahankan Origin dan Redis Testing bersama untuk admin, reservasi, dan lock per Case/UUID. |
| `DISTANCE_MATRIX_JUST_ROUTING_SOFTWARE_VERSION`, `DISTANCE_MATRIX_JUST_ROUTING_EXTRACT_SHA256` | Unset hingga ada bukti versi dan hash extract yang sesuai. Snapshot menyimpan `null` saat bukti belum tersedia. |

Probe lulus membuka review aktivasi terpisah. Gunakan satu deployment Testing Preview terverifikasi, satu operator admin, dan satu jendela pilot. Backend membatasi cabang, provider, dan ukuran. Batas keseluruhan **satu POST** dijaga operator. Research Provider Lock mengikat mode dan provider pada Case/UUID, sementara lookup snapshot tersimpan memulihkan replay. Hindari klik ulang atau request paralel sebelum snapshot tersimpan. Sebelum aktivasi, sepakati cara membatasi akses langsung ke URL deployment pilot lama atau menonaktifkan deployment itu. Setelah hasil dicatat atau operasi dihentikan, kembalikan `DISTANCE_MATRIX_GENERATION=0` dan gunakan Preview Testing baru dengan generasi nonaktif. Terapkan tindakan yang disetujui untuk URL lama dan verifikasi bahwa akses langsung tidak lagi dapat dispatch. Env baru berlaku pada deployment baru. URL langsung deployment lama tetap perlu ditangani setelah alias dipindahkan. [Scope env Vercel](https://vercel.com/docs/environment-variables#preview-environment-variables)

### Satu pilot genuine frozen matrix

1. Setelah approval, buka `/benchmark-cases/90001` sebagai kandidat dari bukti UAT, lalu verifikasi status aktual, izin pengiriman koordinat, satu Depot indeks 0, 10 Order beku, dan `inputHash`. Pilih kasus itu jika sesuai dan non-sensitif. Jika tidak sesuai, usulkan dengan persetujuan terpisah satu Benchmark Case pilot dengan titik publik atau sintetis di jalan nyata. Pisahkan dataset pilot dari evaluasi dan pertahankan urutan snapshot.
2. Pada panel Distance Matrix pilih **Riset · Just Routing**, lalu **Buat distance matrix** sekali dan konfirmasi. UI membuat UUID v4 dan menyimpannya untuk recovery. Kontrak adalah `POST /api/benchmark-cases/{caseId}/distance-matrices` dengan `{ requestId, expectedInputHash, selection: { mode: "research", provider: "just-routing" } }`. Gunakan satu jalur UI atau API untuk operasi tersebut. Provider terkunci tanpa fallback. Adapter memakai timeout **8 detik** dan manager memiliki anggaran **20 detik**.
3. Periksa `provenance.actualProvider=just-routing`, `generationMode=research`, endpoint, profile `driving`, opsi, 11 simpul berurutan, jarak berarah dalam meter, diagonal nol, nilai finite nonnegative, dan bukti snap untuk seluruh titik. Simpan indikator zero off-diagonal beserta `comparisonEligible`. Bila ada zero pair, ajukan review kualitas sebelum memakai matriks untuk tahap lanjutan.
4. Gunakan `GET /api/benchmark-cases/{caseId}/distance-matrices/{matrixId}` untuk readback independen. Cocokkan Case ID, UUID, node order, `inputHash`, `matrixHash`, opsi, dan provenance. Pada `STORE_UNKNOWN` atau respons ambigu gunakan **Periksa hasil pembuatan** atau `GET /api/benchmark-cases/{caseId}/distance-matrices?requestId={uuid}` dengan UUID yang sama. Readback kosong berarti hasil belum terkonfirmasi. Timeout, kuota, snap invalid, respons invalid, serta outcome penyimpanan ambigu mengakhiri pengiriman baru. Jangan kirim ulang POST otomatis, ganti provider, atau memakai Haversine.
5. Catat scope, SHA deployment, case/matrix ID, UUID, hash, ukuran, status, ringkasan snapping/zero pair, kuota, dan waktu UTC dalam receipt privat tanpa key, URL request berkoordinat, atau payload pelanggan. Satu pilot meminta **1 Table / 121 sel**. Jika probe terpisah turut disetujui, jumlah gabungan maksimal **2 Table / 242 sel**. Probes operator di luar aplikasi tetap memakai kuota provider. Redis aplikasi tetap memakai **100 request per 24 jam bergulir dan 5/detik**, dengan binding atomik Case/UUID dan reservasi sebelum dispatch. Reservasi dapat tetap terpakai pada timeout atau hasil ambigu. Verifikasi sisa kuota akun sebelum masing-masing approval dan hormati `Retry-After`.

Status kesiapan teknis **PARTIAL**. Probe, aktivasi, dan pilot memerlukan approval masing-masing. [Tahap setelah readback](15_RESEARCH_BENCHMARK_PROTOCOL.md#pilot-justrouting-dan-urutan-acceptance)

## 22. Bukti probe JustRouting dan aktivasi Testing

### Hasil 29 November 2026

**PROBE ADAPTER PASS** menurut fragmen receipt dari owner. Owner mengonfirmasi akun Free Plan aktif, 100 request tersisa sebelum probe, dan persetujuan 11 titik jalan non-sensitif di Semarang. Percobaan awal saat PowerShell 7 belum tersedia berhenti sebelum launcher berjalan. Setelah PowerShell 7 dipasang, owner menjalankan launcher satu-dispatch yang telah diuji offline. Respons genuine diterima adapter dan validator domain dalam memori.

| Bukti yang terlihat | Hasil |
|---|---|
| Provider dan kontrak | `just-routing`, `https://api.justrouting.tech/`, `driving`, `annotations=distance`, `generateHints=false`, radius **20 m**, biaya berarah dalam meter |
| Nilai dan kualitas | 0 unreachable, 0 invalid, 0 zero off-diagonal, `comparisonEligible=true`, 42 pasangan tak simetris, jarak 0–3.109,6 m |
| Snapping | Diterima, 11 source dan 11 destination. Jarak snap 0–0,1105906518 m |
| Provenance | `generatedAt=2026-11-29T13:41:00.087Z`, `dataVersion=null`. Waktu ini menandai pembuatan snapshot di memori. |
| Hash input nonpersisten | `048ce4156178f3d537640f35dfb089ec2c88cd4c33b5fca59e82c22e67a255ab` |
| Hash matriks nonpersisten | `f886300ce0b647c731ff04c59f2c0d6b0af194f265c25832cd059137b3e68305` |

**Receipt belum lengkap.** Field `requests`, `httpStatus`, `osrmCode`, `dimensions`, `finiteCells`, `zeroDiagonal`, `startUtc`, `endUtc`, `networkElapsedMs`, dan kuota dashboard sesudah probe **NOT AVAILABLE** sebagai field yang utuh. Harness hanya mengeluarkan PASS setelah assertion satu dispatch dan `Ok`, validasi matriks penuh menurut 11 node yang disetujui, diagonal nol, snap, serta verifikasi ulang hash. Kontrak kode menguatkan PASS. Angka dan status receipt yang terpotong tetap dicatat sebagai belum tersedia. Rekonsiliasi hanya memakai receipt asli yang masih ada, tanpa menjalankan probe lagi atau mengestimasi penagihan provider.

Hasil ini membuktikan kompatibilitas pada input 11 titik, profile dan radius yang diuji. Performa 26/51 titik, kapasitas aktual akun, dan metode evaluasi akademik tetap menunggu bukti terpisah. Dua hash di atas untuk artefak probe di memori. Pilot aplikasi harus membentuk snapshot lewat jalur resmi dari Benchmark Case beku yang disetujui.

### Gate sebelum approval aktivasi

**PARTIAL.** Untuk mengajukan aktivasi, lakukan preflight read-only Vercel setelah approval terpisah. Verifikasi project dan repository Git yang terhubung, branch `testing`, deployment ID/commit dan Preview target, daftar URL serta alias, scope variabel menurut nama, metadata platform, guard Origin dan Redis Testing, serta kemampuan Deployment Protection dan WAF pada plan dan izin operator untuk menutup deployment pilot. Gunakan metadata Testing Preview saja dan jangan ambil nilai secret. Owner mengonfirmasi kembali sisa kuota dan radius pilot serta memilih satu admin operator. Siapkan cara menutup seluruh URL pilot sebelum menyetujui aktivasi.

| Variabel untuk Preview branch `testing` | Usulan sesudah approval |
|---|---|
| `DISTANCE_MATRIX_GENERATION` | `1` hanya selama jendela pilot |
| `DISTANCE_MATRIX_JUST_ROUTING_VERIFIED` | `1` untuk kontrak 11 titik yang telah diterima dan akun pilot yang dikonfirmasi |
| `DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS` | `11` |
| `DISTANCE_MATRIX_OSRM_SNAP_RADIUS_M` | `20` diusulkan untuk pilot ini, setelah review titik beku dan approval radius |
| `DISTANCE_MATRIX_JUST_ROUTING_API_KEY` | Owner menambah secret server-side secara privat. Prioritaskan key pilot terpisah yang dapat dicabut bila akun mendukung. |
| `DISTANCE_MATRIX_OSRM_PLUS_VERIFIED` | `0` atau unset |

`getMatrixProviderConfigs` juga memerlukan `APP_ENV=testing`, `NODE_ENV=production`, `VERCEL=1`, `VERCEL_ENV=preview`, `VERCEL_TARGET_ENV=preview`, dan `VERCEL_GIT_COMMIT_REF=testing`. Gunakan metadata deployment bawaan. Pertahankan `AUTH_ORIGIN`, Redis Testing bersama, binding Research Provider Lock, dan Route geometry nonaktif. Field software version/extract tetap unset sampai ada bukti. [Guard konfigurasi](../src/config/distance-matrix-osrm.ts) · [Metadata sistem Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)

### Prosedur dashboard setelah approval

1. Sebelum menyalakan flag, verifikasi mekanisme yang dapat memblokir dispatch dari deployment pilot setelah jendela berakhir. Kandidatnya WAF **Deny** dengan kondisi **Hostname** yang persis cocok dengan URL immutable dan semua alias yang masih menunjuk deployment pilot, atau kontrol deployment yang setara. Verifikasi dukungan plan, izin, cakupan Preview, urutan rule, bypass, dan bahwa host lain di luar scope tidak terdampak. Proteksi login saja tidak membuktikan penutupan bagi admin yang masih berizin. Bila jalur penutupan yang efektif belum terbukti, aktivasi **BLOCKED**. [Kondisi WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration) · [Aksi Deny](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules)
2. Dari project yang telah diverifikasi, buka **Settings → Environment Variables**. Tambah atau edit setiap variabel usulan dengan environment **Preview**, pilih **Git Branch** `testing`, dan periksa scope sebelum **Save**. Gunakan tipe **Secret** untuk API key. Pertahankan scope dan konfigurasi guard existing. Hentikan jika pilihan branch atau metadata tidak sesuai. [Pengaturan variabel](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Scope Preview per branch](https://vercel.com/docs/environment-variables#preview-environment-variables)
3. Pada **Deployments**, pilih deployment **Preview** dari branch `testing` dan commit yang disetujui, lalu buka **… → Redeploy**. Konfirmasi target Preview sebelum menjalankan. Catat deployment ID, commit, URL immutable, dan seluruh alias. Verifikasi metadata dan ketersediaan provider via jalur read-only yang telah diizinkan sebelum POST pilot. [Redeploy Vercel](https://vercel.com/docs/deployments/managing-deployments#redeploy-a-project)
4. Saat pilot selesai atau dihentikan, terapkan blok yang telah disetujui pada URL lama, kembalikan `DISTANCE_MATRIX_GENERATION=0` khusus Preview branch `testing`, lalu redeploy Preview yang nonaktif. Pertahankan blok URL immutable. Lepas blok pada alias yang perlu dipakai kembali hanya setelah alias itu terverifikasi mengarah ke deployment nonaktif. Gunakan bukti konfigurasi dan GET yang diizinkan untuk verifikasi, tanpa POST Table tambahan. Env baru hanya berlaku pada deployment baru. Setelah persetujuan terpisah, pencabutan key khusus pilot dapat mencegah provider menerima request dengan key tersebut. Pertahankan key utama dan buktikan pemblokiran dispatch pada URL lama.

### Satu POST pilot aplikasi setelah approval terpisah

Periksa secara read-only bahwa Benchmark Case **#90001** memiliki 11 node beku, 1 Depot dan 10 Order, hash dan urutan valid serta seluruh koordinat non-sensitif disetujui untuk dikirim. Jika tidak sesuai, ajukan approval case pilot baru dengan titik publik atau sintetis. Pilih **Riset · Just Routing** pada Preview yang disetujui. Gunakan satu `POST /api/benchmark-cases/{caseId}/distance-matrices` dengan UUID baru, `expectedInputHash` dan `selection: { mode: "research", provider: "just-routing" }`. Satu percobaan memakai paling banyak satu Table. Pertahankan UUID dan provider selama operasi, tanpa fallback atau pengiriman ulang POST.

Setelah tersimpan, verifikasi melalui `GET /api/benchmark-cases/{caseId}/distance-matrices/{matrixId}`. Cocokkan provider, `generationMode=research`, UUID, `inputHash`, `matrixHash`, dimensi, urutan node, snapping, dan `comparisonEligible`. Jika outcome penyimpanan ambigu, gunakan GET koleksi dengan `?requestId={uuid}` yang sama. Respons kosong meninggalkan outcome pending. Hentikan dispatch berikutnya dan tutup akses pilot sesuai rencana. Jalur CLI import/readback, Save History, dan acceptance lanjutan tetap menunggu persetujuan terpisah.

## 23. Production akademik dengan satu key JustRouting

Owner memilih demo admin akademik Production dengan satu akun Free dan satu key JustRouting yang dipakai bersama Testing. Korespondensi 28 November 2026 mencakup riset S1 nonkomersial, matriks 11/26/51, penyimpanan akademik dan publikasi hasil turunan, ketentuan koordinat, serta atribusi. Korespondensi itu belum menyebut hosting Production atau pemakaian key lintas environment secara eksplisit. Keputusan owner berlaku dalam scope akademik yang sama, dengan titik sintetis atau publik non-sensitif yang telah disetujui. Tidak ada perubahan scope menjadi layanan publik atau komersial. [Ringkasan izin dan atribusi](#21-izin-akademik-just-routing-dan-rencana-pilot-11-titik)

Production default tertutup. Generation memerlukan opt-in akademik dan generation, metadata bawaan Vercel Production branch `main`, `APP_ENV=production`, `NODE_ENV=production`, serta binding database Production yang valid. Testing memakai guard Preview branch `testing` yang sudah ada. Kedua runtime aplikasi hanya memasang JustRouting. Kode dan tes historis OSRMPlus dipertahankan. Production mewajibkan `selection: { mode: "research", provider: "just-routing" }` dan `academicCoordinatesApproved: true` pada POST admin same-origin. Konfirmasi operator mencakup seluruh titik beku dan pengirimannya ke JustRouting. Aplikasi tidak mengklasifikasikan apakah koordinat merupakan data personal. Lookup UUID, hash, readback dan recovery tetap mengikuti kontrak snapshot.

| Nama | Preview branch `testing` | Production |
|---|---|---|
| `APP_ENV` | `testing` | `production` |
| `DATABASE_URL` | APPLICATION Testing | APPLICATION Production |
| `AUTH_ORIGIN`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `AUTH_SESSION_SECRET`, `AUTH_CREDENTIAL_VERSION` | Binding admin Testing | Binding admin Production terpisah |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Redis Testing yang sekarang | Redis Production terpisah |
| `DISTANCE_MATRIX_GENERATION`, `DISTANCE_MATRIX_JUST_ROUTING_VERIFIED` | Pertahankan override; `1` hanya selama aktivasi yang disetujui | Awalnya `0` atau unset; `1` setelah approval aktivasi |
| `DISTANCE_MATRIX_PRODUCTION_ACADEMIC` | Unset | `0` atau unset hingga approval aktivasi, kemudian `1` |
| `DISTANCE_MATRIX_JUST_ROUTING_API_KEY` | Secret server-side untuk branch `testing` | Nilai key yang sama dalam secret Production tersendiri |
| `DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS` | Batas pilot yang telah disetujui, maksimum 51 termasuk Depot | Maksimum 51 termasuk Depot. Gunakan cap lebih kecil untuk pilot bila disetujui. |
| `DISTANCE_MATRIX_OSRM_SNAP_RADIUS_M` | Pertahankan override yang disetujui | `20` m setelah disetujui untuk dataset pilot |
| `DISTANCE_MATRIX_OSRM_PLUS_VERIFIED`, `OSRM_MAP_TESTING` | `0` atau unset untuk rilis akademik | `0` atau unset |
| `DUMMY_GENERATOR_PRODUCTION_MODE` | Tetap mengikuti perilaku Testing | `disabled` atau unset |

Gunakan metadata sistem Vercel tanpa override manual. Pisahkan scope flag shared bila perlu dan pertahankan override Testing yang sudah disetujui. Redis, TiDB, konfigurasi auth, dan sesi tetap terpisah. Field provenance opsional tetap unset selama bukti versi atau extract belum tersedia.

Setiap environment membatasi JustRouting secara tetap ke 40 reservasi per 24 jam bergulir dan 2 per detik, dengan Redis atomik yang sudah ada. Key Redis reservasi dan cooldown dipertahankan sehingga percobaan lama yang masih ada dalam jendela ikut dihitung. Percobaan yang sudah direservasi tetap dihitung saat hasil dispatch ambigu. Tidak ada reset counter, retry, atau fallback otomatis. Bila kedua runtime memakai kebijakan ini, alokasi aplikasi total 80/24 jam dan 4/detik menyisakan nominal 20 request harian dan 1/detik dari batas akun Free 100/hari dan 5/detik. Counter terpisah hanya mencakup aplikasi. Klien lain dengan key yang sama dapat mengurangi headroom, dan respons kuota provider tetap berlaku. [Batas Free JustRouting](https://justrouting.tech/#pricing)

1. Setelah publikasi dan Quality Gate, cocokkan daftar Deny Preview yang terbit dengan bukti privat untuk empat host yang telah diproteksi dan dua deployment lama yang pernah aktif. Screenshot editor lima host belum membuktikan seluruh daftar atau enforcement. Periksa juga kedua deployment yang belum diklasifikasi dan semua deployment dari PR atau push setelah pilot yang mungkin mewarisi flag aktif. SHA yang sama tidak membuktikan status flag. Menghapus alias tidak menutup akses langsung ke URL immutable. Pertahankan semua rule Deny permanen dan alur alias Testing yang disetujui. Blokir setiap hostname immutable dan alias lama yang masih bisa dispatch, lalu verifikasi GET aman ditolak dan Firewall Activity menunjukkan Deny. Jika perlu, batasi Deny sementara pada alias Testing hanya untuk POST generation matrix selama perpindahan.
2. Verifikasi deployment Testing pada alias stabil menerapkan limiter 40/2 dan hanya JustRouting. Tahan aktivasi Production sampai seluruh host lama yang bisa dispatch dengan 100/5 tertutup atau nonaktif. Gunakan counter Redis Testing yang sama dan bukti konsumsi provider untuk menghitung seluruh dispatch pra-cutover. Jika bukti penggunaan tidak lengkap, biarkan generation Production nonaktif sampai kedua syarat terpenuhi, yaitu reset provider 07.00 WIB setelah dispatch terakhir yang mungkin terjadi dengan kebijakan lama dan berlalunya 24 jam sejak containment efektif terakhir. Pertahankan counter dan periksa kapasitas akun tanpa dispatch tambahan.
3. Setelah containment dan konfigurasi terverifikasi, konfirmasi snapshot Production yang masih dapat dipilih serta RPO. Migration `0003`–`0007` memerlukan approval tersendiri. Baru setelah ledger/schema akhir terverifikasi, ajukan release PR Testing ke `main`. Anggap merge dapat memicu deploy otomatis sampai Branch Tracking dan auto-assignment terbukti. Verifikasi CI, commit dan deployment sebelum aktivasi terpisah.
4. UAT Production memerlukan approval terpisah. Gunakan satu dataset kecil sintetis atau publik non-sensitif yang disetujui. Freeze, lakukan satu generation JustRouting, verifikasi GET independen dan hash snapshot, lalu jalankan satu Hybrid NN + 2-Opt dan buka visualisasi urutan titik. Pertahankan live Route, Dummy Generator, Save History, dan CLI import/readback nonaktif, serta Formal History/CSV khusus Testing. Results lokal tetap preliminary.
