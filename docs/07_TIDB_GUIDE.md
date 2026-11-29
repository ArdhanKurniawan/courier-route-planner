# 07 — TiDB GUIDE FOR A MYSQL-FAMILIAR TEAM

**Promotion evidence 2026-10-11:** [PR #20 closure](proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## 1. Cara berpikir

TiDB adalah relational distributed SQL database yang kompatibel dengan banyak pola/protokol MySQL, tetapi **bukan MySQL 100% identik**.

Gunakan pengetahuan MySQL kalian untuk:

- schema relational;
- PK/FK concept;
- indexes;
- SELECT/INSERT/UPDATE/DELETE;
- JOIN;
- transactions.

Jangan berasumsi semua MySQL-specific feature tersedia.

## 2. Connection

Untuk app, baseline memakai:

```text
Next.js server
→ Drizzle ORM
→ @tidbcloud/serverless (HTTP)
→ TiDB Cloud Starter
```

Credential disimpan pada `DATABASE_URL` server-side.

Stage 1 lokal menyediakan pure Zod parser, lazy `src/db/client.ts` dengan `server-only`, schema `depots`, dan readiness. Import/typegen/build tidak membaca URL atau menjalankan query. Setiap HTTP operation mendapat fresh abort signal 5000 ms, termasuk pembacaan body; no retry, logger/debug nonaktif.

Stable Drizzle Kit CLI memakai `mysql2` sesuai [ADR-013](04_TECH_STACK_ADRS.md#adr-013--mysql2-as-drizzle-kit-migration-cli-dev-only-adapter). Pembacaan CRUD memakai adapter HTTP. [Addendum Phase 2B Part C](04_TECH_STACK_ADRS.md#addendum-phase-2b-part-c--koneksi-transaksi-khusus-dummy-generator) mendokumentasikan pengecualian untuk writer batch Dummy Generator dan jalur status operasinya.

### Preflight TCP pada Testing Preview Phase 2B Part C

Owner memverifikasi koneksi pada baseline Testing `287ec06` setelah migrasi 0003. GET status operasi dummy yang terautentikasi mengembalikan HTTP 200 dengan `data: null` untuk ID Scenario probe. Jalur ini membaca ledger melalui koneksi mysql2 dengan verifikasi TLS. Part D menghapus endpoint diagnostik sementara, modulnya, dan tes khususnya. Writer batch dan jalur status operasi tetap memakai mysql2 sebagai dependency runtime. [Bukti Live Acceptance](14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

## 3. Environment design

Target tiga instance:

```text
route-planner-dev
route-planner-testing
route-planner-production
```

**Dev-first:** offline foundation dan independent offline verification PASS. Manusia telah membuat Dev dan menerapkan initial migration sekali. Verifikasi read-only 2026-10-04: application HTTP read/readiness, migrator TCP/TLS SELECT 1, ledger 1 entry dan live depots schema PASS. [Dev live report](proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Phase 0C CLOSED/PR #9, final independent verification PASS. Pada 0D-3B (2026-10-10), independent Testing Starter `route-planner-testing` di AWS Tokyo diprovision dengan spending limit 0; migration APPLIED ONCE dan live verification PASS. [Testing live report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Target akhir tiga independent Starter resources tetap ADR-008, tanpa shared-instance fallback.

Alasan pemisahan:

- migration dev tidak merusak testing;
- testing tidak merusak production;
- preview tidak membaca data production;
- reset data dev/testing aman.

Current TiDB Starter free quota saat baseline dibuat mendukung hingga lima free instances per organization; **cek ulang sebelum provisioning**.

## 4. SQL design rule

Pilih portable MySQL-like subset.

Hindari dependency pada feature vendor-specific tanpa ADR.

## 5. ID strategy

Depot Stage 1 memakai BIGINT AUTO_INCREMENT primary key dan Drizzle `mode: bigint`. Future API/client boundary wajib decimal string, bukan arbitrary JS number conversion.

Untuk public IDs, jangan expose assumption bahwa sequential ID = authorization. Authorization tetap server-side.

## 6. Money/time/coordinate types

- koordinat depot: required DOUBLE latitude/longitude, tanpa arbitrary rounding; future mutation Zod validation memeriksa range;
- execution time: integer micro/nanosecond representation atau double ms dengan definisi konsisten;
- distance: simpan unit eksplisit (mis. meter) untuk menghindari ambiguity;
- timestamp depot: DATETIME(3), UTC-by-convention, supplied explicitly oleh future aplikasi; tanpa CURRENT_TIMESTAMP/default/on-update. Format display lokal di UI.

## 7. Migration policy

Tidak boleh edit schema production manual lewat console tanpa migration record kecuali emergency documented.

Flow:

```text
schema.ts change
→ offline migration generate/check + SQL review
→ explicit human approval
→ apply Dev
→ tests
→ apply testing
→ QA
→ production window
```

Scripts tersedia: `npm run db:generate`, `npm run db:check`, serta guarded `db:migrate` untuk apply yang diotorisasi terpisah. Config offline `drizzle.config.ts` tidak memuat env/credential. Sejak koreksi lokal TLS 2026-11-03, Development apply memakai `scripts/migrate-development.mjs`: pure helper tetap membutuhkan APP_ENV=development dan DB `courier_route_planner_dev`, lalu credentials diteruskan langsung ke existing mysql2 dengan TLS `rejectUnauthorized: true` dan `verifyIdentity: true`. Runner juga memeriksa TLS socket/certificate hostname sebelum memanggil migrator resmi Drizzle ORM. `drizzle.dev.config.ts` dipertahankan sebagai legacy Kit config; bukan jalur apply Development aktif karena validator Kit terpasang membuang opsi `verifyIdentity`. Tooling Testing/Production tidak diubah oleh koreksi ini.

Future apply memakai `npm run db:migrate`, Node 24 `--env-file=.env.migrations.local` dan runner Development tersebut; inherited shell variables mengalahkan file. Operator harus mulai dari clean/verified shell tanpa mencetak secret. Historical Stage 1 offline tidak menjalankan apply/provisioning. Sesudah independent offline PASS, manusia menerapkan SQL `drizzle/0000_dear_rictor.sql` pada Dev; read-only verification menemukan tepat satu ledger entry dengan hash SQL dan timestamp journal yang cocok. Task live verification tidak mengulang migration, menulis data atau mengubah credential/grants. `db:check` tetap hanya offline history check; live schema/ledger evidence diperiksa terpisah.

Runner tidak mengimplementasikan migration engine: installed Drizzle ORM tetap membaca folder `drizzle`, journal, SHA-256 dari teks SQL tanpa normalisasi line ending, breakpoint, urutan timestamp, serta ledger default `__drizzle_migrations`. Drizzle memilih pending migration dari `created_at` terakhir; runner tidak menggantikan preflight hash seluruh ledger, target/resource/principal, least privilege, dan absence/partial-schema checks. Import runner tidak membuka koneksi; hanya explicit manual command setelah approval yang boleh menerapkan migration. Task koreksi TLS sendiri LOCAL/OFFLINE ONLY, tanpa SQL atau apply.

Satu invocation membuat satu koneksi tanpa retry. Kegagalan TLS terjadi sebelum query migrasi; driver/Drizzle errors tidak dicetak karena dapat mengandung credential/SQL. Error atau gagal mengamati graceful socket close menghasilkan exit nonzero dengan pesan tetap; outcome apply bisa ambigu dan harus direkonsiliasi sebelum invocation lain. Migrator resmi Drizzle memakai BEGIN/COMMIT/ROLLBACK, tetapi TiDB DDL autocommit tetap dapat meninggalkan partial schema: tidak ada janji atomic rollback, custom repair, atau automatic re-apply.

`drizzle-kit push` dilarang. Migration tidak berjalan pada install/ci/build/start/dev/routes/CI/Vercel. TiDB DDL dapat autocommit; sebelum future apply, siapkan mitigation untuk partial failure, periksa history/schema aktual, dan jangan menganggap rollback transaksi atau rerun otomatis aman.

### Testing migration tooling — Phase 0D-3A

**Current Phase 1C path:** `npm run db:migrate:testing` memakai `scripts/migrate-testing.mjs` dan runner mysql2/Drizzle bersama. Runner memverifikasi chain dan hostname TLS sebelum query migrasi. `drizzle.testing.config.ts` kini khusus tooling offline. Migration `0002` dan post-apply verification Testing telah PASS. [Evidence dan status integrasi](14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

**Snapshot historis Phase 0D-3A/3B:**

Testing migration tooling prepared locally. `drizzle.testing.config.ts` reuse offline config dan pure `getTestingMigrationCredentials`; exact APP_ENV=testing, parsed DB `courier_route_planner_testing`, TLS `rejectUnauthorized: true`. Parser hardened yang sama menolak invalid authority/path/encoding/query/fragment; error generic tanpa credential. Tidak ada trim/default/fallback. Dev helper/config/script tetap Dev-only.

Manual command `npm run db:migrate:testing` memakai Node 24 `--env-file=.env.migrations.testing.local`; application credential terpisah pada `.env.testing.local`. Kedua file sudah disimpan manusia secara privat pada 0D-3B dan tetap ignored. Inherited shell variables mengalahkan env-file; hapus inherited APP_ENV/DATABASE_URL pada child environment sebelum memuat satu file yang dituju. DB name sendiri tidak membuktikan resource identity.

0D-3A tooling sudah merged melalui PR #14. Pada 0D-3B, provider identity + authenticated role fingerprints membuktikan Testing berbeda dari Dev dan kedua roles menunjuk Testing yang sama. App mendapat SELECT/INSERT/UPDATE/DELETE; migrator CREATE/SELECT/INSERT, hanya pada exact Testing DB (underscore pada grant pattern di-escape), tanpa elevated global privileges atau GRANT OPTION. Human approvals **YES PROVISION TESTING RESOURCE** dan **YES APPLY TESTING MIGRATION** tercatat; database kosong diverifikasi sebelum satu kali apply. Ledger berisi satu raw SQL hash/timestamp journal; sole application table `depots` sesuai source/SQL/snapshot, read aplikasi dan health/readiness PASS. [Testing live report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Jangan menjalankan migration ulang untuk idempotence test. Saat error pada apply berikutnya, inspect ledger/information_schema/partial DDL dan tentukan remediation dengan approval terpisah. [Tooling evidence](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md).

### Production migration tooling — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). [Tooling history](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md) dan [preflight](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_PREFLIGHT_REPORT.md) tetap dated evidence.

Manual `npm run db:migrate:production` memakai Node 24, `.env.migrations.production.local`, installed Kit bin dan `drizzle.production.config.ts`. Pure `getProductionMigrationCredentials` hanya menerima exact `APP_ENV=production` dan parsed DB `courier_route_planner_production`, TLS `rejectUnauthorized: true`. Shared hardened parser/error generic, Dev/Testing guards dan offline config dipertahankan.

Checkpoint A: **YES PROVISION PRODUCTION RESOURCE** → independent `route-planner-production` Starter AWS Tokyo / ap-northeast-1, submitted spending limit 0 → logical DB → dedicated application/migrator → private human credential handoff. Ignored `.env.production.local` dan `.env.migrations.production.local` sudah disimpan manusia; usernames/passwords berbeda, admin tidak dipakai untuk app/migrator.

Read-only provider mapping dan authenticated sessions membuktikan tiga resource berbeda, kedua Production roles satu target, exact DATABASE(), TLS dan effective grants PASS. Application SELECT/INSERT/UPDATE/DELETE; migrator CREATE/SELECT/INSERT, hanya exact Production DB dengan escaped underscores pada grant pattern, tanpa operational global privilege, GRANT OPTION atau inherited role. Bare USAGE marker memberi no operational access; DB-wide app CRUD mencakup ledger DML, sehingga ledger immutability tidak diklaim.

Checkpoint B terpisah: **YES APPLY PRODUCTION MIGRATION**, setelah empty schema/ledger dan exact byte review PASS. Exact command dijalankan **1 kali**, retry **0**, exit **0**, tanpa appended arguments. Ledger tepat **1** row: raw SQL SHA-256 `64a93fe15a0962c33009f345f59610ecd9ce1d9cd34f9b22f8d99dd21b967577`, journal timestamp `1791072707266`. Tepat dua tabel `depots` / `__drizzle_migrations`; delapan kolom depots/PK id sesuai source/SQL, row count 0, source ORM read PASS.

Local unchanged `/api/health` dan `/api/ready` handlers dipanggil sukses memakai Production application credential, 200/status ok/no-store. Health app-only; readiness SELECT 1. Public deployed HTTP belum diverifikasi. Closure tidak membuka koneksi atau menjalankan SQL baru.

Jangan mengulang initial migration untuk verification/idempotence. Future migration membutuhkan task/review/approval baru. Exact argv/config, trusted runtime dan clean child environment wajib: inherited APP_ENV/DATABASE_URL mengalahkan env-file, preload/TLS overrides ditolak; script name saja tidak membuktikan physical target dan duplicate config argument dapat override.

Jika future apply gagal/ambigu, STOP tanpa automatic retry; inspect read-only ledger/information_schema/partial DDL dan minta separate remediation. TiDB DDL dapat autocommit; jangan mengasumsikan transaction rollback. Migration tetap dilarang pada install/build/dev/start/test/CI/Vercel. Recommendation closure **READY FOR FRESH VERCEL BOOTSTRAP PREFLIGHT**; tidak mengotorisasi promosi atau deployment.

## 8. Destructive changes

Contoh berisiko:

- DROP COLUMN;
- change type yang narrowing;
- rename column tanpa compatibility layer;
- mass UPDATE;
- DELETE tanpa filter.

Wajib approval manusia + backup/export/rollback plan.

## 9. Query performance

Untuk <=100 customer, algorithm data volume kecil. Jangan premature optimization.

Index minimal berdasarkan query nyata:

- foreign key lookup;
- scenario_id;
- benchmark_case_id;
- experiment_id;
- created_at bila list sort/filter.

Gunakan explain hanya saat ada evidence query lambat.

## 10. Free-tier guardrail

- no background polling agresif;
- no unnecessary analytics query tiap render;
- pagination result history;
- simpan frozen OSRM distance matrix sekali sebagai immutable snapshot dan referensikan dari experiments; jangan request/recompute matrix untuk setiap run karena road network dapat berubah (lihat [docs/34](34_OSRM_DISTANCE_CONTRACT.md));
- batasi export/run abuse dengan auth dan server validation.

## 11. Formal experiment storage — Phase 6E.3A

### Driver dan encoding yang direkomendasikan

Pakai `createDatabase` dengan HTTP SDK `@tidbcloud/serverless` **0.3.0** dan Drizzle **0.45.3**. Keduanya telah diperiksa dari dependency terpasang dan diuji dengan `fetch` yang diinjeksi. `MySqlDialect` menghasilkan placeholder dan parameter. HTTP SDK menggantinya secara lokal dan mengirim satu JSON `{query}` per request. `Uint8Array` serta `Buffer` menjadi literal `0x…` dengan dua digit per byte. Bind `Uint8Array` pada insert `MEDIUMBLOB` dan pertahankan query template tetap. Gunakan label, UUID, hash dan timestamp tervalidasi serta angka terbatas. Bentuk JSON ringkasan dari counter yang telah diverifikasi. Jangan memberi JSONL mentah atau teks operator ke interpolasi literal SQL. Username dan password fixture hanya dipakai di mock. [Kontrak HTTP SDK](https://docs.pingcap.com/tidbcloud/serverless-driver-config/) · [Literal biner TiDB](https://docs.pingcap.com/tidbcloud/literal-values/)

Untuk readback, proyeksikan `CAST(HEX(payload) AS CHAR)` setelah memeriksa `OCTET_LENGTH` di server. Pengujian SDK menunjukkan BLOB native berformat hex valid didecode menjadi `Uint8Array`. Pada input rusak, decoder yang sama dapat mengubah pasangan `GG` menjadi byte nol dan mengabaikan nibble terakhir. Validasi string ASCII hex, panjang dan digest pada codec sebelum mempercayai hasil baca. `UNHEX` dengan parameter teks hex tervalidasi adalah pilihan yang terdokumentasi, tetapi bind `Uint8Array` menghasilkan literal biner langsung pada versi yang diuji. BIGINT dan `lastInsertId` dikembalikan sebagai string desimal dalam fixture. Pertahankan presisinya. [Fungsi string TiDB](https://docs.pingcap.com/tidbcloud/string-functions/) · [Tes driver](../tests/unit/formal-storage-driver.test.ts)

Proyeksikan juga ordinal dan counter yang disimpan sebagai `CAST(… AS CHAR)`, lalu validasi desimal kanonis serta batas sebelum konversi. Guard HTTP existing memeriksa `INT` dan `UNSIGNED INT`. Field `UNSIGNED SMALLINT` dengan nilai mock `1junk` tetap diconvert SDK menjadi `1` lewat decoder bawaan. Proyeksi teks mempertahankan input rusak sehingga validator menolaknya tanpa perubahan pada guard bersama.

`mysql2` **3.24.5** juga terpasang. Formatter `query` menghasilkan `X'…'` untuk `Buffer`. Source `.execute` menulis parameter `Buffer` sebagai BLOB length-coded dan parser mode binary membaca kolom dengan binary charset sebagai `Buffer`. Ini memberi opsi TCP dengan overhead encoding lebih rendah melalui prepared statements. Jalur Dummy Generator existing memakai `.query`, verifikasi TLS/hostname, dan guard identitas/grant khusus. Jangan mewarisi scope kredensial dummy. Pertahankan HTTP sebagai pilihan pertama untuk menghindari jalur koneksi baru, dengan TCP sebagai opsi review jika acceptance HTTP menunjukkan batas nyata. [Dokumentasi prepared statements mysql2](https://sidorares.github.io/node-mysql2/docs/documentation/prepared-statements)

### Beban dan batas yang perlu diverifikasi

Untuk 12 MiB mentah, 96 chunk dan 64 dataset references, angka di bawah berasal dari request SDK dan respons mock tanpa kompresi. Header HTTP, TLS, gateway, indeks dan overhead KV tidak masuk hitungan body tersebut.

| Ukuran atau operasi | Bukti offline |
|---|---:|
| Payload BLOB mentah yang akan disimpan | 12.582.912 byte ditambah metadata dan indeks |
| Literal hex payload per chunk | 262.144 digit hex ditambah awalan `0x` |
| SQL insert chunk terbesar pada fixture | 262.261 byte |
| JSON request body insert chunk terbesar | 262.273 byte |
| Seluruh 96 body insert chunk | 25.178.198 byte |
| Body insert 64 dataset references | 18.530 byte |
| Respons mock empat chunk terbesar | 1.048.738 byte |
| Seluruh 24 respons mock baca chunk | 25.169.702 byte |
| Baris ditulis per transaksi maksimum | 161 baris, terdiri atas satu header, 64 dataset dan 96 chunk |
| Request HTTP model maksimum | 127, terdiri atas 126 dalam sesi transaksi dan satu konfirmasi metadata independen |

Ke-126 request mencakup `BEGIN`, insert header, satu insert multi-row dataset, 96 insert chunk, dua baca metadata/referensi, 24 baca halaman, dan `COMMIT`. Sentinel pada halaman terakhir dapat mengembalikan baris kelima jika storage rusak. Dengan proyeksi panjang yang dibatasi, bagian hex respons tersebut tetap maksimal 1,25 MiB. Estimasi alur aplikasi menambah satu lookup awal dan hingga 128 lookup snapshot di luar transaksi, menjadi sekitar 256 request pada jalur maksimum dengan konfirmasi metadata. Readback independen penuh menambah hingga 25 request setelah lookup header, menjadi sekitar 281 pada jalur tersebut. Estimasi ini belum mencakup preflight tambahan yang mungkin dibutuhkan. Penyimpanan logis mencakup payload, metadata, dan indeks. Overhead baris, key, secondary index, transaksi TiKV, kompresi dan RU perlu diukur sendiri.

`createDatabase` tetap membatasi tiap request ke 5.000 ms, dengan debug nonaktif. Batas per request tidak menetapkan durasi satu batch. Dokumen Starter mencantumkan transaksi hingga 30 menit serta kuota gratis MySQL-compatible yang memenuhi syarat sebesar 5 GiB row storage dan 50 juta RU/bulan. HTTP SDK Preview mendokumentasikan satu statement per request dan maksimum 10.000 row per query. Dokumen TiDB Self-Managed v8.1 mencatat default 6 MiB per entry, 100 MiB total KV per transaksi, dan paket MySQL 64 MiB. Dokumen Cloud mencantumkan `max_allowed_packet` read-only untuk Starter. Nilai Self-Managed hanya pembanding desain. Batas HTTP gateway aktual, packet, entry, transaksi, RU, latensi dan round-trip biner instance Testing tetap **NOT VERIFIED**. [Batas Starter](https://docs.pingcap.com/tidbcloud/serverless-limitations/) · [Batas HTTP SDK](https://docs.pingcap.com/tidbcloud/serverless-driver-config/#limitations) · [Default Self-Managed](https://docs.pingcap.com/tidb/v8.1/tidb-configuration-file/) · [Variabel Cloud](https://docs.pingcap.com/tidbcloud/limited-sql-features-tidb-x/)

### Pengujian sesi dan acceptance berikutnya

Mock terhadap SDK aktual menunjukkan `BEGIN` mengirim isolation `REPEATABLE READ`, token `TiDB-Session` dapat berganti dan dipakai pada statement berikutnya, error HTTP membawa `DatabaseError.details`, dan response tanpa token mengosongkan sesi SDK. `createDatabase` menolak bentuk hasil SELECT yang invalid. `COMMIT` memakai SDK tanpa `fullResult`, sehingga response `{}` dengan token dapat tampak sukses. Siklus mock memakai konfirmasi pada sesi independen bahkan setelah ACK diterima. Model juga mencakup duplicate key, rollback terkonfirmasi, ACK atau token hilang, commit ambigu, digest yang bertentangan, serta chunk hilang, rusak, dan berlebih. Bukti positif readback memerlukan eksekusi dan digest yang cocok. Fase implementasi fisik harus memverifikasi proyeksi dan byte sebelum menyatakan replay atau recovery berhasil. [Rancangan transaksi](08_DATABASE_DESIGN.md#16-proposal-persistence-eksperimen-formal-phase-6e2)

**6E.3C hanya setelah approval live Testing dan review migration `0007`.** Gunakan target terisolasi dan data acceptance nonriset, dengan jalur pemulihan sesuai runner. Verifikasi kolasi serta FK, round-trip byte lintas batas chunk berisi Unicode/CRLF dan tail, visibilitas atomik dari sesi kedua, ukuran/mutilasi chunk, replay identik dan parallel conflict. Mulai dengan artefak kecil, lanjutkan 128 KiB + 1, lalu mendekati 12 MiB hanya dalam anggaran yang disetujui. Ukur waktu/rate, batas respons dan request, RU, dan readback/digest keseluruhan. Uji rollback terkontrol dan rekonsiliasi jika outcome ambigu. Fault injection live untuk commit/rollback memerlukan persetujuan tambahan. Jika kapasitas maksimum gagal, hentikan aktivasi dan setujui cap operator lebih rendah atau evaluasi jalur TCP sebelum mencoba ulang.

## 12. Formal experiment repository — Phase 6E.3B

Migration `0007` **PREPARED, NOT APPLIED**. Repository menerima factory akuisisi yang eksplisit. Service tetap memverifikasi snapshot dan biaya rute sebelum memberi entry ke repository. Session `REPEATABLE READ` memeriksa referensi Case/Matrix, insert satu header, satu statement dataset hingga 64 baris, lalu satu insert biner per chunk. ACK diperiksa sebelum readback lengkap dalam transaksi. Readback menggunakan ordinal berurutan, empat chunk per halaman dengan sentinel tambahan pada halaman terakhir, proyeksi hex yang dibatasi panjang, serta hash byte asli dan referensi yang diverifikasi. Pada ACK commit normal, koneksi independen melakukan readback penuh lagi. Jika konfirmasi absen atau rusak, repository melaporkan `COMMIT_UNKNOWN`. [Skema dan indeks](08_DATABASE_DESIGN.md#16-proposal-persistence-eksperimen-formal-phase-6e2)

Jika insert header mendapat duplicate-key, rollback yang terkonfirmasi memberi service kesempatan membaca pemenang di sesi independen. Byte identik menghasilkan replay dan byte berbeda pada execution key yang sama menghasilkan konflik. Readback kosong tidak menyelesaikan `COMMIT_UNKNOWN` atau `ROLLBACK_UNKNOWN`. Jika SDK sudah mengosongkan token sesi, repository tidak mengirim perintah rollback tambahan. Jalur ambigu memakai pengambilan ulang read-only melalui service. Tidak ada pengulangan append, update, penggantian prefix, ataupun retry otomatis atas write.

Tes repository dengan SDK aktual dan transport tiruan menyelesaikan alur untuk artefak valid **12.582.912 byte**, **64** dataset, dan **96** chunk. Ukuran body JSON di bawah mengecualikan HTTP headers, kompresi, TLS, dan storage overhead.

| Ukuran atau operasi | Hasil mock aktual |
|---|---:|
| Request dalam transaksi, termasuk BEGIN dan COMMIT | 127 |
| Request konfirmasi independen penuh | 26 |
| Total request repository pada jalur sukses maksimum | 153 |
| Body insert chunk terbesar | 262.281 byte |
| Body semua insert chunk | 25.178.966 byte |
| Body respons halaman empat chunk terbesar | 1.048.704 byte |
| Body semua respons halaman chunk, 24 halaman per sesi | 50.337.772 byte |

Angka tersebut berlaku pada repository, di luar pembacaan snapshot oleh service dan lookup sebelum impor. Proyeksi sentinel pada halaman akhir dapat memuat sampai lima chunk dalam respons rusak. Timeout HTTP existing tetap 5 detik per request. Round-trip fisik, visibilitas atomik lintas sesi, durasi transaksi, latensi, RU dan batas gateway/instance **NOT VERIFIED**. Pada 6E.3C, review SQL dan identitas target sebelum apply Testing yang disetujui. Verifikasi ledger dan schema sebelum meminta izin terpisah untuk acceptance penyimpanan terisolasi dengan data nonriset dan provenance yang jujur. Gunakan ukuran kecil, 128 KiB + 1, dan mendekati 12 MiB hanya sesuai budget yang disetujui. Rilis operator tetap menunggu hasil aktual.

### Status Testing setelah apply 0007

Pada 29 November 2026, owner menerima evidence **SUCCESS + VERIFIED** untuk satu apply migration `0007` pada Testing. Ledger `0000`–`0006` tetap cocok dan `0007` tercatat sekali. Tiga tabel formal yang baru terbentuk diverifikasi kosong. Dua indeks pendukung FK implisit, `formal_datasets_case_fk` dan `formal_datasets_matrix_fk`, tetap dipertahankan dan ikut dihitung pada evaluasi biaya tulis dan penyimpanan. Acceptance fisik dan kapasitas tetap memerlukan persetujuan terpisah. [Evidence ledger dan schema](14_TESTING_QA.md#33-phase-6e3c-migration-0007-testing)
