# Courier Route Planner

Courier Route Planner is a web administration application built for an academic study of parcel-delivery route sequencing. It helps an administrator plan a round trip that starts at one depot, visits every assigned stop once, and returns to the depot.

Given the same stops and road-distance inputs, the app compares a **Nearest Neighbor (NN)** baseline with **Hybrid Nearest Neighbor + 2-Opt**. Keeping the inputs fixed makes the comparison repeatable and helps explain how much the heuristic changes the route distance for a given scenario.

## What the application does

- Manage depots, coordinate-based orders, and delivery scenarios in an authenticated admin interface. Preview synthetic orders for demonstrations.
- Freeze a scenario as a Benchmark Case and use a stored, directed road-distance matrix to compare both tours on the same inputs.
- View saved results with route distance, distance savings, computation time, and route validity. Visualize both tours in Leaflet, with optional road geometry and an OpenStreetMap basemap for eligible academic snapshots.
- Inspect stored formal experiment batches and export attempt data as CSV when batches are available. Formal benchmarks run separately in a controlled research environment.

**Workflow** — Prepare a scenario → freeze its stops → select a road-distance matrix → compare NN and Hybrid NN + 2-Opt → review the metrics and maps.

**Stack** — Next.js, React, TypeScript, Tailwind CSS, TailAdmin Free, TiDB Cloud, Drizzle ORM, Leaflet, OpenStreetMap, and JustRouting. The repository uses GitHub Actions for checks and Vercel for deployment.

**Scope and limits** — This is a single-depot planning tool for noncommercial academic use. Live courier tracking is out of scope. Hybrid NN + 2-Opt is a heuristic, so a globally shortest route is not guaranteed. Road-network requests depend on provider eligibility and quotas. [Ant Colony Optimization (ACO)](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75) is future work.

[Public dashboard (admin tools require sign-in)](https://courier-route-planner.vercel.app/) · [Engineering guide](MASTER_GUIDE.md) · [Algorithm specification](docs/33_ALGORITHM_SPECIFICATION.md) · [Distance matrix contract](docs/34_OSRM_DISTANCE_CONTRACT.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Engineering & Research Documentation Pack

The dated snapshots below record engineering and research milestones.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

**Status:** Gate 1 **CLOSED secara administratif — 2026-10-24** setelah final human acceptance. Phase 1A–1C dan Phase 2A sudah tersedia di `testing`. Gate 2 masih OPEN. [Gate 1 closure](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md)

**Tanggal sinkronisasi:** 2026-11-08, berdasarkan baseline Testing `5696902` dan laporan UAT owner.
**Tujuan:** menjadi source-of-truth teknis, proses kerja tim, panduan onboarding, panduan penggunaan AI coding agent, dan protokol verifikasi untuk project **Sistem Optimasi Rute Pengiriman Paket Berbasis Web**.

> Dokumen ini dirancang dengan standar engineering yang ketat, tetapi tetap disesuaikan dengan konteks project mahasiswa S1, tim kecil, dan target biaya **Rp0**. Istilah “production” di dokumen ini berarti environment live/demo yang stabil; bukan klaim SLA enterprise/commercial production.

**Phase 1C dan 2A:** Migrasi `0002` Development/Testing, Testing Order CRUD live integration, dan Quality Gate Testing sudah PASS. Owner mengamati alur Order sintetis dari pembuatan, edit koordinat dan perpindahan marker, hingga penghapusan dan daftar kembali kosong. Browser/security QA masih **PARTIAL**. [Bukti UAT Testing](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)

## Approved Target Architecture

Daftar berikut adalah target yang disetujui. Status implementasi aktual dijelaskan terpisah di bawah.

- Scope: **Web Admin Route Planner**, bukan aplikasi kurir realtime.
- Arsitektur: full-stack **Next.js App Router + TypeScript**.
- Hosting: **Vercel**.
- Database: **TiDB Cloud Starter**.
- Data access: **Drizzle ORM + `@tidbcloud/serverless`**.
- Styling: **Tailwind CSS**.
- UI template baseline: **TailAdmin Next.js Free (MIT)**; Free edition only.
- Map: **Leaflet + OpenStreetMap**.
- Git: **GitHub**.
- Branch: `main`, `testing`, `feature/*`, `fix/*`, `hotfix/*`, `chore/*`.
- CI: **GitHub Actions** untuk lint/typecheck/test/build.
- Deploy: **Vercel Git Integration**.
- **Hybrid Nearest Neighbor + 2-Opt** adalah satu-satunya optimizer aktif dalam MVP. Rute awal NN menjadi baseline evaluasi pada matriks yang sama. ACO tersimpan sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).
- Evaluasi yang diusulkan mencatat jarak awal NN, jarak akhir, perbaikan absolut dan persentase, waktu komputasi, serta skalabilitas.
- OSRM Table Service: **approved core infrastructure** untuk frozen road-network distance matrix formal, unit meter, directed/asymmetric. OSRM bukan algoritma penelitian; Route/geometry terpisah untuk visualisasi.
- NN deterministic: depot=0, nearest directed cost, tie-break lowest node index. 2-Opt best improvement memakai full directed route recomputation.
- Ukuran dataset awal **10, 25, dan 50 customer**. RQ, research gap, jumlah dataset, repetisi, warm-up, dan metode statistik menunggu validasi akademik. [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)
- Jarak NN awal dan Hybrid memakai frozen Benchmark Case dan matriks/hash identik. Timer solver berada di environment terkontrol di luar Vercel.
- Rencana Multi-Provider OSRM memakai Just Routing Free sebagai primary, OSRMPlus Free sebagai secondary, serta FOSSGIS opsional. Operational Mode dirancang dengan failover/failback. Research Mode dirancang dengan explicit provider lock. [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

## Current Implementation Status

**Status Testing — 2026-11-28.** Phase 4 Hybrid NN + 2-Opt selesai melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74) dengan post-merge Quality Gate lulus pada baseline `c5b8684`. Migration `0005` lulus verifikasi Testing. Multi-Provider OSRM, Run Optimization, Experiments, Results, dan Export masih target pengembangan dalam scope Hybrid. Bukti fondasi sebelumnya dicatat di bawah.

