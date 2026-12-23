# 15 — RESEARCH BENCHMARK PROTOCOL v1

**Status — 2026-11-28.** Proposal revisi evaluasi Hybrid NN + 2-Opt untuk validasi akademik. Scope MVP mengikuti [research decisions](32_RESEARCH_DECISIONS.md). Kontrak solver dan input terdokumentasi pada [docs/33](33_ALGORITHM_SPECIFICATION.md) dan [docs/34](34_OSRM_DISTANCE_CONTRACT.md).

## 1. Research comparison and RQ

Ukur perbaikan dari rute awal Nearest Neighbor ke rute akhir best-improvement 2-Opt untuk setiap dataset. Keduanya memakai tur single-depot yang sama definisinya dan biaya berarah dari satu matriks immutable.

- **RQ1:** Seberapa besar pengurangan total jarak setelah penerapan 2-Opt pada rute awal Nearest Neighbor?
- **RQ2:** Bagaimana waktu komputasi Hybrid NN + 2-Opt pada jumlah customer yang berbeda?
- **RQ3:** Bagaimana pengaruh jumlah customer terhadap efektivitas perbaikan rute menggunakan 2-Opt?

Ketiganya merupakan usulan, bersama rancangan sampling, pengukuran, dan analisis di bawah.

## 2. Verification, pilot, and proposed main experiment

1. **Verification.** Periksa matrix/route invariants, nearest directed cost dan lowest-index tie, best-improvement 2-Opt dengan full recomputation, serta validator jarak independen. Gunakan fixture sintetis simetris/asimetris dan 0/1/2 customer. Catat versi implementasi.
2. **Pilot.** Gunakan dataset pilot yang diidentifikasi terpisah. Periksa provider lock, kapasitas dan routability untuk 11/26/51 titik termasuk Depot, penyimpanan serta replay exact matrix, timer, dan raw export. Catat keterbatasan sebelum membekukan daftar dataset evaluasi.
3. **Main evaluation.** Ukuran awal **10, 25, dan 50 customer**. Jumlah dataset independen per ukuran, pattern, kriteria sampling, pembagian pilot/evaluation, warm-up, repetisi timing, dan analisis masih menunggu validasi akademik.

## 3. Dataset generation and split

Catat generator/version, seed dataset bila digunakan, depot/study area, pattern, konfigurasi generation, original coordinates, serta alasan penolakan atau penggantian titik. Gunakan daftar dataset yang dibekukan dan beri label pilot atau evaluasi. Jangan memilih dataset berdasarkan besarnya perbaikan yang terlihat. Perubahan input koordinat setelah freeze menghasilkan Benchmark Case baru.

## 4. Freeze and same-matrix fairness

```text
Editable Scenario
→ Immutable Benchmark Case + ordered point snapshots + input_hash
→ OSRM Table dengan Research Provider Lock
→ immutable directed matrix dalam meter + matrix_hash
→ NN awal → best-improvement 2-Opt
```

Kedua jarak direkomputasi dari exact matrix values, node order, input hash, dan matrix hash yang sama. Verifikasi NxN dengan Depot indeks 0, diagonal 0, finite nonnegative values, dan tanpa null/unreachable. Catat actual provider, endpoint/profile/options/version, bukti snapping, serta provenance yang tersedia. Pelaksanaan Research Mode memakai satu provider yang dipilih eksplisit per matriks. Saat provider terkunci gagal, generasi berhenti dengan error. [Kontrak OSRM dan rencana provider](34_OSRM_DISTANCE_CONTRACT.md)

## 5. Determinism and run state

Nearest Neighbor dan best-improvement 2-Opt memakai aturan deterministik di [docs/33](33_ALGORITHM_SPECIFICATION.md). Untuk setiap pengukuran, mulai dari state solver baru. Snapshot tervalidasi dapat dimuat sekali ke memori. Reuse hasil solver sebagai sampel runtime berikutnya dilarang. Catat generator seed sebagai provenance dataset bila digunakan.

## 6. Environment and timer boundary

Ukur Hybrid NN + 2-Opt sebagai satu pipeline pada hardware dan runtime terkontrol di luar Vercel. Catat OS, CPU, RAM, Node/runtime, commit, timer unit/resolution, serta kondisi mesin dan urutan eksekusi.

