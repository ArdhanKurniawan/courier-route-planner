# 08 — DATABASE DESIGN

**Current source status — 2026-11-01:** Source `depots` + `scenarios` sudah merged ke Testing melalui PR #31 pada `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`. Migration `0001_scenarios` Development/Testing beserta schema/FK/index verification telah PASS pada checkpoint sebelumnya; tidak ada apply atau SQL baru pada task dokumentasi ini. Post-merge Quality Gate PASS dan stable Testing Preview READY. Laporan core CRUD owner bersifat OWNER-OBSERVED agregat; detail Browser QA dan batas cleanup ada di [assessment Testing](14_TESTING_QA.md#19-phase-1b-testing-post-merge-closure-assessment-2026-11-01). Physical runtime SQL identity NOT VERIFIED; FK concurrency race belum diuji. Production migration 0001/release masih memerlukan approval terpisah. Gate 1 CLOSED; Gate 2 OPEN. Paragraf foundation di bawah tetap snapshot historis sebelum Scenario.

**Conceptual target design only.** Pengecualian aktual: **depots saja** di `src/db/schema.ts` dan generated migration `drizzle/0000_dear_rictor.sql`, offline independently verified dan sudah diterapkan sekali pada Dev, Testing (approved 0D-3B), serta Production (approved Checkpoint B, 2026-10-11). Dev LIVE/established; Testing LIVE/migrated once/verified; Production LIVE pada independent Starter, migration invocation 1/retry 0/exit 0. Read-only evidence setiap environment memastikan delapan kolom, PK/index dan masing-masing satu ledger entry cocok dengan source/SQL; BOOLEAN direpresentasikan TiDB sebagai `tinyint(1)` default 1. Production memiliki tepat `depots` dan runner ledger `__drizzle_migrations`, depots row count 0. Semua tabel/relasi lain tetap future conceptual target. Sinkronisasi 2026-10-02 menambahkan frozen matrix storage; Editable Scenario → Immutable Benchmark Case tetap dipertahankan. Phase 0C CLOSED/final independent verification PASS; Vercel NOT integrated/Preview preflight NOT READY; main foundation promotion belum dilakukan/main behavior deferred; Phase 0D/Gate 1 OPEN. [Dev evidence](proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md); [Testing evidence](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md); [Production evidence](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Closure hanya memakai evidence tersimpan, tanpa DB connection atau migration baru.

## 1. Design goals

- simple untuk tim S1;
- menjaga history eksperimen;
- editable operational scenario;
- immutable benchmark snapshot;
- reproducible research;
- tidak over-normalized.

## 2. Conceptual ERD

```text
depots
  │
  └──< scenarios
          │
          └──< orders
          │
          └──< benchmark_cases
                  │
                  └──< benchmark_case_points
                  │
                  └──< distance_matrices (immutable; referenced by experiments)
                  │
                  └──< experiments
                          │
                          └──< experiment_runs
                                  │
                                  └──< experiment_route_points
```

## 3. `depots`

```text
id BIGINT AUTO_INCREMENT PK NOT NULL
name VARCHAR(255) NOT NULL
address TEXT NULL
latitude DOUBLE NOT NULL
longitude DOUBLE NOT NULL
is_active BOOLEAN NOT NULL DEFAULT true
created_at DATETIME(3) NOT NULL
updated_at DATETIME(3) NOT NULL
```

Stage 1 actual contract:

- ID server-side bigint; future client/API serializes decimal string, tanpa arbitrary Number conversion.
- Timestamp UTC-by-convention, explicit future application values, tanpa DB timestamp default/on-update.
- Hanya PK; tanpa seed, FK, extra index, unique/global active-depot constraint atau coordinate CHECK.
- Coordinate range dan non-empty name adalah future mutation/Zod concern; belum ada CRUD.

## 4. `scenarios`

Editable working dataset. Source Phase 1B memakai sebelas kolom di bawah; tabel selain `depots`/`scenarios` pada dokumen ini tetap conceptual target.

```text
id BIGINT AUTO_INCREMENT PK NOT NULL
depot_id BIGINT NOT NULL FK depots.id ON DELETE RESTRICT ON UPDATE RESTRICT
name VARCHAR(255) NOT NULL
distribution_pattern VARCHAR(32) NOT NULL
customer_count INT NOT NULL
radius_min_m INT NULL
radius_max_m INT NULL
generation_seed BIGINT NULL
status VARCHAR(32) NOT NULL DEFAULT 'draft'
created_at DATETIME(3) NOT NULL
updated_at DATETIME(3) NOT NULL
```

`customer_count` adalah configured count, bukan actual Order count; Phase 1B belum membuat Orders. Count/radius integer 0–2147483647 (batas storage, bukan pembatasan desain eksperimen); kedua radius non-null wajib min ≤ max, null berarti unspecified. Pattern: random/clustered/circular/directional; seed nullable signed BIGINT, id/seed memakai decimal string pada API tanpa Number conversion. Status hanya `draft`, diset server dan tidak dapat diubah klien; freeze/transisi ditunda.

Index `scenarios_depot_id_idx` mendukung FK. Create/pergantian depot memerlukan depot aktif melalui conditional insert/update atomik; depot lama yang kemudian nonaktif boleh dipertahankan saat edit. FK mencegah penghapusan depot yang direferensikan. Scenario tanpa child boleh dihapus secara fisik; future Order/benchmark migrations wajib memakai relasi RESTRICT nyata dan proof tersendiri, tanpa cascade atau fabricated history precheck.

Migration `drizzle/0001_scenarios.sql`, snapshot baru dan journal append disiapkan offline, tidak mengubah migration 0000 atau tabel depots. Sebelum live apply: owner mereview target/history, grants migrator, urutan CREATE → FK → index dan approval per environment. DDL dapat berhasil parsial; bila gagal/ambigu STOP, inspeksi state dengan approval baru, tanpa retry otomatis atau drop data. Mitigasi setelah apply adalah rollback release aplikasi yang belum memakai Scenario; jangan drop tabel berisi data sebagai rollback otomatis. Application credential tetap scoped CRUD; tidak digunakan untuk DDL.

## 5. `orders`

Phase 1C implements Order CRUD. Migration `0002_orders` passed in Development and Testing, with Testing ledger/schema verified after apply. Production apply requires separate approval. [Phase 1C evidence](14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

```text
id BIGINT AUTO_INCREMENT PK NOT NULL
scenario_id BIGINT NOT NULL FK scenarios.id ON DELETE RESTRICT ON UPDATE RESTRICT
order_code VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL
customer_name VARCHAR(255) NOT NULL
address TEXT NULL
latitude DOUBLE NOT NULL
longitude DOUBLE NOT NULL
source VARCHAR(16) NOT NULL -- manual/dummy
created_at DATETIME(3) NOT NULL
updated_at DATETIME(3) NOT NULL
UNIQUE(scenario_id, order_code)
INDEX(scenario_id, id)
```

IDs remain signed BIGINT internally and decimal strings in JSON. Coordinates are finite and range-validated server-side; address is nullable, with the established 2000-character application limit. Timestamps are supplied by the service, UTC by convention.

Order codes are trimmed and converted with locale-independent uppercase before the 64-Unicode-character limit is checked, including uppercase expansions. The explicit column collation enforces scoped case/accent-insensitive uniqueness; the owner explicitly accepted accent-insensitivity. Duplicate prechecks compare with the database column, not a JavaScript approximation of Unicode collation. No default database collation is assumed. Native collation behavior/framework and target compatibility must be verified in a separately authorized migration preflight; offline schema tests do not prove live behavior. See [TiDB collation contract](https://docs.pingcap.com/tidb/stable/character-set-and-collation/).

Manual HTTP creation owns source=manual. Input rejects source/scenarioId/id/timestamps. Update SQL changes neither source nor scenario_id, so a future trusted source=dummy record stays dummy. No generator is implemented. Actual count is a scoped COUNT(*) returned as a decimal string; Scenario configured customer_count is not changed, enforced as quota, or substituted by page length.

The unique index protects concurrent duplicate writes; the second composite index supports Scenario-scoped cursor pagination without a redundant standalone scenario_id index. Scenario deletion uses an indexed, strictly validated EXISTS precheck and returns SCENARIO_IN_USE/409 when referenced. RESTRICT remains the final race guard. Definitive provider conflict codes may map to 409; generic provider errors/timeouts remain MUTATION_OUTCOME_UNKNOWN without retry. This does not claim live concurrency testing.

Apply 0002 separately to Development and Testing only after target/history/TLS/grants/collation review and explicit approval; the new Scenario-delete precheck expects the Orders table to exist. DDL autocommit/partial failure means STOP without automatic retry/drop/ledger repair. Mitigation is reverting the application release while retaining the table/data, never destructive automatic rollback. Migration 0000/0001 remain byte-identical. No Production apply is authorized.

## 6. `benchmark_cases`

Immutable snapshot metadata.

```text
id BIGINT PK
scenario_id BIGINT FK
name VARCHAR
input_hash CHAR(64)
distance_metric VARCHAR
distance_metric_version VARCHAR
coordinate_method VARCHAR
point_count INT
created_by BIGINT NULL
frozen_at DATETIME
git_commit_sha VARCHAR NULL
notes TEXT NULL
```

`input_hash` dibuat dari canonical serialized ordered depot+customer snapshots + relevant input configuration sesuai [docs/34](34_OSRM_DISTANCE_CONTRACT.md). Formal distance_metric adalah OSRM road-network distance, canonical meter; coordinate_method mencatat input geographic coordinates dan routability procedure, bukan raw-degree Cartesian distance.

## 7. `benchmark_case_points`

Snapshot input, tidak berubah walau order diedit.

```text
id BIGINT PK
benchmark_case_id BIGINT FK
source_order_id BIGINT NULL
point_role VARCHAR  -- depot/customer
point_key VARCHAR
customer_name_snapshot VARCHAR NULL
address_snapshot TEXT NULL
latitude_snapshot DECIMAL/DOUBLE
longitude_snapshot DECIMAL/DOUBLE
sort_key INT
```

Rules:

- tepat satu depot snapshot;
- customer snapshot unik berdasarkan point key;
- row tidak diedit setelah freeze.
- sort_key/node order menetapkan depot index 0 dan customer indices 1..n secara stabil.

## 7A. `distance_matrices`

Frozen road-network matrix milik satu benchmark case:

```text
id BIGINT PK
benchmark_case_id BIGINT FK
provider VARCHAR
profile VARCHAR
node_order_json JSON
distance_matrix_json JSON
input_hash CHAR(64)  -- coordinate/input hash, sama dengan benchmark case
matrix_hash CHAR(64)
generated_at DATETIME
```

Metadata pendamping perlu merekam unit=meter, directed semantics, serialization/contract version, provider request options, original/snapped-coordinate evidence, serta OSRM/network version/extract provenance bila tersedia. Detail penyimpanan metadata ditetapkan saat task schema; jangan menganggap informasi unavailable sebagai known.

Rules: NxN termasuk depot, diagonal zero, finite nonnegative values, no null/unreachable; no symmetry requirement. Zero off-diagonal dilaporkan untuk review kualitas data sesuai docs/34. Snapshot/hash bersifat immutable. Matrix regeneration menciptakan row/snapshot baru, tidak mengubah history. Jangan menghitung ulang matrix lama lewat OSRM pada saat replay benchmark.

Migrasi `0005_distance_matrices` menambahkan penyimpanan append-only dengan FK `RESTRICT` ke Benchmark Case. UUID request unik per case mencegah dua snapshot pada replay request yang sama. Generasi ulang dengan UUID baru membuat row baru, meski hash kontennya identik. Indeks case dan ID mendukung paginasi riwayat. Pemeriksaan detail dan recovery menghitung ulang hash serta memeriksa node terhadap Benchmark Case tersimpan. Penerapan migrasi ini telah diverifikasi di Testing. [Kontrak dan aktivasi provider](34_OSRM_DISTANCE_CONTRACT.md)

## 8. `experiments`

Kandidat migrasi additive `0006_optimization_results` menambahkan tiga tabel di bagian 8–10. Status Phase 6B adalah implementasi offline. Penerapan migrasi dan acceptance TiDB Testing memerlukan persetujuan terpisah.

Satu eksperimen menyimpan identitas konfigurasi dan frozen input.

```text
id BIGINT PK
request_id VARCHAR(36) UNIQUE
benchmark_case_id BIGINT FK RESTRICT
distance_matrix_id BIGINT FK RESTRICT
input_hash VARCHAR(64)
matrix_hash VARCHAR(64)
algorithm VARCHAR(16) -- NN_2OPT
algorithm_version VARCHAR(64) -- nn-two-opt/v1
created_at DATETIME(3) -- UTC
```

Repo memeriksa pemilik matrix dan hash referensi dalam transaksi. Service memvalidasi ulang canonical input dari Benchmark Case, matrix hash, dan frozen node order sebelum memanggil solver. Actual provider, profile, opsi, snapping, serta provenance tersedia dari snapshot immutable yang direferensikan. Tidak ada salinan matrix atau konfigurasi provider pada eksperimen. Indeks mendukung kedua FK. Unique `(id, benchmark_case_id)` menjadi target FK gabungan dari run.

Replay UUID eksperimen dengan identitas yang sama mengembalikan record yang sudah committed. UUID yang sama dengan identitas berbeda menghasilkan `REQUEST_CONFLICT`. Jumlah run, warm-up, dan metode statistik menunggu validasi akademik. Phase 6B menyimpan hasil mentah tanpa aggregate otomatis.

## 9. `experiment_runs`

```text
id BIGINT PK
experiment_id BIGINT
benchmark_case_id BIGINT
request_id VARCHAR(36)
run_number INT
attempt_number INT
status VARCHAR(16) -- succeeded/failed
timing_kind VARCHAR(32) -- operational-demo
baseline_distance_m DOUBLE NULL
hybrid_distance_m DOUBLE NULL
distance_saved_m DOUBLE NULL
improvement_percentage DOUBLE NULL
execution_time_ms DOUBLE NULL
customer_count INT NULL
visited_customer_count INT NULL
route_valid BOOLEAN NULL
two_opt_passes INT NULL
accepted_improvements INT NULL
failure_code VARCHAR(64) NULL
started_at DATETIME(3)
completed_at DATETIME(3)
```

FK `(experiment_id, benchmark_case_id)` mengikat run pada Benchmark Case milik eksperimen. Unique `(experiment_id, request_id)` menjamin satu record per UUID pada eksperimen. Unique `(experiment_id, run_number, attempt_number)` melindungi slot attempt. Unique `(id, benchmark_case_id)` menjadi target FK route point.

Run baru memakai nomor run baru dan attempt 1. Retry eksplisit memakai UUID baru dan attempt berikutnya setelah attempt gagal yang sudah committed. Percobaan lama dipertahankan. Replay UUID dan slot yang sama mengembalikan record yang sudah tersimpan. Pergantian slot pada UUID yang sama menghasilkan `REQUEST_CONFLICT`. Slot yang dipakai UUID lain atau retry tanpa pendahulu gagal menghasilkan `ATTEMPT_CONFLICT`. Request serentak dapat menjalankan solver sebelum salah satunya selesai commit. Constraint memastikan satu record per UUID dan slot.

Service hanya menyimpan kode kegagalan solver yang diizinkan dengan identitas input terverifikasi. Metrik dan route points kosong pada failure. Persentase berstatus `NULL` pada sukses dengan baseline nol. Timestamp UTC mencatat awal pemanggilan service optimasi dan penyelesaian outcome sebelum penyimpanan. `execution_time_ms` hanya waktu Hybrid dari Phase 6A dan diberi label `operational-demo`. Warm-up, measured roles, dan formal benchmark runner berada di tahap berikutnya. [Kontrak solver](33_ALGORITHM_SPECIFICATION.md#6-output-and-routevalidator)

## 10. `experiment_route_points`

```text
experiment_run_id BIGINT
benchmark_case_id BIGINT
route_kind VARCHAR(16) -- baseline/hybrid
sequence_number INT
node_index INT
distance_from_previous_m DOUBLE NULL
PRIMARY KEY (experiment_run_id, route_kind, sequence_number)
```

FK gabungan `(experiment_run_id, benchmark_case_id)` mengacu ke run dan `(benchmark_case_id, node_index)` mengacu ke unique key `benchmark_case_points(case_id, node_index)`. Keduanya `RESTRICT` untuk update dan delete. Dua indeks child mendukung FK tersebut. Ini mengikat titik rute ke case yang sama melalui schema, termasuk saat source IDs pada tabel operasional bertumpang tindih.

Setiap sequence terindeks dari nol, memuat depot pada awal dan akhir, dan mencatat biaya berarah setiap leg termasuk edge terakhir. Leg pertama berstatus `NULL`. Service memeriksa kedua closed tour, menghitung biaya dari frozen matrix, dan memvalidasi metrik hasil. Run sukses dan kedua sequence diinsert serta dibaca balik dalam satu transaksi. Error sebelum commit memicu rollback. `COMMIT_UNKNOWN` atau `ROLLBACK_UNKNOWN` membawa UUID untuk recovery read-only. Hasil recovery kosong belum membuktikan outcome definitif, sehingga aplikasi tidak boleh melakukan retry otomatis. TiDB DDL dapat berlaku per statement. Jika aplikasi migrasi terhenti sebagian, periksa ledger dan metadata schema sebelum menentukan pemulihan.

## 11. Optional `users`

Tambahkan saat auth diaktifkan.

Jangan implement custom password auth asal-asalan hanya untuk mengejar fitur.

## 12. Immutable research rule

Dilarang:

```text
update benchmark_case_points set latitude = ...
```

Jika input berubah, buat **benchmark case baru**.

Frozen distance_matrices juga tidak boleh di-update atau cascade-delete bersama editable orders. Experiment harus tetap dapat merekonstruksi route + exact directed matrix, termasuk return edge.

## 13. Cascade behavior

Jangan asal `ON DELETE CASCADE` pada history eksperimen.

Rekomendasi:

- deleting scenario yang sudah memiliki benchmark history → soft delete/archive atau block;
- benchmark cases → preserve;
- experiment results → preserve.

## 14. Data retention

Dev/testing boleh reset. Production research history jangan dihapus tanpa backup/export dan approval.

## 15. Optional future consideration

`benchmark_batches` boleh dievaluasi nanti untuk pengelompokan eksperimen. Bukan schema wajib yang telah disetujui dan tidak menggantikan scenario/case/matrix/experiment boundaries. Tidak ada actual migration pada task documentation sync.

## 16. Proposal persistence eksperimen formal Phase 6E.2

Phase 6E.3B menyiapkan migration `0007` dan memverifikasi kontrak `formal-benchmark-record/v1`, codec byte, serta [repository fisik](../src/db/repositories/formal-experiment-repository.ts) secara offline. Migration `0006` tetap menyimpan eksperimen `operational-demo`.

**Status Testing 29 November 2026: migration `0007` SUCCESS + VERIFIED.** Ketiga tabel diverifikasi kosong. TiDB juga membuat indeks pendukung implisit `formal_datasets_case_fk` dan `formal_datasets_matrix_fk`. Pertahankan keduanya dan sertakan dalam evaluasi storage/RU. Acceptance penyimpanan fisik tetap **NOT VERIFIED**. [Bukti apply dan readback](14_TESTING_QA.md#33-phase-6e3c-migration-0007-testing)

| Tabel dalam migration 0007 | Kolom, key, dan kebutuhan baca |
|---|---|
| `formal_experiment_batches` | `id BIGINT` signed auto-increment PK. `batch_id VARCHAR(64)`, `environment_ref CHAR(36)` UUID kanonis, `artifact_sha256 CHAR(64)`, `record_version VARCHAR(64)`, `status VARCHAR(16)`, `artifact_byte_count INT UNSIGNED`, `chunk_count SMALLINT UNSIGNED`, `observed_record_count SMALLINT UNSIGNED`, `tail_byte_count INT UNSIGNED`, `started_at DATETIME(3)`, `completed_at DATETIME(3) NULL`, `imported_at DATETIME(3)`, serta `summary_json JSON` berisi counter turunan. `UNIQUE(batch_id, environment_ref)`. Semua kolom lain `NOT NULL`. |
| `formal_experiment_batch_datasets` | `batch_pk BIGINT`, `dataset_ordinal SMALLINT UNSIGNED`, `dataset_id VARCHAR(64)`, `role VARCHAR(16)`, `benchmark_case_id BIGINT`, `distance_matrix_id BIGINT`, `input_hash CHAR(64)`, `matrix_hash CHAR(64)`, seluruhnya `NOT NULL`. PK `(batch_pk, dataset_ordinal)`, `UNIQUE(batch_pk, dataset_id)`. FK update/delete `RESTRICT` ke batch, Case, dan Matrix. Indeks child pada `benchmark_case_id` dan `distance_matrix_id`. |
| `formal_experiment_artifact_chunks` | `batch_pk BIGINT`, `chunk_ordinal SMALLINT UNSIGNED`, `payload MEDIUMBLOB`, seluruhnya `NOT NULL`. PK `(batch_pk, chunk_ordinal)`. FK update/delete `RESTRICT` ke batch. |

Gunakan `CHARACTER SET ascii COLLATE ascii_bin` secara eksplisit untuk label batch/dataset, UUID dan digest. Unique execution key memuat maksimum 100 byte nilai ASCII sebelum overhead indeks. Validator membatasi label ke karakter ASCII tanpa spasi dan menormalisasi identitas UUID lewat kontrak kanonis yang hanya menerima lowercase. BIGINT FK memakai signed agar sama dengan PK Case/Matrix. Nilai keluar sebagai string desimal dan tidak melewati `number`. `DATETIME(3)` menyimpan UTC yang dikonversi secara eksplisit dari ISO runner, dengan `completed_at = NULL` jika summary absen. Drizzle memakai `bigint` mode `bigint`, `datetime` mode `string`, dan `customType` untuk tipe kolom dengan collation eksplisit atau `MEDIUMBLOB`. FK Case dan Matrix berdiri sendiri. Saat append dan readback, verifikasi Matrix berasal dari Case yang sama serta hash keduanya cocok. [Collation TiDB](https://docs.pingcap.com/tidbcloud/character-set-and-collation/) · [Tipe string/biner](https://docs.pingcap.com/tidbcloud/data-type-string/) · [Foreign key](https://docs.pingcap.com/tidbcloud/foreign-key/)

Dataset memakai ordinal `0..n−1` sesuai urutan `plan.datasets`. Chunk memakai `0..chunk_count−1` sesuai offset byte. Ukuran artefak `1..12.582.912` byte dan `chunk_count = ceil(artifact_byte_count / 131.072)` dengan maksimum 96. Chunk nonakhir tepat 131.072 byte. Chunk terakhir memuat sisa `1..131.072` byte. Hash, panjang total, ordinal dan hex divalidasi tanpa menyortir atau memperbaiki baris dari driver. Codec menyalin slice byte sebelum menyimpan dan tidak mendecode UTF-8 di batas chunk. Importer tetap menentukan validitas UTF-8, BOM, dan tail. Payload menyimpan byte asli, termasuk LF/CRLF, whitespace, dan tail sah. Record detail, provenance, plan, metadata mesin, dan outcome berasal dari byte itu. [Codec offline](../src/application/optimization/formal-artifact-storage.ts)

Histori memakai proyeksi header kecil dengan keyset `id DESC` dan `LIMIT 25`. Detail mencari satu execution key, membaca dataset terbatas, lalu membaca chunk dengan `ORDER BY chunk_ordinal` dan keyset. Baca empat chunk per halaman serta satu baris sentinel tambahan pada halaman terakhir untuk mendeteksi kelebihan. Batasi `OCTET_LENGTH(payload)` di proyeksi SQL sebelum `CAST(HEX(payload) AS CHAR)` agar baris rusak tidak memperbesar hasil transfer. Proyeksikan ordinal dan counter SQL sebagai `CHAR`, lalu validasi desimal kanonis dan batasnya sebelum konversi. Detail memeriksa byte, digest, jumlah record/tail, status, ringkasan, dan referensi sebelum membangun read model. Skema ini menyimpan attempt di artefak tanpa materialisasi baris per attempt atau per node.

Publikasikan header, dataset references dan chunk pada satu sesi `REPEATABLE READ`. Validasi ACK insert, lalu readback header, referensi dan digest artefak di sesi yang sama sebelum `COMMIT`. Unique execution key menentukan pemenang impor paralel. Setelah rollback terkonfirmasi untuk konflik insert, gunakan sesi baca independen. Replay byte identik mengembalikan histori yang lolos verifikasi. Digest berbeda untuk eksekusi sama menghasilkan konflik, termasuk saat artefak lengkap menyusul prefix tersimpan. Label batch boleh dipakai ulang dengan `environment_ref` baru. Jika token sesi hilang, ACK tidak valid, atau commit/rollback tidak terkonfirmasi, gunakan readback independen dengan execution key, metadata dan digest sebelum mengembalikan hasil tersimpan. Readback kosong mempertahankan status ambigu. ACK kosong dengan token saja juga memerlukan konfirmasi readback. Larang append ulang secara otomatis. [Bukti driver dan estimasi transaksi](07_TIDB_GUIDE.md#11-formal-experiment-storage--phase-6e3a)

Migration additive [`0007_formal_experiment_storage.sql`](../drizzle/0007_formal_experiment_storage.sql) memiliki SHA-256 `7641fe438e409f061743bd31053418340506b742bdf5d53ce3f439737b587318`. Drizzle menghasilkan tiga `CREATE TABLE`, empat FK `RESTRICT` dan dua indeks child terpisah. Snapshot `0007` melanjutkan `0006` dan journal menambah entry `idx=7` pada timestamp `1795932102794`. SQL serta snapshot `0000`–`0006` identik dengan baseline.

`list` mengembalikan hingga 25 proyeksi header dalam urutan ID menurun dengan evidence `preliminary`. Detail dan recovery menyusun ulang byte, memvalidasi artefak dan menghitung ulang proyeksi sebelum mengembalikan detail tersimpan. Pada impor baru service memeriksa snapshot lengkap dan rute berarah. Verifikasi penyimpanan kemudian mengikat byte, metadata, kepemilikan Matrix dan hash ke snapshot itu. Verifikasi ini tidak mengukur ulang timing atau membuktikan bahwa solver benar-benar dijalankan pada mesin yang dilaporkan. Save History, histori web tersimpan, dan upload tetap menunggu acceptance serta persetujuan terpisah. [Kontrak import dan batas preview](15_RESEARCH_BENCHMARK_PROTOCOL.md#impor-eksperimen-formal-phase-6e2)