### Historical Gate 1 — accepted foundation 2026-10-24

Main Production `16700a73c37e4c7a3b08cf1ab69c96fd848e5038` dan accepted testing `ff95ee70d3a7bf6a68b3376c9622470204e86890` mempunyai file tree identik setelah PR #26. Quality Gate kedua SHA PASS; reproduksi Chacha pada laptop kedua Windows 10 PASS berdasarkan evidence owner/human attestation. Production deployment dan minimum smoke 24 Oktober diterima secara composite; pemisahan environment memakai accepted provisioning/configuration evidence dan konektivitas, bukan direct physical runtime SQL identity. Runtime audit 0; full audit 4 Moderate dev-only tetap residual risk. [Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation) CLOSED; [closure](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) mencatat provenance dan limitations.

Historical Preview HTTP tetap PARTIAL, physical runtime SQL identity tetap **NOT VERIFIED**, dan verifier Ed25519 tetap WIP terpisah. Penutupan ini tidak memulai Gate 2 atau memenuhi seluruh future Feature/Database/Release DoD.

### Historical Gate 2 Phase 1A — local candidate 2026-10-25

Local implementation contains single-administrator username/password login and protected Depot CRUD, with private Development configuration. Gate 2 remains OPEN; Order and Scenario CRUD are not implemented. Map, routing and algorithms remain outside this slice; the deferred Ed25519 verifier is not included. Development/Testing verification is not Production acceptance.