```text
load + validate frozen matrix / verify hashes
start monotonic timer
Hybrid NN + 2-Opt(matrix) → NN initial distance + final route and distance
stop timer
independent route validation + raw persistence + aggregation/export
```

Timer mengecualikan OSRM, DB, HTTP/network, serialization, external preflight/hash checks, independent post-run validation, geometry, rendering, dan aggregation. Catat gangguan eksekusi dan simpan jadwal sebelum measured runs dimulai.

## 7. Warm-up and repetitions

Tetapkan jumlah warm-up, jumlah measured repetitions, dan aturan timing setelah pilot dan validasi akademik. Jika menggunakan warm-up, tandai terpisah dan keluarkan dari statistik measured runtime. Untuk input yang sama, verifikasi konsistensi rute dan jarak deterministik. Repetisi dalam satu dataset tetap merupakan pengukuran dari dataset yang sama.

## 8. Metrics and aggregation

| Metrik | Definisi atau usulan pelaporan |
|---|---|
| Jarak awal | Total directed distance tur NN dalam meter. |
| Jarak akhir | Total directed distance tur Hybrid dalam meter. |
| Perbaikan absolut | Jarak awal dikurangi jarak akhir, dalam meter. |
| Perbaikan persentase | Perbaikan absolut ÷ jarak awal × 100%. Jika jarak awal nol, laporkan persentase tidak terdefinisi. |
| Waktu komputasi | Elapsed time pemanggilan solver Hybrid dalam unit yang dicatat. |
| Skalabilitas dan efektivitas | Ringkasan runtime dan perbaikan menurut ukuran customer. |

Usulkan ringkasan pada level dataset dan kemudian per ukuran customer. Pemilihan statistik deskriptif, visualisasi, serta analisis inferensial jika diperlukan masih menunggu review akademik. Pertahankan hasil dengan perbaikan nol atau kecil.

## 9. Formal failed-run and poor-run policy

- Simpan identitas attempt, matrix/input hash, status, alasan gagal, dan waktu. Invalid route, non-finite output, exception, serta interupsi dilaporkan sebagai failure.
- Simpan attempt asli sebelum rerun yang beralasan. Tampilan ringkasan membedakan jumlah planned, sukses, dan gagal. Nyatakan keterbatasan jika pengukuran belum lengkap.
- Kegagalan provider, routability, atau freeze masuk catatan persiapan data. Hasil itu berada di luar measured algorithm runs.

## 10. Raw persistence and export

Simpan raw results sebelum summaries. Run Optimization, Experiments, Results, dan Export memakai ID snapshot, hash, dan actual provider provenance. [Database design](08_DATABASE_DESIGN.md)

```text
benchmark_case_id, distance_matrix_id, input_hash, matrix_hash
dataset_role, customer_count, generation_seed, generator_version
provider, profile, algorithm_version, git_commit_sha, environment_reference
run_number, attempt, run_role, status, error_code
route, nn_initial_distance_m, total_distance_m, improvement_m, improvement_pct
execution_time_ms
```

Format fisik ditetapkan pada task implementasi. Simpan informasi pemetaan indeks ke point serta provenance matriks agar rute dan biaya bisa direkonstruksi dari snapshot tersimpan.

### Runner lokal Phase 6E.1

Siapkan satu bundle JSON di direktori privat pada disk lokal. Gunakan nilai `data` utuh dari respons detail admin yang diperoleh melalui akses yang berwenang sebelum sesi pengukuran. `benchmarkCase` berasal dari `GET /api/benchmark-cases/[id]` dan `distanceMatrix` dari `GET /api/benchmark-cases/[id]/distance-matrices/[matrixId]`. Simpan juga bundle asli untuk verifikasi ulang. Keduanya dapat memuat koordinat dan data pelanggan. Jauhkan bundle serta hasil dari Git dan penyimpanan bersama. Jangan menyalin cookie, header autentikasi, atau konfigurasi koneksi.

