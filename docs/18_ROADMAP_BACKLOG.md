# 18 — ROADMAP & BACKLOG

**Status aktif — 2026-12-13.** MVP Testing mencakup alur admin dari pengelolaan data, Scenario Freeze, dan matriks jalan beku hingga Run Optimization, visualisasi hasil, dan analisis eksperimen. Phase 6F.1–6F.3 diterima sesuai cakupan masing-masing. Analisis Results lokal dan UAT Testing telah selesai melalui [PR #95](https://github.com/ArdhanKurniawan/courier-route-planner/pull/95). Evaluasi akademik utama telah dijalankan offline dan bukti tetap `preliminary`. Artefak utama disimpan privat di luar basis data. Umpan balik dosen masih tertunda. [Bukti Results dan penerimaan Phase 6G](14_TESTING_QA.md#42-uat-results-dan-penerimaan-phase-6g)

**Keputusan historis — 2026-11-28.** Phase 4 selesai di Testing melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74). Keputusan saat itu menetapkan Hybrid NN + 2-Opt untuk MVP dan mengarsipkan ACO sebagai Future Development. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

**Historical status — 2026-11-08:** Gate 1 CLOSED dan Gate 2 OPEN. Phase 1A–1C dan Map Phase 2A sudah di `testing`. Bukti yang diterima mencakup Quality Gate baseline UAT, migrasi Development/Testing `0002`, live integration Order CRUD, dan UAT owner untuk alur inti Order dan Map. Browser/security QA masih PARTIAL. [Bukti UAT Testing](14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)