- Authentication uses iron-session 9.0.1 and @node-rs/argon2 2.2.2, with environment-backed username/Argon2id hash and no auth tables, public registration or reset feature. GitHub OAuth is DEFERRED by owner decision.
- Absolute session: 12 hours from successful login, ttl/maxAge 43200, no renewal through activity. Hosted cookies are HttpOnly/Secure/SameSite=Strict/host-only. Logout clears the browser cookie; a copied cookie can remain usable until its original expiry. Credential-version and separate environment secrets remain required.
- Shared login limiting uses @upstash/ratelimit 2.2.0 and @upstash/redis 1.39.0: one account/environment bucket, 5 attempts per fixed 15-minute window, timeout/error fail-closed. Development uses owner-configured Upstash; actual Preview authentication/limiter QA remains pending.
- /login and protected /depots provide the MVP entry. /api/depots supports GET/POST, /api/depots/[id] supports GET/PUT/DELETE. All Depot entry points authorize on the server; mutations require exact Origin/JSON, Zod input and the application context/logical-database guard before lazy TiDB acquisition.
- Five writable fields: name, nullable address, latitude [-90,90], longitude [-180,180], isActive. IDs are decimal strings in HTTP/JSON, never Number; existing eight-column schema/migration unchanged. Uncertain writes return MUTATION_OUTCOME_UNKNOWN and must not be retried automatically. Current schema has no child relation; a future Scenario FK must use RESTRICT and include its own integration proof.
- Default unit/component tests use synthetic credentials, cookies, Redis/TiDB transport and records: 426/426 PASS in existing offline evidence. No private .env file is required for offline checks. One separately authorized live test:db run passed 1/1 on Testing, including fixture cleanup; the runner remains opt-in and excluded from ordinary test/coverage and CI.
- [DONE] Owner observed Development login/logout, main Depot CRUD and deactivation, plus server invalid-coordinate HTTP 400 INVALID_INPUT. Independent source review has no unresolved Critical or Important findings. These are existing observations/results, not tests rerun for this documentation correction.
- [PENDING] Development browser reactivation and delete-cancellation confirmation; actual Preview authentication/limiter QA; final publication and release approval. Root/health/readiness contracts and accepted Gate 1 limitations remain unchanged.
- [RESIDUAL RISK] One historical intermittent login HTTP 503 remains unexplained. Subsequent login requests succeeded; no root-cause fix or permanent reliability claim is made.