| Field bundle | Isi |
|---|---|
| `plan` | `version` = `formal-benchmark-plan/v1`, `batchId` berupa label tanpa spasi, `algorithm` = `NN_2OPT`, `algorithmVersion` = `nn-two-opt/v1`. |
| `plan.provider` | `id` = `just-routing` atau `osrm-plus`, `profile` dan `options` persis seperti snapshot. Opsi `annotations` = `distance`, `generateHints` = `false`, `snapRadiusM` positif. |
| `plan.warmups`, `plan.repetitions` | Bilangan bulat eksplisit. Batas teknis 0–100 warm-up, 1–100 repetisi terukur per dataset, 64 dataset dan 2.000 attempt per batch. |
| `plan.machineConditions` | Opsional. Catatan operator mengenai kondisi yang benar-benar diamati, misalnya beban latar belakang atau mode daya. |
| `plan.datasets[]` | `datasetId` unik, `role` = `pilot` atau `evaluation`, `benchmarkCaseId`, `distanceMatrixId`, `inputHash`, `matrixHash`, `nodeOrder` berupa array `{index, kind, id}` dari snapshot. Simpan ID BIGINT sebagai string. |
| `snapshots[]` | Satu entri `{datasetId, benchmarkCase, distanceMatrix}` utuh per dataset. Gunakan snapshot riset asli, dengan `provenance.generationMode` = `research` dan `provenance.actualProvider` tercatat. |

Jalankan dari root repository dengan Node.js 24. Gunakan nama hasil baru pada setiap eksekusi.

```sh
rtk proxy node --experimental-transform-types scripts/run-formal-benchmark.mjs --input "<bundle-privat.json>" --output "<hasil-baru-privat.jsonl>"
```

`prepareFormalBenchmark(bundle)` menyediakan adapter programatik dengan `plan`, `schedule`, dan `run({ write, signal })`. Seluruh dataset, hash, keterkaitan snapshot, provider, profil, opsi, dan urutan node diverifikasi sebelum eksekusi. Plan lokal tetap immutable selama run. Provider binding tidak memakai Redis. Fingerprint konten tidak membuktikan asal file atau kesamaan graf jaringan jalan. Gunakan evidence per snapshot dan biarkan metadata yang tidak tersedia tetap `null`. Runner menolak duplikasi label, ID case, ID matriks, dan input hash antar role. Independensi geografis dan kriteria inklusi tetap tanggung jawab protokol. Zero off-diagonal dilaporkan agar kelayakan dataset dapat ditinjau.

Jadwal memproses pilot sebelum evaluasi, mengikuti urutan plan di setiap kelompok dan menjalankan warm-up sebelum measured pada tiap dataset. Tetapkan jadwal dan jumlah pengulangan berdasarkan persetujuan akademik. Repetisi tetap berasal dari dataset yang sama. Timer `performance.now()` membungkus satu pemanggilan pipeline NN + best-improvement 2-Opt per slot, termasuk validasi internal solver. Rekonstruksi tur NN, validasi independen atas kedua tur dan jarak berarah, perbandingan determinisme, dan penulisan hasil dilakukan setelah timer berhenti. Resolusi efektif tidak diukur. Bacaan nol dipertahankan dan persentase perbaikan menggunakan `null` bila jarak NN nol.

JSONL `formal-benchmark-record/v1` berisi `batch` dengan jadwal, provenance dan lingkungan teramati, `attempt-start` sebelum solver, `attempt` dengan status dan metrik, lalu `summary` dengan hitungan per kombinasi role. `environmentRef` mengikat record pada satu eksekusi. Catatan lingkungan mencakup OS, CPU, RAM, versi Node.js, Git SHA/dirty state jika dapat dibaca, sumber timer dan catatan operator bila diberikan. Rute yang dicatat memakai indeks frozen. Koordinat dan nama pelanggan tidak disalin ke hasil. Kegagalan solver, timing atau integritas dicatat pada slot aslinya. CLI mengembalikan `0` jika seluruh slot berhasil, `1` untuk kegagalan attempt atau penulisan, `2` untuk input/output yang ditolak, dan `130` untuk interupsi tertangani. Jika proses berhenti paksa, simpan baris lengkap yang tersedia dan anggap batch incomplete jika `summary` absen. File hasil tidak ditimpa dan runner tidak melakukan retry atau resume otomatis.

Schema `0006` dan histori aplikasi menyimpan timing `operational-demo`. Phase 6E.2 perlu meninjau kontrak append-only untuk batch formal, lingkungan, role, urutan attempt dan outcome parsial sebelum mengimpor hasil atau menampilkannya di histori. Live Result Persistence/OSRM acceptance dan evaluasi akademik masih pending. Bukti dari fixture sintetis hanya berlaku untuk verifikasi offline.