Perbaikan verifikasi hostname TLS pada runner migrasi Production sudah masuk ke `testing` pada `1f6cf43`. Migrasi `0001` dan `0002` belum dieksekusi di Production. Preflight dan persetujuan terpisah masih diperlukan. [PR #39](https://github.com/ArdhanKurniawan/courier-route-planner/pull/39)

**Historical status — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif** setelah final human acceptance. [Gate 1 closure](proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md)

**Historical promotion evidence 2026-10-11:** [PR #20 closure](proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## Phase 0 — Foundation

### Phase 0A — Quality Foundation

**CLOSED / merged via PR #7** ke `testing` pada `f73834aa4bb38ada5c289fa30a0b6fb6aa608f26`; [independent verification](proses/phase-0/0a/PHASE_0A_INDEPENDENT_VERIFICATION_REPORT.md) tersedia. Reproduksi anggota kedua tetap Phase 0D:

- [x] repo, Next.js + TypeScript strict;
- [x] TailAdmin Next.js Free provenance/license audit, template baseline build dan cleanup (branding/menu/demo-only code/dependencies);
- [x] controlled Next.js + eslint-config-next patch `16.3.6`;
- [x] Node 24 contract (`engines.node = 24.x`, `.nvmrc = 24`);
- [x] explicit typecheck dengan Next type generation;
- [x] Vitest/RTL/jest-dom/jsdom/V8 coverage, 2 regression test files / 11 tests PASS;
- [x] clean install lint/typecheck/test/coverage/build PASS dan audit delta terdokumentasi.

### Phase 0B — Environment + Health

**CLOSED / merged via PR #8**, independent verification PASS. Evidence: [verification report](proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md).

- [x] strict runtime APP_ENV validation dan `.env.example` tanpa secret;
- [x] app-only GET health, 200/503 minimal JSON + no-store, tanpa DB;
- [x] env/health Node unit tests; Phase 0B baseline 4 files / 48 tests PASS.

### Phase 0C — Database Foundation

**CLOSED / merged via PR #9** ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`; [final independent verification PASS](proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md) dan [remote closure/tree evidence](proses/phase-0/0d/PHASE_0D_BASELINE_AUDIT_REPORT.md#c-phase-0c-closure-evidence). Offline implementation dan [independent offline verification PASS](proses/phase-0/0c/PHASE_0C_OFFLINE_INDEPENDENT_VERIFICATION_REPORT.md); [read-only live report](proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md).

- [x] approved exact runtime Drizzle/TiDB HTTP/Zod + dev-only Kit/mysql2;
- [x] pure DB URL parser/Dev CLI guard, lazy server-only client;
- [x] depots-only schema; SQL generated/reviewed/check PASS, initial migration **APPLIED ONCE ON DEV** oleh manusia;
- [x] separate GET /api/ready, 5000 ms/no retry/minimal JSON; offline unit behavior PASS;
- [x] 9 files / 147 tests, coverage dan quality checks offline PASS;
- [x] human Dev provisioning dan first migration apply selesai; dedicated roles/private env tersedia;
- [x] independent offline verification PASS;
- [x] live Dev health/readiness HTTP 200; application read dan migration TCP/TLS SELECT 1 PASS;
- [x] ledger 1 entry + hash/journal match; live depots schema/PK/index sesuai source/SQL;
- [x] final independent Phase 0C verification PASS; PR #9 merged dan remote testing verified;
- [x] Testing resource/evidence: deferred dari Phase 0C, kini PROVISIONED, initial migration APPLIED ONCE dan live verification PASS pada 0D-3B; [Testing live report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md);
- [x] Production resource/evidence: follow-up Checkpoint A/B selesai; independent Starter LIVE, initial migration exactly once dan verified; [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md).

Dev-first tetap menargetkan tiga independent Starter resources (ADR-008), tanpa shared fallback.

### Phase 0D — CI + Vercel Integration

**Phase 0D CLOSED — 2026-10-24.** CI/required Quality Gate, tiga environment database, accepted Vercel deployments/minimum smoke dan composite environment separation telah diterima; reproduksi Chacha dan final human acceptance PASS. [Closure report](proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) memuat SHA/CI/provenance dan accepted limitations. Historical preflight/HTTP verdicts dipertahankan; physical runtime SQL identity tetap NOT VERIFIED.

- [x] satu quality-only workflow Quality / quality / Quality Gate, PR dan push testing/main;
- [x] Node 24/npm cache, read-only permissions, approved concurrency, timeout 10 menit;
- [x] existing required commands, coverage tanpa threshold, offline db:check, runtime hard audit/full informational parser;
- [x] real remote Linux Actions verification dan exact Quality Gate/GitHub Actions app15368 required pada testing/main; strict freshness;
- [x] testing behavioral enforcement proof (PR #12); [report](proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md);
- [x] main FOUNDATION PROMOTED via PR #20; latest-head human approval dan strict freshness PASS setelah ancestry sync PR #21; main Quality Gate VERIFIED, main behavioral proof CLOSED/VERIFIED; [Main promotion closure](proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md);
- [x] 0D-3A Testing migration tooling prepared locally: exact guard/TLS/config/script + offline tests; [report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md);
- [x] 0D-3B dedicated Testing resource/roles/private env/read-only verification + separately approved one-time apply; Testing PROVISIONED, migration APPLIED ONCE, live verification PASS; [Testing live report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md);
- [x] Production tooling verified: explicit exact guard/TLS/config/manual command + offline cross-env tests; [Production tooling report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md);
- [x] Production LIVE independent Starter; separate provisioning/apply approvals selesai; migration exactly once, ledger/schema/ORM read/local handlers verified; [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md);
- [x] Vercel Git Integration dan Production/Preview minimum foundation diterima; historical [preflight NOT READY](proses/phase-0/0d/PHASE_0D_VERCEL_PREVIEW_PREFLIGHT_REPORT.md) tetap snapshot, bukan blocker terkini; lihat closure report.
- [x] Production/Preview memakai respective APPLICATION environment berdasarkan accepted composite evidence; bukan direct physical runtime SQL identity proof.
- [x] Chacha pada mesin kedua: reproduction PASS, final independent assessment PASS dan final owner acceptance 24 Oktober 2026.

Phase 0, Phase 0D dan Gate 1 CLOSED secara administratif. Historical PR #20/required-check proof tetap dipertahankan; PR #26 mempromosikan foundation/security kandidat yang diterima. Playwright/E2E dan full future Release DoD berada pada scope lanjutan, bukan blocker Gate 1 baru.

## Phase 1 — Admin baseline

Auth/Depot Phase 1A (#30), Scenario Phase 1B (#31), dan Order Phase 1C (#33–#35) sudah diimplementasikan dan merged ke Testing. Browser/security QA yang belum teramati tetap PENDING. Daftar berikut mencatat lingkup Phase 1.

- app shell/navigation dari TailAdmin yang sudah dibersihkan;
- depot CRUD;
- scenario CRUD;
- order CRUD;
- validation;
- basic tests.

Admin dengan sesi valid yang membuka `/login` diarahkan ke Dashboard. [Issue #69](https://github.com/ArdhanKurniawan/courier-route-planner/issues/69) mencatat aksi Keluar yang sebelumnya hanya tersedia di halaman Depot. Kandidat finalisasi MVP memindahkannya ke header admin untuk diuji pada Phase 6G.

## Phase 2 — Map & dataset

- **Phase 2A Map — implemented di Testing** (#36–#37). Leaflet menampilkan marker Depot dan Order menurut Scenario. Aksi Edit membuka CRUD existing, dan reload Map membaca koordinat terbaru. Owner memverifikasi alur inti dengan satu Order sintetis. [Bukti UAT Testing](14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)
- **Phase 2B Dummy Generator — Live Acceptance lulus di Testing.** Generator random deterministik, Preview, Save & Regenerate, Orders, dan Map sudah tersedia. Migrasi `0003_dummy_order_operations`, proteksi Order manual, verifikasi ledger, dan cleanup fixture lulus. Fault injection `COMMIT_UNKNOWN` belum diuji live. Promosi Production masih menunggu persetujuan terpisah. Pola clustered, circular, dan directional bersifat opsional. [Bukti Live Acceptance](14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

## Phase 3 — Benchmark Input Foundation

- freeze scenario;
- benchmark case snapshots;
- canonical input hash;
- road routability validation;
- OSRM Table adapter / DistanceProvider infrastructure sesuai [docs/34](34_OSRM_DISTANCE_CONTRACT.md);
- directed/asymmetric road-network matrix, meter, stable node order;
- tolak null/unreachable dan catat zero off-diagonal sesuai kontrak matriks;
- matrix hash + immutable distance_matrices storage/freeze;
- validation and freeze/replay tests.
- Phase 3A Scenario Freeze selesai dan migrasi `0005` Phase 3B terverifikasi di Testing. Adapter Multi-Provider OSRM tersedia dengan guard environment dan provider. Research Mode memakai satu provider yang dipilih. Bukti matriks jalan beku tersedia di Testing. Kemampuan membuat matriks baru bergantung pada konfigurasi yang efektif dan keterjangkauan provider. [Kontrak OSRM](34_OSRM_DISTANCE_CONTRACT.md)

## Phase 4 — Hybrid NN + 2-Opt

**DONE di Testing** melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74) dengan post-merge Quality Gate lulus.

- deterministic Nearest Neighbor (depot=0, lowest-index tie);
- route validator;
- best-improvement 2-Opt, full directed recomputation;
- distance recomputation;
- tests.

## Phase 5 — ACO (deferred)

Classical Ant System tersedia di [commit arsip](https://github.com/ArdhanKurniawan/courier-route-planner/commit/259533e20e926ddc65188c1bd71ae920652d2f55) sebagai Future Development. MVP dan fase berikutnya dapat berjalan tanpa integrasi ACO. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

## Phase 6 — Experiment engine

- Run Optimization membandingkan NN deterministik dan Hybrid NN + best-improvement 2-Opt pada matriks jalan berarah yang sama. Masalah mencakup satu Depot, satu kendaraan, dan tur tertutup. Hasil heuristik tidak memiliki jaminan optimum global.
- Hasil operasional tersimpan memuat urutan kunjungan dan visualisasi titik beku. Geometri rute live untuk hasil formal tetap nonaktif.
- Eksperimen formal dijalankan offline. Experiments memberi preview JSONL dan jalur baca Riwayat Formal dengan batas akses di Testing. Detail batch tersimpan menyediakan ekspor CSV attempt 28 kolom.
- Results menganalisis JSONL per dataset dan ukuran Order di browser. Bukti tetap `preliminary`. Results lintas dataset dari basis data dan impor formal operator ditunda. Save History dan CLI publik `import`/`readback` tetap nonaktif.
- Kandidat finalisasi MVP mengonsolidasikan menu Benchmark Batches dan Export Results di Riwayat Formal. URL lama menuju `/experiments#riwayat-formal`. Alur CSV tetap berada di detail batch. Halaman standalone ditunda karena alur yang didukung sudah tersedia di Experiments.

## Phase 6G — Penerimaan MVP dan rilis

- Setelah Quality Gate dan deploy Testing untuk kandidat finalisasi, uji perubahan navigasi, keterangan kemampuan, dan Logout lintas halaman. Gunakan bukti UAT yang sudah diterima untuk alur inti dan Results. [Cakupan minimum](14_TESTING_QA.md#42-uat-results-dan-penerimaan-phase-6g)
- Owner memilih Production akademik admin-only dengan satu key JustRouting Free bersama Testing. Koreksi grant MIGRATOR diterima. Implementasi kandidat tetap offline dengan Production default tertutup. Rilis masih membutuhkan review publikasi, regresi Testing, containment, konfigurasi, snapshot pemulihan, persetujuan migration `0003`–`0007`, release PR, dan satu UAT akademik Production. Data riset Testing tetap di Testing. [Kontrak dan cutover](34_OSRM_DISTANCE_CONTRACT.md#23-production-akademik-dengan-satu-key-justrouting)

## Phase 7 — Research runner

- CLI benchmark offline tersedia dan sudah dipakai untuk evaluasi utama;
- hardware/environment metadata;
- verification → pilot → evaluasi sesuai [protokol revisi](15_RESEARCH_BENCHMARK_PROTOCOL.md);
- ukuran awal 10, 25, dan 50 customer;
- RQ, research gap, jumlah dataset, warm-up, repetisi, dan metode statistik menunggu validasi akademik;
- output dataset;
- verification script.

## Phase 8 — Security & public demo

- Auth.js integration;
- GitHub OAuth allowlist;
- mutation authorization;
- resource limits;
- security audit.

## Phase 9 — QA & release

Rencana historis meliputi E2E, UAT, regression fixes, dokumen, rilis, dan demo. Lingkup penerimaan MVP aktif mengikuti [Phase 6G](#phase-6g--penerimaan-mvp-dan-rilis).

## P2 / Future

- Rekonsiliasi atau penghentian Development tetap ditunda. [Issue #68](https://github.com/ArdhanKurniawan/courier-route-planner/issues/68)
- OSRM road geometry;
- N=100 conditional setelah pilot, serta clustered/circular/directional additional experiments bila dipilih;
- courier-facing app;
- realtime tracking;
- multi-depot/VRP.

OSRM **Table matrix** ada di Phase 3 dan merupakan core formal research input. Item OSRM road geometry di atas hanya visualisasi. Roadmap adalah target; [README](../README.md#current-implementation-status) mencatat baseline aktual.

## Backlog priority convention

- P0: blocks core project/research.
- P1: required before public/final demo.
- P2: useful but optional.
- P3: future.