See [security](docs/13_SECURITY.md), [ADR-009 MVP supersession](docs/04_TECH_STACK_ADRS.md#adr-009--auth-sebelum-public-mutation) and [testing boundaries](docs/14_TESTING_QA.md#14-historical-gate-2-phase-1a--depot-and-single-admin-scope-2026-10-25). Local code/test evidence does not establish direct physical runtime SQL identity.

### Gate 2 Phase 1B — Scenario local candidate 2026-10-31

Snapshot source/evidence sebelum publikasi; status terkini dan laporan owner setelah merge ada pada bagian Testing post-merge di bawah.

Baseline owner-approved: `ec754c23521723dd1450e42dbfcc26094f22b701` (housekeeping setelah Phase 1A merge `60b248c9b460cd7be48334a1c5b3fe64092254ea`). Owner melaporkan Development dan Preview login/Depot CRUD berhasil; ini observasi owner, bukan runtime test baru oleh agent. Pending manual checks dalam snapshot 25 Oktober tidak otomatis dianggap selesai.

- [DONE] Protected `/scenarios`, `GET/POST /api/scenarios` dan `GET/PUT/DELETE /api/scenarios/[id]`; API → service → lazy repository, existing admin session/Origin/body/environment guards tetap digunakan. Penolakan autentikasi tidak memperoleh DB.
- [DONE] Name, Depot, empat distribution patterns, configured customer count, nullable radius bounds dan nullable signed BIGINT seed. ID/seed diserialisasi sebagai string tanpa kehilangan presisi. Status selalu `draft` read-only; tidak ada freeze atau transisi.
- [DONE] Create/pergantian Depot memakai Depot aktif melalui conditional SQL atomik. Referensi lama yang kemudian nonaktif boleh dipertahankan. FK `scenarios.depot_id → depots.id` memakai RESTRICT; delete Scenario tidak cascade dan future child references harus memakai FK nyata.
- [DONE] Migration `0001_scenarios` diterapkan terpisah pada Development dan Testing dengan approval masing-masing; Testing invocation tepat satu kali, ledger 0000/0001 dan schema/FK/index readback PASS. Historical CRLF hash 0000 Testing dipertahankan; local SQL LF cocok historical Git blob. Owner melaporkan Development browser QA 8/8 PASS; ini human observation, bukan pengujian ulang agent.
- [DONE] Dedicated Scenario integration **source** memakai service/repository existing dengan dua Depot dan satu Scenario valid, UUID tag, receipt ID sebelum readback dan cleanup exact-ID child-first. Assertion Depot referenced menguji precondition aplikasi; verifikasi schema/FK terpisah. UI tetap mencakup pagination, validation/loading/empty/error, konfirmasi delete dan lock setelah unknown mutation sampai explicit reload berhasil.
- [DONE] Repository Depot delete memeriksa satu flag EXISTS tervalidasi pada kolom Scenario berindeks: referensi pada Depot aktif/nonaktif ditolak sebelum DELETE; failed/malformed read fail closed. Tanpa referensi, DELETE existing berjalan sekali. FK RESTRICT tetap mengamankan race; kode provider generic `61100002` dan timeout setelah precheck tetap unknown tanpa retry. TDD: 27 RED → 46/46 GREEN; full offline 548/548, coverage, lint, typecheck/build/post-build typecheck PASS.
- [HISTORICAL] Live integration pertama **NOT PASS** saat HTTP 400 provider diklasifikasikan unknown; probe berikutnya menangkap `details.code = 61100002` tanpa bukti errno FK khusus. Seluruh fixture integration/probe telah dibersihkan dengan approval terpisah.
- [DONE] Rerun Testing APPLICATION setelah koreksi: tepat satu invocation, **1/1 PASS**, exit 0; 38 SQL operations, tanpa transport failure atau retry. Referenced Depot ditolak oleh precondition dengan `DEPOT_IN_USE` tanpa DELETE; FK RESTRICT tetap safeguard database.
- [LIMITATION] Assertion cleanup lulus, tetapi ID fixture tidak tertangkap pada persisted receipt; wrapper tetap **`STOP_NOT_PASS`** dan tidak ada independent post-run absence verification. Physical runtime SQL identity tetap **NOT VERIFIED**; FK concurrency race belum diuji. Lihat [hasil rerun dan batas evidence](docs/14_TESTING_QA.md#18-scenario-integration-rerun--actual-evidence-2026-10-31).
- [BOUNDARY] Gate 1 CLOSED; Gate 2 OPEN. Order, generator, map, routing, benchmark/freeze dan algoritma belum diimplementasikan. Auth 12 jam, fail-closed limiter dan environment isolation tidak diubah; historical intermittent login 503 tetap residual risk tanpa klaim perbaikan.

### Gate 2 Phase 1B — Testing post-merge (2026-11-01)

[PR #31](https://github.com/ArdhanKurniawan/courier-route-planner/pull/31) merged ke Testing pada `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`. [Post-merge Quality Gate](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/41269900374) SUCCESS; [stable Testing Preview](https://courier-route-planner-git-testing-ardhankurniawans-projects.vercel.app) terikat ke deployment `dpl_96DD4QwZsw27ETQQa98fDSjuVwzz`, READY untuk SHA yang sama. Metadata/deployment read tidak menjalankan Browser QA.

Owner melaporkan Browser QA Scenario CRUD pada stable Preview aman; dicatat sebagai **PASS — OWNER-OBSERVED (agregat core CRUD)**, dilaporkan 1 November 2026. Tanggal/jam pelaksanaan, status HTTP dan detail per case belum diberikan. Persistence/draft, invalid input, Depot aktif/nonaktif, penolakan Depot referenced, logout/session/cookie/Origin/limiter tetap **PENDING untuk detail Browser QA**, tanpa menghapus existing unit/Testing DB integration evidence.

**READY FOR ADMINISTRATIVE CLOSURE — Testing core CRUD**, berdasarkan implementation/review, existing 548/548 offline dan 1/1 Testing integration, exact-commit CI/deployment serta laporan owner tersebut. Ini tidak menyatakan seluruh Browser/security QA, Full Feature/Release DoD atau Production acceptance PASS. Receipt historis tetap tidak lengkap/`STOP_NOT_PASS`; physical runtime SQL identity **NOT VERIFIED**, FK concurrency race belum diuji dan historical login 503 belum memiliki root cause terkonfirmasi. [Evidence matrix dan batas scope](docs/14_TESTING_QA.md#19-phase-1b-testing-post-merge-closure-assessment-2026-11-01). Gate 2 OPEN; Order CRUD belum diimplementasikan.


### Historical foundation evidence — 2026-10-11

Snapshot berikut dipertahankan sebagai sejarah; status OPEN/NOT READY di dalamnya bukan status Gate 1 terkini.

Historical Foundation promotion: [PR #20](https://github.com/ArdhanKurniawan/courier-route-planner/pull/20) merged melalui Merge Commit; main `a0a9c291fb980d2ff32b32f2b0fd9c2b3dfc429b`, remote testing `d70543da5734b36cd737590024582dab758718bd`. Latest-head human approval dan fresh PR/main Quality Gate PASS; main ahead 1 merge commit, content delta testing → main 0 files. Baseline closure Production sebelumnya tetap historical evidence. [Production live foundation report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md) mencatat Checkpoint A/B yang selesai; closure hanya dokumentasi dan tidak mengulang koneksi atau migration. Phase 0C CLOSED setelah [PR #9](https://github.com/ArdhanKurniawan/courier-route-planner/pull/9) merged ke `testing`, dengan [final independent verification PASS](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md) dan [remote closure/tree evidence](docs/proses/phase-0/0d/PHASE_0D_BASELINE_AUDIT_REPORT.md#c-phase-0c-closure-evidence). Phase 0A CLOSED/PR #7; Phase 0B CLOSED/PR #8. Shell UI berasal dari cleanup terverifikasi 2026-10-02:

| Status | Evidence / kondisi aktual |
|---|---|
| Tersedia | Repository documentation dan local branch guard files `.githooks/pre-commit`, `.githooks/pre-push`; ini bukan bukti GitHub protections sudah aktif |
| Tersedia | Shell dan reusable UI primitives dari TailAdmin Free 2.4.0 di `src/`; provenance SHA tercatat di `THIRD_PARTY_NOTICES.md`, license di `licenses/TAILADMIN-MIT.txt` |
| Tersedia | Next.js App Router, React, TypeScript strict, Tailwind; Node `24.x` dalam `engines.node` dan `.nvmrc` berisi `24` |
| Current | UI Template Cleanup terverifikasi lokal; branding Courier Route Planner, dashboard status kesiapan fitur tanpa data palsu, sidebar sesuai mapping project, header dan tema light/dark |
| Tersedia | Routing sederhana tanpa locale: `/`, `/about`, dan 10 route modul dengan status **Belum diimplementasikan**; seluruh link sidebar dan refresh route diuji melalui browser |
| Dibersihkan | Demo e-commerce, charts, demographic map, calendar, profile/auth, showcase, mock data dan assets; `apexcharts`, `react-apexcharts`, `next-intl`, JVectorMap, FullCalendar, Swiper, DnD, Dropzone dan SimpleBar dihapus setelah audit usage |
| Dipertahankan | Form controls, date picker (`flatpickr`), table primitives, modal, badge, alert, dropdown, pagination, cards, breadcrumbs dan generic icons |
| Belum | Leaflet, OSRM adapter, domain algorithms, immutable matrix storage, benchmark engine, CRUD domain |
| Belum | Auth/authorization aktual; halaman sign-in/sign-up demo telah dihapus |
| Phase 0A CLOSED | Scripts lint/typecheck/test/test:watch/test:coverage/build; typecheck menjalankan `next typegen && tsc --noEmit` untuk generated route types |
| Phase 0A CLOSED | Vitest, V8 coverage, React Testing Library, jest-dom dan jsdom sebagai dev dependencies; navigation/dashboard regression tests: 2 files, 11 tests PASS |
| Historical Stage 1 security audit | Next.js/eslint-config-next saat Stage 1 `16.3.6`; Stage 1 audit: runtime 0, full 19 (1 low, 6 moderate, 12 high, 0 critical). Delta +4 moderate pada dev tooling Drizzle Kit; detail pada laporan Stage 1 |
| Phase 0B CLOSED | Pure typed APP_ENV parser, exact `development/testing/production`, required saat runtime read, tanpa default/trim/import-time validation; independent verification PASS |
| Phase 0B CLOSED | `GET /api/health`: app-only, 200 `{"status":"ok"}` atau 503 `{"status":"error"}` untuk missing/invalid APP_ENV; `Cache-Control: no-store`, tanpa env disclosure atau DB; behavior tetap |
| Phase 0C CLOSED | Drizzle + TiDB HTTP driver + Zod; pure DB URL parser, lazy server-only client, `depots` saja. Initial migration sudah diterapkan manusia pada Dev; ledger 1 entry, hash/journal dan live schema cocok |
| Phase 0C CLOSED | `GET /api/ready`: connectivity-only `SELECT 1 AS ok`, 5000 ms/no retry, minimal JSON + no-store; live health/readiness HTTP 200, application HTTP read dan migration TCP/TLS SELECT 1 PASS |
| Historical Phase 0C tests | 9 files / 147 tests PASS: 48 tests lama + 99 DB/schema/readiness tests; server tests memakai Node dan transport palsu |
| Phase 0D CI verified | [Quality workflow](.github/workflows/quality.yml): PR dan push ke testing/main; job Quality Gate, Node 24/npm cache, read-only contents, sembilan required commands, runtime audit hard gate dan full audit informational dengan tool-error handling |
| Phase 0D-2C / 0D-6C | [Testing behavioral enforcement proof](docs/proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md): pending check/merge unavailable → success/Ready to merge → human merge → successful push Quality. Main proof kini CLOSED/VERIFIED pada PR #20; [promotion closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md) |
| Phase 0D-3A merged/PR #14 | `getTestingMigrationCredentials`, `drizzle.testing.config.ts`, `db:migrate:testing`; exact testing/database guard, TLS verification; [tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md) |
| Phase 0D-3B live | Independent Starter `route-planner-testing`, AWS Tokyo, spending limit 0; separate app/migrator roles. Explicit human provisioning/apply approvals; migration APPLIED ONCE, ledger 1 record, schema/application read/health/readiness PASS; [live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md) |
| Production live foundation verified | Independent Starter `route-planner-production`, AWS Tokyo, submitted spending limit 0; dedicated app/migrator, scoped grants dan TLS PASS. Migration invocation **1**, retry **0**, exit **0**; ledger **1** row, depots schema/ORM read PASS. Local unchanged health/readiness handlers PASS memakai app credential; public deployed HTTP belum diverifikasi. [Live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md) |
| Historical Foundation gap — 2026-10-11 | Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Preview DB isolation, second-member reproduction dan Playwright/E2E pending; Phase 0D dan Gate 1 OPEN |

Validasi Phase 0A pada Node `24.19.0`, npm `11.6.0`: `npm ci`, lint, typecheck dari generated state bersih, test, test:coverage dan build PASS. Coverage mencakup seluruh source TypeScript/TSX sebagai baseline informasi, tanpa threshold. Vite mengeluarkan warning tentang config loader pada future major; tests saat ini PASS. Evidence dan audit delta: [Phase 0A Quality Foundation Report](docs/proses/phase-0/0a/PHASE_0A_QUALITY_FOUNDATION_REPORT.md).

Phase 0A independent verification: [report](docs/proses/phase-0/0a/PHASE_0A_INDEPENDENT_VERIFICATION_REPORT.md). Phase 0B CLOSED/PR #8: [independent verification PASS](docs/proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md). Phase 0C Stage 1: [implementation report](docs/proses/phase-0/0c/PHASE_0C_IMPLEMENTATION_REPORT.md); [independent offline PASS](docs/proses/phase-0/0c/PHASE_0C_OFFLINE_INDEPENDENT_VERIFICATION_REPORT.md); [Dev live verification](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Build/typegen/tests tetap tidak memerlukan APP_ENV, DATABASE_URL atau real env file. `.env.example` kini memuat APP_ENV dan DATABASE_URL kosong; credential Dev diisi manusia pada ignored file privat dan tidak disalin ke Git. NEXT_PUBLIC_APP_NAME tidak diperlukan.

Jalankan quality gates lokal setelah clone/pull:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run db:check
npm run build
npm run typecheck
npm audit --omit=dev --json
npm audit --json
```

Sembilan command pertama adalah required CI gates; typecheck kedua dijalankan setelah build. Full audit terakhir informational untuk advisories valid; malformed/transport/command failure tetap gagal. Coverage tanpa numeric threshold. CI tidak mendefinisikan APP_ENV/DATABASE_URL, tidak menghubungi TiDB, tidak migrate dan tidak deploy. Detail: [CI contract](docs/12_CI_CD_RELEASE.md), [implementation report](docs/proses/phase-0/0d/PHASE_0D_CI_IMPLEMENTATION_REPORT.md).

`npm run test:watch` tersedia untuk development. Browser checks pada cleanup 2026-10-02 mencakup desktop/mobile/tablet, keyboard drawer, route refresh, tema light/dark dan persistensi refresh; console tanpa error/warning pada flow shell yang diuji saat itu.

**Historical snapshot — 2026-10-11 (superseded):** Remote CI dan exact required Quality Gate configuration sudah verified; testing behavioral enforcement verified pada PR #12, main required-check behavioral proof CLOSED/VERIFIED. Deployment/env isolation belum diverifikasi. Phase 0 Foundation dan seluruh gate adopsi template belum selesai; Phase 0D, Vercel Preview dan reproduksi anggota kedua masih diperlukan. Dev, Testing dan Production kini tiga independent TiDB Starter resources, tanpa shared-instance fallback. Kontrak penelitian tetap sama.

Kontrak utama: [research decisions](docs/32_RESEARCH_DECISIONS.md), [algorithm specification](docs/33_ALGORITHM_SPECIFICATION.md), [OSRM distance contract](docs/34_OSRM_DISTANCE_CONTRACT.md), dan [benchmark protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md).

Testing migration tooling merged melalui PR #14. `npm run db:migrate` tetap Dev-only (`.env.migrations.local`, APP_ENV=development, DB `courier_route_planner_dev`). Manual `npm run db:migrate:testing` memakai `.env.migrations.testing.local`, APP_ENV=testing dan exact DB `courier_route_planner_testing`, TLS `rejectUnauthorized: true`. Testing diprovision terpisah dari Dev pada 0D-3B; manusia menyimpan app/migrator credential berbeda pada dua ignored private env files. Setelah kedua approval eksplisit dan pre-apply database kosong, command Testing dijalankan tepat satu kali. Ledger hash raw, schema, application read dan kedua endpoints live PASS. Production apply path disiapkan terpisah; tidak ada migration saat install/build/CI/deploy. Apply berikutnya memerlukan review target/history dan approval baru. [Testing live evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md).

Production tooling memakai exact `APP_ENV=production` dan DB `courier_route_planner_production`, TLS `rejectUnauthorized: true`, config terpisah dan manual `npm run db:migrate:production`. Dua approval terpisah **YES PROVISION PRODUCTION RESOURCE** dan **YES APPLY PRODUCTION MIGRATION** sudah digunakan untuk initial foundation. Manusia menyimpan credential app/migrator berbeda pada ignored `.env.production.local` / `.env.migrations.production.local`. Exact command dijalankan sekali, ledger hash/journal dan delapan kolom depots cocok; jangan mengulang initial apply. [Production contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d). Historical status 2026-10-11: [Vercel preflight NOT READY](docs/proses/phase-0/0d/PHASE_0D_VERCEL_PREVIEW_PREFLIGHT_REPORT.md) dan recommendation **READY FOR FRESH VERCEL BOOTSTRAP PREFLIGHT** mendahului existing bootstrap/deployments. Status tersebut bukan kewajiban onboarding yang masih harus dilakukan; status terkini mengikuti closure Gate 1 di atas.

## Urutan baca wajib

1. [`docs/00_START_HERE.md`](docs/00_START_HERE.md)
2. [`docs/01_PROJECT_CHARTER.md`](docs/01_PROJECT_CHARTER.md)
3. [`docs/02_PRODUCT_REQUIREMENTS.md`](docs/02_PRODUCT_REQUIREMENTS.md)
4. [`docs/03_SYSTEM_ARCHITECTURE.md`](docs/03_SYSTEM_ARCHITECTURE.md)
5. [`docs/30_UI_TEMPLATE_GUIDE.md`](docs/30_UI_TEMPLATE_GUIDE.md)
6. [`docs/17_SETUP_FROM_ZERO.md`](docs/17_SETUP_FROM_ZERO.md)
7. [`docs/11_GIT_WORKFLOW.md`](docs/11_GIT_WORKFLOW.md)
8. [`docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md`](docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md)
9. [`docs/21_AI_OPERATING_MODEL.md`](docs/21_AI_OPERATING_MODEL.md)
10. [`docs/22_PROMPT_LIBRARY.md`](docs/22_PROMPT_LIBRARY.md)
11. [`docs/23_PHASE_GATES_CHECKLISTS.md`](docs/23_PHASE_GATES_CHECKLISTS.md)

Setelah itu baca dokumen spesifik sesuai pekerjaan.

## Peta dokumen

| Dokumen | Fungsi |
|---|---|
| `AGENTS.md` | Aturan wajib AI coding agent |
| `CONTRIBUTING.md` | Aturan kontribusi anggota tim |
| `00_START_HERE.md` | Cara memakai seluruh pack |
| `01_PROJECT_CHARTER.md` | Visi, scope, constraint, success criteria |
| `02_PRODUCT_REQUIREMENTS.md` | Requirement fungsional/nonfungsional |
| `03_SYSTEM_ARCHITECTURE.md` | Arsitektur sistem & data flow |
| `04_TECH_STACK_ADRS.md` | Keputusan stack dan alasan |
| `05_NEXTJS_FOR_PHP_DEVS.md` | Jembatan konsep PHP → Next.js |
| `06_VERCEL_GUIDE.md` | Konsep Vercel, preview, production, domain |
| `07_TIDB_GUIDE.md` | Konsep TiDB dan cara tim MySQL beradaptasi |
| `08_DATABASE_DESIGN.md` | ERD konseptual, tabel, constraint, snapshot eksperimen |
| `09_REPO_STRUCTURE.md` | Struktur folder repo yang disepakati |
| `10_ENVIRONMENTS_SECRETS.md` | dev/testing/prod dan secret management |
| `11_GIT_WORKFLOW.md` | Branching, PR, hotfix, release |
| `12_CI_CD_RELEASE.md` | CI, Vercel deployment, rollback |
| `13_SECURITY.md` | Security baseline |
| `14_TESTING_QA.md` | Unit/integration/E2E/UAT/QA |
| `15_RESEARCH_BENCHMARK_PROTOCOL.md` | Protokol eksperimen ilmiah |
| `16_OBSERVABILITY_RUNBOOK.md` | Logging, error handling, operational checks |
| `17_SETUP_FROM_ZERO.md` | Tutorial dari nol sampai online |
| `18_ROADMAP_BACKLOG.md` | Phase/sprint/backlog |
| `19_DEFINITION_OF_DONE.md` | Definition of Done per level |
| `20_TEAM_LEARNING_PLAN.md` | Kurikulum onboarding tim |
| `21_AI_OPERATING_MODEL.md` | Cara bekerja dengan AI secara aman |
| `22_PROMPT_LIBRARY.md` | Prompt siap pakai implementasi & verifikasi |
| `23_PHASE_GATES_CHECKLISTS.md` | Checklist exit gate tiap phase |
| `24_TROUBLESHOOTING.md` | Troubleshooting umum |
| `25_COST_GUARDRAILS.md` | Zero-budget guardrails |
| `26_GLOSSARY.md` | Istilah teknis |
| `27_SOURCE_REFERENCES.md` | Sumber resmi & source-of-truth |
| `28_COACHING_SEQUENCE.md` | Urutan bimbingan checkpoint tim |
| `29_HUMAN_REVIEW_GUIDE.md` | Cara manusia mengecek output AI |
| `30_UI_TEMPLATE_GUIDE.md` | Keputusan TailAdmin, download, cleanup, license & UI adoption |
| `31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md` | Pencegahan commit/push tidak sengaja ke main/testing, GitHub protection, local hooks & recovery |
| [32_RESEARCH_DECISIONS.md](docs/32_RESEARCH_DECISIONS.md) | RQ, scope, design eksperimen, metrics, dan keputusan OPEN |
| [33_ALGORITHM_SPECIFICATION.md](docs/33_ALGORITHM_SPECIFICATION.md) | NN, directed best-improvement 2-Opt, validator, fixtures, dan referensi ACO historis |
| [34_OSRM_DISTANCE_CONTRACT.md](docs/34_OSRM_DISTANCE_CONTRACT.md) | OSRM Table matrix, hashing/freeze, fairness dan reproducibility |
| `THIRD_PARTY_NOTICES.md` | Provenance/license third-party penting |

## Template tim

- [`templates/PULL_REQUEST_TEMPLATE.md`](templates/PULL_REQUEST_TEMPLATE.md)
- [`templates/FEATURE_TASK_TEMPLATE.md`](templates/FEATURE_TASK_TEMPLATE.md)
- [`templates/BUG_REPORT_TEMPLATE.md`](templates/BUG_REPORT_TEMPLATE.md)
- [`templates/ADR_TEMPLATE.md`](templates/ADR_TEMPLATE.md)
- [`templates/WORKLOG_TEMPLATE.md`](templates/WORKLOG_TEMPLATE.md)
- [`templates/VERIFICATION_REPORT_TEMPLATE.md`](templates/VERIFICATION_REPORT_TEMPLATE.md)

## Prinsip perubahan

Dokumen ini bukan “sekali jadi”. Jika ada keputusan arsitektur berubah:

1. buat ADR;
2. update dokumen terkait;
3. update `README.md` bila keputusan utama berubah;
4. jangan mengubah project invariant diam-diam melalui prompt AI;
5. perubahan scope penelitian harus melalui diskusi tim/dosen.