### Impor eksperimen formal Phase 6E.2

Import membaca `formal-benchmark-record/v1` dan plan `formal-benchmark-plan/v1`. File harus berupa JSONL UTF-8 valid. Batas teknis meliputi 12 MiB per artefak, 5 MiB untuk header, 8 KiB per baris berikutnya, 4.002 record, dan kedalaman JSON 12. Parser membatasi 600.000 nilai JSON pada header dan 1.024 per baris lainnya, serta menolak duplicate keys sebelum decoding objek. Batas header memperhitungkan maksimum 64 dataset dan bukti zero-pair dari matriks 51 titik. Batas record mengikuti maksimal 2.000 slot, masing-masing dengan record pembuka dan outcome. Jadwal, peran, urutan dan counter dihitung ulang.

`complete` berarti summary konsisten dan semua slot memiliki outcome, termasuk outcome gagal. `interrupted` memakai summary interupsi yang sah. Prefix tanpa summary berstatus `partial`. Parser mempertahankan record lengkap. `attempt-start` tanpa outcome ditandai `unknown`, sedangkan slot tanpa record mulai ditampilkan sebagai belum tercatat dimulai. Hanya baris terakhir tanpa newline yang masih merupakan prefix JSON valid boleh diperlakukan sebagai tail terpotong. Panjang byte tail dicatat dan byte aslinya ikut digest. Encoding invalid, record rusak, dan baris interior terpotong ditolak. Pencatatan berurutan dan digest membuktikan konsistensi artefak yang diterima. Durabilitas penulisan asli tetap bergantung pada mesin yang menghasilkan file.

Admin bisa memilih file di `/experiments`, lalu menjalankan **Validasi file** untuk melihat preview awal, status batch, metadata lingkungan, hitungan per role dan attempt. File tetap lokal. Repository fisik sudah tersedia di Testing dan Save History tetap nonaktif. Histori operasional tetap ada di alur Run Optimization. Jika sebuah file gagal diverifikasi, pilih kembali artefak asli dan periksa pesan error.

Service server-side memakai port baca repository snapshot. Service membuktikan kepemilikan dan hash snapshot, kesesuaian provider/profil/opsi, provenance yang tercatat, serta closed tours dan biaya berarah. Rute NN diperiksa terhadap aturan greedy dan tie-break. Perbaikan, batas diagnostik, dan konsistensi antar attempt diperiksa tanpa menjalankan ulang solver. Metadata mesin, status Git, kondisi operator dan waktu komputasi merupakan laporan runner. Jam dinding tidak membuktikan ketepatan timer. Digest SHA-256 mengikat byte artefak yang diterima, termasuk tail. Keaslian sumber dan penerimaan ilmiah memerlukan bukti tersendiri.

Repository port mendefinisikan append yang atomik dan recovery read-only. Replay artefak identik mengembalikan histori yang sama. Perubahan byte untuk `(batchId, environmentRef)` yang sama menghasilkan konflik, termasuk perluasan prefix parsial. Seluruh outcome tetap disimpan. Tahap ini diuji memakai repository mock. [Proposal schema dan transaksi](08_DATABASE_DESIGN.md#16-proposal-persistence-eksperimen-formal-phase-6e2)

Phase 6E.3A merekomendasikan local operator import sebagai jalur pertama setelah repository fisik dan acceptance Testing disetujui. File 12 MiB tetap bisa dipreview di browser. Vercel Functions mendokumentasikan batas default 4,5 MB untuk request dan respons biasa. Public Beta 20 MiB berlaku untuk request masuk pada runtime yang memenuhi syarat, Fluid Compute, Performance 4 GB di Pro/Enterprise, dan opt-in. Konfigurasi repo tidak membuktikan beta aktif. Upload admin kelak hanya layak dengan cap konservatif yang mencakup overhead, misalnya maksimal 4.000.000 byte total body setelah kapasitas diverifikasi. Untuk web history, ambil proyeksi dan halaman detail. Sediakan pemeriksaan file ukuran penuh melalui jalur operator tanpa mengembalikan seluruh JSONL dalam respons JSON Vercel. Save History tetap nonaktif. [Batas Functions](https://vercel.com/docs/functions/limitations#request-body-size) · [Error payload](https://vercel.com/docs/errors/function_payload_too_large) · [Syarat beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)

Phase 6E.3B menyediakan validasi offline melalui Node.js 24 untuk satu file JSONL privat lokal. Output terbatas pada identitas batch, digest, panjang, status dan hitungan. Evidence `preliminary` berlaku pada validasi artefak. Perintah `import --target testing` dan `readback --target testing` tetap mengembalikan `ACTIVATION_DISABLED`. Script tidak memuat file environment atau membuka koneksi DB. [Jalur operator](../scripts/import-formal-benchmark.mjs)

Jika otoritas Windows independen sudah diverifikasi dan owner menyetujui aktivasi, rancangan impor akan memerlukan input file eksplisit. Pemulihan memerlukan kedua komponen execution key, `--batch` dan `--environment-ref`. Koneksi harus memakai akun aplikasi `courier_route_planner_testing` dengan resource dan endpoint Testing terverifikasi. Impor memakai service validasi existing dan readback tidak mengulangi append.

```sh
rtk proxy node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-transform-types scripts/import-formal-benchmark.mjs validate --input "<hasil-privat.jsonl>"
```

### Status penyimpanan formal dan aktivasi operator

Acceptance Testing membuktikan penyimpanan dan readback untuk artefak yang diuji, termasuk 5 MiB, serta rekonsiliasi Batch #90001 tanpa write tambahan. Verifikasi live untuk konflik paralel `1062` dan kehilangan ACK COMMIT/ROLLBACK tetap pending. Persetujuan penundaan terbatas pada rancangan Testing dengan satu host, satu writer aktif, tanpa retry write, dan rekonsiliasi berdasarkan execution key yang sama. [Bukti acceptance dan batasnya](14_TESTING_QA.md#36-acceptance-penyimpanan-formal-di-testing)

Windows trust bootstrap berstatus **BLOCKED**. Aktivasi operator memerlukan otoritas independen yang mengikat host, SID operator, dan executable sebelum proses pertama diluncurkan. Launcher native dan provisioning administrator berstatus **DEFERRED**. `import` dan `readback` publik tetap `ACTIVATION_DISABLED` dengan exit code 2 untuk target Testing. Parser offline tetap 12 MiB dan Save History web tetap nonaktif. Harness acceptance privat hanya untuk checkpoint yang diotorisasi.

Batas usulan aktivasi mendatang adalah 5 MiB, satu sumber frozen, 100 slot terjadwal, 202 record lengkap, dan 40 chunk dengan satu writer global. Rancangan mengizinkan maksimal 120 request normal dan 30 pemulihan tanpa retry write otomatis. Batas usulan ini belum diberlakukan oleh CLI publik.

Urutan roadmap yang disepakati:

1. Publikasikan bukti acceptance penyimpanan untuk direview.
2. Tunggu Quality Gate dan persetujuan owner sebelum merge.
3. Review publikasi daftar Formal History read-only, lalu lanjutkan detail dengan batas baca tersendiri. Pertahankan jalur tulis nonaktif.
4. Jadwalkan uji kapasitas provider 26×26 dan 51×51 serta pekerjaan Results, Analysis, dan Export berdasarkan dependensi dan approval masing-masing.
5. Tinjau kembali otoritas Windows dan aktivasi CLI ketika dibutuhkan dan disetujui secara eksplisit.

### Formal History list read-only

Daftar pada `/experiments` mengambil maksimal 25 header batch terbaru lewat `GET /api/formal-experiments`. Server memeriksa sesi admin dan target Testing Preview branch `testing` atau Production branch `main` sebelum membuka database pada environment yang sama. Satu SELECT header mengembalikan pasangan label batch dan UUID eksekusi, status, evidence `preliminary`, hitungan yang tersimpan, serta timestamp mulai dan selesai. Label batch tidak memakai ID fisik tabel. Status lengkap dan hitungan outcome tidak menentukan kelayakan akademik. Respons hanya untuk sesi admin dan memakai `private, no-store`.

Daftar tidak membaca chunk. Preview lokal tetap memakai parser 12 MiB dan Save History tetap nonaktif. [Bukti Owner UAT daftar](14_TESTING_QA.md#37-formal-history-list-read-only)

### Formal History Detail read-only

GET `/api/formal-experiments/detail` menerima pasangan `batchId` dan `environmentRef` kanonis pada sesi admin di Testing Preview branch `testing` atau Production branch `main`. Detail merekonstruksi artefak untuk memeriksa ordinal, panjang, digest, JSONL, ringkasan, dan referensi frozen. Batas web 5 MiB dan 40 chunk berlaku sebelum membaca data sumber dan chunk. Batas ini khusus web dan tidak mengubah format penyimpanan 12 MiB. Server memakai paling banyak 12 SELECT, batas SQL 20 detik, dan timeout per permintaan 5 detik dalam anggaran handler 30 detik.

HTTP 404 hanya untuk eksekusi yang dipastikan tidak ada. Detail yang melampaui batas memberi `HISTORY_DETAIL_LIMIT`, kegagalan pembacaan memberi `UNAVAILABLE`, dan kegagalan integritas yang terkonfirmasi memberi `CORRUPT_HISTORY`. Respons JSON dibatasi 1 MiB, termasuk envelope, dan memakai `private, no-store`. Proyeksi tidak memuat koordinat, rute, matriks atau JSONL. UI membagi 25 attempt per halaman dari satu respons. Tambahan query hanya terjadi saat operator memilih detail.

Label `snapshot-and-routes-verified` merujuk pemeriksaan saat impor yang didukung readback berintegritas. Detail tidak menjalankan solver, mengukur ulang runtime, atau menentukan kelayakan akademik dari status lengkap maupun role pilot. Metrik absen tetap absen dan nol yang tercatat tetap nol. [Status verifikasi detail](14_TESTING_QA.md#38-formal-history-detail-read-only)

### Ringkasan hasil formal per dataset

Phase 6F.1 memakai proyeksi detail terverifikasi yang sama dan mengikuti urutan dataset di artefak. Identitas Case dan Matrix, hash, role, jumlah Order aktual, dan tingkat bukti tetap tersedia. Hitungan warm-up dan terukur terpisah. Setiap slot dihitung sebagai direncanakan. Aktual adalah jumlah attempt berhasil dan gagal. Belum lengkap mencakup attempt terinterupsi, hasil yang belum diketahui, dan slot yang belum tercatat dimulai.

Ringkasan memakai rata-rata aritmetika setiap metrik dari attempt terukur yang berhasil dan memiliki nilai tercatat. Denominator `n` ditampilkan per metrik. Persentase memakai rata-rata persentase per attempt dari matriks berarah yang sama. Baseline NN nol membuat persentase tidak tersedia. Nilai nol yang tercatat tetap dihitung. Attempt gagal dan metriknya tetap dapat ditinjau pada tabel attempt. Rute valid dihitung di antara attempt terukur yang berhasil.

Format `id-ID` berlaku pada tampilan meter, kilometer, persentase, dan milidetik. Ringkasan menampilkan kilometer untuk jarak mulai 1.000 meter. Tabel attempt memakai meter. Presisi data tersimpan dan proyeksi tetap utuh. Batch parsial mempertahankan slot tanpa hasil. Formal pilot dan artefak uji kapasitas penyimpanan berada di luar evaluasi utama. Role `evaluation` sendiri belum menetapkan kelayakan akademik. Ringkasan tidak menambah request atau pembacaan database. [Validasi offline 6F.1](14_TESTING_QA.md#39-ringkasan-hasil-formal-per-dataset)

### Ekspor CSV attempt formal

Di Formal History Detail, **Unduh CSV attempt** mengunduh satu eksekusi batch dari respons detail yang sudah tervalidasi. Setiap slot terencana mendapat satu baris menurut `run_ordinal`, termasuk warm-up, hasil gagal dengan metrik tercatat, `incomplete`, `unknown`, dan `unexecuted`. Identitas gabungan `batch_id` dan `environment_ref` membedakan eksekusi dengan label sama. Slot dihubungkan ke dataset melalui `dataset_id`. Pemeriksaan jumlah, urutan, dan referensi menolak proyeksi yang tidak konsisten. Ekspor memuat seluruh batch hingga batas 2.000 slot dan tidak menambah request atau query. Guard admin dan environment, batas detail web, serta Save History nonaktif tetap berlaku. [Cakupan verifikasi](14_TESTING_QA.md#40-ekspor-csv-attempt-formal)

| Kolom dalam urutan file | Isi |
| --- | --- |
| `batch_id`, `environment_ref`, `batch_status` | Label batch, UUID eksekusi, status batch. |
| `dataset_id`, `dataset_role` | ID dan role `pilot` atau `evaluation` dari plan tersimpan. |
| `run_ordinal`, `run_role`, `status`, `reason`, `evidence` | Ordinal slot global dengan satu attempt terencana per slot, role `warm-up` atau `measured`, status, alasan terstruktur, dan tingkat bukti detail. |
| `actual_order_count`, `benchmark_case_id`, `distance_matrix_id`, `input_hash`, `matrix_hash` | Jumlah Order aktual dan identitas input beku. |
| `provider`, `profile`, `matrix_generated_at` | Provider terverifikasi, profil, dan timestamp generasi UTC. |
| `algorithm_version`, `timing_kind` | Versi algoritma dari plan dan sumber timer deklaratif `performance.now` atau `injected` dari artefak yang sama. |
| `baseline_nn_m`, `hybrid_m`, `saved_m`, `improvement_percent`, `elapsed_ms`, `route_valid` | Jarak NN, Hybrid, dan hemat dalam meter, persentase perbaikan, waktu solver dalam milidetik, dan flag validitas rute yang tersedia. |
| `provider_attribution`, `road_data_attribution` | Kredit untuk provider yang tercatat serta OpenStreetMap dan lisensi ODbL. |

File memakai UTF-8 tanpa BOM, pemisah koma, CRLF hingga baris terakhir, dan escaping RFC 4180 melalui kutip ganda serta penggandaan kutip internal. Teks berawalan pemicu formula, termasuk pemicu setelah spasi atau karakter kontrol, diawali apostrof dalam CSV. Penafsiran apostrof bergantung pada aplikasi dan cara impor. Angka bertipe numerik mempertahankan tanda dan representasi desimal bertitik dengan presisi nilai proyeksi. Nol tetap `0`, boolean memakai `true` atau `false` sesuai nilai yang tersedia, dan nilai absen menjadi sel kosong. Baseline NN nol mempertahankan persentase kosong. Impor kolom ID sebagai teks untuk menjaga semua digit BIGINT. Excel dapat mengonversi ID menjadi angka dan kehilangan digit, atau membulatkan metrik saat impor otomatis. Gunakan file CSV mentah untuk pengolahan berpresisi penuh.

Kolom dibatasi pada proyeksi ekspor. Koordinat, rute, JSONL asli, dan metadata mesin privat tetap di luar file. Nama file memakai label batch yang aman dan UUID eksekusi. Kredit tidak menambah baris di luar skema tabel. Ekspor mempertahankan role asli dan evidence artefak. Uji kapasitas penyimpanan dan pilot berada di luar evaluasi akademik utama.

### Results artefak lokal

Admin membuka `/results`, memilih satu file JSONL formal v1 hingga 12 MiB, lalu menekan **Validasi dan analisis**. Parser yang sama dengan preview Experiments memeriksa struktur, urutan, dan referensi internal di browser. Hasil tetap berlabel `preliminary`. Pemilihan file baru atau kegagalan validasi mengosongkan hasil sebelumnya. Isi file diproses di memori browser tanpa unggahan, penyimpanan browser, atau permintaan baru ke server. Formal History Detail dan CSV tetap memakai jalur baca tersimpan yang terpisah. Save History tetap nonaktif, sedangkan perintah publik `import` dan `readback` tetap `ACTIVATION_DISABLED`. [Cakupan pengujian](14_TESTING_QA.md#41-results-artefak-lokal)

Rerata per dataset memakai percobaan terukur yang berhasil dan memiliki nilai terkait. Nilai nol tetap dihitung dan baseline NN nol membuat persentase absen. Persentase perbaikan merupakan rerata persentase berpasangan per percobaan. Warm-up, gagal, terinterupsi, tidak diketahui, dan belum berjalan tetap tercermin dalam coverage. Metrik percobaan gagal tersedia untuk audit. Grafik memakai angka yang sama dengan tabel. Presisi asal meter dan milidetik dipertahankan dan nilainya diformat `id-ID` saat ditampilkan. Timer `performance.now` mengukur pipeline Hybrid dan timer `injected` dilabeli sesuai artefak.

Ringkasan per ukuran menggunakan jumlah Order aktual dan mencakup dataset berperan `evaluation` dari satu artefak. Rerata dataset yang memiliki nilai mendapat bobot sama per metrik. Jumlah dataset dan nilai percobaan yang berkontribusi ditampilkan. Artefak dengan Case, Matrix, atau hash input duplikat ditolak parser. Agregasi diblokir bila dataset evaluasi memiliki hash matriks yang sama atau berbagi ID Order. Depot bersama diperbolehkan. Peran deklaratif dan ID terpisah tidak membuktikan kelayakan akademik atau independensi geografis. Interpretasi tetap deskriptif tanpa klaim waktu pengiriman, optimalitas global, atau signifikansi.

### Pilot JustRouting dan urutan acceptance

Izin provider bertanggal 28 November 2026 mencakup penyimpanan permanen untuk reproducibility akademik nonkomersial serta publikasi hasil turunan dan data matriks terpilih. Atribusi provider tetap dicantumkan pada keluaran akademik yang relevan. Status persetujuan rancangan akademik dan acceptance teknis tetap pending. [Bukti izin dan rencana pilot](34_OSRM_DISTANCE_CONTRACT.md#21-izin-akademik-just-routing-dan-rencana-pilot-11-titik)

Probe kontrak 11 titik pada 29 November 2026 mencapai **ADAPTER PASS** menurut fragmen receipt owner. Hash dan metrik berasal dari matriks nonpersisten. Rancangan akademik, aktivasi Preview, dan pilot tersimpan masih menunggu persetujuan. [Bukti dan gate aktivasi](34_OSRM_DISTANCE_CONTRACT.md#22-bukti-probe-justrouting-dan-aktivasi-testing)

1. Setelah verifikasi gate dan approval aktivasi serta pilot Testing, buat satu matrix jalan **11 × 11** dalam Research Mode terkunci ke Just Routing. Verifikasi snapshot lewat readback berdasarkan Case, UUID, dan hash. Pakai dataset berlabel pilot terpisah dari evaluasi.
2. Dengan approval terpisah, gunakan Case/Matrix genuine pada `/optimization` untuk Operational Live Result Persistence Acceptance. Periksa recovery experiment/attempt, hasil, dan rute yang direkomputasi dari matriks yang sama. Simpan timing dengan label `operational-demo`.
3. Siapkan bundle JSON privat dari detail Benchmark Case dan Distance Matrix tepercaya. Jalankan `run-formal-benchmark.mjs` di Node.js lokal dengan dataset `role: "pilot"` dan repetisi acceptance minimal yang mendapat approval. Usulan satu repetisi, tanpa warm-up, hanya untuk membuktikan alur. Simpan artefak JSONL asli dan jalankan validasi preliminary. Catat lingkungan dan provenance aktual.
4. Acceptance penyimpanan Testing telah mencakup readback independen, byte/digest, replay, dan konflik digest. Setiap pengulangan live memerlukan approval tersendiri. [Bukti acceptance](14_TESTING_QA.md#36-acceptance-penyimpanan-formal-di-testing)
5. Acceptance kapasitas penyimpanan telah mencapai 128 KiB + 1 dan 5 MiB. Kapasitas penyimpanan 12 MiB belum diverifikasi live. Pilot matriks 11 × 11 mencakup satu dataset kecil. Uji teknis 26 × 26 dan 51 × 51 masih memerlukan approval masing-masing sebelum evaluasi akademik.

Simpan timing `operational-demo`, timing acceptance pilot, dan hasil evaluasi sebagai kelompok terpisah. Lingkungan yang dicatat runner adalah metadata observasi. Waktu komputasi evaluasi tetap diukur pada lingkungan terkontrol di luar Vercel.

## 11. Scientific reporting and historical protocol

Klaim empiris mengikuti evidence, seperti perbaikan yang benar-benar diamati pada satu ukuran dataset. Research gap, RQ, jumlah dataset, repetisi, warm-up, dan metode statistik memerlukan validasi akademik sebelum evaluasi formal.

Rancangan 2026-10-02 dengan ACO calibration, seeded runs, serta jadwal comparison dua metode **superseded untuk scope aktif**. Versi tersebut tersimpan sebagai [protokol historis](https://github.com/ArdhanKurniawan/courier-route-planner/blob/c5b8684b57141da0ccf196533e3a4bf25de4c5b8/docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). ACO tercatat sebagai Future Development pada [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).
