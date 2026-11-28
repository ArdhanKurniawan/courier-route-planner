# MASTER GUIDE - Courier Route Planner

> **GENERATED / DERIVED DOCUMENT**
> **DO NOT EDIT AS PRIMARY SOURCE**
> If conflict exists, AGENTS.md + individual source documents + latest accepted ADR/human decision win. Follow the precedence and STOP rule in AGENTS.md for unresolved conflicts.

Derived from the source list below, in order. Bagian scope penelitian dan rujukan terdampak diperbarui 2026-11-28. Relative Markdown links are rebased to this repository root; fragment-only links point back to their source file. Source content otherwise remains unchanged (line endings normalized to LF).

Current administrative status: **Gate 1 CLOSED — 2026-10-24** after final human acceptance. Phase 1A–1C and Phase 2A are implemented on Testing. Phase 1C Order CRUD live integration and migration 0002 Development/Testing passed. The owner observed the synthetic Order and Map flow. Browser/security QA for the Phase 1C and 2A release passed based on the owner's Testing Preview evidence received on 2026-11-13. Gate 2 remains OPEN. [Gate 1 closure](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) · [Testing UAT](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)

Live Acceptance Phase 2B untuk Dummy Generator, Save & Regenerate, Orders, dan Map lulus di Testing pada 2026-11-15. Migrasi `0003` dan cleanup fixture terverifikasi di Testing. Part E.5 mengonfirmasi edit dan hapus generated Order. Owner mengonfirmasi kontrak GET detail Part E.6 di Testing pada 21 November 2026. Fault injection live `COMMIT_UNKNOWN` tetap **NOT TESTED**. Phase 2B di Production **NOT RELEASED** dan writer belum diaktifkan. Mode Production default `disabled`. Mode `recovery` membuka status dan rekonsiliasi ledger. Mode `enabled` memerlukan konfigurasi eksplisit, kesiapan database Production, dan persetujuan aktivasi. [Bukti Live Acceptance](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15) · [Bukti Part E.5 dan E.6](docs/14_TESTING_QA.md#25-kontrak-get-setelah-cleanup-phase-2b-part-e5) · [Kontrak writer Part E](docs/04_TECH_STACK_ADRS.md#addendum-part-e--production-safe-writer)

Production migrations `0001` and `0002` were applied and verified on 2026-11-13. The mysql2 and Drizzle runner from Testing baseline `eba494b` completed in one invocation with exit code `0`. A read-only check verified the ledger and schema. Release review and post-deployment smoke testing are pending. [Production migration evidence](docs/14_TESTING_QA.md#migrasi-production-dan-status-rilis-2026-11-13)

**Scope aktif — 2026-11-28.** Phase 4 Hybrid NN + 2-Opt selesai di Testing. Baseline NN dan hasil Hybrid berbagi frozen Benchmark Case serta OSRM matrix. ACO diarsipkan melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75). RQ dan rancangan evaluasi menunggu validasi akademik. Multi-Provider OSRM masih direncanakan. [Keputusan penelitian](docs/32_RESEARCH_DECISIONS.md) · [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

---

# SOURCE: README.md

# Courier Route Planner — Engineering & Research Documentation Pack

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

---

# SOURCE: AGENTS.md

# AGENTS.md — Mandatory AI Coding Agent Instructions

Dokumen ini **WAJIB dibaca AI coding agent sebelum mengubah kode**.

## 1. Project identity

Project: **Web Admin Courier Route Planner / Sistem Optimasi Rute Pengiriman Paket Berbasis Web**.

Problem utama:

```text
Depot → Customer → Customer → ... → Depot
```

Core problem adalah **multi-stop route sequencing / TSP-like closed tour**, bukan shortest-path A→B.

## 2. Hard invariants — jangan diubah tanpa persetujuan manusia

1. Scope saat ini adalah **Web Admin**, bukan aplikasi kurir realtime.
2. Depot adalah titik awal dan titik akhir.
3. Order/customer memiliki latitude dan longitude.
4. Dummy order harus dapat diedit.
5. Satu-satunya metode optimasi aktif dalam MVP adalah **Hybrid Nearest Neighbor + 2-Opt**. ACO ditunda sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).
6. Baseline NN dan hasil Hybrid memakai **input serta distance matrix frozen yang sama**.
7. OSRM bukan algoritma penelitian utama. OSRM Table Service adalah approved core input infrastructure untuk formal road-network distance matrix; Route/geometry terpisah dari optimizer.
8. Jangan mengganti problem menjadi Dijkstra/A* source-to-destination.
9. Formal research benchmark **tidak boleh bergantung pada runtime Vercel**; benchmark resmi dijalankan pada environment terkontrol dan dicatat.
10. Jangan memperlakukan latitude/longitude mentah sebagai Cartesian kilometer tanpa metode yang disetujui penelitian.
11. Formal matrix frozen dalam meter, directed/asymmetric, stable node order, tanpa unreachable pair, dengan input hash dan matrix hash. Jangan mengasumsikan symmetry atau menggunakan matriks berbeda untuk baseline NN dan hasil Hybrid.
12. NN deterministic: depot index 0, minimum directed cost, tie-break lowest node index. 2-Opt best improvement wajib full route recomputation pada reversal dan hanya menerima strict improvement; hasil tidak lebih buruk dari NN.
13. Evaluasi mencatat jarak NN awal, jarak hasil 2-Opt, perbaikan absolut/persentase, waktu komputasi, serta skalabilitas berdasarkan jumlah customer.
14. Ukuran dataset awal adalah 10, 25, dan 50 customer.
15. RQ revisi, research gap, jumlah dataset, repetisi, warm-up, dan metode statistik menunggu validasi akademik.
16. Algorithm timer mengecualikan OSRM, DB, HTTP/network, serialization, geometry generation, dan rendering. Pertahankan raw results, termasuk run gagal dan hasil dengan perbaikan kecil atau nol.

Kontrak penelitian wajib: [32 — Research Decisions](docs/32_RESEARCH_DECISIONS.md), [33 — Algorithm Specification](docs/33_ALGORITHM_SPECIFICATION.md), [34 — OSRM Distance Contract](docs/34_OSRM_DISTANCE_CONTRACT.md), serta [15 — Protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). Keputusan scope owner 2026-11-28 menggantikan rancangan comparison 2026-10-02 untuk MVP. Jejak historis tersedia pada dokumen penelitian.

## 3. Locked engineering stack

- Next.js App Router
- TypeScript strict
- Tailwind CSS
- TailAdmin Next.js Free sebagai baseline UI shell (Free/MIT source only)
- Leaflet + OpenStreetMap
- TiDB Cloud Starter
- Drizzle ORM
- `@tidbcloud/serverless`
- Zod validation
- Vitest
- Playwright
- GitHub + GitHub Actions
- Vercel Git Integration

Jika agent ingin menambah dependency, WAJIB jelaskan:

- masalah yang diselesaikan;
- mengapa built-in/stack existing tidak cukup;
- maintenance/security impact;
- size/runtime impact;
- apakah gratis/open-source.

Jangan menambah dependency hanya karena “lebih mudah”.


## 3A. UI template rules

- Baseline UI template adalah **TailAdmin Next.js Free** sesuai `docs/30_UI_TEMPLATE_GUIDE.md`.
- Gunakan hanya source Free/open-source; jangan mengambil TailAdmin Pro/paid asset.
- Template hanya presentation shell. Jangan mengubah domain architecture agar mengikuti demo template.
- Jangan menambah UI framework/template kedua tanpa approval manusia + ADR.
- Jangan menghapus third-party license/provenance notice.
- `apexcharts` / `react-apexcharts` dari upstream template **bukan approved core dependency**. Target cleanup adalah menghapusnya kecuali manusia menyetujui melalui ADR/license review.
- Jika chart dibutuhkan, prefer library berlisensi sederhana (mis. Recharts MIT) setelah task/ADR eksplisit.

## 4. Source-of-truth order

Jika ada konflik, gunakan prioritas:

1. `AGENTS.md`
2. keputusan eksplisit terbaru dari manusia
3. ADR yang accepted
4. `docs/02_PRODUCT_REQUIREMENTS.md`
5. `docs/03_SYSTEM_ARCHITECTURE.md`
6. `docs/08_DATABASE_DESIGN.md`
7. dokumen lain
8. asumsi agent

Jika masih konflik, **STOP dan laporkan konflik**. Jangan memilih diam-diam.

## 5. Mandatory pre-work audit

### Protected-branch safety gate

Sebelum membaca/merencanakan perubahan kode, jalankan:

```bash
git branch --show-current
git status --short
```

Jika current branch adalah `main` atau `testing` dan task membutuhkan perubahan kode: **STOP dan laporkan kepada manusia**. Jangan mengubah file, commit, atau push. Feature work harus dilakukan pada `feature/*`, `fix/*`, `hotfix/*`, atau `chore/*` sesuai task.

Lihat `docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md`.

Sebelum coding:

1. baca `AGENTS.md`;
2. baca task/issue;
3. baca file dokumentasi relevan;
4. inspect kode existing yang relevan;
5. inspect tests existing;
6. inspect schema/migration jika menyentuh DB;
7. tulis plan singkat;
8. identifikasi risk dan out-of-scope.

## 6. Change discipline

- Kerjakan **hanya scope task**.
- Jangan refactor besar tanpa kebutuhan task.
- Jangan rename massal tanpa alasan.
- Jangan mengubah format/API publik diam-diam.
- Jangan commit secret.
- Jangan hardcode credential.
- Jangan mengubah production data.
- Jangan menjalankan destructive migration tanpa approval manusia.
- Jangan push/merge/force-push kecuali manusia secara eksplisit meminta.

## 7. Code boundaries

Algoritma harus framework-independent.

**Benar:**

```text
Route Handler / Server Action
        ↓
Application Service
        ↓
Algorithm Module
        ↓
Pure input → pure-ish result
```

**Dilarang:**

```text
route.ts mencampur core solver, DB, dan UI
```

Algorithm module tidak boleh tahu tentang:

- React;
- Leaflet;
- HTTP request/response;
- Vercel;
- TiDB query;
- cookies/session.
- OSRM HTTP client;
- Drizzle/TiDB imports.

Algorithm domain menerima DistanceMatrix saja sebagai input geografis, ditambah parameter/seed. Matrix building/storage dan OSRM adapter ada di application/infrastructure, di luar core algorithm.

## 8. Algorithm correctness invariants

Setiap hasil closed tour harus memenuhi:

- mulai dari depot;
- berakhir di depot;
- setiap customer muncul tepat satu kali;
- tidak ada customer hilang;
- tidak ada customer duplikat;
- total distance dapat direkomputasi dari route + matrix;
- input tidak dimutasi secara tak terduga;
- directed cost digunakan pada seluruh edges termasuk return ke depot;
- 2-Opt asymmetric fixture dan best-improvement diuji;
- NN+2-Opt distance <= NN distance.

## 9. Database rules

- Semua mutation server-side divalidasi dengan Zod.
- Gunakan ORM/query parameterization; jangan concat SQL dari input user.
- Migration harus forward-safe.
- Eksperimen harus memakai immutable snapshot input (`benchmark_cases`/points).
- Frozen matrix disimpan konseptual pada `distance_matrices`; experiments mereferensikan snapshot/hash yang sama sesuai docs/08 dan docs/34. Jangan mengganti snapshot history dengan recomputation OSRM dari live orders.
- Edit order setelah benchmark tidak boleh mengubah sejarah eksperimen lama.
- Production migration harus punya rollback/mitigation plan.

## 10. Required checks after implementation

Sebelum validation, inspect scripts aktual di `package.json` dan status Phase 0 Foundation. Jangan mengarang command/script yang belum tersedia.

**SETELAH Phase 0 Foundation selesai**, normal contract mewajibkan:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

**SEBELUM Phase 0 Foundation selesai**, jika `typecheck` atau `test` belum tersedia:

- jalankan hanya scripts aktual yang tersedia dan relevan;
- laporkan missing scripts sebagai **FOUNDATION PREREQUISITE / GAP**, bukan PASS/FAIL command;
- jangan membuat script/dependency baru kecuali task memang Phase 0 Foundation atau secara eksplisit meminta setup testing/typecheck;
- jangan mengklaim typecheck/test PASS bila command belum tersedia.

Phase 0 tetap bertanggung jawab menyediakan lint/typecheck/test/build. Jika Phase 0 Foundation sudah dinyatakan selesai tetapi required script hilang, **STOP** dan laporkan sebagai **regression** atau **unmet prerequisite**.

Untuk perubahan algoritma, tambah:

- invariant tests;
- deterministic rerun test pada matriks identik;
- known small instance test;
- edge cases 0/1/2 customer sesuai contract;
- distance recomputation assertion.

Untuk DB:

- migration dry review;
- schema consistency;
- no production credential exposure.

## 11. Required completion report

Agent harus mengakhiri task dengan:

1. ringkasan pekerjaan;
2. daftar file berubah;
3. alasan desain penting;
4. command checks yang dijalankan;
5. hasil check PASS/FAIL;
6. manual verification yang masih perlu manusia lakukan;
7. risk/known limitation;
8. hal yang **tidak** dikerjakan.

Jangan mengatakan “selesai” bila build/test gagal.

## 12. Forbidden claims

Agent dilarang menyatakan:

- “production-ready” tanpa evidence checklist;
- “secure” tanpa security checks relevan;
- “optimal route” untuk heuristic/metaheuristic kecuali ada bukti optimum;
- “lebih cepat” tanpa benchmark;
- “lebih akurat” tanpa metric;
- “research gap belum pernah diteliti” tanpa literature evidence.

---

# SOURCE: CONTRIBUTING.md

# CONTRIBUTING.md

## Branch policy

- `main`: live/production-demo.
- `testing`: integration/testing branch.
- `feature/*`: fitur baru, dibuat dari `testing`.
- `fix/*`: bug non-production, dibuat dari `testing`.
- `hotfix/*`: bug kritis production, dibuat dari `main`.
- `chore/*`: tooling/docs/maintenance.

## Normal flow

```text
testing
  ↓
feature/* / fix/* / chore/*
  ↓
Pull Request
  ↓
testing
  ↓
integration test / QA
  ↓
Pull Request
  ↓
1 human approval
  ↓
main
```

## Aturan commit

Gunakan commit kecil dan fokus. Format yang dianjurkan:

```text
feat: add depot CRUD
fix: prevent duplicated route customer
refactor: extract distance matrix service
test: add two-opt invariant tests
docs: update TiDB setup guide
chore: configure lint script
```

## PR minimum

PR wajib memiliki:

- tujuan;
- scope;
- perubahan utama;
- screenshot untuk UI;
- evidence test;
- migration note jika DB berubah;
- risk;
- rollback note jika relevan.

Gunakan `templates/PULL_REQUEST_TEMPLATE.md`.

## Sebelum buka PR

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

Jangan mengandalkan “jalan di laptop saya”.

## Review rule

Reviewer mengecek:

1. correctness;
2. scope creep;
3. security;
4. test coverage yang masuk akal;
5. schema/migration safety;
6. UX regression;
7. algorithm invariants jika menyentuh routing;
8. tidak ada secret.

## Approval policy

### Pull Request ke `testing`

Tujuan `testing` adalah integration/testing branch.

Ketentuan:

- Pull Request wajib;
- human approval tidak diwajibkan;
- author tetap wajib melakukan self-review pada tab **Files changed** sebelum merge;
- seluruh automated CI checks wajib lulus setelah workflow CI tersedia;
- PR tidak boleh mengandung secret, credential, `.env`, atau perubahan di luar scope.

### Pull Request ke `main`

`main` adalah production/release branch.

Ketentuan:

- Pull Request wajib;
- minimal **1 human approval** wajib;
- author Pull Request tidak boleh menggantikan approval reviewer lain;
- approval lama harus dianggap tidak berlaku ketika terdapat commit baru yang mengubah PR;
- push terbaru harus sudah termasuk dalam review;
- seluruh unresolved review conversations harus diselesaikan sebelum merge;
- automated CI checks wajib lulus setelah workflow CI tersedia;
- merge hanya dilakukan setelah QA/release verification selesai.

## Merge strategy

Gunakan strategi berdasarkan jenis Pull Request:

### Feature / fix / chore → `testing`

Gunakan **Squash and Merge** sebagai default.

Tujuan:

- menjaga history `testing` tetap ringkas;
- beberapa commit kecil dari satu pekerjaan menjadi satu logical change;
- mempermudah rollback per fitur.

### `testing` → `main`

Gunakan **Merge Commit**, bukan Squash and Merge.

Tujuan:

- mempertahankan hubungan ancestry antara long-lived branch `testing` dan `main`;
- mencegah perubahan release lama muncul kembali sebagai diff pada release berikutnya;
- menjaga riwayat release mudah ditelusuri.

### Hotfix

Hotfix masuk ke `main` melalui Pull Request, kemudian perubahan wajib disinkronkan kembali ke `testing`.


## Protected branch safety

- Jangan commit/push langsung ke `main` atau `testing`.
- Aktifkan repository hooks dengan `git config core.hooksPath .githooks` setelah hooks tersedia.
- Semua perubahan masuk melalui PR sesuai `docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md`.

---

# SOURCE: THIRD_PARTY_NOTICES.md

# THIRD-PARTY NOTICES

Dokumen ini mencatat third-party source/template yang menjadi baseline atau dependency penting project.

## TailAdmin Next.js Free

- Product: TailAdmin Next.js Free Admin Dashboard
- Upstream repository: `https://github.com/TailAdmin/free-nextjs-admin-dashboard`
- Upstream version: `2.4.0`
- Upstream commit: `4fba02489c93171220c13cd2b44cc0161ff6d2a1`
- Upstream commit date: `2026-09-13 15:49:09 +0600`
- License: MIT
- Local license copy: `licenses/TAILADMIN-MIT.txt`
- Purpose: UI/admin dashboard baseline
- Adoption status: Free edition only

### Adoption notes

The upstream template is used as a presentation/UI baseline only.

Project architecture, domain model, routing algorithms, database design, Git workflow, and research methodology remain governed by this repository's own documentation.

UI template cleanup was verified locally on 2026-10-02. The application retains the Free edition shell patterns and reusable UI primitives. Ecommerce, chart, demographic map, calendar, profile/auth and showcase demos, their mock data and unused public demo assets were removed. The original source revision and MIT notice above remain applicable to retained template source.

## ApexCharts

Historical provenance: the adopted TailAdmin snapshot included `apexcharts` / `react-apexcharts`. Both packages and their demo source usage were removed during UI template cleanup on 2026-10-02; `package.json`, `package-lock.json`, and `npm ls` confirm their absence from the current application.

Project decision:

- **NOT APPROVED sebagai core dependency**;
- current application: removed, no replacement chart library installed;
- jika penggunaan diusulkan, lakukan license review + ADR terlebih dahulu.

Reason: current ApexCharts uses a revenue-based/community licensing model; project memilih dependency licensing yang lebih sederhana untuk baseline Rp0.

## Recharts

- Status: optional/future; belum otomatis dipasang.
- Upstream: https://github.com/recharts/recharts
- License: MIT according to upstream repository.
- Intended use: possible charts for research/benchmark result visualization after explicit task/ADR.

## clean-code project skill

- Upstream: [sickn33/agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills/tree/main/skills/clean-code).
- Project skill: [SKILL.md](.agents/skills/clean-code/SKILL.md), with upstream provenance retained.
- License: [upstream MIT notice](licenses/AGENTIC-AWESOME-SKILLS-MIT.txt).
- Scope: agent guidance for project work.

---

# SOURCE: docs/00_START_HERE.md

# 00 — START HERE

Dokumen ini untuk anggota tim yang **belum paham Next.js, Vercel, dan TiDB**.

## Jangan mulai dengan coding algoritma

Urutan aman project:

```text
Pahami konsep
→ pilih/adopsi TailAdmin Free baseline
→ setup local
→ repo & branch
→ Vercel skeleton
→ TiDB dev/testing/prod
→ CRUD kecil end-to-end
→ map
→ freeze snapshot + road validation + OSRM Table matrix + hash/freeze
→ NN
→ 2-Opt
→ Run Optimization, Experiments, Results, Export
→ benchmark
→ QA
→ production demo
```

Jika langsung mengerjakan pipeline optimasi sebelum foundation stabil, debugging akan tercampur antara framework, database, deployment, dan algoritma.

## Pembagian pemahaman

Kalian hanya perlu memahami empat lapisan:

### 1. Next.js

Aplikasi web full-stack.

```text
Browser
  ↓
Next.js UI
  ↓
Next.js server code
  ↓
TiDB
```

### 2. Vercel

Tempat aplikasi Next.js di-build dan dijalankan online.

```text
GitHub push
   ↓
Vercel build
   ↓
Preview / Production URL
```

### 3. TiDB

Database SQL terkelola yang kompatibel dengan banyak pola MySQL.

```text
Next.js server
   ↓
Drizzle
   ↓
TiDB
```

### 4. GitHub

Source control dan workflow kolaborasi.

```text
feature/* → testing → main
```

## Tiga environment

Target kita:

| Environment | Fungsi | Database |
|---|---|---|
| Local Development | coding di laptop | TiDB Dev |
| Preview/Testing | integrasi & review | TiDB Testing |
| Production | demo/live stabil | TiDB Production |

Jika free quota TiDB berubah, lihat fallback di `25_COST_GUARDRAILS.md`.

## Cara memakai AI

AI tidak boleh langsung diberi prompt “buat semua project”.

Gunakan pola:

```text
AUDIT → PLAN → IMPLEMENT → VERIFY → HUMAN CHECK → MERGE
```

Lihat:

- `21_AI_OPERATING_MODEL.md`
- `22_PROMPT_LIBRARY.md`
- `23_PHASE_GATES_CHECKLISTS.md`

## Daily workflow anggota tim

1. tarik branch `testing` terbaru;
2. buat branch fitur;
3. baca task dan AC;
4. minta AI audit bila perlu;
5. coding kecil bertahap;
6. jalankan checks;
7. push feature branch;
8. cek Vercel Preview;
9. buka PR ke `testing`;
10. review;
11. merge bila gate lulus.

## Research contract yang wajib dibaca

- [32 — Research Decisions](docs/32_RESEARCH_DECISIONS.md): working RQ, main experiment dan OPEN decisions.
- [33 — Algorithm Specification](docs/33_ALGORITHM_SPECIFICATION.md): NN deterministik dan 2-Opt asymmetric-safe.
- [34 — OSRM Distance Contract](docs/34_OSRM_DISTANCE_CONTRACT.md): formal input memakai frozen directed OSRM road-network matrix dalam meter.
- [15 — Protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md) memuat proposal evaluasi NN awal dan hasil Hybrid pada 10, 25, dan 50 customer.

RQ, gap, jumlah dataset, repetisi, warm-up, dan metode statistik menunggu validasi akademik. ACO diarsipkan sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

Status implementasi aktual ada di [README](README.md#current-implementation-status). Target arsitektur dan checklist bukan evidence implementasi selesai.


## UI template baseline

Sebelum bootstrap UI, baca `docs/30_UI_TEMPLATE_GUIDE.md`. Project memakai **TailAdmin Next.js Free** sebagai baseline shell; Free edition only.

---

# SOURCE: docs/01_PROJECT_CHARTER.md

# 01 — PROJECT CHARTER

## 1. Nama sementara

**Sistem Optimasi Rute Pengiriman Paket Berbasis Web**

## 2. Problem statement

Admin yang harus mengatur banyak tujuan pengiriman dapat menghasilkan urutan kunjungan yang zig-zag, bolak-balik, atau memiliki total perjalanan lebih panjang jika penentuan urutan dilakukan manual. Sistem ditujukan untuk membantu admin menghasilkan dan membandingkan urutan kunjungan customer dari satu depot, mengunjungi seluruh customer, lalu kembali ke depot.

## 3. Model masalah

```text
DEPOT
  ↓
Customer ?
  ↓
Customer ?
  ↓
...
  ↓
DEPOT
```

Fokus adalah **sequence of visits**, bukan shortest path satu pasangan node.

## 4. In-scope MVP

- konfigurasi depot;
- generate dummy order;
- CRUD/edit dummy order;
- latitude/longitude customer;
- map marker depot/customer;
- scenario dataset;
- seeded dummy generation;
- frozen directed OSRM Table road-network distance matrix, meter, input/matrix hash;
- Nearest Neighbor;
- best-improvement 2-Opt dengan full directed route recomputation;
- evaluasi NN awal dan hasil Hybrid pada frozen Benchmark Case serta matriks yang sama;
- total distance;
- execution time;
- route sequence;
- result history;
- map polyline titik-ke-titik;
- export hasil eksperimen minimal CSV;
- testing dan production environment.

## 5. Out-of-scope MVP

- aplikasi/mobile kurir;
- GPS realtime;
- turn-by-turn navigation;
- live traffic;
- proof of delivery;
- chat/WhatsApp customer;
- pembayaran;
- fleet payroll;
- multi-depot VRP;
- dynamic vehicle capacity;
- optimization menggunakan paid map API;
- integrasi ACO Classical Ant System yang ditunda sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

## 6. Constraints

- tim paling familiar PHP/MySQL, tetapi stack dipilih Next.js + TiDB;
- tim masih pemula Next.js/Vercel/TiDB;
- budget infrastruktur: **Rp0**;
- domain sendiri tersedia;
- project akademik S1;
- waktu dan maintainability lebih penting daripada arsitektur kompleks;
- teknologi harus sebisa mungkin free/open-source.

## 7. Technical success criteria

MVP dianggap berhasil bila:

1. aplikasi dapat diakses pada environment testing dan production;
2. data dev/testing/prod tidak tercampur;
3. dummy order dapat dibuat dan diedit;
4. map menampilkan depot dan customer;
5. NN+2-Opt menghasilkan closed tour valid;
6. baseline NN menghasilkan closed tour valid;
7. jarak NN dan Hybrid dihitung dengan matriks dan identitas snapshot yang sama;
8. hasil jarak dapat diverifikasi ulang;
9. execution time tercatat;
10. perbaikan absolut dan persentase dapat ditelusuri ke dua jarak tersebut;
11. CI lulus sebelum release;
12. tidak ada secret di Git;
13. production DB tidak digunakan oleh preview branch.

## 8. Research success criteria

- eksperimen reproducible;
- input snapshot immutable;
- seed dicatat;
- algorithm parameter dicatat;
- git commit SHA dicatat;
- environment benchmark dicatat;
- jarak sebelum/sesudah, besaran perbaikan, dan runtime dapat dianalisis menurut jumlah customer;
- hasil route dapat direkonstruksi.

Ukuran awal adalah 10, 25, dan 50 customer. RQ dan rincian rancangan evaluasi, termasuk jumlah dataset, repetisi, dan analisis, masih memerlukan validasi akademik. [Research decisions](docs/32_RESEARCH_DECISIONS.md) · [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)

OSRM adalah input infrastructure, bukan algoritma penelitian. Geometry terpisah; timer formal hanya algorithm execution pada environment terkontrol, tanpa OSRM/DB/network/serialization/geometry/rendering.

## 9. Non-goals

Project ini tidak mencoba membuktikan heuristic/metaheuristic menghasilkan optimum global kecuali ada benchmark exact/best-known yang mendukung klaim tersebut.

Gunakan istilah:

- “rute yang dihasilkan”;
- “lebih pendek pada skenario X”;
- “best observed solution”;

bukan “rute paling optimal” tanpa bukti optimum.

---

# SOURCE: docs/02_PRODUCT_REQUIREMENTS.md

# 02 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

## 1. Persona utama

**Admin Route Planner**: pengguna yang menyiapkan data order/customer, menentukan scenario, menjalankan optimasi, membandingkan hasil, dan melihat route pada map.

## 2. Core user journey

```text
Admin buka dashboard
→ pilih/atur depot
→ buat scenario
→ generate/import/edit customer
→ validasi titik
→ freeze benchmark snapshot + OSRM Table directed matrix + hash/freeze
→ run Hybrid NN + 2-Opt dan rekam baseline NN awal
→ lihat perbaikan rute
→ lihat route di map
→ simpan/export hasil
```

## 3. Functional requirements

### FR-001 Depot management

Admin dapat:

- membuat depot;
- mengubah nama/alamat/lat/lng;
- memilih depot aktif untuk scenario;
- menampilkan marker depot.

**Acceptance criteria:**

- latitude [-90, 90];
- longitude [-180, 180];
- perubahan tervalidasi server-side;
- depot tidak dapat dihapus jika melanggar referential rule yang disepakati.

### FR-002 Scenario management

Scenario memiliki minimal:

- nama;
- depot;
- distribution pattern;
- customer count;
- min/max radius;
- generation seed;
- status draft/frozen bila diperlukan.

### FR-003 Dummy generator

Primary generation pattern untuk main experiment adalah random. Engineering generator boleh mendukung pattern berikut; clustered/circular/directional hanya optional/additional experiment, bukan mandatory primary experiment atau core novelty:

- random;
- clustered;
- circular;
- directional.

Requirement:

- seed sama → dataset sama;
- hasil dapat diedit setelah dibuat;
- generator tidak boleh membuat koordinat invalid;
- regenerate harus meminta konfirmasi jika menimpa data.

### FR-004 Order/customer CRUD

Minimal field:

- order code;
- customer name;
- address;
- latitude;
- longitude;
- source (`dummy`/`manual`).

Owner-approved Phase 1C contract (2026-11-01): every Order belongs to exactly one Scenario. Order code is canonical uppercase, at most 64 Unicode characters after normalization, unique within that Scenario with case-insensitive and accent-insensitive comparison. The same code may exist in another Scenario. Manual API creation fixes source=manual; source and Scenario association cannot be changed by editing. Future trusted generator-created dummy Orders remain editable while preserving source=dummy. Scenario deletion is blocked while Orders reference it. Scenario customer_count is configuration, never an Order quota or an automatically updated actual count.

### FR-005 Map

Map harus:

- menampilkan depot;
- menampilkan customer;
- membedakan marker depot/customer;
- menampilkan sequence number setelah optimasi;
- menampilkan polyline route;
- menampilkan attribution OpenStreetMap.

### FR-006 Distance matrix

- matrix dibentuk dari frozen benchmark case melalui road validation + OSRM Table Service sesuai [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md);
- unit meter, NxN termasuk depot index 0, directed/asymmetric diterima tanpa asumsi symmetry;
- diagonal 0, finite nonnegative values, null/unreachable ditolak, dan zero off-diagonal dilaporkan;
- stable node order, input hash, matrix hash, provider/profile/version metadata;
- freeze immutable matrix sebelum formal run. Baseline NN dan hasil Hybrid memakai snapshot/hash identik dengan actual provider provenance.

### FR-007 NN + 2-Opt

- NN deterministic menghasilkan initial closed tour dari depot=0, minimum directed cost, tie-break lowest node index;
- 2-Opt hanya menerima route valid;
- 2-Opt tidak boleh menghilangkan customer;
- best-improvement 2-Opt reverse candidate segment dan recompute FULL directed route distance; symmetric-only delta shortcut dilarang;
- accept strict improvement saja, depot fixed, hasil final distance <= NN initial distance, sesuai [docs/33](docs/33_ALGORITHM_SPECIFICATION.md).

### FR-008 Deferred — ACO

Nomor ini dipertahankan untuk jejak historis. Classical Ant System diarsipkan sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

### FR-009 Benchmark evaluation

Run Optimization dan Experiments menargetkan satu pipeline Hybrid yang mencatat jarak baseline NN dan jarak akhir pada Benchmark Case serta frozen matrix yang sama. Research Mode memakai Research Provider Lock. Ukuran awal 10, 25, dan 50 customer. Jumlah dataset, repetisi, warm-up, dan metode statistik menunggu validasi akademik. [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)

Simpan input hash, matrix ID/hash, node order, actual provider provenance, versi algoritma, rute, jarak, runtime, dan status attempt.

### FR-010 Results

Tampilkan total jarak NN awal, jarak Hybrid, perbaikan absolut/persentase, runtime, dan urutan kunjungan. Hasil eksperimen mendukung ringkasan skalabilitas dan perbaikan menurut jumlah customer, sesuai metode yang disetujui.

### FR-011 Export

Minimal CSV untuk hasil benchmark.

## 4. Non-functional requirements

### NFR-001 Security

- no secret in browser bundle;
- no production DB credential on Preview;
- server-side validation;
- parameterized DB access;
- auth required sebelum aplikasi public mutation digunakan secara terbuka.

### NFR-002 Reproducibility

- dataset seed;
- input snapshot;
- commit SHA;
- parameter snapshot.

### NFR-003 Maintainability

- algoritma terpisah dari Next.js/DB/UI;
- TypeScript strict;
- small modules;
- migration tracked.

### NFR-004 Performance

Tidak menetapkan SLA enterprise. Target MVP:

- UI CRUD responsif untuk <= 100 customer;
- algoritma tidak memblok UI client karena dijalankan server/benchmark runner;
- formal benchmark dilakukan terkontrol.

### NFR-005 Accessibility

- form label jelas;
- keyboard usable;
- color bukan satu-satunya indikator;
- table comparison memiliki header semantik.

## 5. Requirement traceability

Setiap feature task harus mencantumkan FR/NFR yang disentuh agar review tidak menjadi “feeling-based”.

---

# SOURCE: docs/03_SYSTEM_ARCHITECTURE.md

# 03 — SYSTEM ARCHITECTURE

## 1. Architecture style

**Modular monolith full-stack Next.js**.

Kita sengaja tidak memakai microservice pada MVP.

```text
Browser
  │
  ▼
Next.js App Router
  ├─ Server Components
  ├─ Client Components (hanya bila interaktif/browser API)
  ├─ Route Handlers / Server Actions
  ├─ Application Services
  ├─ Routing Algorithms
  └─ Data Access (Drizzle)
             │
             ▼
        TiDB Cloud
```

## 2. Key architectural boundaries

### UI layer

Tanggung jawab:

- rendering;
- form UX;
- map interaction;
- client state lokal yang benar-benar perlu.

Tidak boleh:

- menyimpan DB credential;
- menjalankan formal research benchmark;
- berisi implementasi core solver.

### Server/API layer

Tanggung jawab:

- validation;
- authorization;
- orchestration;
- database mutation;
- memanggil services.

### Domain/application layer

Tanggung jawab:

- scenario freeze;
- benchmark orchestration;
- route validation;
- statistics;
- business rules.

### Algorithm layer

Tanggung jawab:

- distance matrix operation;
- NN;
- best-improvement 2-Opt.

Input/output harus plain typed structures. Algorithm domain menerima DistanceMatrix sebagai input solver aktif; tidak boleh import `next/*`, React, Leaflet, Drizzle/TiDB, atau OSRM HTTP client. Road validation, matrix construction/storage, dan hashing ditangani application/infrastructure.

## 3. Core flow — create scenario

```text
Form
→ Zod validation
→ Scenario service
→ Drizzle
→ TiDB
→ revalidate UI
```

## 4. Core flow — benchmark

```text
Editable Scenario
      ↓ FREEZE
Immutable Benchmark Case
      ↓
Road-network validation + OSRM Table adapter (infrastructure)
      ↓
Validated frozen directed matrix (meter, input hash, matrix hash)
      ↓
Hybrid solver: baseline NN → best-improvement 2-Opt
      ↓
Validated route + initial/final distance + improvement + runtime
      ↓
Experiments → Results → Export
```

## 5. Research reproducibility boundary

Scenario adalah **editable working dataset**.

Benchmark case adalah **immutable scientific snapshot**.

Jangan menjalankan formal comparison langsung dari mutable `orders` lalu menganggap hasil dapat direproduksi.

```text
Scenario #12 (editable)
      ↓ Freeze
Benchmark Case #37 (immutable)
      ├─ depot snapshot
      ├─ customer snapshots
      ├─ input_hash
      ├─ provider/profile/version
      └─ distance_matrices snapshot + matrix_hash + stable node order
```

## 6. Map architecture

Leaflet adalah client-side dependency.

Recommended:

```text
Server Component page
  ↓ pass serializable data
Client Map Component (`'use client'`)
  ↓
Leaflet
```

Jangan import Leaflet langsung dari Server Component karena bergantung pada browser DOM.

## 7. OSRM infrastructure and optimizer boundary

Gunakan abstraction:

```text
UI/API → Application → Algorithm Domain (matrix → NN baseline + Hybrid result)
              │
              └→ Matrix Builder / Storage → OSRM Table adapter
```

dan terpisah:

```text
Optimizer sequence → RouteGeometryProvider → OSRM Route geometry → Leaflet
```

DistanceProvider adalah port infrastructure untuk produksi matrix, bukan dependency algoritma. OSRM Table merupakan core formal input sesuai [ADR-012](docs/04_TECH_STACK_ADRS.md#adr-012--osrm-road-network-distance-matrix-for-formal-research-benchmark). Geometry boleh menyusul sebagai pekerjaan visualisasi terpisah.

Baseline NN dan hasil Hybrid memakai matrix hash, values, dan node order identik. NN deterministik dari Depot indeks 0 dengan lowest-index tie. Best-improvement 2-Opt menghitung ulang seluruh biaya berarah setiap kandidat. [Kontrak algoritma](docs/33_ALGORITHM_SPECIFICATION.md)

Formal runner terkontrol mengukur hanya solver call, termasuk initialisasi state algoritma. OSRM/DB/HTTP/network/serialization/geometry/rendering, external validation, dan hash verification di luar timer. Main design dan repetitions mengikuti [protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). Diagram adalah target architecture; current implementation ada di [README](README.md#current-implementation-status).

**Rencana Multi-Provider OSRM.** Just Routing Free menjadi primary dan OSRMPlus Free menjadi secondary. FOSSGIS bersifat opsional sambil menunggu jawaban operator. Operational Mode dirancang dengan eligibility, capability, quota, cooldown, failover dan failback. Research Mode dirancang dengan explicit Research Provider Lock. Setiap frozen matrix berasal dari satu provider dan menyimpan actual provider provenance. Kegagalan provider terkunci menghentikan generasi. OpenRouteService berada di luar pilihan. Kesiapan masing-masing provider masih perlu diverifikasi. [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

## 8. Failure boundaries

- DB failure → tampilkan error yang aman; jangan kehilangan form state bila memungkinkan.
- algorithm validation failure → fail closed; jangan simpan route invalid.
- solver run failure → catat status dan alasan gagal pada attempt sebelum menghitung ringkasan.
- migration failure → stop deployment path, jangan coba “fix otomatis” di production.

## 9. Architecture quality attributes

Prioritas:

1. correctness;
2. reproducibility;
3. maintainability;
4. security;
5. simplicity;
6. performance;
7. extensibility.

Bukan prioritas:

- distributed system sophistication;
- premature caching;
- microservices;
- event bus;
- Kubernetes.

---

# SOURCE: docs/04_TECH_STACK_ADRS.md

# 04 — TECH STACK & ARCHITECTURE DECISION RECORDS

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## ADR-001 — Next.js App Router + TypeScript

**Status:** Accepted

### Context

Tim belum berpengalaman dengan Next.js tetapi memilih Vercel + TiDB. Next.js memiliki integrasi first-class di Vercel dan dapat menangani UI + server-side code dalam satu repository.

### Decision

Gunakan **Next.js App Router + TypeScript strict**.

### Consequences

Positive:

- satu full-stack repo;
- preview deployment mudah;
- type safety;
- cocok Vercel.

Negative:

- learning curve React/Server Components;
- tim PHP perlu mengubah mental model.

Mitigation: `05_NEXTJS_FOR_PHP_DEVS.md` + learning plan.

---

## ADR-002 — Vercel sebagai hosting

**Status:** Accepted

### Decision

Gunakan Vercel Git Integration.

- `main` → Production.
- non-production branches → Preview.
- `testing` diperlakukan sebagai stable Preview branch dan diberi branch-specific env/domain jika tersedia.

### Important

Formal research benchmark tidak boleh bergantung pada runtime Vercel; jalankan pada environment terkontrol yang dicatat. Vercel tetap untuk aplikasi/demo.

---

## ADR-003 — TiDB Cloud Starter

**Status:** Accepted

Alasan:

- SQL relational;
- familiar bagi tim MySQL;
- serverless driver untuk environment modern;
- current free quota cocok project akademik;
- integrasi dengan Vercel tersedia.

Constraint:

- TiDB bukan MySQL identik 100%; gunakan supported SQL subset dan uji compatibility.

---

## ADR-004 — Drizzle ORM + TiDB serverless driver

**Status:** Accepted

Alasan:

- typed schema;
- dekat dengan SQL;
- official TiDB tutorial tersedia;
- tidak terlalu “magic”.

---

## ADR-005 — npm, bukan menambah package manager baru

**Status:** Accepted

Next.js docs merekomendasikan pnpm pada tutorial, tetapi untuk tim yang sedang belajar banyak teknologi baru, baseline project menggunakan **npm** untuk mengurangi cognitive overhead.

Semua developer harus menggunakan lockfile yang sama (`package-lock.json`) dan `npm ci` pada CI.

---

## ADR-006 — Node.js 24.x

**Status:** Accepted, review annually

Per 2026-09-26, Vercel mendukung dan menjadikan Node 24 LTS default untuk project baru. Project pin major Node `24.x` agar local dan Vercel konsisten.

Jika environment kampus/laptop tidak mendukung, jangan downgrade sepihak; buat ADR baru.

---

## ADR-007 — Modular monolith

**Status:** Accepted

Tidak ada microservice algorithm/database pada MVP.

---

## ADR-008 — Three data environments

Target:

- TiDB Dev;
- TiDB Testing;
- TiDB Production.

Keputusan manusia Phase 0D-3A mempertahankan tiga independent TiDB resources, tanpa shared Dev/Testing/Production fallback. Quota/spending akun wajib diverifikasi manusia sebelum provisioning. Perubahan isolation membutuhkan keputusan manusia dan ADR baru.

Status 2026-10-11: Dev LIVE/established; Testing LIVE, migrated once dan verified; Production LIVE pada independent Starter AWS Tokyo, initial migration exactly once, schema/ledger verified. [Production live evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Ini realisasi ADR-008; Vercel belum integrated, main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED, Phase 0D/Gate 1 OPEN.

---

## ADR-009 — Auth sebelum public mutation

Auth bukan bagian penelitian, tetapi Web Admin yang exposed ke internet tidak boleh membiarkan mutation anonim.

Rencana P1: Auth.js + provider yang disepakati tim; alternatif paling sederhana adalah GitHub OAuth dengan allowlist anggota.

Boleh defer saat local-only foundation. Wajib sebelum custom production domain dibuka untuk mutation publik.

---

### MVP supersession — owner decision 2026-10-25

The original GitHub OAuth preference above remains historical. The owner now prioritizes one environment-configured administrator using username/password; GitHub OAuth is DEFERRED. Auth-before-public-mutation and server authorization remain mandatory.

Selected local implementation: iron-session 9.0.1 for sealed cookie sessions, @node-rs/argon2 2.2.2 for library Argon2id verification, and @upstash/ratelimit 2.2.0 + @upstash/redis 1.39.0 for a shared login-attempt counter. No custom crypto, auth tables, registration, multi-user management or reset feature. NextAuth Credentials and Better Auth were evaluated in the preparation plan; neither is installed. Library/native-build and dependency checks do not replace actual runtime verification.

Owner-approved session duration is an absolute 12 hours (43200 seconds) from successful login, with no rolling/sliding/activity renewal or remember-me. Server checks context, credential version and exact expiry on every protected request. Logout deletes the browser cookie; a copied stateless cookie may survive until the original expiry. No Redis session registry is introduced.

Trade-offs: the MVP now takes custody of a password hash; separate per-environment credentials/secret and private human setup are required. The shared limiter adds service availability/quota/cost concerns and a global-bucket login-denial risk. Service provisioning, private setup, Testing DB integration and release remain separately authorized. Missing configuration/service or limiter timeout fails closed, never becomes anonymous access. This decision authorizes the MVP direction/local implementation only; it does not claim deployed authentication PASS.

## ADR-010 — OSRM bukan MVP core

**Status:** Superseded oleh [ADR-012](docs/04_TECH_STACK_ADRS.md#adr-012--osrm-road-network-distance-matrix-for-formal-research-benchmark), 2026-10-02.

**Historical decision (tidak berlaku sebagai instruksi aktif):** OSRM hanya future/supporting untuk road geometry atau road-network distance experiment bila penelitian membutuhkannya.

Alasan supersession: keputusan manusia terbaru menetapkan OSRM Table sebagai core infrastructure input formal. Geometry tetap concern terpisah dan OSRM tetap bukan research algorithm. History ini dipertahankan untuk audit.


## ADR-011 — TailAdmin Next.js Free sebagai UI template baseline

**Status:** Accepted

### Context

Tim belum familiar dengan Next.js dan membutuhkan admin shell yang dapat di-download, gratis, dan cocok dengan Next.js + TypeScript + Tailwind.

### Decision

Gunakan **TailAdmin Next.js Free** dari repository resmi sebagai baseline presentation/UI.

Rules:

- Free edition only;
- upstream repository menyatakan MIT License;
- provenance/source revision dicatat;
- template tidak boleh menentukan domain architecture;
- e-commerce/demo content dibersihkan;
- Pro/paid assets dilarang;
- jangan menambah template kedua.

### Dependency licensing guardrail

TailAdmin upstream dapat membawa ApexCharts. Current ApexCharts menggunakan community/revenue-based licensing. Agar baseline project Rp0 dan legal model sederhana, `apexcharts`/`react-apexcharts` **tidak menjadi core dependency** dan ditargetkan dihapus saat template cleanup.

Jika chart diperlukan untuk hasil penelitian, kandidat awal adalah **Recharts (MIT)** melalui task/ADR terpisah.

Detail: `docs/30_UI_TEMPLATE_GUIDE.md`.

---

## ADR-012 — OSRM Road-Network Distance Matrix for Formal Research Benchmark

**Status:** Accepted
**Date:** 2026-10-02
**Authority:** Keputusan eksplisit manusia pada task corrective documentation + research contract sync.

**Addendum scope — 2026-11-28.** Keputusan MVP mengganti comparison ACO di bawah dengan baseline NN dan hasil Hybrid NN + 2-Opt pada matriks yang sama. Persyaratan frozen directed OSRM Table dan pemisahan geometry tetap berlaku. Rencana Multi-Provider OSRM dan Research Provider Lock dicatat sebagai target. Paragraf keputusan 2026-10-02 dipertahankan sebagai riwayat. [Research decisions](docs/32_RESEARCH_DECISIONS.md) · [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

### Context

ADR-010 menunda OSRM dan dokumen sebelumnya mengarahkan formal input pada distance methodology yang belum dikunci. Penelitian sekarang memerlukan identical road-network input untuk comparison NN+2-Opt vs ACO, serta input yang bisa diaudit ulang meski layanan jalan berubah.

### Decision

Gunakan OSRM Table Service sebagai approved core input infrastructure untuk membuat **frozen directed/asymmetric distance matrix dalam meter**. Validate routability, stable node order, values dan no unreachable pair; simpan input hash serta matrix hash sebelum formal run. Kedua algoritma harus menerima exact matrix snapshot yang sama.

### Scope and distinctions

- OSRM Table adapter + matrix builder/storage adalah infrastructure, bukan research algorithm.
- Algorithm domain menerima matrix + params/seed saja: deterministic NN → best-improvement asymmetric-safe 2-Opt vs Classical Ant System.
- OSRM Route/geometry menerima optimizer sequence untuk Leaflet; visualisasi tidak mengubah matrix/cost penelitian dan boleh dikerjakan kemudian.
- Formal timer hanya algoritma pada environment terkontrol; mengecualikan OSRM request, DB, HTTP/network, serialization, geometry, dan rendering.
- ADR ini tidak memilih public vs local/self-hosted endpoint, final numeric ACO parameters, atau mengimplementasikan adapter/migration.

### Consequences

Directed costs mengharuskan full route recomputation untuk reversal 2-Opt dan directed pheromone ACO. Matrix harus disimpan immutable; koordinat saja tidak cukup untuk mereproduksi input jika road network/profile berubah. Storage/provenance dan provider failure handling bertambah. Null/unreachable tidak boleh diganti metric lain.

OSRM distance bukan otomatis mathematical shortest-distance path. Provider/profile/version harus dicatat beserta keterbatasan endpoint. Lihat [OSRM contract](docs/34_OSRM_DISTANCE_CONTRACT.md).

### Why ADR-010 was superseded

Framing OSRM sebagai future untuk seluruh fungsi tidak lagi sesuai approved formal research input. Pemisahan input infrastructure, optimization algorithm, dan geometry membuat peran baru ini jelas tanpa mengganti core TSP-like problem.

### Implementation follow-up

Matrix foundation berada sebelum algorithm integration pada Phase 3. Conceptual storage ada di [database design](docs/08_DATABASE_DESIGN.md); protocol di [docs/15](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md); specification di [docs/33](docs/33_ALGORITHM_SPECIFICATION.md). Tidak ada actual DB migration dalam sinkronisasi dokumentasi ini.

---

## ADR-013 — mysql2 as Drizzle Kit Migration CLI Dev-Only Adapter

Status: Accepted, keputusan manusia Phase 0C Stage 1, 2026-10-04.

Context: stable Drizzle Kit `0.31.11` memakai driver MySQL CLI untuk migration; aplikasi tetap `Next.js → Drizzle ORM → @tidbcloud/serverless → TiDB Cloud`. Source/package terpasang dan baseline audit memverifikasi bahwa adapter runtime HTTP bukan selector CLI Kit yang didukung.

Decision: `mysql2 3.24.5` diizinkan sebagai **dev dependency saja** untuk Drizzle Kit. Runtime dependencies yang disetujui: `drizzle-orm 0.45.3`, `@tidbcloud/serverless 0.3.0`, `zod 4.6.5`; dev tooling: `drizzle-kit 0.31.11`, `mysql2 3.24.5`.

Rules:

- Runtime Next.js mengikuti batas dev-only ini di luar [pengecualian terbatas Phase 2B Part C](docs/04_TECH_STACK_ADRS.md#addendum-phase-2b-part-c--koneksi-transaksi-khusus-dummy-generator). Client Components dan pool TCP global berada di luar pengecualian.
- Dedicated Dev migration credential memakai ignored `.env.migrations.local`; Testing tooling 0D-3A memakai ignored `.env.migrations.testing.local` dan explicit Testing guard/config. Migrator terpisah dari credential aplikasi; TLS certificate verification aktif. Current 0D-3B: independent Testing resource dan separate app/migrator private env sudah tersedia; initial apply dilakukan sekali setelah human approval, read-only live verification PASS. [Testing live evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md).
- Generate/check offline; apply Dev, Testing atau Production hanya sesudah review target/history/SQL dan explicit human approval. Testing initial apply memakai **YES APPLY TESTING MIGRATION**; Production initial apply memakai approval terpisah **YES APPLY PRODUCTION MIGRATION**, exact command sekali, retry 0. Dedicated Production config/guard, separate private credentials dan verified TLS mengikuti [live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). `db:push` dilarang; jangan mengulang initial apply.
- Tidak ada migration otomatis pada install/ci/build/start/dev/routes/Actions/Vercel, atau production migration automation.
- Kit lama membawa dua transitive loader deprecated dan empat temuan moderate tambahan pada full audit; runtime audit 0. Ini dicatat sebagai limitation tooling, tanpa audit fix/override.

Alternative: custom HTTP migrator ditolak untuk foundation karena menambah runner dan beban pengujian khusus.

Resource sequence yang disetujui: **Dev-first**; Dev telah diprovision manusia dan koneksi HTTP/TCP-TLS diverifikasi read-only, Testing sebelum integration/Preview Phase 0D, Production sebelum controlled rollout. Target ADR-008 tetap tiga independent Starter resources, tanpa shared fallback. Stage 1 hanya `depots`. Initial migration sudah diterapkan sekali oleh manusia pada Dev; ledger dan schema live cocok dengan artifact lokal. [Live evidence](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Phase 0C CLOSED/PR #9, final independent verification PASS; Gate 1 OPEN.

### Addendum Phase 2B Part C — koneksi transaksi khusus Dummy Generator

**Status:** Desain writer disetujui owner. PoC loopback 6/6 sebelumnya membuktikan perilaku klien pada simulasi. Konektivitas runtime, Save & Regenerate, dan verifikasi ledger lulus di Testing dengan otorisasi owner. [Bukti Live Acceptance](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

**Keputusan:** Pengecualian ADR-013 berlaku untuk writer batch Save & Regenerate dan jalur status operasi melalui facade Promise `mysql2` pada server-side Node.js. Setiap transaksi membuka koneksi khusus dan menjalankan perintah secara berurutan. Implementasi memakai koneksi tanpa pool global. Drizzle ORM dan `@tidbcloud/serverless` menangani pembacaan CRUD dan mutasi Order manual melalui HTTP. `mysql2` tetap menjadi dependency runtime untuk writer.

**Koneksi dan preflight:** Writer memakai target environment yang disetujui dan principal APPLICATION dengan privilege minimum. Verifikasi sertifikat dan hostname menggunakan `rejectUnauthorized: true` dan `verifyIdentity: true`. GET status operasi yang terautentikasi membuktikan koneksi dari runtime Preview Testing melalui pembacaan ledger. Part D menghapus jalur diagnosis sementara setelah penerimaan live di Testing.

**Kontrak writer**

1. Validasi sesi admin, Origin, ID Scenario, parameter generator, dan bentuk preview revision serta konfirmasi sebelum memperoleh koneksi. Kunci baris Scenario dengan transaksi pesimistis, lalu baca dan kunci Depot yang dirujuk dan semua Order dummy milik Scenario dalam urutan ID. Gunakan current reads. Semua writer batch wajib memakai lock Scenario yang sama, termasuk ketika dataset awal kosong karena TiDB tidak menyediakan gap lock untuk kondisi tersebut.
2. Hitung ulang eligibility, koordinat `random-v1`, dan revision di server. Preview harus memperoleh state Scenario, Depot, dan Order dummy dari satu pembacaan konsisten. Preview dan save memakai serialisasi kanonik yang sama untuk versi generator, parameter, state Scenario/Depot, dan Order dummy yang relevan, termasuk perubahan pada dummy yang diedit. Tolak revision usang, konfirmasi jumlah yang tidak cocok, atau identitas yang tidak konsisten sebelum DML. Nilai `customer_count` tetap mengikuti konfigurasi Scenario.
3. Hapus hanya baris dummy yang terverifikasi, dengan predikat Scenario, `source = 'dummy'`, dan ID yang ditinjau. Validasi jumlah baris terpengaruh. Insert pengganti sebagai `dummy` dengan kode deterministik dan verifikasi jumlah insert. Gunakan parameter SQL atau ORM dan constraint unik `(scenario_id, order_code)` sebagai pengaman terakhir untuk benturan kode, termasuk dengan Order manual yang dibuat bersamaan. Seluruh perubahan berhasil bersama setelah `COMMIT`. Kegagalan statement atau validasi hasil sebelum commit memicu rollback pada sesi yang sama jika transport masih dapat digunakan. Batasi waktu koneksi, lock, query, commit, rollback, dan penutupan. Putuskan socket yang dimiliki jika perintah masih tertunda saat timeout atau transport tidak dapat digunakan. Catat hanya kategori aman dan bedakan rollback terkonfirmasi dari rollback yang belum bisa dikonfirmasi.
4. Baca kembali ID Order hasil insert dengan current read sebelum `COMMIT`. Validasi set lengkap dengan ID BIGINT presisi penuh, tanpa mengasumsikan ID berurutan. Konfirmasi `COMMIT` tetap berlaku jika penutupan socket kemudian gagal. Jika hasil `COMMIT` tidak terkonfirmasi, pertahankan error utama, tutup koneksi, dan hentikan percobaan. Baca dataset lewat koneksi terpisah dalam satu snapshot konsisten. Kecocokan set ID khusus percobaan dan isi Order yang diharapkan memberi bukti positif bahwa pengganti tersimpan. Jika snapshot masih menunjukkan dataset lama, sudah berubah lagi, atau hasil baca tidak meyakinkan, status tetap belum diketahui. Percobaan baru memerlukan rekonsiliasi, preview baru, dan konfirmasi eksplisit. Tidak ada retry mutasi otomatis.

**Bukti Testing:** Konektivitas Preview, Save & Regenerate, preservasi Order manual, isolasi terhadap Scenario pembanding, dan cleanup fixture berdasarkan ID diterima owner. Pengujian transaksi terisolasi terdahulu mencakup rollback setelah INSERT ditolak dan konflik kunci antarkoneksi. Fault injection `COMMIT_UNKNOWN` belum dijalankan pada runtime live karena mekanisme terisolasi tidak tersedia. Evaluasi keterbatasan ini sebelum promosi Production. [Bukti Live Acceptance](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

### Amendemen Part C — Status Operasi Persisten

Owner menyetujui migrasi additive `0003_dummy_order_operations` untuk disiapkan secara offline. UUID operasi adalah primary key. `active_scenario_id` memakai FK restriktif dan unique constraint nullable untuk memblokir satu Scenario selama hasil belum diverifikasi. Riwayat terminal menyimpan UUID dan versi per Scenario untuk mencegah replay. Riwayat memakai ID Scenario asli tanpa menahan penghapusan Scenario setelah verifikasi.

Reservasi dan hash dataset awal di-commit sebelum mutasi Order. Transaksi batch memakai lock Scenario yang sama, memeriksa ulang reservasi dan revision, lalu menyimpan hash dataset pengganti dan jumlah Order bersama DELETE dan INSERT. Hash mencakup urutan, ID presisi penuh, dan seluruh isi Order dummy. ACK di server tetap meninggalkan reservasi aktif agar kehilangan respons HTTP dapat direkonsiliasi. Verifikasi eksplisit memakai koneksi terpisah dan current read di bawah lock yang sama, lalu melepas reservasi hanya jika bukti commit atau rollback cocok. Timeout dan restart tidak membuka blokir. Versi persistennya juga mengusangkan preview lama setelah rollback dengan dataset yang identik.

Edit dan hapus Order dummy di Development/Testing memakai writer TCP yang memegang lock Scenario dan memeriksa ledger sebelum mutasi. Order manual dan pembacaan CRUD tetap memakai Drizzle HTTP. Jalur TCP menolak `NO_BACKSLASH_ESCAPES` sebelum statement berparameter dikirim. Migrasi 0003 dan TCP/TLS Preview lulus di Testing setelah jalur tulis dari deployment lama diisolasi. Fault injection `COMMIT_UNKNOWN` tetap menjadi keterbatasan bukti live.

### Addendum Part E — Production-Safe Writer

Part E dan E.1 adalah kandidat lokal. Phase 2B di Production **NOT RELEASED** dan writer Production belum diaktifkan. Addendum ini menetapkan perilaku kandidat setelah Part C. [Bukti verifikasi offline](docs/14_TESTING_QA.md#24-verifikasi-lokal-phase-2b-part-e-dan-e1)

**Konfigurasi dan akses.** `DUMMY_GENERATOR_PRODUCTION_MODE` hanya berlaku di Production. Mode `recovery` atau `enabled` memerlukan `APP_ENV=production`, `VERCEL=1`, `VERCEL_ENV=production`, dan `VERCEL_TARGET_ENV=production` jika variabel terakhir tersedia. Nilai mode kosong atau tidak dikenal, atau indikator Production yang tidak konsisten, menghasilkan `disabled`. Development dan Testing tetap mengikuti guard environment dan target yang berlaku.

| Mode | GET status / PATCH rekonsiliasi ledger | POST Preview dan Save/Regenerate | PUT/DELETE Order dummy |
|---|---|---|---|
| `disabled` (default) | Ditolak | Ditolak | Ditolak |
| `recovery` | Diizinkan untuk operasi yang sudah tercatat. PATCH hanya dapat mencatat hasil rekonsiliasi yang terbukti. | Ditolak | Ditolak |
| `enabled` | Diizinkan | Diizinkan | Diizinkan melalui transaksi dengan guard ledger |

Semua handler memerlukan sesi admin. POST, PATCH, PUT, dan DELETE juga memeriksa Origin. Koneksi mysql2 memvalidasi target database logis, sertifikat TLS dan hostname, database aktif, serta kecocokan `CURRENT_USER()` dan grant APPLICATION pada sesi. Identitas resource database fisik dari deployment Production kandidat masih **NOT VERIFIED** dan memerlukan verifikasi terpisah sebelum aktivasi.

**Mutasi Order.** CRUD manual memakai Drizzle HTTP. Edit dan hapus menggunakan predikat Scenario, ID, dan `source = 'manual'` saat statement dijalankan. Edit dan hapus dummy memakai predikat `source = 'dummy'` pada koneksi transaksi mysql2 yang mengunci Scenario dan memeriksa operasi ledger aktif sebelum menulis. Reservasi batch, perubahan status, dan rekonsiliasi menggunakan kunci Scenario yang sama. Operasi aktif memblokir edit dan hapus dummy agar bukti dataset tetap dapat direkonsiliasi.

**Recovery batch.** Setelah hasil COMMIT ambigu, reservasi yang belum terselesaikan tetap memblokir mutasi dummy. Pembacaan independen di bawah kunci membandingkan jumlah dan hash dataset, termasuk ID dan isi baris, dengan bukti ledger sebelum melepas reservasi. Jika buktinya belum konklusif, blokir tetap berlaku. PUT/DELETE dummy melaporkan kehilangan respons COMMIT atau ROLLBACK sebagai `MUTATION_OUTCOME_UNKNOWN` tanpa fallback ke HTTP. Writer tidak melakukan retry mutasi otomatis. Fault injection `COMMIT_UNKNOWN` live belum diuji.

**Aktivasi Production.** Migrasi `0003` memerlukan persetujuan owner terpisah. Verifikasi ledger migrasi dan schema lengkap, termasuk foreign key restriktif dan unique constraint pada `active_scenario_id`, sebelum menggunakan writer atau rekonsiliasi di Production. Isolasi jalur tulis deployment lama, termasuk endpoint pada URL langsung. Aktivasi `enabled` memerlukan persetujuan tersendiri setelah verifikasi. Gunakan `recovery` untuk menghentikan mutasi dummy baru sambil menyelesaikan operasi yang tertunda. [Checklist aktivasi dan rollback](docs/12_CI_CD_RELEASE.md#checkpoint-aktivasi-writer-phase-2b)

---

# SOURCE: docs/05_NEXTJS_FOR_PHP_DEVS.md

# 05 — NEXT.JS FOR PHP DEVELOPERS

Dokumen ini menerjemahkan konsep yang familiar dari PHP ke Next.js.

## 1. Mental model

PHP klasik:

```text
Request → index.php/controller → query DB → render HTML → response
```

Next.js App Router:

```text
Request/navigation
→ route/page/layout
→ Server Component / Route Handler / Server Action
→ DB/service
→ React output/JSON
```

## 2. Perbandingan konsep

| PHP/MVC | Next.js App Router |
|---|---|
| route config | folder/file routing di `src/app` |
| controller | Route Handler / Server Action / server function |
| view/template | React Server/Client Component |
| model/repository | `src/db` + service/repository functions |
| middleware | `proxy.ts`/framework middleware pattern sesuai versi + auth guards |
| `.env` | `.env.local` + Vercel Environment Variables |
| composer | npm |
| `vendor/` | `node_modules/` |
| `composer.lock` | `package-lock.json` |
| session | cookies/Auth.js/server session |

## 3. Server Component vs Client Component

### Server Component — default

Gunakan untuk:

- fetch DB;
- render list/table;
- logic yang tidak butuh browser API;
- menjaga secret di server.

### Client Component

Tambahkan `'use client'` hanya jika perlu:

- event handler kompleks;
- `window`/DOM;
- Leaflet;
- interactive local state.

**Anti-pattern:** membuat seluruh halaman `'use client'` karena terasa lebih mudah.

## 4. Route Handlers

Mirip endpoint controller:

```text
src/app/api/scenarios/route.ts
```

Bisa memiliki `GET`, `POST`, dsb.

Gunakan bila butuh API HTTP jelas, integration, atau client fetch.

## 5. Server Actions

Cocok untuk mutation dari form React tanpa membuat endpoint manual untuk semua hal. Namun jangan memasukkan business logic langsung ke action. Action tetap memanggil service.

## 6. Data fetching

Default thinking:

- bila data hanya perlu untuk render server → fetch di Server Component;
- bila mutation form → Server Action atau Route Handler;
- bila map interaktif butuh data → server fetch lalu pass typed props ke Client Component.

## 7. Error handling

Gunakan boundary Next.js seperti:

- `error.tsx`;
- `not-found.tsx`;
- validation errors yang eksplisit;
- server logs untuk unexpected exception.

Jangan `catch` semua error lalu return “success=false” tanpa log/trace.

## 8. TypeScript yang wajib dipahami dulu

Tim tidak perlu langsung ahli semua TS. Fokus:

1. primitive types;
2. `type` dan `interface`;
3. union type;
4. optional property;
5. generics dasar;
6. async/Promise;
7. narrowing;
8. `unknown` vs `any`.

Rule: `any` bukan solusi default.

## 9. React minimal yang wajib

- component;
- props;
- state;
- event handler;
- conditional rendering;
- list rendering + key;
- controlled form hanya bila perlu;
- effect hanya bila ada side-effect client.

## 10. Anti-pattern untuk tim baru

- semua komponen client;
- fetch DB dari browser;
- expose `DATABASE_URL` via `NEXT_PUBLIC_*`;
- business logic di JSX;
- `useEffect` untuk data yang bisa server-fetch;
- global state library sebelum benar-benar perlu;
- route handler berisi algorithm core;
- mengabaikan TypeScript error dengan `as any`.

## 11. Latihan onboarding

Sebelum core project, setiap anggota idealnya mampu:

1. buat page `/hello`;
2. buat Server Component;
3. buat Client Component counter;
4. buat Route Handler `/api/health`;
5. buat satu table TiDB `learning_notes`;
6. insert/select via Drizzle;
7. deploy feature branch dan buka Preview URL.

Baru kemudian mengambil task core.

---

# SOURCE: docs/06_VERCEL_GUIDE.md

# 06 — VERCEL GUIDE FOR BEGINNERS

## 1. Apa itu Vercel?

Vercel adalah platform deployment yang sangat terintegrasi dengan Next.js.

Dalam project ini, Vercel bertugas:

- build Next.js;
- menjalankan server-side functions;
- melayani static assets;
- memberi Preview URL per branch/PR;
- production deployment dari `main`;
- menyimpan environment variables;
- custom domain.

## 2. Apa yang terjadi saat push?

```text
git push origin feature/map
        ↓
GitHub
        ↓
Vercel Git Integration
        ↓
Build
        ↓
Preview deployment
```

Merge `testing` → `main`:

```text
main updated
   ↓
Production deployment
```

## 3. Production vs Preview

- Production: branch `main`.
- Preview: branch selain production, termasuk `testing` dan `feature/*`.

Kita menggunakan `testing` sebagai stable integration Preview branch.

## 4. Branch-specific configuration

Vercel mendukung Preview Environment Variables dan override per Git branch. Gunakan agar `testing` dapat diarahkan ke TiDB Testing tanpa menyentuh production.

Policy:

- Production env `DATABASE_URL` → TiDB Production.
- Preview default `DATABASE_URL` → TiDB Testing.
- Local Development → TiDB Dev via `.env.local`.

## 5. Domain

Rencana:

```text
route.example.com          → Production/main
testing-route.example.com  → branch testing
```

Jangan gunakan domain production untuk testing.

## 6. Preview branch feature

Feature preview memakai TiDB Testing secara default. Karena beberapa feature preview bisa hidup bersamaan, gunakan data scenario yang diberi owner/tag dan jangan mengandalkan satu row global mutable.

Untuk schema migration besar, koordinasikan terlebih dahulu.

## 7. Environment variable rule

Secret:

- `DATABASE_URL`
- `AUTH_SECRET` bila auth aktif
- OAuth credentials bila digunakan

Tidak boleh memakai prefix `NEXT_PUBLIC_` kecuali nilainya memang aman untuk browser.

Setelah mengubah env var di Vercel, lakukan redeploy bila diperlukan.

## 8. Logs

Jika Preview gagal:

1. buka Deployment;
2. cek build logs;
3. cek missing environment variables;
4. cek Node version;
5. cek build command;
6. cek runtime exception logs bila build sukses tetapi request gagal.

## 9. Node version

Baseline project: **Node 24.x**.

Set:

- `package.json` engines;
- Vercel Project Settings Node.js Version = 24.x.

Jangan biarkan laptop satu anggota 20.x, CI 22.x, dan Vercel 24.x tanpa alasan.

## 10. Vercel is not the research benchmark machine

Vercel bagus untuk application behavior. Tetapi formal comparison execution time harus dijalankan pada environment terkontrol, karena serverless environment dapat memiliki variasi cold/warm state dan resource scheduling.

## 11. Minimum Vercel verification

Setelah setup:

- [ ] main deploy sukses;
- [ ] feature branch menghasilkan Preview;
- [ ] Preview tidak terhubung production DB;
- [ ] main terhubung production DB;
- [ ] health endpoint sukses;
- [ ] custom domain production valid;
- [ ] testing branch/domain valid bila dikonfigurasi;
- [ ] env secret tidak tampil di browser bundle.

---

# SOURCE: docs/07_TIDB_GUIDE.md

# 07 — TiDB GUIDE FOR A MYSQL-FAMILIAR TEAM

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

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

Stable Drizzle Kit CLI memakai `mysql2` sesuai [ADR-013](docs/04_TECH_STACK_ADRS.md#adr-013--mysql2-as-drizzle-kit-migration-cli-dev-only-adapter). Pembacaan CRUD memakai adapter HTTP. [Addendum Phase 2B Part C](docs/04_TECH_STACK_ADRS.md#addendum-phase-2b-part-c--koneksi-transaksi-khusus-dummy-generator) mendokumentasikan pengecualian untuk writer batch Dummy Generator dan jalur status operasinya.

### Preflight TCP pada Testing Preview Phase 2B Part C

Owner memverifikasi koneksi pada baseline Testing `287ec06` setelah migrasi 0003. GET status operasi dummy yang terautentikasi mengembalikan HTTP 200 dengan `data: null` untuk ID Scenario probe. Jalur ini membaca ledger melalui koneksi mysql2 dengan verifikasi TLS. Part D menghapus endpoint diagnostik sementara, modulnya, dan tes khususnya. Writer batch dan jalur status operasi tetap memakai mysql2 sebagai dependency runtime. [Bukti Live Acceptance](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

## 3. Environment design

Target tiga instance:

```text
route-planner-dev
route-planner-testing
route-planner-production
```

**Dev-first:** offline foundation dan independent offline verification PASS. Manusia telah membuat Dev dan menerapkan initial migration sekali. Verifikasi read-only 2026-10-04: application HTTP read/readiness, migrator TCP/TLS SELECT 1, ledger 1 entry dan live depots schema PASS. [Dev live report](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Phase 0C CLOSED/PR #9, final independent verification PASS. Pada 0D-3B (2026-10-10), independent Testing Starter `route-planner-testing` di AWS Tokyo diprovision dengan spending limit 0; migration APPLIED ONCE dan live verification PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Target akhir tiga independent Starter resources tetap ADR-008, tanpa shared-instance fallback.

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

**Current Phase 1C path:** `npm run db:migrate:testing` memakai `scripts/migrate-testing.mjs` dan runner mysql2/Drizzle bersama. Runner memverifikasi chain dan hostname TLS sebelum query migrasi. `drizzle.testing.config.ts` kini khusus tooling offline. Migration `0002` dan post-apply verification Testing telah PASS. [Evidence dan status integrasi](docs/14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

**Snapshot historis Phase 0D-3A/3B:**

Testing migration tooling prepared locally. `drizzle.testing.config.ts` reuse offline config dan pure `getTestingMigrationCredentials`; exact APP_ENV=testing, parsed DB `courier_route_planner_testing`, TLS `rejectUnauthorized: true`. Parser hardened yang sama menolak invalid authority/path/encoding/query/fragment; error generic tanpa credential. Tidak ada trim/default/fallback. Dev helper/config/script tetap Dev-only.

Manual command `npm run db:migrate:testing` memakai Node 24 `--env-file=.env.migrations.testing.local`; application credential terpisah pada `.env.testing.local`. Kedua file sudah disimpan manusia secara privat pada 0D-3B dan tetap ignored. Inherited shell variables mengalahkan env-file; hapus inherited APP_ENV/DATABASE_URL pada child environment sebelum memuat satu file yang dituju. DB name sendiri tidak membuktikan resource identity.

0D-3A tooling sudah merged melalui PR #14. Pada 0D-3B, provider identity + authenticated role fingerprints membuktikan Testing berbeda dari Dev dan kedua roles menunjuk Testing yang sama. App mendapat SELECT/INSERT/UPDATE/DELETE; migrator CREATE/SELECT/INSERT, hanya pada exact Testing DB (underscore pada grant pattern di-escape), tanpa elevated global privileges atau GRANT OPTION. Human approvals **YES PROVISION TESTING RESOURCE** dan **YES APPLY TESTING MIGRATION** tercatat; database kosong diverifikasi sebelum satu kali apply. Ledger berisi satu raw SQL hash/timestamp journal; sole application table `depots` sesuai source/SQL/snapshot, read aplikasi dan health/readiness PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Jangan menjalankan migration ulang untuk idempotence test. Saat error pada apply berikutnya, inspect ledger/information_schema/partial DDL dan tentukan remediation dengan approval terpisah. [Tooling evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md).

### Production migration tooling — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). [Tooling history](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md) dan [preflight](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_PREFLIGHT_REPORT.md) tetap dated evidence.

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
- simpan frozen OSRM distance matrix sekali sebagai immutable snapshot dan referensikan dari experiments; jangan request/recompute matrix untuk setiap run karena road network dapat berubah (lihat [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md));
- batasi export/run abuse dengan auth dan server validation.

---

# SOURCE: docs/08_DATABASE_DESIGN.md

# 08 — DATABASE DESIGN

**Current source status — 2026-11-01:** Source `depots` + `scenarios` sudah merged ke Testing melalui PR #31 pada `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`. Migration `0001_scenarios` Development/Testing beserta schema/FK/index verification telah PASS pada checkpoint sebelumnya; tidak ada apply atau SQL baru pada task dokumentasi ini. Post-merge Quality Gate PASS dan stable Testing Preview READY. Laporan core CRUD owner bersifat OWNER-OBSERVED agregat; detail Browser QA dan batas cleanup ada di [assessment Testing](docs/14_TESTING_QA.md#19-phase-1b-testing-post-merge-closure-assessment-2026-11-01). Physical runtime SQL identity NOT VERIFIED; FK concurrency race belum diuji. Production migration 0001/release masih memerlukan approval terpisah. Gate 1 CLOSED; Gate 2 OPEN. Paragraf foundation di bawah tetap snapshot historis sebelum Scenario.

**Conceptual target design only.** Pengecualian aktual: **depots saja** di `src/db/schema.ts` dan generated migration `drizzle/0000_dear_rictor.sql`, offline independently verified dan sudah diterapkan sekali pada Dev, Testing (approved 0D-3B), serta Production (approved Checkpoint B, 2026-10-11). Dev LIVE/established; Testing LIVE/migrated once/verified; Production LIVE pada independent Starter, migration invocation 1/retry 0/exit 0. Read-only evidence setiap environment memastikan delapan kolom, PK/index dan masing-masing satu ledger entry cocok dengan source/SQL; BOOLEAN direpresentasikan TiDB sebagai `tinyint(1)` default 1. Production memiliki tepat `depots` dan runner ledger `__drizzle_migrations`, depots row count 0. Semua tabel/relasi lain tetap future conceptual target. Sinkronisasi 2026-10-02 menambahkan frozen matrix storage; Editable Scenario → Immutable Benchmark Case tetap dipertahankan. Phase 0C CLOSED/final independent verification PASS; Vercel NOT integrated/Preview preflight NOT READY; main foundation promotion belum dilakukan/main behavior deferred; Phase 0D/Gate 1 OPEN. [Dev evidence](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md); [Testing evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md); [Production evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Closure hanya memakai evidence tersimpan, tanpa DB connection atau migration baru.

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

Phase 1C implements Order CRUD. Migration `0002_orders` passed in Development and Testing, with Testing ledger/schema verified after apply. Production apply requires separate approval. [Phase 1C evidence](docs/14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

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

`input_hash` dibuat dari canonical serialized ordered depot+customer snapshots + relevant input configuration sesuai [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md). Formal distance_metric adalah OSRM road-network distance, canonical meter; coordinate_method mencatat input geographic coordinates dan routability procedure, bukan raw-degree Cartesian distance.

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

Migrasi `0005_distance_matrices` menambahkan penyimpanan append-only dengan FK `RESTRICT` ke Benchmark Case. UUID request unik per case mencegah dua snapshot pada replay request yang sama. Generasi ulang dengan UUID baru membuat row baru, meski hash kontennya identik. Indeks case dan ID mendukung paginasi riwayat. Pemeriksaan detail dan recovery menghitung ulang hash serta memeriksa node terhadap Benchmark Case tersimpan. Penerapan migrasi ini telah diverifikasi di Testing. [Kontrak dan aktivasi provider](docs/34_OSRM_DISTANCE_CONTRACT.md)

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

Service hanya menyimpan kode kegagalan solver yang diizinkan dengan identitas input terverifikasi. Metrik dan route points kosong pada failure. Persentase berstatus `NULL` pada sukses dengan baseline nol. Timestamp UTC mencatat awal pemanggilan service optimasi dan penyelesaian outcome sebelum penyimpanan. `execution_time_ms` hanya waktu Hybrid dari Phase 6A dan diberi label `operational-demo`. Warm-up, measured roles, dan formal benchmark runner berada di tahap berikutnya. [Kontrak solver](docs/33_ALGORITHM_SPECIFICATION.md#6-output-and-routevalidator)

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

---

# SOURCE: docs/09_REPO_STRUCTURE.md

# 09 — REPOSITORY STRUCTURE

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

Target struktur (belum seluruhnya tersedia; lihat [current implementation](README.md#current-implementation-status)). Ini panduan dokumentasi, bukan instruksi membuat folder/source pada task sync:

```text
.
├── AGENTS.md
├── CONTRIBUTING.md
├── README.md
├── package.json
├── package-lock.json
├── next.config.ts
├── tsconfig.json
├── eslint.config.*
├── drizzle.config.ts
├── drizzle.dev.config.ts  # legacy Kit config; active Dev apply uses runner below
├── drizzle.testing.config.ts  # explicit Testing apply only, guarded; initial applied once
├── drizzle.production.config.ts  # explicit Production apply only, guarded; initial applied exactly once
├── drizzle/              # actual generated SQL + meta journal/snapshot
├── .env.example
├── .gitignore
├── scripts/
│   └── migrate-development.mjs  # explicit Dev-only mysql2 TLS + official Drizzle migrator
├── src/
│   ├── app/
│   │   ├── (admin)/
│   │   │   ├── dashboard/
│   │   │   ├── depots/
│   │   │   ├── scenarios/
│   │   │   ├── experiments/
│   │   │   └── results/
│   │   ├── api/
│   │   │   ├── health/
│   │   │   ├── ready/    # actual readiness; Dev/Testing HTTP and Production local handlers verified
│   │   │   └── ...
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── config/
│   │   ├── navigation.ts
│   │   ├── env.ts          # pure APP_ENV parser; health call-site
│   │   └── db-env.ts       # pure Zod DB URL parser + explicit Dev/Testing/Production CLI guards
│   ├── components/
│   │   ├── ui/
│   │   ├── forms/
│   │   ├── tables/
│   │   └── map/
│   ├── db/
│   │   ├── client.ts       # actual lazy server-only HTTP client
│   │   ├── readiness.ts    # actual SELECT 1 connectivity service
│   │   ├── schema.ts       # actual depots ONLY
│   │   └── repositories/   # future CRUD; absent in Stage 1
│   ├── domain/
│   │   ├── routing/
│   │   └── experiments/
│   ├── lib/
│   │   ├── validation/
│   │   ├── security/
│   │   └── utils/
│   └── types/
├── scripts/
│   ├── seed-dev.ts
│   ├── benchmark.ts
│   └── verify-env.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── e2e/
├── docs/
└── .github/
    ├── workflows/
    │   └── quality.yml       # actual Quality / Quality Gate; remote testing verified
    └── pull_request_template.md
```

## Domain routing structure

Phase 0C CLOSED/PR #9 merged ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`; [final independent verification PASS](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md). Initial migration sudah Dev-applied oleh manusia, ledger/live schema dan connectivity diverifikasi read-only. Test-only `server-only` fixture/alias mempertahankan production marker. Real `.env.local` dan dedicated `.env.migrations.local` sudah dibuat manusia, keduanya ignored dan tidak menjadi source artifact. Folder domain/application/E2E dalam target ini tetap belum diimplementasikan.

Phase 0D-1 menyediakan tepat satu actual workflow [`.github/workflows/quality.yml`](.github/workflows/quality.yml). CI quality-only untuk PR/push testing/main; tidak deploy, query DB, atau migrate. Remote CI dan required-check configuration VERIFIED; testing behavioral enforcement VERIFIED, main required-check behavioral proof CLOSED/VERIFIED. `.github/pull_request_template.md` pada diagram tetap target, bukan file yang dibuat stage ini. Lihat [CI contract](docs/12_CI_CD_RELEASE.md).

```text
src/domain/routing/
├── types.ts
├── route-validator.ts
├── distance/
│   ├── types.ts
│   └── matrix-validator.ts
├── nn/
│   └── nearest-neighbor.ts
└── two-opt/
    └── two-opt.ts
```

## Rule of dependency direction

### Actual Phase 1B source — 2026-10-31

`src/app/(admin)/scenarios/page.tsx` dan `src/app/api/scenarios/{route.ts,[id]/route.ts}` memakai existing server-side admin boundary. HTTP helper `src/lib/http/scenario-api.ts` → `src/application/scenarios/scenario-service.ts` → `src/db/repositories/scenario-repository.ts` → lazy application DB. DTO/Zod contracts berada di `src/lib/validation/scenario.ts`; UI di `src/components/scenarios/`.

`src/db/schema.ts` kini memiliki source depots + scenarios; migration `drizzle/0001_scenarios.sql` beserta snapshot/journal telah diterapkan dan diverifikasi pada Development/Testing melalui approval terpisah, bukan SQL baru pada pembaruan ini. Source di atas merged ke Testing melalui PR #31 pada `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`; post-merge Quality Gate PASS dan stable Preview READY. Unit fixtures bersifat sintetis/offline; integration Scenario adalah runner live terpisah yang hanya boleh memakai Testing APPLICATION setelah approval. Route Scenario sudah keluar dari placeholder `plannedModules`. Core Browser CRUD dilaporkan OWNER-OBSERVED agregat, dengan detail PENDING pada [assessment Testing](docs/14_TESTING_QA.md#19-phase-1b-testing-post-merge-closure-assessment-2026-11-01). Order, Generator, Map, freeze dan algoritma tetap future target; Production migration/release belum diotorisasi.

```text
UI/API → application → algorithm domain (DistanceMatrix + params/seed)
             └→ infrastructure adapters / repositories
```

Algorithm domain tidak boleh import dari:

```text
next/*
react
leaflet
@tidbcloud/*
drizzle-orm
OSRM HTTP client
```

## Application and OSRM infrastructure target

```text
src/
├── application/
│   ├── scenarios/       # editable scenario → immutable benchmark case
│   └── benchmark/       # matrix builder/storage orchestration, hash checks, runner
└── infrastructure/
    └── routing/
        └── osrm/
            ├── osrm-client.ts
            ├── osrm-table-provider.ts
            └── osrm-geometry-provider.ts
```

DistanceProvider port dan OSRM HTTP implementation berada di luar algorithm core. Table provider menghasilkan frozen directed road-network matrix dalam meter; geometry provider menangani visualisasi setelah sequence tersedia. Matrix validator dan route validator di domain adalah pure operations. Storage implementation boleh menggunakan repository `src/db/` melalui application; domain tidak import DB. Kontrak: [docs/33](docs/33_ALGORITHM_SPECIFICATION.md), [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md).

## Testing migration tooling — Phase 0D-3A

`drizzle.testing.config.ts` dan manual `db:migrate:testing` tersedia, memakai pure Testing guard dan existing offline history. `tests/unit/db-migration.test.ts` memeriksa exact guard/TLS/parser rejection dan cross-env isolation; tests lama dipertahankan. Tooling 0D-3A merged/PR #14; pada 0D-3B Testing PROVISIONED, migration APPLIED ONCE setelah checkpoint approval, live ledger/schema/app read/health/readiness PASS. Manusia telah menyimpan `.env.testing.local`/`.env.migrations.testing.local` dengan credential berbeda; keduanya ignored dan tidak ditampilkan pada struktur tracked. Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). [Tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md); [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md).

## Production migration tooling — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. Separate `drizzle.production.config.ts`, pure `getProductionMigrationCredentials`, manual `db:migrate:production` dan offline `tests/unit/db-production-migration.test.ts` tersedia. Runtime schema/client/readiness dan sole migration history unchanged. Private Production app/migrator files sudah disimpan manusia, ignored dan bukan tracked source. Approved initial apply invocation 1/retry 0/exit 0; ledger satu row dan depots parity PASS. Local unchanged handlers PASS memakai app credential; public deployed HTTP belum diverifikasi. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md); [tooling history](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md); [guard/approval contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d).

## Naming

- file TS: `kebab-case.ts`;
- React component: file konsisten `kebab-case.tsx`, exported component PascalCase;
- database: `snake_case`;
- TS properties: `camelCase`;
- constants: `UPPER_SNAKE_CASE` bila benar-benar constant.

## Phase 1C local Order source — 2026-11-01

Protected page: src/app/(admin)/orders/page.tsx. UI: src/components/orders/order-manager.tsx and order-form.tsx. Nested API lives under the existing Scenario [id] directory: src/app/api/scenarios/[id]/orders/route.ts and orders/[orderId]/route.ts; [id] represents scenarioId, without introducing a conflicting Next slug. API helper src/lib/http/order-api.ts uses the existing auth/Origin/body/environment guards, then application/orders/order-service.ts and db/repositories/order-repository.ts. Zod/DTOs are in lib/validation/order.ts. All identifiers remain strings at HTTP boundaries. Scenario repository adds only an Order reference precondition; existing authentication/database client/dependencies are unchanged.

Migration `0002_orders`, snapshot and journal append are versioned with Order source. The migration passed in Development and Testing. `tests/integration/order-crud.integration.test.ts` uses the fixture registry and lookup under `tests/fixtures/` for durable receipts and scoped cleanup. Testing live integration remains **NOT EXECUTED**. [Evidence and pending checkpoints](docs/14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

## Phase 3A — Scenario Freeze API dan UI

Pada daftar Scenario, buka **Preview Freeze** untuk Scenario berstatus draft. Halaman `/scenarios/[id]/freeze` memvalidasi kelayakan data sumber melalui preview dan menampilkan urutan node, perbedaan jumlah pelanggan, serta hash input. Konfirmasi eksplisit menyimpan snapshot. Menu **Research → Benchmark Cases** membuka riwayat pada `/benchmark-cases` dan detail read-only pada `/benchmark-cases/[id]`. Detail memakai snapshot tersimpan. Data operasional tetap dapat diedit, dan FK `RESTRICT` melindungi Scenario sumber yang masih direferensikan.

| Metode dan endpoint | Kontrak |
|---|---|
| `GET /api/scenarios/[id]/freeze-preview` | Preview canonical dari data sumber, tanpa mutasi. |
| `POST /api/benchmark-cases` | Konfirmasi dengan `scenarioId`, UUID `requestId`, dan `expectedInputHash`. Sukses mengembalikan HTTP 201. `SOURCE_CHANGED` dan `FREEZE_REQUEST_CONFLICT` mengembalikan HTTP 409. |
| `GET /api/benchmark-cases` | Riwayat snapshot dengan `limit` dan cursor `after` opsional. |
| `GET /api/benchmark-cases/[id]` | Detail snapshot dan points tersimpan, dengan pemeriksaan urutan dan hash. |
| `GET /api/benchmark-cases/recovery/[requestId]` | Recovery read-only. Query memerlukan `scenarioId` dan `expectedInputHash`. Hasil `data: null` berarti belum terkonfirmasi. |

Semua endpoint memerlukan sesi admin dan memakai `Cache-Control: private, no-store`. POST juga memeriksa Origin dan Host. ID BIGINT tetap berupa string. UI menyimpan identitas request dalam sesi tab sebelum POST agar refresh tetap dapat memeriksa hasil ambigu dengan GET. UI mempertahankan request ketika hasil recovery kosong dan tidak mengulang POST otomatis. [Bukti Live Acceptance persistence](docs/14_TESTING_QA.md#26-live-acceptance-benchmark-case-persistence-di-testing-2026-11-25)

---

# SOURCE: docs/10_ENVIRONMENTS_SECRETS.md

# 10 — ENVIRONMENTS & SECRETS

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## 1. Environment matrix

Target DB/deployment matrix untuk Phase 0C/0D; belum menjadi requirement atau provisioning Phase 0B.

Phase 0B CLOSED/PR #8, independent verification PASS. Phase 0C CLOSED/PR #9, final independent verification PASS; Dev provisioning/initial apply dan HTTP/TCP-TLS read-only verification PASS. Pada 0D-3B, Testing PROVISIONED terpisah dari Dev, initial migration APPLIED ONCE dengan approval eksplisit, live verification PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Target akhir ADR-008 tetap tiga independent resources, tanpa shared fallback.

| Environment | Code | DB | Tujuan |
|---|---|---|---|
| Local | developer branch | TiDB Dev | coding |
| Preview | feature/fix/testing | TiDB Testing | review/integration |
| Production | main | TiDB Production | demo/live |

## 2. Environment variables menurut phase

**Phase 0B current:** hanya `APP_ENV`, required ketika server membaca runtime config. Exact values: `development`, `testing`, `production`. Missing, empty, whitespace-only, case variant, padded value dan nilai lain ditolak. Tidak ada implicit default, trimming atau normalisasi.

`src/config/env.ts` menyediakan typed pure `parseAppEnv(rawValue)` dan safe `AppEnvValidationError`. Parser tidak membaca process.env. Route health membaca `process.env.APP_ENV` ketika GET dipanggil; tidak ada validation saat import/typegen/build. APP_ENV server-side dan tidak dikirim ke health payload/client.

**Phase 0C Stage 1:** `DATABASE_URL` server-only untuk DB connection. Pure Zod `parseDatabaseConfig(raw)` menerima input eksplisit, tanpa ambient env/default/trim, dan menghasilkan fixed safe DatabaseConfigError. Lazy getter baru membaca URL saat dipanggil; import/typegen/build tidak memerlukan DB env. Parser menerima mysql scheme, explicit user/password, hostname DNS/IPv4, optional valid port dan satu nama database (letters/digits/underscore/hyphen); query/fragment, kontrol, malformed encoding dan ambiguous authority/path ditolak. Secret tidak dicetak atau dikirim ke response.

**Auth phase future:** `AUTH_SECRET`, `GITHUB_ID`, `GITHUB_SECRET`.

`NEXT_PUBLIC_APP_NAME` optional secara konsep, tidak diperkenalkan atau diperlukan saat ini. `NODE_ENV` dikelola framework (`development/test/production`), terpisah dari APP_ENV; jangan memakai NODE_ENV=testing.

## 3. Rules

- `.env.local` never commit.
- `.env.migrations.local` never commit; dedicated Dev migration credential, tidak otomatis disalin dari application credential.
- `.env.testing.local` dan `.env.migrations.testing.local` never commit; manusia telah menyimpan credential app/migrator Testing dengan usernames/passwords berbeda secara privat pada 0D-3B. Kedua file ignored; admin credential tidak dipakai app atau migrator.
- `.env.production.local` dan `.env.migrations.production.local` never commit; private human setup sudah selesai, app/migrator account dan password berbeda, admin excluded.
- `.env.example` commit, **tanpa nilai secret**.
- `DATABASE_URL` tidak pernah prefix `NEXT_PUBLIC_`.
- production credential hanya Production scope.
- Preview menggunakan testing DB credential.
- dev laptop menggunakan dev DB credential.

## 4. `.env.example` — Phase 0C Stage 1

Exact current template, dengan trailing newline:

```dotenv
APP_ENV=development

# Set a Dev-only TiDB connection URL in .env.local.
# Never commit credentials. Migration credentials use .env.migrations.local.
DATABASE_URL=
```

Manusia dapat menyalin template ini ke `.env.local` untuk local runtime. `.env` dan `.env.*` ignored, dengan exception `!.env.example`; `.env.local` tidak boleh di-commit. Tests memakai scoped env fixtures, bukan file secret; build/tests tidak memerlukan DB credential.

Stage 1 tidak membuat real env file atau credential. Explicit Dev apply memakai Node 24 `--env-file=.env.migrations.local`; inherited shell variables override file values. Operator wajib clean/verified shell tanpa mencetak secret. Guard membutuhkan APP_ENV exact development, DB exact `courier_route_planner_dev`, object credentials dengan TLS certificate-chain dan hostname verification aktif (`rejectUnauthorized: true`, `verifyIdentity: true`). Sejak koreksi lokal 2026-11-03, `db:migrate` memakai runner Development langsung ke mysql2 + migrator resmi Drizzle ORM, bukan validator SSL Kit; lihat [prosedur Development](docs/07_TIDB_GUIDE.md#7-migration-policy). Ini logical-name guard, bukan bukti resource identity; manusia tetap harus memverifikasi Dev resource/principal sebelum apply. Tidak ada dotenv/env loader tambahan, atau migration otomatis pada aplikasi/CI/deployment. Raw driver errors/SQL/credential tidak boleh dicetak; runner hanya menghasilkan pesan tetap dan tidak melakukan retry.

GET /api/health memvalidasi APP_ENV: 200 `{"status":"ok"}` atau 503 `{"status":"error"}` untuk konfigurasi invalid/missing; JSON dan `Cache-Control: no-store`. Payload tidak memuat env, version, timestamp atau detail error. Lihat [runbook](docs/16_OBSERVABILITY_RUNBOOK.md#4-health-endpoint).

`GET /api/ready` terpisah: SELECT 1 connectivity-only, 5000 ms/no retry, exact 200/503 status JSON + no-store. Unit behavior tersedia; live Dev health/readiness HTTP 200 exact status JSON + no-store terverifikasi 2026-10-04. [Read-only live evidence](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Dedicated application/migration role berbeda dan target Dev sama; task tidak mencoba write privilege atau mengubah grants. Missing/invalid DB URL → 503, tanpa mempengaruhi app-only health.

### Testing tooling contract — Phase 0D-3A

Manual `npm run db:migrate:testing` memakai Node 24 `--env-file=.env.migrations.testing.local` dan `scripts/migrate-testing.mjs`. Guard menerima exact `APP_ENV=testing` dan database `courier_route_planner_testing`. Runner mysql2 memverifikasi chain dan hostname TLS. Dev dan Production memakai jalur terpisah. Testing Order integration menggunakan credential APPLICATION terpisah dan `ORDER_INTEGRATION_RECEIPT_DIR` yang menunjuk direktori privat existing di luar Git. [Prosedur Phase 1C](docs/14_TESTING_QA.md#21-phase-1c-verification-and-draft-pr-readiness-2026-11-07).

**Snapshot historis Phase 0D-3A/3B:**

0D-3A tooling merged melalui PR #14. Testing PROVISIONED pada 0D-3B; manusia menyimpan APP_ENV=testing + application URL pada `.env.testing.local` dan migration URL terpisah pada `.env.migrations.testing.local` tanpa paste credential ke chat. Safe in-memory structural checks dan authenticated connections membuktikan role/password separation, exact logical DB, physical Testing identity dan reviewed grants. Child process menghapus inherited APP_ENV/DATABASE_URL sebelum satu file dimuat; TLS bypass variables juga dihapus. Migration command dijalankan sekali setelah approval **YES APPLY TESTING MIGRATION**, lalu ledger/schema/app read/health/readiness diverifikasi. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Tidak ada nilai private env di output. Production LIVE independent Starter, migrated exactly once/schema-ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Tooling evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md).

### Production tooling contract — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. Manual `db:migrate:production` memakai `.env.migrations.production.local` dan `drizzle.production.config.ts`; guard exact APP_ENV=production/exact Production DB, verified TLS dan fixed generic error. Runtime contract APP_ENV/DATABASE_URL tetap server-side; Dev/Testing guards tidak menerima Production.

Private human handoff menyimpan `.env.production.local` untuk application dan `.env.migrations.production.local` untuk migrator; accounts/passwords berbeda, kedua file ignored. Tidak ada admin/migrator credential pada runtime/Vercel. Safe structural dan authenticated checks membuktikan exact logical DB, same Production instance, distinct role/password, reviewed scoped grants dan TLS. Full account/password/hostname/URL tidak dipublikasikan. Closure ini tidak membaca atau mengubah private env.

Provisioning approval **YES PROVISION PRODUCTION RESOURCE** dan separate **YES APPLY PRODUCTION MIGRATION** sudah digunakan untuk initial foundation. Clean startup/target environment dan exact argv tanpa forwarded options diverifikasi sebelum satu kali apply; inherited env-file overrides, preloads, proxy dan TLS bypass dikeluarkan. Postapply schema/ledger/ORM read serta local unchanged health/readiness handlers PASS memakai hanya app credential. Public deployed HTTP belum diverifikasi. Future migration memerlukan approval baru; jangan rerun initial apply. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md); [tooling history](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md); [contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d).

## 5. Secret rotation

Rotate jika:

- tercommit;
- muncul di screenshot/public chat;
- anggota tim keluar;
- device hilang;
- dicurigai bocor.

Setelah rotate:

1. update TiDB credential;
2. update Vercel env;
3. update local developer secrets;
4. redeploy;
5. revoke old credential;
6. document incident.

## 6. Prevent accidental production access

Phase 0B health memvalidasi APP_ENV pada invocation, bukan global startup. Nilai env dan raw validation input tidak diekspos dalam response. Deployment env scope/isolation masih Phase 0D; label APP_ENV sendiri tidak membuktikan DB isolation.

Tambahkan guard pada script destructive seed/reset:

```text
if APP_ENV === production → ABORT
```

Script reset database production harus tidak tersedia atau membutuhkan explicit double confirmation.

## 7. Preview DB collision

Semua feature Preview memakai TiDB Testing secara default. Untuk menghindari collision:

- gunakan test data dengan prefix/owner;
- jangan truncate global table dari preview;
- migration coordinated via testing branch;
- feature yang butuh incompatible schema harus ditunda merge atau memakai temporary TiDB instance bila quota memungkinkan.

---

# SOURCE: docs/11_GIT_WORKFLOW.md

# 11 — GIT WORKFLOW

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## Current Foundation promotion — Phase 0D-6C

**main FOUNDATION PROMOTED; main Quality Gate VERIFIED; main required-check behavioral proof CLOSED/VERIFIED.** PR #21 membawa main ancestry ke testing tanpa file delta. PR #20 mendapat fresh current-candidate Quality, latest-head human approval dari annisabara1810, lalu human Merge Commit pada 2026-10-11T08:41:14Z.

Main `a0a9c291fb980d2ff32b32f2b0fd9c2b3dfc429b`; remote testing `d70543da5734b36cd737590024582dab758718bd`. Main ahead 1 merge commit/file delta 0; main push Quality run 38125682617 PASS. Active rulesets/check/strict/review/bypass settings tetap dipertahankan. [Main promotion closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md).

Dev LIVE; Testing LIVE/migrated once; Production TiDB LIVE/migrated exactly once. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN. Next: fresh Vercel bootstrap preflight. Branch/deployment flows di bawah adalah policy/target; Vercel integration belum dijalankan. Closure ini tidak menyinkronkan refs.

## 1. Branch model

```text
main        = production
 testing    = integration/staging-like preview
 feature/*  = fitur
 fix/*      = bug biasa
 hotfix/*   = bug production kritis
 chore/*    = tooling/docs
```

## 2. Create feature

```bash
git checkout testing
git pull origin testing
git checkout -b feature/depot-crud
```

## 3. Daily sync

Jika `testing` berubah banyak:

```bash
git fetch origin
git rebase origin/testing
```

atau merge sesuai kemampuan tim. Tim harus memilih satu gaya dan konsisten. Untuk pemula, merge `origin/testing` ke feature lebih mudah dipahami tetapi history lebih ramai.

## 4. Feature flow

```text
feature/x
→ push feature branch
→ Vercel Preview
→ Pull Request ke testing
→ automated CI checks
→ author self-review
→ merge
→ testing integration/QA
```

## 5. Release flow

```text
testing
→ freeze release candidate
→ full QA/UAT
→ Pull Request testing → main
→ automated CI checks
→ minimum 1 human approval
→ resolve all review conversations
→ merge
→ Vercel Production
→ production smoke test
```

## 6. Hotfix

```bash
git checkout main
git pull origin main
git checkout -b hotfix/critical-name
```

Setelah merge ke main, sinkronkan hotfix ke testing.

## 7. Branch naming examples

```text
feature/dummy-generator
feature/leaflet-map
feature/nearest-neighbor
feature/two-opt
feature/aco
fix/route-duplicate-customer
hotfix/prod-env-misconfiguration
chore/update-docs
```

## 8. No direct push policy

**Mandatory:**

- `main`: no direct commit / no direct push;
- `testing`: no direct commit / no direct push;
- feature/fix/hotfix/chore branches: direct push allowed;
- protected branches hanya berubah melalui Pull Request.

Perlindungan tidak boleh hanya menjadi aturan lisan. Wajib gunakan layered protection:

1. GitHub branch protection/ruleset jika tersedia pada plan;
2. local `pre-commit` guard untuk memblok commit pada `main`/`testing`;
3. local `pre-push` guard untuk memblok push yang menargetkan `main`/`testing`;
4. CI required checks;
5. Vercel Production Branch hanya `main`.

Panduan implementasi, recovery, dan acceptance test lengkap:

```text
docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md
```

## 8.1 Branch review policy

| Target branch | Pull Request | Human approval | Direct push | CI |
|---|---|---:|---|---|
| `testing` | Required | Not required | Prohibited | Required setelah CI tersedia |
| `main` | Required | Minimum 1 | Prohibited | Required setelah CI tersedia |

Tujuan kebijakan ini:

- `testing` tetap cepat sebagai integration branch;
- setiap perubahan tetap memiliki jejak Pull Request;
- `main` memiliki human gate sebelum perubahan menjadi production release;
- automated checks tidak menggantikan human review pada `main`.

## 9. Commit policy

Commit harus menjawab satu ide perubahan.

Bad:

```text
update project
fix all
final
```

Good:

```text
feat: add scenario creation validation
test: cover closed-tour route invariants
fix: prevent production DB usage in preview
```

## 9.1 Merge strategy

Gunakan strategi berikut:

| Source | Target | Strategy |
|---|---|---|
| `feature/*` | `testing` | Squash and Merge |
| `fix/*` | `testing` | Squash and Merge |
| `chore/*` | `testing` | Squash and Merge |
| `testing` | `main` | Merge Commit |
| `hotfix/*` | `main` | Merge Commit atau strategi yang menjaga sinkronisasi dengan `testing` |

Untuk long-lived branch `testing` dan `main`, hindari Squash and Merge pada release PR `testing → main`, karena ancestry branch perlu dipertahankan agar release berikutnya tetap bersih.

## 10. Pull request rule

Tidak merge bila:

- CI merah setelah CI workflow tersedia;
- migration yang berisiko belum diperiksa;
- preview tidak bisa dibuka untuk perubahan yang membutuhkan preview;
- acceptance criteria belum lulus;
- terdapat secret atau credential;
- algorithm tests gagal pada perubahan routing;
- scope PR bercampur dengan pekerjaan lain yang tidak relevan.

Tambahan khusus PR menuju `main`:

- belum memperoleh minimal **1 human approval**;
- terdapat unresolved review conversation;
- latest reviewable push belum memperoleh review yang dipersyaratkan.

---

# SOURCE: docs/12_CI_CD_RELEASE.md

# 12 — CI/CD & RELEASE

**Current status — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif**, setelah final owner acceptance; [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md). PR #26 membawa accepted testing ke main; Quality Gate main/testing PASS dan Production minimum smoke diterima. Bagian status 11 Oktober di bawah adalah historical snapshots; kebijakan CI/release tetap berlaku. Publikasi dokumentasi dan setiap release berikutnya memerlukan scope/approval tersendiri.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## 1. Separation of responsibility

**GitHub Actions:** quality gate.  
**Vercel Git Integration:** deployment.

Jangan duplikasi deployment melalui Actions tanpa kebutuhan khusus.

**Historical Phase 0D snapshot — 2026-10-11 (OPEN saat itu):** [quality.yml](.github/workflows/quality.yml) implemented dan remote verified; exact Quality Gate/GitHub Actions required pada testing/main. Testing behavioral proof VERIFIED; main required-check behavioral proof CLOSED/VERIFIED pada PR #20. [Behavioral evidence](docs/proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md). Tooling 0D-3A merged/PR #14; Testing pada 0D-3B PROVISIONED terpisah dari Dev, migration APPLIED ONCE dengan explicit approval, live verification PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Preview isolation pending.

## 2. CI triggers

Actual triggers:

- `pull_request` dengan base branches `testing` dan `main`, default opened/synchronize/reopened;
- `push` ke `testing` dan `main`, untuk actual merge/branch SHA.

Tidak ada feature push trigger, pull_request_target, schedule, workflow_dispatch, path filter atau matrix. Workflow **Quality**, job ID **quality**, display/check job **Quality Gate**. Exact required context yang verified adalah Quality Gate, GitHub Actions app15368; strict freshness aktif pada testing/main.

## 3. CI stages

```text
checkout
→ setup Node 24 + npm cache
→ npm ci
→ lint
→ typecheck
→ unit/component tests
→ coverage tanpa threshold
→ offline db:check
→ build
→ post-build typecheck
→ runtime audit hard gate
→ full audit informational
```

Sembilan required commands fail pada nonzero exit. Full audit memakai inline Node standard library: jalankan npm audit --json, parse/validate evidence, tampilkan counts dan affected package names/severity. Valid advisory result dengan exit 0/1 nonblocking; spawn/signal/unexpected exit, error JSON, malformed output atau inconsistent counts gagal step. Tidak ada `|| true`, continue-on-error, atau acceptance count yang di-hardcode. [npm audit reference](https://docs.npmjs.com/cli/v11/commands/npm-audit/) menjelaskan exit nonzero untuk advisories; tool error tidak boleh disamakan dengan advisory result.

Runtime `npm audit --omit=dev --json` hard gate untuk advisory severity apa pun, tanpa audit-level override. Full findings tetap visible dan ditriage terpisah; tidak menjalankan audit fix. Coverage command wajib tanpa numeric threshold/third-party upload. Playwright/E2E dan live integration DB tests belum menjadi workflow commands.

Runner ubuntu-latest, timeout 10 menit. Permissions hanya contents:read; checkout persist-credentials:false. Actions dipin ke full SHA dengan version comments. Setup-node menggunakan Node 24 dan cache:npm/package-lock.json; tidak cache node_modules. Workflow tidak memberikan project/cloud/DB secrets atau APP_ENV/DATABASE_URL. GitHub automatic token tetap ada dengan read scope; tidak ada custom token/PAT atau write permission.

Concurrency group `${{ github.workflow }}-${{ github.event_name }}-${{ github.event.pull_request.number || github.ref }}`, cancel-in-progress hanya saat pull_request. PR superseded dapat dibatalkan; unrelated PRs terpisah; running push tidak aktif dibatalkan. Default pending-run replacement tetap mungkin, sehingga evidence terbaru harus cocok current SHA. Ini mengikuti [GitHub concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency).

## 4. Required npm scripts

Actual commands dari package.json; urutan workflow:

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

Typecheck menjalankan next typegen && tsc --noEmit. db:check adalah offline migration-history validation, bukan live DB. Tidak ada db:generate, db:migrate, health/readiness HTTP call, Vercel command, environment deployment job atau artifact upload. APP_ENV/DATABASE_URL/private env tidak diperlukan untuk quality. Script e2e belum tersedia; jangan mengarang existing command.

## 5. Deploy model

Bagian 5–9 adalah panduan release lanjutan setelah task/approval terkait. Stage 0D-1 tidak membuktikan cloud deployment atau memberikan izin migration/release.

```text
feature branch → Vercel Preview
 testing       → Vercel Preview stable branch
 main          → Vercel Production
```

## 6. Database migration in deploy

Jangan otomatis menjalankan destructive migration pada setiap Preview build.

Policy awal:

- dev migrations manual/controlled;
- testing migration setelah review;
- production migration sebagai release step terencana.

Setelah tim matang, automation dapat ditambah dengan ADR.

0D-3A menyediakan manual guarded Dev `db:migrate` dan Testing `db:migrate:testing`; keduanya dilarang dijalankan dari install/build/dev/start/test/CI/Vercel. `db:check` tetap offline. Testing initial apply telah dijalankan tepat sekali pada 0D-3B setelah explicit human approval **YES APPLY TESTING MIGRATION**, dengan pre-empty-state dan post-ledger/schema/live checks PASS. Jangan rerun untuk idempotence test; migration berikutnya membutuhkan task/review/approval baru. Production helper/config/script tersedia dan initial Production apply telah dijalankan tepat sekali dengan separate human approval; ledger/schema verified. Jangan mengulang initial apply. [Tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md); [Testing live evidence](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md).

### Production tooling boundary — Phase 0D

Status dalam dua paragraf berikut adalah snapshot 11 Oktober sebelum bootstrap/deployment dan closure Gate 1; bukan instruksi mengulang migration, provisioning atau preflight. Status terkini ada pada closure report di atas.

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. Manual `db:migrate:production` memiliki exact environment/database guard dan TLS. Checkpoint A provisioning/private handoff dan separate Checkpoint B apply selesai: invocation 1/retry 0/exit 0; ledger satu row, schema/ORM read dan local unchanged health/readiness handlers PASS. Public deployed HTTP belum diverifikasi. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md); [migration contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d).

Migration tidak dipanggil install/build/start/dev/test/CI/Vercel; quality workflow/order unchanged. Future apply butuh task/review/approval baru, dan partial failure butuh read-only inspection/separate remediation tanpa automatic retry.

Historical snapshot 2026-10-11: Vercel Preview preflight tetap [NOT READY](docs/proses/phase-0/0d/PHASE_0D_VERCEL_PREVIEW_PREFLIGHT_REPORT.md). Production database foundation VERIFIED; fresh Vercel bootstrap preflight, account/connection checks dan first-deployment design masih diperlukan sebelum cloud integration/release. main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED. Recommendation **READY FOR FRESH VERCEL BOOTSTRAP PREFLIGHT** bukan authorization merge/deploy.

## 7. Release checklist

Sebelum testing → main:

- [ ] CI green;
- [ ] QA checklist green;
- [ ] migration applied to testing;
- [ ] UAT/smoke testing selesai;
- [ ] no open blocker;
- [ ] backup/export bila migration risky;
- [ ] environment variables verified;
- [ ] production domain known;
- [ ] rollback path known.

### Checkpoint aktivasi writer Phase 2B

Pada kandidat lokal ini, Phase 2B Production **NOT RELEASED**. `DUMMY_GENERATOR_PRODUCTION_MODE` default `disabled` dan belum diaktifkan di Production. [Kontrak mode writer](docs/04_TECH_STACK_ADRS.md#addendum-part-e--production-safe-writer)

- [ ] Verifikasi resource TiDB fisik, TLS hostname, dan principal serta grant APPLICATION dari deployment Production yang akan dipakai. Identitas fisik runtime kandidat masih **NOT VERIFIED**.
- [ ] Dapatkan persetujuan owner terpisah untuk menerapkan `0003` di Production. Konfirmasi titik pemulihan, lalu verifikasi ledger migrasi, tabel, primary key, unique constraints, dan foreign key restriktif setelah apply.
- [ ] Identifikasi dan isolasi deployment lama yang masih dapat menerima mutasi ke resource Production yang sama. Verifikasi juga akses melalui URL langsung deployment. Perubahan alias atau mode pada deployment baru saja tidak menutup jalur tulis lama.
- [ ] Setelah checkpoint di atas lulus, dapatkan persetujuan owner terpisah sebelum deploy dengan `DUMMY_GENERATOR_PRODUCTION_MODE=enabled`. Verifikasi mode deployment aktif dan lakukan smoke sesuai lingkup yang disetujui.

## 8. Post-deploy smoke

Minimal:

1. home/dashboard load;
2. health endpoint;
3. DB read;
4. safe write/read/delete on production demo data bila sesuai;
5. map render;
6. run small NN+2Opt scenario;
7. run small Hybrid NN + 2-Opt scenario dan verifikasi baseline NN serta biaya akhir;
8. verify no console/server critical error.

## 9. Rollback principle

Code rollback di Vercel relatif mudah melalui previous deployment/revert commit. Database rollback **tidak otomatis**.

Untuk menghentikan mutasi dummy baru sambil mempertahankan GET status dan PATCH rekonsiliasi, deploy konfigurasi `recovery` yang disetujui dan isolasi deployment lain yang masih bisa menerima mutasi. Revert kode atau redeploy tidak membatalkan `0003`, perubahan Order yang sudah commit, maupun status operation ledger. Pertahankan schema dan ledger untuk rekonsiliasi. Jika hasilnya masih ambigu, biarkan reservasi aktif. Pemulihan database mengikuti prosedur dan persetujuan terpisah.

Karena itu schema change harus backward-compatible sebisa mungkin.

Recommended expand/contract:

```text
add new column
→ deploy code supporting both
→ migrate data
→ switch reads
→ later remove old column
```

---

# SOURCE: docs/13_SECURITY.md

# 13 — SECURITY BASELINE

## 1. Threat model sederhana

Assets:

- database credential;
- environment secrets;
- research data/history;
- admin mutation capability;
- deployment integrity.

Threats:

- secret leak;
- unauthorized mutation;
- SQL injection;
- XSS dari customer/address input;
- destructive operation salah environment;
- dependency vulnerability;
- accidental production DB use from Preview.

## 2. Authentication

Sebelum public mutation dibuka, gunakan authentication.

Current MVP owner decision (2026-10-25): one administrator with username/password; GitHub OAuth DEFERRED. The preferred approach below is retained as historical reasoning, superseded for the MVP by [ADR-009's owner decision](docs/04_TECH_STACK_ADRS.md#adr-009--auth-sebelum-public-mutation).

Historical preferred initial approach:

- Auth.js;
- GitHub OAuth;
- allowlist team/admin account.

Keuntungan: tidak menyimpan password sendiri.

Auth dapat ditunda pada local foundation tetapi **bukan** pada public production admin.

### Single-admin MVP contract

Use the maintained session/KDF libraries, not custom hashing/JWT/session crypto. Store only the private Argon2id PHC hash and username in environment configuration; no plaintext password in source, examples, logs or URLs. Argon2id policy: v19, 19456 KiB, two passes, parallelism one, 32-byte output and at least 16-byte library-generated salt. Real hash/secret creation and entry remain a private human operation after approval.

Session is absolute 43200 seconds from successful login, with library ttl and cookie maxAge 43200, no activity renewal. Server validates typed issuedAt/expiresAt, subject, current environment and credential version before any application DB acquisition. Hosted cookies are HttpOnly, Secure, SameSite=Strict, Path=/, no Domain; HTTP cookie relaxation is local Development only. Logout is a protected POST clearing the browser cookie. Copied cookies may remain usable until the original 12-hour expiry; no immediate per-session revocation claim or session database/registry.

Login/logout and admin CRUD mutations require exact configured Origin and JSON; no public registration/reset, permissive CORS, client role bypass or default administrator. Authentication config and Depot DB target are checked lazily and fail closed. Development, Testing and Production use distinct credentials, secrets, cookies and limiter scopes. Preview never inherits Production config; logical target validation is not direct physical runtime SQL identity proof.

A shared regional limiter is required for deployed login: five syntactically valid attempts per fixed 15-minute window, account/environment key independent of submitted username/IP. Fixed windows can permit ten attempts across an adjacent-window boundary; global bucket exhaustion can deny new logins. Limiter timeouts (including SDK success-with-timeout), service/quota errors or malformed results deny before KDF/session minting. No in-memory fallback or successful-login reset. Upstash provisioning, cost policy and real cross-instance evidence are pending separate approval. Existing valid sessions/logout do not require Redis availability. Runtime/private configuration and manual auth verification remain PENDING; source implementation alone is not release acceptance.

## 3. Authorization

“Sudah login” belum cukup. Semua mutation harus server-side memverifikasi user/role yang diizinkan.

## 4. Input validation

Gunakan Zod pada server boundary.

Validate:

- string length;
- coordinate bounds;
- counts;
- algorithm parameter range;
- run count limit;
- IDs;
- enums.

Client validation hanya UX, bukan security control.

## 5. XSS

React escape text by default. Hindari `dangerouslySetInnerHTML` kecuali ada sanitization dan alasan terdokumentasi.

## 6. SQL injection

Gunakan Drizzle/parameterized query. Raw SQL harus memakai parameter binding dan review ekstra.

## 7. Secrets

- no secrets in Git;
- no secret in `NEXT_PUBLIC_*`;
- no screenshot credential;
- rotate leaked key immediately.

## 8. Destructive actions

- confirmation dialog;
- server authorization;
- environment guard;
- no “delete all” tanpa explicit elevated flow;
- production seed/reset disabled.

## 9. Rate/resource abuse

Optimasi dan benchmark dapat membebani server. Batasi input dan kerja per permintaan:

- max customer for web-triggered run;
- max iterations;
- max ants;
- max run count;
- auth required.

Formal benchmark besar dijalankan melalui controlled CLI, bukan public endpoint.

## 10. Dependency security

Rutin:

```bash
npm audit
```

Jangan auto-upgrade major dependency tanpa test. Dependabot/Renovate boleh ditambah kemudian.

## 11. Security release gate

- [ ] no secret in diff;
- [ ] no production DB on Preview;
- [ ] server-side validation;
- [ ] auth for public mutation;
- [ ] no raw input SQL;
- [ ] no unsafe HTML;
- [ ] resource limits enforced;
- [ ] error message tidak expose secret/stack sensitif ke user.

Phase 1C local Order endpoints reuse this boundary before database acquisition. Source/scenarioId ownership is server-controlled; nested queries include both Scenario and Order identifiers. There is still one administrator, not multi-user ownership. No authentication settings, limiter policy, secrets, new dependency or credential has been changed; local tests do not prove live Browser/session/limiter acceptance.

---

# SOURCE: docs/14_TESTING_QA.md

# 14 — TESTING & QA STRATEGY

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## 1. Testing pyramid

```text
          E2E
       Integration
     Unit / Domain
```

Core algorithms harus memiliki unit tests kuat.

## 2. Unit tests

### Distance matrix

Test:

- NxN shape;
- diagonal zero;
- finite nonnegative values; no NaN/Infinity/negative;
- asymmetric matrix accepted; tidak mengasumsikan d(i,j)==d(j,i);
- null/unreachable/missing pair rejected;
- stable node order, canonical meter, input/matrix hashes;
- zero off-diagonal dilaporkan tanpa mengubah nilai matrix sesuai [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md).

### Nearest Neighbor

Test:

- start/end depot;
- every customer exactly once;
- deterministic route;
- directed nearest cost;
- lowest-node-index tie break;
- known small instance.

### 2-Opt

Test:

- route remains permutation;
- depot fixed start/end;
- distance not worse than input route;
- best improvement dipilih setelah seluruh candidates dievaluasi;
- full route recomputation mencakup directed internal edges saat reversal;
- asymmetric cheap-cycle dan shortcut trap fixtures di docs/33;
- symmetric-only delta shortcut tidak boleh lolos tests;
- equal/worse candidate tidak diterima, hasil <= NN input.

### ACO — referensi historis

Checklist ACO berikut disimpan sebagai referensi Future Development. Scope QA aktif memeriksa Hybrid NN + 2-Opt dan baseline NN. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

Tes historis:

- valid route;
- fixed seed reproducibility;
- parameter validation;
- zero pheromone/division edge prevention;
- known small instance sanity;
- Classical Ant System: semua valid ants deposit setelah evaporation, termasuk return edge;
- directed pheromone: i→j tidak otomatis update j→i;
- fixed iteration stopping, reset state per seed/run;
- roulette-wheel probabilities finite, no NaN/Infinity;
- tidak ada post-ACO 2-Opt, elitist-only update, atau numeric research defaults tersembunyi.

## 3. Property/invariant testing mindset

Untuk routing, invariant sering lebih penting daripada exact route karena beberapa route dapat sama jaraknya.

Assert:

```text
valid closed tour
+ same customer set
+ recomputed distance matches
```

Tambahkan 0/1/2 customer, known small instances, immutable input, deterministic reruns, dan generated directed matrices. Fixture sintetis dipakai untuk verifikasi solver. Dataset evaluasi ditetapkan terpisah.

## 4. Integration tests

Test service + TiDB Dev/Test database untuk:

- scenario CRUD;
- freeze benchmark case;
- save experiment;
- route history reconstruction.
- frozen matrix persistence, immutable setelah order edit;
- same matrix hash/values/node order untuk baseline NN dan hasil Hybrid, dengan actual provider provenance;
- timer excludes OSRM/DB/HTTP/network/serialization/geometry/rendering;
- raw run persistence sebelum summary; failed/poor runs tidak cherry-picked away;
- warm-up dan repetisi mengikuti protokol setelah validasi akademik;
- pilot dan evaluasi dipisahkan, dengan dataset-level aggregation;
- failed run tetap tersimpan dan incomplete dataset tidak dianggap complete.

OSRM adapter tests memakai mocked responses untuk timeout/provider/null/shape/hash errors; live routability/provider verification terpisah sebelum freeze data formal. Unit algorithms tidak bergantung network.

Jangan menjalankan integration tests destructive ke Production.

## 5. E2E

Playwright critical flows:

1. create scenario;
2. add/edit customer;
3. open map;
4. run small optimization;
5. view result;
6. compare NN initial distance dan Hybrid distance, lalu verifikasi improvement.

## 6. Manual QA

Checklist UI:

- desktop/mobile basic;
- loading state;
- empty state;
- error state;
- invalid form;
- duplicate order code;
- map markers;
- route numbering;
- browser console no critical error.

## 7. UAT

Untuk mata kuliah, dokumentasikan:

- test case ID;
- actor;
- precondition;
- steps;
- expected;
- actual;
- status;
- evidence screenshot;
- bug link.

## 8. Regression

Bug yang pernah ditemukan harus sebisa mungkin mendapatkan regression test sebelum ditutup.

## 9. Performance testing

Bedakan:

- application responsiveness test;
- scientific algorithm benchmark.

Jangan campur keduanya.

## 10. Current testing foundation — Phase 0A/0B/0C closed + Phase 0D tooling

Verifikasi lokal 2026-10-03: Vitest adalah unit/component runner; React Testing Library, jest-dom dan jsdom tersedia sebagai dev dependencies. `tests/setup.ts` memuat jest-dom Vitest matchers dan explicit `afterEach(cleanup)` agar render antar test tetap independent tanpa global Vitest APIs. `next/link` diuji langsung tanpa mock.

`tests/unit/navigation.test.ts` memproteksi 12 routes, href valid/unique dan 10 domain placeholders. `tests/unit/dashboard.test.tsx` memproteksi identitas, status shell yang jujur, status Depot/Route Optimization, link `/about`, serta absennya Revenue/Monthly Sales/Monthly Target. Baseline Phase 0A: 2 files, 11 tests PASS; CLOSED/merged via PR #7.

Phase 0B menambah `tests/unit/env.test.ts` (18 tests) dan `tests/unit/health.test.ts` (19 tests), dengan `// @vitest-environment node` per file. Tests memeriksa exact APP_ENV enum/rejections, fixed safe error, pure parser, import safety, GET current-value validation, 200/503 exact minimal JSON, JSON/no-store headers, DATABASE_URL absent, dan unexpected exception propagation. Semua handler/parser diuji langsung; satu scoped parser spy mensimulasikan unexpected exception. Env stubs dipulihkan dengan afterEach; tidak ada HTTP server, DB atau Playwright.

Phase 0B CLOSED/merged via PR #8, [independent verification PASS](docs/proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md). Historical baseline: **4 files / 48 tests PASS**; V8 statements 4.95%, branches 3.68%, functions 6%, lines 5.36%.

Phase 0C Stage 1 offline suite: **9 files / 147 tests PASS**, seluruh 48 tests lama dipertahankan. Lima file baru: `db-env` (53), `db-schema` (1), `db-client` (7), `db-readiness` (27), `ready` (11). TDD RED/GREEN memeriksa pure Zod parser + safe errors + Dev guard/TLS, schema import safety, lazy real ORM/HTTP driver dengan fake transport, fresh 5000 ms signal, abort sebelum headers dan saat body pending, no retry, provider/malformed/unexpected result, serta exact 200/503 JSON/no-store. Route menggunakan real readiness logic dengan scoped acquisition boundary; unexpected acquisition bugs tidak dilaporkan sukses. Tidak ada real network/DB credential.

Vitest membutuhkan test-only alias/fixture untuk Next `server-only` marker; production boundary tetap aktif. Coverage mencakup seluruh src TS/TSX termasuk DB, tanpa threshold/exclusion baru. Metrics aktual dan full/runtime audit delta tercatat pada [Stage 1 report](docs/proses/phase-0/0c/PHASE_0C_IMPLEMENTATION_REPORT.md). `npm run db:check` memeriksa offline migration history, bukan live schema/status. Independent offline verification PASS. [Dev live read-only verification](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md) mencatat health/readiness HTTP 200, application SELECT COUNT(*) FROM depots, migrator SELECT 1/TLS dan ledger/schema/PK/index checks PASS; initial migration diterapkan manusia sebelum verification. DB integration/CRUD tests tetap pending. [Final independent verification PASS](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md); Phase 0C CLOSED/PR #9 merged ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`. Fresh quality tetap memakai salinan source dengan lockfile yang sama tanpa env privat.

Scripts aktual: `npm run typecheck` menghasilkan Next route types sebelum `tsc --noEmit`; `npm run test`, `npm run test:watch` dan `npm run test:coverage` tersedia. Clean install lint/typecheck/test/coverage/build PASS. Coverage V8 menghasilkan text, HTML dan JSON summary untuk seluruh `src/**/*.{ts,tsx}`, termasuk modules yang belum diuji; **NO COVERAGE THRESHOLD**, angka hanya baseline informasi. Generated reports di `coverage/` ignored oleh Git dan ESLint. Vite memberi warning future native config loader pada config TypeScript yang ada; current runner PASS.

Playwright/E2E, DB integration tests dan domain algorithm/matrix tests di atas masih pending sampai implementation target tersedia. Detail evidence: [Phase 0A report](docs/proses/phase-0/0a/PHASE_0A_QUALITY_FOUNDATION_REPORT.md). Untuk task documentation-only, periksa diff, internal links, source/derived parity, actual manifest hashes, dan research contract consistency tanpa menambah implementation di luar scope.

## 11. Phase 0D-1 quality-only CI

[Quality workflow](.github/workflows/quality.yml) implemented dan remote Linux verified; required Quality Gate configuration verified pada testing/main. Testing behavioral enforcement VERIFIED, main required-check behavioral proof CLOSED/VERIFIED. [Behavioral proof](docs/proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md). Required order: npm ci → lint → typecheck → test → test:coverage → db:check → build → typecheck → runtime audit. Full audit terakhir informational untuk valid advisories; invalid/tool/transport result gagal, tanpa blanket ignore. [Exact CI contract](docs/12_CI_CD_RELEASE.md) dan [fresh local implementation evidence](docs/proses/phase-0/0d/PHASE_0D_CI_IMPLEMENTATION_REPORT.md).

Coverage tanpa numeric threshold. Workflow tidak memakai secret, real DB, migration, deploy atau live readiness check. YAML/static review dan probe perilaku audit memakai tooling existing/TEMP; tidak menambah dependency atau mengubah application tests. Local reproduction tidak membuktikan GitHub remotely green. Gate 1 tetap OPEN.

## 12. Testing migration guard — Phase 0D-3A

`tests/unit/db-migration.test.ts` menguji pure Testing credential output, TLS verification, default/explicit port, exact APP_ENV dan database, safe malformed-URL rejection, explicit-input purity, serta Dev/Testing/Production cross-env matrix. Dev guard dan semua tests lama dipertahankan; no real network/URL/private env. TDD RED sebelum helper tersedia, GREEN setelah implementasi. Fresh count/coverage/quality ada pada [tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md). Coverage tanpa threshold tetap berlaku.

Fresh local quality 0D-3A memakai byte-identical candidate source di TEMP tanpa ignored private env dan tanpa inherited APP_ENV/DATABASE_URL. `db:check` hanya history consistency; tidak ada apply/config-migrate command dalam suite. Tooling merged melalui PR #14. Pada 0D-3B, Testing PROVISIONED terpisah, migration APPLIED ONCE setelah human approval; read-only ledger/schema/application read dan GET health/readiness (200, exact JSON, no-store) PASS. Tidak ada DML test, second migration/idempotence test atau live DB dalam CI. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md).

## 13. Production migration guard — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. `tests/unit/db-production-migration.test.ts` menambah offline credential/TLS/default-port/encoding tests, exact env/database rejection, generic safe errors, explicit-input purity, 27 combinations untuk tiga helpers × tiga environments × tiga databases, serta actual config import/rejection. Fixtures hanya `.invalid`, tanpa real DB/DNS/private env; tidak menjalankan migration CLI. Existing tests dipertahankan. TDD RED/GREEN dan fresh full suite/coverage/audits dicatat pada [Production tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md).

Quality menggunakan salinan public source byte-identical dengan lockfile yang sama, tanpa ignored env atau inherited target/TLS bypass env. `db:check` tetap offline. Production live Checkpoint B sudah verified: invocation 1/retry 0/exit 0, exact scoped grants/TLS, ledger satu row, delapan kolom depots/PK parity dan source ORM read PASS. Local unchanged health/readiness handlers PASS memakai app credential; public deployed HTTP belum diverifikasi. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Coverage tetap informational tanpa perubahan threshold/exclusion.

Untuk verification task yang melarang private env reads, jalankan TDD juga dari public isolated copy: default Vite loader dapat membaca `.env` / `.env.local` / mode-specific env meskipun fixtures memakai explicit input. Initial root TDD pada task ini memiliki procedural deviation; RED/GREEN diulang tanpa private files dan dicatat transparan pada report. Existing Vitest config unchanged.

Closure 0D-5B hanya dokumentasi: diff/internal links/MASTER-MANIFEST parity, bounded secret scan dan public source/config/migration preservation. Docs-only lint/build dilakukan pada isolated public copy tanpa ignored private env. Hasil fresh closure dicatat pada live report; historical suite/tooling evidence tidak dianggap fresh full-suite PASS. Tidak ada DB connection, SQL atau second migration.

## 14. Historical Gate 2 Phase 1A — Depot and single-admin scope (2026-10-25)

Gate 1 is CLOSED; older dated sections above remain historical snapshots. This local candidate implements only Depot plus single-admin authentication; Gate 2 remains OPEN for Scenario/Order and actual feature acceptance.

Offline unit/component tests use synthetic usernames/passwords/Argon2 hashes, secrets/cookies, Redis transport, TiDB HTTP replies and run records. Coverage includes auth configuration and zero-TiDB denials, exact 12-hour boundary/non-renewal/logout, Origin/body guards, limiter timeout fail-closed behavior, lossless BIGINT, coordinate bounds, repository metadata and FK-code projection, unchanged PUT, unknown write outcomes, UI pending/empty/error/confirmation and legacy health/readiness regressions. A real SDK test with a fake store is not live distributed-enforcement evidence.

Standard local checks remain npm ci, lint, typecheck, test, test:coverage, db:check, build, post-build typecheck and existing runtime/full-audit policy. Runtime/private configuration is not required for these commands; missing config prevents login. Default test/coverage excludes tests/integration/** while keeping existing default exclusions and all-source coverage policy. No threshold is weakened.

A separate `npm run test:db` exists outside CI and the default offline suite. It rejects before collection unless RUN_DB_INTEGRATION=1, APP_ENV=testing, a valid URL targeting exactly courier_route_planner_testing, and local/non-Vercel invocation. Each run requires its own bounded owner authorization and a private APPLICATION Testing handoff; never supply admin/root/migrator/Dev/Production credentials. No real values belong in chat or test fixtures.

That runner covers one run-tagged Depot through create/read/edit/deactivate/reactivate/no-op/delete/404. A test wrapper records validated insert IDs before readback; finally cleanup uses only recorded run-owned IDs. Unknown insert/delete outcomes stop without retry/broad name deletion and report the run tag for human resolution. No migration, DDL, reset/truncate, fake Scenario FK or Production operation is performed. Live FK proof belongs to a future actual Scenario RESTRICT relation.

### Historical verification evidence — 2026-10-25

- [DONE] Authentication and protected Depot CRUD are implemented locally. Existing offline evidence records 426/426 tests PASS; independent source review has no unresolved Critical or Important findings. This documentation correction does not rerun those checks.
- [DONE] Owner observed successful Development login/logout, main CRUD operations, deactivation and removal of the deleted QA fixture. Owner also observed server invalid-coordinate rejection: HTTP 400 INVALID_INPUT. These are owner observations, not agent browser testing.
- [DONE] One separately authorized TiDB Testing integration run passed 1/1, with fixture cleanup PASS, 12 observed SQL requests and zero retries. The existing runner exercised create/read/edit/deactivate/reactivate/no-op/delete/not-found using its own tagged fixture only. Target/process guards passed for APP_ENV=testing and courier_route_planner_testing; APPLICATION role/resource mapping was owner-attested. This verifies the service/repository round-trip, not HTTP login, UI behavior or direct physical SQL identity.
- [PENDING] Explicit owner confirmation of Development browser reactivation and delete cancellation; actual Preview authentication/limiter QA; final publication and release approval. Existing manual QA scope for denied anonymous mutation, session expiry/non-renewal, Origin/cookie protections, actual shared limiting, list pagination, keyboard/mobile behavior and unknown-outcome refresh remains applicable; those results are not implied by the CRUD integration result.
- [RESIDUAL RISK] One historical intermittent login HTTP 503 remains unexplained; subsequent login requests succeeded. No root-cause correction or permanent fix is claimed.
- [BOUNDARY] Gate 1 remains CLOSED and Gate 2 OPEN. Order and Scenario CRUD are not implemented. Development/Testing verification is not Production acceptance. Physical runtime SQL identity remains NOT VERIFIED; neither these results nor /api/ready establish it. Historical evidence above remains unchanged.

## 15. Gate 2 Phase 1B — Scenario offline scope (2026-10-31)

Snapshot implementasi offline awal berikut dipertahankan; perkembangan migration/browser dan source integration setelahnya dicatat pada bagian 16, bukan dianggap sudah terjadi saat snapshot ini dibuat.

Phase 1A telah merged melalui PR #30; owner melaporkan Development/Preview login dan Depot CRUD berhasil. Evidence tersebut tidak dianggap Scenario runtime acceptance. Source Scenario memakai admin/session yang sama tanpa perubahan autentikasi atau limiter. Order/freeze/generator tetap di luar scope; Gate 1 CLOSED dan Gate 2 OPEN.

TDD RED→GREEN direkam untuk validation (31 assertion failures sebelum implementasi), backend/schema (29), API (10 failures dari 12 tes), UI (8), protected page (1), dan same-ID stale editor (1). Full offline suite kini 25 files / 511 tests PASS, termasuk 426 tests baseline. Test memakai synthetic principals, IDs/seed di luar safe Number range, dates, TiDB HTTP metadata/errors dan browser fetch; tidak ada private env atau real SQL. Loader/cache failure sebelum tes bukan evidence RED.

Coverage Scenario mencakup strict inputs, bounds/radii/patterns, nullable seed dan lossless BIGINT; configured count terpisah dari Order aktual; server-only draft; conditional active-parent insert/update; FK errors, row/insert identity/malformed replies; 404/no-op/unknown outcome tanpa automatic retry; auth/Origin/body/environment denial tanpa DB acquisition; pagination, inactive stored Depot, loading/empty/read retry, validation errors, delete cancellation/double submit dan uncertain-write lock. Legacy auth 12-hour/session/limiter, Depot, health/readiness tests tetap berjalan. Coverage tetap informational dan all-source, tanpa mengubah threshold/exclusions.

Offline lint (0 warnings), typecheck, full unit/component tests, coverage, `db:check`, default Turbopack build dan post-build typecheck PASS pada salinan public source (bukan worktree Git) dengan installed dependencies existing dan tanpa private env; Node child invocation eksplisit, target env dibersihkan. Junction dependencies lintas drive menyebabkan build awal gagal; salinan dependency files existing pada snapshot mengatasi batas filesystem tersebut tanpa mengubah dependency/config aplikasi. Vite future native-config-loader warning tetap informational. Migration `0001_scenarios` hanya generated/reviewed; `db:check` bukan live migration. Initial migration/history dan dependency versions dipertahankan.

Fresh-context independent review menemukan satu Important (form same-ID tetap stale setelah list reload), dibuktikan RED lalu diperbaiki dengan reset edit snapshot setelah read berhasil. Focused re-review: 0 Critical, 0 Important, 0 Minor tersisa pada scope code/source documentation yang diperiksa; ini bukan live acceptance.

### Runtime acceptance yang masih memerlukan approval

1. Review migration target/history/grants dan apply terpisah per environment. Jangan menjalankan migration saat install/build/CI/deploy. Jika DDL parsial/ambigu, STOP tanpa retry atau drop/reset otomatis.
2. Setelah Testing schema disetujui, bounded Scenario integration memakai APPLICATION Testing dengan synthetic run-tagged fixtures: create/read/update/no-op/delete, create/switch ke inactive/missing Depot ditolak, retained inactive reference boleh diedit, dan FK Depot delete conflict. Record IDs sebelum readback, cleanup hanya fixture run sendiri; unknown outcome STOP tanpa broad cleanup/retry. Existing `test:db` saat ini hanya menguji Depot dan belum menjadi runner Scenario.
3. Browser Dev/Preview: authenticated entry; anonymous/expired denial; form/list/pagination, aktif/nonaktif Depot, radius/count/seed, validation, cancel/delete, responsive/keyboard, clear error dan unknown-write reload. Gunakan fixture baru; jangan mengubah pre-existing data tanpa approval. Actual session/limiter QA tidak dibuktikan oleh mocked UI tests.

Belum ada Scenario live SQL, migration apply, browser QA, cloud change atau release pada implementasi lokal ini. Historical intermittent login 503 tetap unresolved; tidak ada klaim root cause/permanent fix. Physical runtime SQL identity tetap NOT VERIFIED.

## 16. Scenario integration source dan checkpoint Testing (2026-10-31)

Historical snapshot sebelum run Scenario pertama; status PENDING dan rencana pengujian di bagian ini dipertahankan. Perkembangan run, cleanup, dan koreksi source sesudahnya dicatat pada bagian 17.

Evidence lanjutan yang telah diterima sebelum task source test: Development migration 0001 PASS; Development browser QA 8/8 PASS berdasarkan observasi owner; Testing migration 0001 PASS dengan satu invocation. Testing ledger berisi 0000/0001, schema Scenario/PK/FK RESTRICT/index/status draft readback PASS. Historical CRLF hash 0000 Testing tetap utuh. Ini memakai evidence sebelumnya, bukan koneksi atau apply ulang pada task ini. Phase 1A merged; Gate 1 CLOSED dan Gate 2 OPEN.

### Source dan verifikasi offline

- `tests/integration/scenario-crud.integration.test.ts`: satu bounded flow melalui actual Depot/Scenario services dan repositories, tanpa database acquisition saat module import. Dua Depot (aktif/nonaktif), satu Scenario valid dengan UUID tag; create/read/list/update/persistence/no-op/delete, lossless string ID dan seed di luar safe Number range, status draft read-only, inactive-parent create/switch rejection, retained inactive reference edit, serta actual FK RESTRICT dan parent delete setelah child dihapus.
- `tests/fixtures/scenario-integration-fixtures.ts` dan unit test-nya: record actual insert ID sebelum service readback, registry Scenario/Depot terpisah, cleanup exact-ID child-first dengan ownership tag dan readback absence. Tidak ada broad deletion. Unknown mutation/insert identity/readback atau cleanup yang tidak dapat dikonfirmasi menghentikan subsequent writes/cleanup; laporkan UUID tag, known IDs dan kategori unrecorded insert untuk rekonsiliasi manual, tanpa retry otomatis atau raw provider error. Assertion failure tanpa uncertain write tetap boleh cleanup fixture yang ownership-nya terbukti.
- TDD helper: 14 assertion failures sebelum implementasi → 14/14 PASS. Targeted Scenario backend/validation/API/UI, existing target guards dan helper: total 7 files / 132 tests PASS. Typecheck dan lint PASS pada public snapshot tanpa private env. Vite future native-config-loader warning tetap informational. Full 511-test evidence pada bagian 15 tetap historical; full suite tidak dijalankan ulang untuk penambahan test ini.
- `vitest list --filesOnly` dengan synthetic `.invalid` target memastikan config integration memilih file Scenario saja saat difilter; default config mengecualikan integration dan menyertakan safety unit tests. Mode ini tidak mengeksekusi test bodies. Config runner tidak diubah. **Source/selection/offline PASS bukan live integration PASS; Scenario integration execution masih PENDING.**
- Focused fresh-context review atas test/helper dan dokumentasi terkait selesai: 0 Critical, 0 Important, 0 Minor tersisa setelah memperbaiki privacy assertion list, status README dan assertion persistence enum. Review menilai source/ownership/cleanup, bukan actual SQL, current grants, physical target atau release readiness.

### Application privilege dan guard sebelum run terpisah

Kontrak historis [Testing live foundation, bagian H](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md#h-application-role) telah memverifikasi dedicated APPLICATION dengan SELECT/INSERT/UPDATE/DELETE pada exact escaped database scope `courier_route_planner_testing`. Scope ini mencakup tabel Scenario baru; flow tidak memerlukan CREATE/ALTER/INDEX/REFERENCES, grants baru atau credential migrator. Tidak ada missing privilege yang terbukti dari kontrak tersebut; current credential validity/effective access belum diuji pada task ini.

Run berikut hanya setelah approval eksplisit untuk satu attempt:

1. Owner menyediakan existing APPLICATION Testing secara privat melalui prosedur isolated launcher; bukan Dev/Production/admin/migrator. Target physical resource/role memakai accepted independent mapping dan attestation owner, tidak disimpulkan dari URL/database name.
2. Child process bersih dari inherited target overrides dan Vercel context; inject hanya intended Testing application config, tanpa mencetak nilai. Guard existing wajib `RUN_DB_INTEGRATION=1`, `APP_ENV=testing`, exact logical database `courier_route_planner_testing`, local/non-Vercel dan TLS yang berlaku. Jangan fallback atau membuka private files pada task source/offline ini.
3. Gunakan **existing runner dengan exact file filter**, bukan seluruh integration directory:

   ```bash
   npm run test:db -- tests/integration/scenario-crud.integration.test.ts
   ```

   Command ini tidak otomatis memuat credential privat; isolated setup di atas wajib terlebih dahulu. Maksimal satu invocation, tanpa watch/retry. Expected mutation terbatas pada create dua Depot/satu Scenario, update/no-op/deactivate serta delete fixture run sendiri; negative validation/FK cases tidak boleh mengubah shared records. List memakai bounded cursor/limit dan hanya mengassert fixture sendiri; repository dapat membaca satu extra row untuk pagination, tanpa mengubah atau mencatat row tersebut.
4. Keberhasilan wajib mencakup Scenario absent setelah delete, parent delete setelah child removal, dan cleanup receipt `pending` kosong untuk kedua jenis fixture. Jika error/timeout/outcome ambiguous: STOP, simpan safe tag/recorded IDs/status; jangan rerun, broad cleanup, migration atau asumsi rollback. Actual run/result/cleanup tetap PENDING sampai checkpoint tersebut dilakukan.

Task ini tidak memanggil `test:db`, SQL, database, migration, cloud atau HTTP aplikasi. Preview authentication/session/limiter QA dan release approval tetap terpisah; historical intermittent login 503 unresolved. Physical runtime SQL identity tetap NOT VERIFIED.

## 17. Depot delete precondition correction (2026-10-31)

Snapshot koreksi lokal/offline sebelum rerun; verdict dan rencana run pada bagian ini tetap historis. Hasil rerun aktual berikutnya tercatat pada [bagian 18](docs/14_TESTING_QA.md#18-scenario-integration-rerun--actual-evidence-2026-10-31).

Evidence terdahulu yang diterima: live Scenario integration pertama 1 FAIL karena DELETE Depot referenced mengembalikan HTTP 400 dan menjadi `MUTATION_OUTCOME_UNKNOWN`. Probe terpisah mengonfirmasi JSON terbaca, `details.code` numerik `61100002` dipertahankan SDK/Drizzle, tetapi errno/SQLSTATE FK belum terbukti. Ini bukan dasar memetakan seluruh HTTP 400 atau `61100002` menjadi FK. Semua fixture dari run dan probe kemudian cleanup PASS dengan approval terpisah; tidak ada fixture unresolved. Task koreksi ini hanya lokal/offline, tidak mengulang SQL, probe, migration atau cleanup.

`DepotRepository.remove` kini memakai satu query EXISTS berparameter pada `scenarios.depot_id`, inner `LIMIT 1`, tanpa filter status Scenario/Depot. Predicate didukung index existing `scenarios_depot_id_idx`; tidak ada schema/migration baru. Validasi full-result Drizzle mewajibkan tepat satu row dengan flag string `0` atau `1`: empty/null/malformed result bukan bukti ketiadaan referensi. Failed read menghasilkan `UNAVAILABLE` dan tidak melakukan DELETE. Referensi terkonfirmasi menghasilkan `DEPOT_IN_USE` di luar wrapper read/mutation, sehingga service/API mempertahankan 409. Absence terkonfirmasi melanjutkan DELETE existing sekali, termasuk 404 bila row sudah tidak ada.

Precondition dan DELETE **tidak atomik**. FK RESTRICT tetap wajib; concurrent child insert setelah precheck dapat menyebabkan unknown/503 bila provider error tidak dikenali. Tidak ada retry atau forced 409. Positive precheck dapat menghasilkan 409 konservatif bila child dihapus sesaat sesudah read. Query/error/credential tidak dibuka pada response. Penolakan auth/Origin/body/environment tetap tidak memperoleh database.

TDD RED merekam **27 failed / 19 passed** pada dua file sebelum perubahan production. Percobaan awal koreksi menunjukkan perlunya membaca `rows` dari full-result driver; validasi diperbaiki tanpa melonggarkan kontrak. GREEN akhir **46/46 PASS**. Cases: referenced active/inactive tanpa DELETE, absence lalu satu DELETE, failed/malformed/indeterminate precheck tanpa DELETE, known native FK tetap conflict, serta generic `61100002`, FK lain dan transport timeout setelah precheck tetap unknown/no-retry. API 409/503/404/204 dan zero-DB authorization guards ikut diverifikasi dengan transport sintetis dan SDK/Drizzle existing.

Full offline suite **26 files / 548 tests PASS**; coverage menjalankan 548 tests PASS dengan all-source scope/threshold informational existing. Depot repository: lines **95.83%**, branches **96.29%**, functions **100%**. Lint, typecheck, build Turbopack dan post-build typecheck PASS pada public snapshot dengan installed dependencies existing tanpa private env. Warning future native-config-loader Vite tetap informational. Source review independen: **0 Critical / 0 Important / 0 Minor** tersisa. Tidak ada perubahan service/API contract, auth/session/limiter, driver/dependency version, migration SQL atau journal.

Nama/komentar integration diselaraskan: `DEPOT_IN_USE` memverifikasi **guard aplikasi**, bukan membuktikan langsung rejection FK di SQL live. Existing schema/migration FK evidence tetap terpisah. Flow sukses memiliki hingga 38 query dengan current prechecks; query timeout 5 detik, overall test timeout 240 detik dan no-retry/unknown-write STOP tidak diubah. UUID ownership, registry ID, cleanup exact-ID child-first dan receipt absence tetap utuh.

**READY FOR SEPARATELY AUTHORIZED SCENARIO INTEGRATION RERUN** hanya untuk source/offline readiness. Gunakan existing `npm run test:db -- tests/integration/scenario-crud.integration.test.ts` dalam isolated local process setelah approval baru, fresh source/target/history/role guards, `APP_ENV=testing`, `RUN_DB_INTEGRATION=1`, exact `courier_route_planner_testing`, dan owner-supplied APPLICATION Testing; tidak ada fallback Dev/Production/admin/migrator. Scope tetap dua Depot/satu Scenario valid, operasi run sendiri dan cleanup terverifikasi; tanpa automatic retry. Jangan memakai approval atau snapshot source lama untuk menjalankan kode yang sudah berubah.

Live integration tetap **NOT PASS** sampai rerun aktual; Preview/release dan schema readiness Production tetap memerlukan checkpoint yang berlaku. Precondition membutuhkan tabel Scenario existing; Development/Testing migration sudah diterima, bukan izin apply Production. Physical runtime SQL identity **NOT VERIFIED**; Gate 1 CLOSED, Gate 2 OPEN. Order dan fitur lain tetap di luar scope.

## 18. Scenario integration rerun — actual evidence (2026-10-31)

Snapshot evidence rerun sebelum publikasi; status aplikasi belum published pada bagian ini tetap historis. Perkembangan setelah PR #31 dan laporan owner ada pada bagian 19.

Evidence berikut berasal dari satu eksekusi Testing yang diotorisasi setelah koreksi precondition, bukan pengujian ulang pada task dokumentasi ini. Historical NOT PASS di bagian 17 dan hasil probe/cleanup sebelumnya tetap dipertahankan.

- [DONE] Scenario CRUD selesai lokal. Migration 0001 Development/Testing dan schema/FK RESTRICT/index readback telah PASS pada checkpoint masing-masing. Development browser QA **8/8 PASS** adalah observasi owner. Existing offline suite **26 files / 548 tests PASS**, coverage, lint, typecheck, build dan post-build typecheck berlaku untuk source yang tidak berubah; tidak dijalankan ulang karena koreksi dokumentasi.
- [DONE] Tepat **1 invocation**, **1/1 test PASS**, exit **0**, hanya file Scenario melalui command existing di bawah. Isolated launcher memakai `APP_ENV=testing`, `RUN_DB_INTEGRATION=1`, exact database `courier_route_planner_testing` dan existing APPLICATION Testing. Tiga preflight read-only memverifikasi logical database/current account/TLS, dua ledger entries sesuai accepted history, dan ketiadaan fixture lama. Resource/role mapping memakai accepted independent owner records dan private-source metadata yang tidak berubah; bukan physical runtime SQL identity proof.

  ```bash
  npm run test:db -- tests/integration/scenario-crud.integration.test.ts
  ```

- [DONE] Test mengassert create/read/list/update/persistence/no-op/delete, lossless BIGINT ID/seed, default read-only `draft`, active-Depot acceptance, inactive-Depot create/switch rejection, dan retained inactive reference edit. Precondition reference flags **1, 0, 0**; flag positif menghasilkan `DEPOT_IN_USE` tanpa DELETE Depot. Dua DELETE Depot sesudah absence precheck berhasil. Ini bukti guard aplikasi; FK RESTRICT tetap safeguard database, sedangkan concurrency race **tidak diuji**.
- [DONE] Metadata mencatat **38 SQL operations**: **26 SELECT, 4 INSERT, 5 UPDATE, 3 DELETE**; semuanya HTTP 200, tanpa transport failure atau retry. Dua Depot dan satu Scenario valid dibuat; satu negative Scenario INSERT tidak membuat row. DELETE terdiri dari satu Scenario lalu dua Depot melalui flow dan cleanup exact-ID milik run.
- [DONE / LIMITATION] Assertion akhir test yang lulus memastikan `cleanupComplete=true` dan kedua `pending` kosong. Helper mencatat ID sebelum readback, memverifikasi ownership UUID, membersihkan child-first dan mengonfirmasi readback absence sebelum melupakan ID. Ini **cleanup evidence dari test yang berjalan**, bukan independent post-run absence verification berbasis ID tersimpan.
- [LIMITATION] Persisted wrapper tidak menangkap console receipt fixture: `fixture=null`, `cleanupVerified=false`, verdict **`STOP_NOT_PASS`** tetap dipertahankan. ID rerun tidak tersedia dari artefak tersimpan; raw stdout/stderr sengaja tidak disimpan. Jangan menebak atau mengganti dengan ID historis. Gap ini adalah reporting limitation, bukan bukti test/mutation gagal atau fixture tersisa. Tidak ada unresolved mutation yang teramati; tidak ada retry, SQL tambahan atau cleanup spekulatif untuk melengkapi receipt.
- [BOUNDARY] Physical runtime SQL identity tetap **NOT VERIFIED**. Generic `61100002` dan timeout pada mutation setelah precheck tetap unknown/503, tanpa klaim seluruhnya FK atau perbaikan historical intermittent login 503. Bagian 15–17 tetap snapshot historis; hasil PASS terbaru tidak menulis ulang kegagalan terdahulu.
- [PENDING] Phase 1B belum committed/published. Remote Quality Gate kandidat, actual Scenario Preview QA beserta auth/session/Origin/cookie/shared-limiter checks dan owner merge/release approval tetap terpisah. Production migration 0001 memerlukan review/approval sendiri sebelum release yang memakai tabel Scenario; tidak ada migration saat install/build/CI/deploy. Gate 1 CLOSED; Gate 2 OPEN. Order, freeze, generator dan algoritma tetap di luar scope.

## 19. Phase 1B Testing post-merge closure assessment (2026-11-01)

### Target dan provenance

Aplikasi sudah merged melalui [PR #31](https://github.com/ArdhanKurniawan/courier-route-planner/pull/31), bukan lagi kandidat aplikasi yang belum dipublikasikan. Accepted Testing SHA: `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`. [Quality run 41269900374](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/41269900374), event push/testing, completed SUCCESS untuk exact SHA. Metadata Vercel mengikat [stable Testing alias](https://courier-route-planner-git-testing-ardhankurniawans-projects.vercel.app) ke `dpl_96DD4QwZsw27ETQQa98fDSjuVwzz`, Preview/testing, SHA yang sama, READY 1 November 2026 pukul 10.37.46 WIB. Tree merge identik dengan feature commit `51489bee552c88723a130ea019b0d47ca00d125c`, sehingga existing source/test evidence dapat dipakai kembali.

Laporan owner diterima **1 November 2026**: Browser QA Scenario CRUD pada stable Testing Preview telah dilakukan dan hasilnya aman. Labelnya **OWNER-OBSERVED**, bukan automated atau independently verified. Environment/alias dan SHA di atas adalah konteks laporan dan target yang cocok pada metadata, bukan capture binding per HTTP request. **Tanggal/jam pelaksanaan QA aktual, browser, status/body per case dan screenshot/log terpisah belum diberikan (UNKNOWN).** Tanggal pelaporan maupun waktu READY deployment bukan waktu QA.

### Rekonsiliasi evidence

| Area | Evidence yang tersedia | Status dan batas pembuktian |
| --- | --- | --- |
| Scenario Create/Read/Update/Delete | Owner menyatakan Browser QA core CRUD pada stable Preview aman | **PASS — OWNER-OBSERVED agregat**; tidak mengarang hasil/status per endpoint |
| Persistence dan status draft | Existing Testing integration 1/1 dan offline assertions; belum ada rincian Browser QA baru | **PENDING — detail Browser QA**; existing service/DB evidence tetap berlaku |
| Validasi input server | Existing Zod/API unit tests; belum ada transkripsi negative Scenario HTTP pada stable Preview | **PENDING — detail Browser QA**; bukan klaim server validation belum diimplementasikan |
| Depot aktif/nonaktif | Existing integration menguji active create, inactive create/switch rejection, dan retained-inactive edit | **PENDING — detail Browser QA**; tidak mengubah layer integration menjadi owner browser evidence |
| FK RESTRICT / DEPOT_IN_USE | Existing schema/FK readback dan live application precondition proof | **PENDING — detail Browser QA**; concurrency race belum diuji |
| Authentication dan logout | Phase 1A historical owner observations serta existing guards/tests; laporan terbaru tidak merinci login/logout | **PENDING — detail post-merge Browser QA**; tidak menganggap semua auth checks PASS dari CRUD saja |
| Session/cookie | Existing absolute 12-hour/no-rolling contract dan synthetic tests | **PENDING — live expiry/non-renewal/cookie observations** |
| Origin protection dan shared limiter | Existing source/offline tests; belum ada rincian runtime negative-Origin/429 pada target ini | **PENDING — runtime detail**; tidak mengubah env, melemahkan limiter, atau menjalankan probe untuk mengisi tabel |
| Post-merge Quality Gate | GitHub run exact accepted SHA completed SUCCESS | **PASS — provider read**, bukan local rerun |
| Deployment/alias identity | Vercel READY, testing branch/SHA dan stable alias cocok | **PASS — control-plane metadata**, bukan Browser/DB isolation verification |

Existing 548/548 offline tests, Development browser QA 8/8 OWNER-OBSERVED, migration 0001 Development/Testing PASS dan live Testing integration 1/1 PASS tetap evidence bertanggal sebelumnya. Post-merge CI memverifikasi job quality; tidak menjalankan live DB integration. Tidak ada SQL, migration, integration, application HTTP atau Browser QA baru pada task dokumentasi ini.

### Readiness administratif dan pekerjaan yang tetap terbuka

**READY FOR ADMINISTRATIVE CLOSURE — Testing core Scenario CRUD**, dengan scope owner-observed agregat di atas bersama implementation/review, integration dan exact-commit CI/deployment evidence. Ini penilaian milestone core CRUD Testing, **bukan** klaim semua baris Browser QA PASS, seluruh Full Feature/Release DoD terpenuhi, Production-ready, atau Gate 2 CLOSED. Detail PENDING tetap terlihat untuk rekonsiliasi QA lanjutan; tidak menambah endpoint/verifier, SQL ulang atau syarat Gate 1 baru.

Residual evidence tetap: persisted integration fixture IDs/receipt tidak lengkap; wrapper `STOP_NOT_PASS`, `fixture=null`, `cleanupVerified=false` dipertahankan, meskipun test cleanup assertions lulus. Tidak tersedia independent post-run absence verification berbasis ID tersimpan. Physical runtime SQL identity **NOT VERIFIED**; FK concurrency race belum diuji; generic provider error tetap unknown/503 tanpa retry. Insiden login HTTP 503 historis belum memiliki root cause terkonfirmasi. Historical FAIL/PARTIAL serta snapshot bagian 15–18 tidak ditulis ulang menjadi PASS.

Revisi closure documentation ini masih lokal; branch/commit/push/PR memerlukan approval tersendiri. Production/main, env, credentials, migrations dan database tidak diubah. Gate 1 CLOSED; Gate 2 OPEN. Persiapan Phase 1C Order CRUD dapat diusulkan terpisah, tanpa implementasi pada task ini.

## 20. Phase 1C Order local implementation (2026-11-01)

Baseline: accepted Testing PR #32 merge 815485b3beca80cee105c49aca9acdb123042653. This is LOCAL SOURCE/OFFLINE evidence, not migration, runtime, Preview or Production acceptance. Gate 1 CLOSED; Gate 2 OPEN.

Owner approved canonical uppercase, max 64 Unicode characters, scoped case-insensitive uniqueness and then explicitly accepted accent-insensitivity. Tests exercise normalization/expansion, finite coordinates, nullable address, BIGINT string boundaries, strict source/Scenario immutability, scoped reads/mutations, actual-count independence, no-op update, duplicate/parent conflicts, malformed replies and fail-closed unknown outcomes. Protected API/page tests retain session/Origin/environment/body boundaries and zero DB acquisition for rejected requests. UI tests cover Scenario selection, manual create/edit/delete, dummy-source preservation, cancellation, pagination, expired access, stale edit reset, bounded errors and uncertain-write lock.

TDD: validation/schema RED 32 assertion failures -> 34/34 GREEN including the existing schema checks; backend/precondition RED 31 -> 31/31 GREEN; API RED 15 -> 15/15 GREEN; UI RED 11 and page/navigation RED 2 -> combined 24/24 GREEN; integration safety helper RED 6 -> 6/6 GREEN. Full regression: 34 files / 644 tests PASS at this checkpoint. Initial sandbox cache EPERM occurred before collection and is not RED evidence; a test-case BigInt-name formatter failure was corrected before the validation RED. A parallel-read fixture ordering issue and POST status fixture were corrected without weakening production behavior. TypeScript uses the existing target and lossless BigInt constructor, not newly unsupported literal syntax.

Final verification after focused review corrections: 34 files / 649 tests PASS; coverage, ESLint (zero warnings), Next route type generation + TypeScript, offline db:check, Turbopack build and post-build typecheck PASS. Documentation validation PASS: 430 internal links/anchors, 45 MASTER_GUIDE source parity checks and 47 MANIFEST byte/hash entries; git diff --check PASS. Historical/private source preservation is checked separately without credential reads. Initial typecheck rejected new BigInt literal syntax under the existing compiler target; lossless BigInt constructors corrected this without changing compiler config. Independent fresh-context review found 0 Critical, 1 Important (unrecognized JSON mutation errors did not lock writes), and 1 Minor (explicit Scenario reload kept stale selected configuration). Both were reproduced by four failing UI assertions and corrected: component suite 16/16 GREEN, then the final whole suite/quality checks above. The UI now accepts only known definitive status/code rejection pairs as recoverable; malformed/unrecognized responses stay uncertain until explicit successful reload. Selected Scenario metadata refreshes without changing Order count. No second independent re-review is claimed; the fixes are verified by regression tests. Tests/build run against a byte-matched public source copy with existing installed dependencies and no private env, clean child target environment, no new dependency install. The existing Vite native-config-loader warning is informational; file-only integration discovery also reports the existing mixed-export config warning. The initial public build's no-cache notice concerns build caching, not functional correctness. File-only discovery selected exactly the new Order integration file and executed no test body. No claim of live SQL or independent physical runtime SQL identity is made.

### Prepared Testing integration — NOT RUN

A separate exact-file flow is prepared for a later, explicitly authorized Testing APPLICATION run after migration 0002 and schema/collation/grants verification. Existing RUN_DB_INTEGRATION=1, APP_ENV=testing, exact logical database and local/non-Vercel guards remain unchanged; physical target/role use independent evidence, never only the logical name. This task reads no private credential.

Proposed invocation after approval and isolated private setup: npm run test:db -- tests/integration/order-crud.integration.test.ts. Maximum one invocation/no retry, 100 transport queries and a 600-second test bound; existing individual DB requests retain their 5-second timeout. Fixtures: one Depot, two Scenarios, three Orders (including a test-only dummy row), all tagged by UUID. The flow covers case/accent duplicate rejection, same code in another Scenario, cross-Scenario denial, configured-count independence, retained dummy source, no-op update and Scenario deletion restriction.

Record insert IDs before service readback; cleanup uses only recorded IDs and ownership markers in Order -> Scenario -> Depot order, with absence reads and a structured receipt even on failure. Unknown mutation/unrecorded ownership blocks further writes/cleanup. No broad query/delete, reset, seed, truncate, mutation retry or Production SQL. The live collation/FK and cleanup result remain PENDING until actually executed. Historical Phase 1B receipt STOP_NOT_PASS, physical identity NOT VERIFIED, untested FK concurrency and unresolved historical login 503 remain unchanged.

### Development migration TLS correction — LOCAL/OFFLINE ONLY, 2026-11-03

`db:migrate` now uses `scripts/migrate-development.mjs` with the installed mysql2 and official Drizzle ORM migrator. The Dev credential helper requires both TLS flags; the runner checks the authorized TLS socket and hostname before Drizzle queries. Kit's SSL validator no longer sits between these flags and mysql2. Testing/Production tooling, SQL 0000/0001/0002 and the journal are unchanged.

TDD regression first failed on missing hostname verification; the initial runner scaffold then failed behavior assertions before implementation. `tests/unit/dev-migration-runner.test.ts` mocks only mysql2 transport and keeps installed Drizzle hashing/splitting/migration code real. Offline coverage includes native hostname mismatch, unauthorized certificate and handshake failures, non-Dev zero acquisition, pending 0002 only after 0000/0001, already-recorded skip, historical ledger/hash parity, DDL failure, lost ledger acknowledgement, credential-free output, import safety and graceful/forced closure timeouts. Synthetic peer metadata is not a live TLS handshake or provider integration PASS.

No migration or live SQL was executed for this correction. Drizzle's timestamp-based selection still requires explicit preflight of all ledger hashes and schema state. Its transaction rollback does not promise atomic TiDB DDL rollback. Failure/ambiguous completion is STOP without retry or repair. Historical 649-test evidence and previous live/preflight verdicts are retained as dated evidence, not rewritten by these new offline checks. Actual corrected-path apply remains separately authorized work; Gate 1 CLOSED, Gate 2 OPEN.

Local verification 2026-11-03: 21 runner cases plus 53 DB environment cases PASS; full coverage run 35 files / 670 tests PASS. Lint, typecheck, offline `db:check`, build and post-build typecheck PASS. A clean-environment native Node 24 import also PASS without invoking the entrypoint. Existing Vite future-loader and Node typeless-ESM warnings are informational; no global module/PATH policy was changed to suppress them. Independent focused review closed with 0 Critical / 0 Important / 0 unresolved Minor findings. These are offline outcomes, not live migration/TLS or Production acceptance.

### Remaining human checkpoints

1. Separately authorize Development migration preflight; verify existing migration hashes/formatting history, exact target/resource/role/TLS, reviewed grants, live collation framework, and Scenario FK compatibility. Then review one-time apply and partial-failure mitigation separately.
2. After approved Dev apply, Browser QA with new owned fixtures: selection/counts, CRUD, invalid input, duplicate/cross-Scenario/source protections, cancellation and Scenario-in-use response. No automated claim from component tests.
3. Separately approve Testing migration and one bounded exact-file integration run with persisted cleanup receipt.
4. Pre-commit review and exact allowlist, then separate Git/PR authorization, required CI and actual Preview auth/cookie/Origin/limiter/Order QA. Owner release approval remains separate; no Production release is authorized here.

## 21. Phase 1C verification and Draft PR readiness (2026-11-07)

Sections 18–20 remain historical evidence. Phase 1C implements protected, Scenario-scoped Order CRUD and rejects incomplete TiDB SELECT responses before they can appear as empty lists. An empty first page that contradicts a positive count returns HTTP 503. The UI keeps writes locked until a successful reload. Valid empty results and exhausted cursor pages remain supported.

- **Accepted PASS** — migration `0002` in Development and Testing, Testing post-apply verification, and Development core Browser QA based on owner evidence. The previous reviewed snapshot passed 703/703 offline tests. The focused correction reproduced nine failures before the fix and passed 11/11 focused cases afterward. Final offline regression passed 714/714 tests across 35 files, including 25/25 receipt tests. ESLint, typecheck, offline db:check, build and post-build typecheck passed. Independent focused review found no unresolved findings.
- **PENDING / NOT EXECUTED** — live Order CRUD integration against Testing. Additional Browser/security QA is **PARTIAL**. Physical runtime SQL identity remains NOT VERIFIED, the FK concurrency race is untested, and the historical login 503 remains unresolved.
- **Receipt storage** — use an existing private local directory outside Git for `ORDER_INTEGRATION_RECEIPT_DIR`. On the verified Windows host, the existing user profile can be used from a normal local shell after the guard passes. Custom ACL provisioning and a dedicated receipt root are deferred. The runner rejects unsafe access, verifies the UUID run directory before storing a receipt, and retains durable tracking, scoped cleanup, and stop-on-ambiguity behavior. Reconciliation stays read-only.
- **Draft and merge** — a Draft PR to `testing` can be opened with pending QA recorded. [Quality Gate](.github/workflows/quality.yml) is offline and required on the current PR candidate. Before merge, satisfy applicable acceptance criteria, verify Preview access and required QA, and obtain a green check on a current base. Live DB integration remains part of [Feature DoD](docs/19_DEFINITION_OF_DONE.md#2-feature-dod). Production apply and release require separate approval.

Gate 1 CLOSED. Gate 2 OPEN.

## 22. UAT Testing Phase 1C dan 2A (2026-11-08)

Baseline UAT Testing `5696902` mencakup Order CRUD Phase 1C (#33–#35), Map Phase 2A (#36), dan koreksi HTTP 503 pada Scenario kosong serta tes ResizeObserver (#37). [Quality Gate pada SHA Testing](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/42475718520) dan [deployment Preview terkait](https://vercel.com/ardhankurniawans-projects/courier-route-planner/DHxc2tKYcPynRcnR2ccgqSwGWbKk) sudah diverifikasi.

| Status | Cakupan bukti |
|---|---|
| PASS — owner-observed Browser UAT | Login admin dan akses Map di Testing Preview. Owner membuat Order sintetis `QA-MAP-001`, melihat marker Depot dan Order, mengubah koordinat melalui CRUD, lalu melihat marker tetap di posisi baru setelah reload penuh. |
| PASS — owner-observed penghapusan Order | Owner menghapus `QA-MAP-001` dan melihat daftar Order kembali kosong dengan jumlah aktual 0. Bukti ini mencakup Order tersebut dan daftar yang diamati. |
| PASS — bukti integrasi terpisah | Migrasi `0002` Development dan Testing, Testing Order CRUD live integration 1/1 termasuk isolasi Scenario dan cleanup terverifikasi dengan 0 fixture tersisa. |
| PASS — owner-observed logout dan akses tanpa sesi | Setelah logout, `/map` mengarahkan ke `/login`. GET `/api/scenarios/90001/orders?limit=1` mengembalikan HTTP 401 dengan JSON `UNAUTHORIZED`. Cookie `__Host-crp-admin-testing` teramati sebelum logout dan hilang setelah logout. |
| PASS — owner-observed POST tanpa sesi | POST Orders pada Testing Preview mengembalikan HTTP 401 dengan kode `UNAUTHORIZED`. |
| PASS — owner-observed penolakan Origin | Origin tidak sah menghasilkan HTTP 403 dengan kode `FORBIDDEN` dan pesan `Request origin denied.` |
| PASS — owner-observed atribut cookie | Owner mengonfirmasi `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, `Max-Age=43200`, dan ketiadaan atribut `Domain` pada cookie admin saat login. |
| PASS — owner-observed rate limiter | Lima respons HTTP 401 diikuti HTTP 429 dan pesan pembatasan login di UI. Respons 429 memuat kode JSON `RATE_LIMITED`, pesan `Login temporarily limited.`, dan header `Retry-After: 848` (detik). |

**Browser/security QA PASS untuk acceptance rilis Phase 1C dan 2A.** Empat kategori yang sebelumnya tertunda telah dikonfirmasi owner melalui Chrome pada Testing Preview. Bukti akhir diterima pada 2026-11-13. Tes offline yang sudah diterima mencakup autentikasi, expiry dan cookie sesi, penolakan Origin dan mutasi tanpa sesi, serta limiter dengan transport Redis sintetis. [Kontrak keamanan](docs/13_SECURITY.md#single-admin-mvp-contract) · [Tes sesi](tests/unit/admin-auth.test.ts) · [Tes autentikasi](tests/unit/admin-access.test.ts) · [Tes API Order](tests/unit/order-api.test.ts) · [Tes limiter](tests/unit/login-rate-limit.test.ts)

### Migrasi Production dan status rilis (2026-11-13)

Snapshot Production berstatus `Succeeded`, masih berlaku saat eksekusi, dan dapat dipilih di Snapshot Restore. Pemeriksaan pemulihan berhenti pada pemilihan snapshot.

Setelah preflight read-only dan persetujuan owner, runner mysql2 dan Drizzle dari baseline Testing `eba494b` menerapkan `0001_scenarios` lalu `0002_orders` dalam satu eksekusi dengan exit code `0`. Runner memverifikasi sertifikat dan hostname sebelum menjalankan query. [PR #39](https://github.com/ArdhanKurniawan/courier-route-planner/pull/39)

Verifikasi read-only pascamigrasi mengonfirmasi tepat tiga entri ledger dengan hash dan timestamp yang sesuai, termasuk hash historis `0000`. Kolom dan primary key `depots`, `scenarios`, dan `orders` sesuai. Foreign key Scenario → Depot dan Order → Scenario memakai `RESTRICT` untuk update dan delete. Indeks, keunikan kode Order per Scenario, dan collation `utf8mb4_unicode_ci` terverifikasi.

Tahap berikutnya adalah review PR `testing` → `main`, Quality Gate PR, dan smoke test setelah deployment.

Temuan UX owner: `/login` masih dapat menampilkan form pada sesi admin aktif. Redirect ke home (`/`) dijadwalkan setelah release ke `main` dan sebelum Phase 2B. [Roadmap](docs/18_ROADMAP_BACKLOG.md#phase-1--admin-baseline)

## 23. Live Acceptance Phase 2B di Testing (2026-11-15)

Owner menerima Live Acceptance Save & Regenerate pada Vercel Testing Preview dengan baseline `287ec06` ([PR #48](https://github.com/ArdhanKurniawan/courier-route-planner/pull/48)). Quality Gate baseline lulus. Deployment Preview lama diisolasi sebelum migrasi. Runner Testing menerapkan `0003_dummy_order_operations` sekali dengan exit code `0`. Pemeriksaan read-only mengonfirmasi entri 0003 tunggal dengan hash dan timestamp yang cocok, ledger 0000–0002 utuh, serta kolom, primary key, unique constraints, dan foreign key sesuai migrasi.

| Status | Cakupan bukti |
|---|---|
| PASS | Owner memverifikasi sesi admin dan memperoleh HTTP 200 dengan `data: null` dari GET status operasi untuk ID Scenario probe. Jalur ini menjalankan pembacaan ledger melalui koneksi mysql2 dengan verifikasi TLS di runtime Vercel Testing. |
| PASS | Owner memilih Scenario fixture dan Depot terkait. Preview `random-v1` dengan seed 42, tiga pelanggan, dan radius 50–500 m menghasilkan tiga titik. |
| PASS | Pada fixture awal, Save menyimpan tiga Order dummy yang terlihat di Orders. Regenerate mengganti ketiga Order dummy, lalu Map menampilkan tiga marker dari batch pengganti. |
| PASS | Pada fixture terpisah, Regenerate mengganti tiga Order dummy dengan empat. Owner melihat Order manual dengan kode, koordinat, dan atribut tampilan yang sama sebelum dan sesudah penggantian. |
| PASS | Pembacaan TiDB mengonfirmasi batch terkait hanya tercatat pada Scenario fixture. SC1 (`90001`) tetap terhubung ke Depot awal dan memiliki nol Order pada pemeriksaan pascapengujian. |
| PASS | Dua operasi pada sesi pengujian Order manual berstatus `confirmed`. Ledger mencatat Save 3 dan Regenerate 4 dengan 3 penggantian, tanpa operasi aktif. Catatan terminal dipertahankan sesuai ADR untuk mencegah replay. |
| PASS | Verifikasi read-only setelah cleanup menemukan nol Order, nol Scenario, dan nol Depot fixture yang tersisa. |
| TIDAK DIUJI LIVE | Fault injection `COMMIT_UNKNOWN` belum dijalankan di Vercel Testing karena mekanisme terisolasi tidak tersedia. Penanganan kehilangan ACK COMMIT tercakup dalam [tes offline writer](tests/unit/dummy-order-writer.test.ts). |

Pengujian transaksi terisolasi sebelumnya di TiDB Testing mencakup rollback setelah INSERT ditolak dan konflik kunci antarkoneksi. Bukti UAT di atas mencakup alur admin di Vercel Testing. Edit Order dummy belum diobservasi pada sesi 15 November ini. Sesi Part E.5 berikutnya mencatat bukti edit dan hapus pada [bagian 25](docs/14_TESTING_QA.md#25-kontrak-get-setelah-cleanup-phase-2b-part-e5).

## 24. Verifikasi lokal Phase 2B Part E dan E.1

Testing Live Acceptance pada bagian sebelumnya tetap tercatat sebagai bukti untuk baseline `287ec06`. Part E dan E.1 menambahkan mode Production dan guard PUT/DELETE Order dummy pada kandidat lokal. [Kontrak mode dan guard](docs/04_TECH_STACK_ADRS.md#addendum-part-e--production-safe-writer)

| Pemeriksaan lokal Part E dan E.1 | Hasil yang tercatat |
|---|---|
| Focused tests | 158/158 PASS |
| Full offline suite dan coverage | 938/938 PASS pada masing-masing run |
| ESLint, typecheck, `db:check`, build dan post-build typecheck | PASS. Build standar lulus pada percobaan akhir setelah kegagalan worker CSS Turbopack. |

Tes offline mencakup penolakan berdasarkan mode, guard saat ledger aktif, mutasi manual yang dibatasi `source` pada SQL, perubahan `source` di antara pembacaan dan penulisan, dan penanganan kehilangan respons COMMIT tanpa retry mutasi otomatis. Fault injection `COMMIT_UNKNOWN` live tetap **NOT TESTED**. Bukti UAT edit dan hapus generated Order pada Part E.5 tercatat di [bagian 25](docs/14_TESTING_QA.md#25-kontrak-get-setelah-cleanup-phase-2b-part-e5).

Tombol Edit dan Hapus masih dapat muncul untuk Order dummy di mode `disabled` dan `recovery`. Server menolak mutasinya. Ini temuan UI Minor yang tidak memblokir Draft PR.

Phase 2B di Production tetap **NOT RELEASED**, aktivasi writer belum dilakukan, dan identitas database fisik dari deployment kandidat **NOT VERIFIED**. Migrasi `0003` di Production dan aktivasi writer memerlukan persetujuan terpisah. Isolasi deployment lama yang masih dapat menulis sebelum aktivasi. [Checklist rilis](docs/12_CI_CD_RELEASE.md#checkpoint-aktivasi-writer-phase-2b)

## 25. Kontrak GET setelah cleanup Phase 2B Part E.5

Pascamerge Testing pada `707a2ef` mencatat PASS untuk Save tiga Order dummy dan satu manual, edit dan hapus Order dummy, perpindahan marker Map, serta Regenerate dengan satu Order manual tetap tersedia. Pemeriksaan read-only TiDB Testing setelah cleanup mengonfirmasi Depot `330001`, Scenario `270001`, dan Order fixture berjumlah nol. Ledger fixture mencatat dua operasi `confirmed` dan nol operasi aktif. SC1 tetap tersedia dengan nol Order.

Sebelum fix Part E.6, GET detail Depot dan Scenario yang telah dihapus mengembalikan `503 UNAVAILABLE`. Probe read-only menunjukkan SELECT TiDB HTTP untuk ID yang sudah tidak ada mengembalikan metadata `types` tanpa `rows`. Validasi transport menolak payload tersebut sebelum repository dapat mengembalikan `null`. Jalur ini sudah ada sebelum Part E.

Perbaikan Part E.6 memakai `SELECT EXISTS` dengan tepat satu flag tervalidasi untuk GET detail. Flag negatif menghasilkan `404 NOT_FOUND`. Flag positif memerlukan tepat satu detail yang valid untuk ID yang sama. Jika detail hilang di antara kedua SELECT, API mengembalikan `503 UNAVAILABLE`. Tes offline memakai transport sintetis dan mencakup respons rusak, kegagalan transport, dan BIGINT di atas batas integer aman JavaScript.

**PASS — OWNER-OBSERVED (Testing).** Pada 21 November 2026 sekitar 22.00–22.01 WIB, owner memeriksa kontrak GET berikut pada [stable Testing alias](https://courier-route-planner-git-testing-ardhankurniawans-projects.vercel.app).

| GET | Hasil |
|---|---|
| `/api/scenarios/270001` | HTTP 404 `NOT_FOUND` |
| `/api/depots/330001` | HTTP 404 `NOT_FOUND` |
| `/api/scenarios/90001` | HTTP 200 |
| `/api/depots/150001` | HTTP 200 |

Keempat respons bertipe `application/json` dan memuat `Cache-Control: private, no-store`.

GitHub mencatat [PR #51](https://github.com/ArdhanKurniawan/courier-route-planner/pull/51) dan [PR #53](https://github.com/ArdhanKurniawan/courier-route-planner/pull/53) merged ke `testing`. [Quality Gate 44915404284](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/44915404284) selesai **SUCCESS** untuk push ke `testing` pada SHA `bfa597501b09480bca9b5150ad1a26799abed913`.

Bukti browser owner mencatat respons HTTP pada stable Testing alias. Pemetaan alias ke deployment ID dan SHA memerlukan metadata Vercel tersendiri dan belum diverifikasi pada checkpoint ini.

Fault injection live `COMMIT_UNKNOWN` tetap **NOT TESTED**. Identitas SQL fisik Production **NOT VERIFIED**. Migrasi `0003` Production **NOT APPLIED**, writer Production **NOT ACTIVATED**, dan Phase 2B Production **NOT RELEASED**.

## 26. Live Acceptance Benchmark Case Persistence di Testing (2026-11-25)

**PASS.** Acceptance Phase 3A PR #2 memakai fixture sintetis terisolasi di TiDB Testing setelah migrasi `0004_benchmark_cases` terverifikasi. Pengujian awal mengonfirmasi preview deterministik, hash canonical yang cocok, commit satu Benchmark Case dengan tiga points, pembacaan ulang dari sesi independen, dan penolakan sumber yang berubah dengan `SOURCE_CHANGED`. Jalur duplicate UUID sebelumnya mengembalikan `UNAVAILABLE`.

| Pemeriksaan lanjutan | Hasil |
|---|---|
| Duplicate UUID dengan hash preview terbaru | `FREEZE_REQUEST_CONFLICT` tanpa membuka transaksi tulis. Pembacaan independen mengonfirmasi satu Benchmark Case dan tiga points yang sama. |
| Controlled rollback sebelum COMMIT | Pembacaan independen tidak menemukan header maupun points sementara. Benchmark Case awal tetap utuh. |
| Cleanup operator | Kepemilikan fixture dan hasil transaksi dikonfirmasi dari receipt privat sebelum penghapusan. Pembacaan independen menemukan nol baris fixture tersisa. Fingerprint dua Scenario pembanding tetap sama. |

Lookup UUID yang sudah committed memvalidasi hash sumber terkini. Unique constraint tetap menangani benturan saat request bersamaan. Jika INSERT header gagal, repository hanya melaporkan conflict setelah rollback terkonfirmasi dan pembacaan independen menemukan UUID committed yang valid. [Tes regresi offline](tests/unit/benchmark-case-persistence.test.ts) · [Harness Testing opt-in](tests/integration/benchmark-case-persistence.integration.test.ts)

Validasi lokal mencatat 95/95 focused tests, 1.191/1.191 unit tests, ESLint, typecheck, dan `git diff --check` lulus. Build lokal berhenti pada kompilasi Turbopack dan belum terverifikasi pada sesi acceptance. Race antar-request tercakup offline. Fault injection kehilangan ACK untuk `COMMIT_UNKNOWN` dan `ROLLBACK_UNKNOWN` belum dilakukan live. Bukti ini mencakup persistence dan menjadi dasar untuk pekerjaan Scenario Freeze API dan UI berikutnya.

---

# SOURCE: docs/15_RESEARCH_BENCHMARK_PROTOCOL.md

# 15 — RESEARCH BENCHMARK PROTOCOL v1

**Status — 2026-11-28.** Proposal revisi evaluasi Hybrid NN + 2-Opt untuk validasi akademik. Scope MVP mengikuti [research decisions](docs/32_RESEARCH_DECISIONS.md). Kontrak solver dan input terdokumentasi pada [docs/33](docs/33_ALGORITHM_SPECIFICATION.md) dan [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md).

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

Kedua jarak direkomputasi dari exact matrix values, node order, input hash, dan matrix hash yang sama. Verifikasi NxN dengan Depot indeks 0, diagonal 0, finite nonnegative values, dan tanpa null/unreachable. Catat actual provider, endpoint/profile/options/version, bukti snapping, serta provenance yang tersedia. Pelaksanaan Research Mode memakai satu provider yang dipilih eksplisit per matriks. Saat provider terkunci gagal, generasi berhenti dengan error. [Kontrak OSRM dan rencana provider](docs/34_OSRM_DISTANCE_CONTRACT.md)

## 5. Determinism and run state

Nearest Neighbor dan best-improvement 2-Opt memakai aturan deterministik di [docs/33](docs/33_ALGORITHM_SPECIFICATION.md). Untuk setiap pengukuran, mulai dari state solver baru. Snapshot tervalidasi dapat dimuat sekali ke memori. Reuse hasil solver sebagai sampel runtime berikutnya dilarang. Catat generator seed sebagai provenance dataset bila digunakan.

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

Simpan raw results sebelum summaries. Run Optimization, Experiments, Results, dan Export memakai ID snapshot, hash, dan actual provider provenance. [Database design](docs/08_DATABASE_DESIGN.md)

```text
benchmark_case_id, distance_matrix_id, input_hash, matrix_hash
dataset_role, customer_count, generation_seed, generator_version
provider, profile, algorithm_version, git_commit_sha, environment_reference
run_number, attempt, run_role, status, error_code
route, nn_initial_distance_m, total_distance_m, improvement_m, improvement_pct
execution_time_ms
```

Format fisik ditetapkan pada task implementasi. Simpan informasi pemetaan indeks ke point serta provenance matriks agar rute dan biaya bisa direkonstruksi dari snapshot tersimpan.

## 11. Scientific reporting and historical protocol

Klaim empiris mengikuti evidence, seperti perbaikan yang benar-benar diamati pada satu ukuran dataset. Research gap, RQ, jumlah dataset, repetisi, warm-up, dan metode statistik memerlukan validasi akademik sebelum evaluasi formal.

Rancangan 2026-10-02 dengan ACO calibration, seeded runs, serta jadwal comparison dua metode **superseded untuk scope aktif**. Versi tersebut tersimpan sebagai [protokol historis](https://github.com/ArdhanKurniawan/courier-route-planner/blob/c5b8684b57141da0ccf196533e3a4bf25de4c5b8/docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). ACO tercatat sebagai Future Development pada [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

---

# SOURCE: docs/16_OBSERVABILITY_RUNBOOK.md

# 16 — OBSERVABILITY & RUNBOOK

## 1. Goals

Saat error, tim harus dapat menjawab:

- request apa gagal?
- environment mana?
- commit/deployment mana?
- operasi apa?
- apakah DB/algorithm/UI?
- user-safe impact apa?

## 2. Logging baseline

Gunakan structured logging di server.

Recommended fields:

```text
timestamp
environment
event
request_id
user_id (jika ada, non-sensitive)
scenario_id
benchmark_case_id
experiment_id
algorithm
error_code
```

Jangan log:

- DATABASE_URL;
- OAuth secret;
- full auth token;
- password;
- sensitive cookies.

## 3. Error taxonomy

Contoh:

```text
VALIDATION_ERROR
AUTH_REQUIRED
NOT_FOUND
DB_ERROR
ALGORITHM_INVALID_ROUTE
ALGORITHM_PARAMETER_ERROR
BENCHMARK_INPUT_MISMATCH
RESOURCE_LIMIT_EXCEEDED
```

## 4. Health endpoint

Phase 0B menyediakan app-only `GET /api/health`; APP_ENV dibaca dan divalidasi saat invocation. Import/typegen/build tidak membutuhkan APP_ENV atau DB credential.

| Kondisi | HTTP | Exact JSON |
|---|---:|---|
| APP_ENV exact development/testing/production | 200 | `{"status":"ok"}` |
| APP_ENV missing/invalid | 503 | `{"status":"error"}` |

Keduanya application/json dan `Cache-Control: no-store`. Hanya AppEnvValidationError yang dipetakan ke 503; unexpected exception diteruskan ke framework. Route memakai native Response.json dan default request-time GET behavior Next 16.3.6, tanpa dynamic/revalidate/runtime exports atau custom HEAD/OPTIONS.

Health menunjukkan app liveness + config validity lokal. Tidak mengecek DB, network/provider, filesystem, auth/session atau deployment. Tidak mengirim env, app name, timestamp/version, credential, host/path, error detail atau stack. Phase 0B CLOSED/PR #8, independent verification PASS; source/behavior health tidak berubah pada Stage 1. Deployment/isolation evidence tetap Phase 0D. Local env workflow: [setup Phase 0B](docs/17_SETUP_FROM_ZERO.md#phase-0b--local-env--app-only-health).

### Separate DB readiness — Phase 0C Stage 1

`GET /api/ready` diimplementasikan lokal dan unit verified, memakai lazy server-only Drizzle/TiDB HTTP client. Hanya satu `SELECT 1 AS ok`; tidak mengecek tabel, migration status, atau melakukan mutation. Fresh abort signal **5000 ms** setiap operation mencakup HTTP fetch + body sesuai driver; **no retry**.

| Kondisi | HTTP | Exact JSON |
|---|---:|---|
| Satu row integer ok=1; INT numeric 1 atau BIGINT exact string "1" dari driver | 200 | `{"status":"ok"}` |
| Missing/invalid DB URL, transport/abort/timeout/provider/malformed/empty/unexpected result | 503 | `{"status":"error"}` |

Keduanya application/json dan `Cache-Control: no-store`, payload hanya status. Tidak ada URL/env/host/database/user/password/SQL/stack/timestamp/version/provider detail atau logging credential. Unexpected acquisition/programming error diteruskan ke framework dan tidak dianggap sukses. Import/typegen/build tidak membaca credential atau menjalankan query.

Wire response divalidasi sebelum konversi driver: row width/field names tidak ambigu, INT text harus integer penuh. Readiness memeriksa integer type metadata dan exact value; string BIGINT dipertahankan tanpa Number conversion. Malformed seperti 1garbage/1.9/1e9, extra cells/duplicate fields atau FLOAT/VARCHAR result → 503.

**Live Dev health/readiness diverifikasi 2026-10-04:** keduanya HTTP 200, exact `{"status":"ok"}`, application/json dan no-store. Application role HTTP read serta migrator TCP/TLS SELECT 1 PASS. Initial migration telah diterapkan manusia; schema dan ledger diverifikasi terpisah secara read-only pada [live report](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Readiness tetap bukan bukti applied schema. App-only health dapat bekerja tanpa DATABASE_URL. Tidak ada retry apply, mutation atau credential/grant change; final independent Phase 0C review pending.

## 5. Incident response

Jika production gagal:

1. jangan panik-edit production langsung;
2. identifikasi deployment terakhir;
3. cek logs;
4. tentukan code issue vs DB issue vs env issue;
5. rollback code bila aman;
6. jangan rollback DB sembarang;
7. buat hotfix branch bila diperlukan;
8. dokumentasikan cause dan prevention.

## 6. Common incidents

### Deployment build fails

- dependency lock mismatch;
- Node mismatch;
- type error;
- env needed at build missing.

### Runtime DB error

- wrong environment variable;
- credential expired/reset;
- instance unavailable/quota;
- unsupported SQL/migration mismatch.

### Algorithm returns invalid route

Immediately fail request/run and keep evidence. Do not “repair” silently unless repair algorithm is explicit part of method.

---

# SOURCE: docs/17_SETUP_FROM_ZERO.md

# 17 — SETUP FROM ZERO: GitHub → Next.js → TiDB → Vercel

**Current Gate 1 decision — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif** setelah final human acceptance; [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md). Kontrak evidence proporsional 18 Oktober tetap berlaku. Reproduksi anggota kedua sudah PASS; jangan mengulang accepted provisioning, migration, deployment atau smoke untuk penutupan ini. Bagian bertanggal 11 Oktober adalah historical snapshots. Verifier/key/ticket/custody tetap ditunda; Gate 2 belum dimulai.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

Dokumen ini ditulis untuk tim yang belum pernah memakai stack ini.

## PHASE A — Persiapan akun

Setiap anggota:

- GitHub account.

Minimal owner/project lead:

- Vercel account (login via GitHub disarankan);
- TiDB Cloud account;
- akses domain/DNS.

## PHASE B — Local prerequisites

Install:

- Git;
- Node.js 24.x;
- npm (bundled dengan Node);
- editor (VS Code dsb.).

Verify:

```bash
git --version
node -v
npm -v
```

Target Node:

```text
v24.x.x
```

## PHASE C — Create repository

Buat repository kosong di GitHub, misalnya:

```text
courier-route-planner
```

Jangan masukkan credential.

Clone:

```bash
git clone <repo-url>
cd courier-route-planner
```

## PHASE D — Adopt TailAdmin Next.js Free

Project **tidak** dimulai dari blank `create-next-app`. Baseline UI yang disepakati adalah TailAdmin Next.js Free.

Baca dulu:

```text
docs/30_UI_TEMPLATE_GUIDE.md
THIRD_PARTY_NOTICES.md
```

### Recommended beginner path — Download ZIP

1. buka repository resmi:

```text
https://github.com/TailAdmin/free-nextjs-admin-dashboard
```

2. pilih `Code → Download ZIP`;
3. extract ke folder sementara;
4. jalankan baseline upstream sebelum modifikasi:

```bash
npm install
npm run lint
npm run build
```

5. record source revision bila Git tersedia:

```bash
git ls-remote https://github.com/TailAdmin/free-nextjs-admin-dashboard.git HEAD
```

6. update `THIRD_PARTY_NOTICES.md` dengan adoption date + SHA;
7. copy source ke repository project;
8. jangan membawa `.git` upstream jika memakai clone;
9. pertahankan license/provenance yang diwajibkan.

### Lock Node major

Pastikan `package.json` project final memiliki:

```json
"engines": {
  "node": "24.x"
}
```

Kontrak Phase 0A sudah tersedia: `.nvmrc` berisi `24`. Gunakan patch Node 24 yang memenuhi engines dependency dalam lockfile; jsdom `30.1.1` membutuhkan Node `24.15.0` atau lebih baru pada major 24. Quality suite diverifikasi pada Node `24.19.0` dan npm `11.6.0`.

### Template cleanup tidak dilakukan sekaligus

Buat task/branch khusus. Hapus hanya demo yang tidak relevan dan dependency yang benar-benar sudah tidak dipakai.

Target sidebar mengikuti Route Planner, bukan e-commerce.

### License dependency guardrail

TailAdmin upstream snapshot dapat membawa `apexcharts` / `react-apexcharts`. Project tidak menganggapnya core dependency. Setelah chart/demo imports dibersihkan, targetkan removal dan verifikasi:

```bash
npm ls apexcharts react-apexcharts
```

Jangan uninstall sebelum imports/pages dependennya dibereskan.

Fallback ke blank `create-next-app` hanya jika template adoption gagal secara teknis dan tim membuat ADR baru.

## PHASE E — Bootstrap bertahap: Phase 0A–0D

Status pada paragraf pertama berikut adalah snapshot 11 Oktober, sebelum closure Gate 1; daftar commands tetap referensi onboarding, bukan eksekusi baru pada task closure.

Phase 0A CLOSED/PR #7 dan Phase 0B CLOSED/PR #8; [independent Phase 0B verification PASS](docs/proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md). Phase 0C CLOSED/PR #9 merged ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`, [final independent verification PASS](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md); Dev diprovision manusia, first migration applied dan live verification PASS. Phase 0D CI/required Quality Gate pada testing/main remote verified; testing behavioral proof VERIFIED, main required-check behavioral proof CLOSED/VERIFIED. Tooling 0D-3A merged/PR #14; 0D-3B Testing PROVISIONED, migration APPLIED ONCE, live verification PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Setelah clone/pull, gunakan lockfile yang tersedia:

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

Sembilan command pertama required quality gates; full audit terakhir informational untuk valid advisory JSON. Tool/transport/invalid JSON failure tetap harus diinvestigasi, bukan diabaikan. Workflow menyediakan handling ini tanpa dependency tambahan. Tidak ada numeric coverage threshold atau DB/cloud secret untuk quality.

`typecheck` menjalankan `next typegen && tsc --noEmit`, sehingga tidak membutuhkan dev/build lebih dahulu. Vitest/RTL/jest-dom/jsdom/V8 tersedia. Historical Phase 0C suite: 9 files / 147 tests, termasuk 48 tests lama dan 99 DB/schema/readiness tests tanpa real network; server tests memakai Node per file. Coverage hanya informasi tanpa threshold; output tidak masuk Git. Build/tests tetap PASS tanpa APP_ENV/DATABASE_URL atau real env file.

Install dependency berikutnya hanya pada task phase terkait, setelah audit stack existing:

- Phase 0B — Environment + Health: strict APP_ENV validation, `.env.example` dan app-only health tersedia; tidak menambah dependency.
- Phase 0C Stage 1: Drizzle ORM `0.45.3`, TiDB HTTP driver `0.3.0`, Zod `4.6.5`; Drizzle Kit `0.31.11` + mysql2 `3.24.5` dev-only, pure parser/lazy client/depots/readiness dan offline migration tersedia. Dev live verified; Testing live verified pada 0D-3B; Production live foundation verified pada Checkpoint B.
- **Historical snapshot — 2026-10-11:** Phase 0D CI/enforcement — remote verified, testing behavioral proof VERIFIED; main required-check behavioral proof CLOSED/VERIFIED. Main/Preview deployment dan env/DB isolation tetap pending.
- Phase 0D-3A merged/PR #14 — Testing migration guard/config/manual script; 0D-3B independent Testing resource, dedicated roles/private env, approved one-time initial apply dan read-only live verification PASS.
- Leaflet/map, OSRM, Playwright/E2E dan auth mengikuti phase implementasinya nanti.

Bagian F–Q di bawah adalah panduan setup/reference. Foundation dan Gate 1 telah CLOSED menurut closure report; existing resources, initial migrations dan deployments tidak diulang. Scope live/Git berikutnya tetap memerlukan authorization tersendiri.

Jika chart penelitian diperlukan nanti, jangan otomatis mempertahankan ApexCharts hanya karena datang dari template. Gunakan keputusan dependency yang sudah diaudit/di-ADR-kan.

## PHASE 0B — Local env + app-only health

Untuk local runtime, manusia menyalin root `.env.example` menjadi ignored `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Exact template:

```dotenv
APP_ENV=development

# Set a Dev-only TiDB connection URL in .env.local.
# Never commit credentials. Migration credentials use .env.migrations.local.
DATABASE_URL=
```

Set salah satu exact `development/testing/production`; missing/invalid, case variant dan padded value ditolak tanpa default/trim. Jangan commit `.env.local`. NEXT_PUBLIC_APP_NAME tidak diperlukan; URL kosong tetap cukup untuk app-only health, tetapi readiness akan 503 sampai DB credential valid dan koneksi tersedia.

`GET /api/health`: 200 `{"status":"ok"}` dengan APP_ENV valid, atau 503 `{"status":"error"}` untuk missing/invalid config. Keduanya JSON + Cache-Control:no-store; tidak ada env disclosure, DB atau network check. Import/typegen/build tetap PASS tanpa real env file atau inherited APP_ENV/DATABASE_URL. Unit tests memakai scoped vi.stubEnv, tanpa .env.local atau HTTP server. [Implementation report](docs/proses/phase-0/0b/PHASE_0B_IMPLEMENTATION_REPORT.md).

## PHASE F — TiDB Dev-first (Dev live verified)

Current Dev sudah diprovision dan initial migration applied sekali oleh manusia. Read-only verification 2026-10-04 PASS; [live report](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Langkah berikut adalah referensi onboarding resource baru yang diotorisasi terpisah; jangan ulang provisioning atau migration pada current Dev. Settings/account/quota tetap tanggung jawab review manusia:

1. buat Organization;
2. create independent Dev Starter resource `route-planner-dev` dan DB `courier_route_planner_dev`;
3. pastikan spending/budget setting tetap pada konfigurasi zero-cost yang diinginkan;
4. generate connection password masing-masing;
5. jangan share screenshot credential.

**Historical snapshot — 2026-10-11 (superseded by Gate 1 closure):** Testing kini PROVISIONED terpisah dari Dev pada 0D-3B (Starter, AWS Tokyo, spending limit 0); initial migration APPLIED ONCE dan live verification PASS. Production LIVE pada independent Starter, initial migration exactly once/schema-ledger verified; [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Target tetap tiga independent Starter resources; tidak memakai shared fallback. Phase 0C CLOSED/final independent PASS; Vercel NOT CONNECTED dan Phase 0D/Gate 1 OPEN. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Panduan provisioning di atas bukan instruksi untuk membuat resource ulang.

Current docs saat baseline dibuat menyatakan first five Starter instances per org mendapat free monthly quota; **cek kembali UI/docs saat provisioning**.

## PHASE G — Private database env (human-managed)

Setelah provisioning/credential approval, manusia mengisi DATABASE_URL TiDB Dev server-only di ignored `.env.local` dengan APP_ENV=development. Template tracked sudah memuat URL kosong. Dedicated migration credential berada di ignored `.env.migrations.local`; kedua file dibuat manusia setelah Stage 1 offline, kini hadir dan ignored, tidak boleh dicetak/di-commit. Jangan memakai NEXT_PUBLIC_DATABASE_URL.

Pastikan `.gitignore` mencakup `.env*` kecuali `.env.example` sesuai kebijakan project.

Buat `.env.example` tanpa secret.

## PHASE H — Current lazy Drizzle foundation + offline migration

`src/config/db-env.ts` pure Zod parser dan Dev credential helper; `src/db/client.ts` lazy server-only `getDatabase()` memakai Drizzle → TiDB HTTP. Tidak ada import-time env validation/I/O atau mysql2 app import. `src/db/schema.ts` hanya depots sesuai [docs/08](docs/08_DATABASE_DESIGN.md); learning/health table tidak ditambahkan.

Offline commands, tanpa credential:

```bash
npm run db:generate
npm run db:check
```

Generated SQL `drizzle/0000_dear_rictor.sql` + stable meta journal/snapshot sudah direview; **APPLIED ONCE ON DEV** oleh manusia, **APPLIED ONCE ON TESTING** pada 0D-3B dan **APPLIED EXACTLY ONCE ON PRODUCTION** pada Checkpoint B setelah separate approval. Masing-masing live ledger berisi satu entry; Testing/Production ledger cocok dengan actual reader raw-byte SQL hash dan timestamp journal, bukan LF-normalized reference. Live schema cocok. `db:check` hanya offline consistency. Jangan mengubah generated history sembarangan, atau menggunakan `drizzle-kit push`.

`db:migrate` memakai `scripts/migrate-development.mjs` via Node 24 `--env-file=.env.migrations.local`: APP_ENV exact development, DB exact courier_route_planner_dev, TLS certificate-chain dan hostname verification aktif pada mysql2 sebelum migrator resmi Drizzle ORM dipanggil. Ini koreksi lokal 2026-11-03 atas jalur Kit yang membuang opsi hostname verification; SQL/journal/hash/ledger tetap milik Drizzle dan tidak diubah. `drizzle.dev.config.ts` kini legacy, bukan active apply entrypoint. Inherited shell vars override file; mulai dari clean/verified shell tanpa mencetak credential. Initial apply sudah dilakukan manusia; jangan rerun untuk menguji idempotence. Setiap migration berikutnya memerlukan task dan approval manusia tersendiri, termasuk [preflight/partial-failure handling](docs/07_TIDB_GUIDE.md#7-migration-policy). Koreksi TLS belum membuktikan live apply. Tidak ada migration otomatis pada install/ci/build/start/dev/routes/Actions/Vercel.

### Testing migration tooling dan live foundation — Phase 0D-3A/3B

Testing migration tooling prepared locally: `getTestingMigrationCredentials`, `drizzle.testing.config.ts`, dan manual `npm run db:migrate:testing`. Exact APP_ENV=testing + parsed DB `courier_route_planner_testing`; TLS `rejectUnauthorized: true`, hardened parser/no fallback. Dev `db:migrate` dan guard tetap unchanged. Same sole initial migration history; tidak membuat migration kedua.

**Historical snapshot — 2026-10-11 (superseded by Gate 1 closure):** Tooling 0D-3A merged/PR #14. Testing PROVISIONED pada 0D-3B; manusia menyimpan `.env.testing.local` (application) dan `.env.migrations.testing.local` (migrator) secara privat dengan credential berbeda, tanpa paste values ke chat. Kedua file ignored. Node `--env-file` tidak mengalahkan inherited variables; live commands memakai clean child environment yang menghapus inherited APP_ENV/DATABASE_URL sebelum satu file yang dituju dimuat. Migration APPLIED ONCE; live verification PASS. Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md).

Urutan 0D-3B yang sudah dijalankan: approval **YES PROVISION TESTING RESOURCE** → independent Testing resource/logical DB → scoped app/migrator roles → human private files → structural/read-only connectivity → empty tables/ledger + exact SQL/history review → approval **YES APPLY TESTING MIGRATION** → apply once → read-only ledger/schema/app read/health/readiness PASS. [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Jangan mengulang initial apply untuk verifikasi. DB name sendiri tidak membuktikan resource identity; provider identity dan authenticated role fingerprints membuktikan Testing terpisah dari Dev serta kedua roles satu target. DDL failure pada apply berikutnya membutuhkan inspection ledger/information_schema/partial state dan separate remediation; no blind rerun. [Tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md).

### Production migration tooling — Phase 0D

**Historical snapshot — 2026-10-11 (superseded by Gate 1 closure):** **Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. Manual `npm run db:migrate:production` dengan `drizzle.production.config.ts`, exact APP_ENV=production/exact DB, hardened parser dan TLS. Dev/Testing paths tetap terpisah.

**Historical snapshot — 2026-10-11 (superseded by Gate 1 closure):** Urutan yang sudah selesai: provider preflight → **YES PROVISION PRODUCTION RESOURCE** → independent resource/DB/dedicated roles → private human files → read-only connectivity/identity/grants/empty schema-ledger/exact bytes → separate **YES APPLY PRODUCTION MIGRATION** → apply invocation 1/retry 0/exit 0 → ledger/schema/ORM read dan local unchanged health/readiness handlers PASS. Public deployed HTTP belum diverifikasi. Private files sudah ada dan ignored; onboarding tidak boleh mengulang provisioning, credential work atau initial migration. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md); [tooling history](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md); [full contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d).

Future migration memerlukan task/review/approval baru; partial failure membutuhkan read-only inspection/separate remediation, tanpa automatic retry. Closure hanya dokumentasi, tanpa private env read atau DB query. Recommendation **READY FOR FRESH VERCEL BOOTSTRAP PREFLIGHT**; main FOUNDATION PROMOTED melalui PR #20.

## PHASE I — Health check

**Historical snapshot — 2026-10-11 (superseded by Gate 1 closure):** App-only `GET /api/health` dari Phase 0B tetap unchanged. Separate `GET /api/ready` tersedia Stage 1: satu SELECT 1 connectivity probe, 5000 ms/no retry, 200 ok atau expected failure 503 error, exact minimal JSON + no-store. Unit behavior dan Dev live health/readiness terverifikasi; Testing live checks pada 0D-3B juga HTTP 200, exact status JSON + no-store memakai application credential. Production local unchanged health/readiness handlers juga PASS memakai app credential, 200/status ok/no-store; public deployed HTTP belum verified. [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Final independent Phase 0C verification PASS dan Phase 0C CLOSED. CI hanya menjalankan offline tests/history/build, tanpa memanggil endpoint live. Lihat [runbook](docs/16_OBSERVABILITY_RUNBOOK.md#separate-db-readiness--phase-0c-stage-1).

## PHASE J — First Git commit

Sebelum commit:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
```

Check:

```bash
git status
git diff --cached
```

Pastikan `.env.local` tidak ikut.

## PHASE K — Create branches and install safety guards

Setelah `main` ada:

```bash
git checkout -b testing
git push -u origin testing
```

Normal feature nanti dibuat dari `testing`.

**Sebelum tim mulai coding**, selesaikan branch safety setup pada:

```text
docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md
```

Minimum gate:

1. protect `main`;
2. protect `testing`;
3. require PR;
4. block force push/deletion;
5. install `.githooks/pre-commit`;
6. install `.githooks/pre-push`;
7. setiap clone menjalankan:

```bash
git config core.hooksPath .githooks
```

8. test bahwa commit/push langsung ke protected branch ditolak.

Jangan onboarding anggota berikutnya sebelum gate ini lulus.

## PHASE L — Vercel import

**Initial setup reference only.** [Preflight NOT READY](docs/proses/phase-0/0d/PHASE_0D_VERCEL_PREVIEW_PREFLIGHT_REPORT.md) adalah snapshot historis sebelum bootstrap. Existing project courier-route-planner pada workspace ardhankurniawans-projects sudah mempunyai accepted Production/main READY (17 Oktober 2026) dan Preview/testing READY (18 Oktober 2026). [Ringkasan evidence Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#ringkasan-evidence-lokal-yang-belum-dipublikasikan) mencatat deployment ID, exact source, provenance dan batas smoke; laporan eksekusi lengkap tetap lokal, NOT PUBLISHED. Langkah berikut hanya untuk setup baru yang memperoleh authorization terpisah; jangan import/link ulang existing project.

1. login Vercel via GitHub;
2. Add New → Project;
3. import repository;
4. framework harus terdeteksi Next.js;
5. set Node.js version 24.x;
6. jangan masukkan production DB ke Preview scope.

## PHASE M — Vercel environment variables

Production:

```text
DATABASE_URL = TiDB Production
APP_ENV = production
```

Preview:

```text
DATABASE_URL = TiDB Testing
APP_ENV = testing
```

Development Vercel scope tidak wajib untuk local bila memakai `.env.local`.

## PHASE N — First Production deployment

Deploy `main` skeleton.

Verify:

- page loads;
- health endpoint;
- no secret exposed;
- logs clean.

## PHASE O — Test Preview

Gunakan existing stable Preview dari `testing` yang source/deployment-nya telah diterima. Pastikan Production memakai Production application credential/database dan Preview memakai Testing melalui seluruh rantai [evidence gabungan Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#batas-pembuktian-isolasi): independent provisioning/account mapping, private source attestation, scoped assignments yang terikat deployment ID/SHA/environment, source factory review, serta health/readiness smoke yang relevan.

Metadata atau SELECT 1 sendiri tidak membuktikan physical runtime SQL identity. Endpoint debug maupun verifier Ed25519 tidak diwajibkan. Tidak perlu membuat commit/push/deployment contoh hanya untuk mengulang foundation Preview yang telah diterima. Jika source/configuration/deployment berubah atau evidence terkait tidak lagi valid, periksa hanya gap itu dengan separate approval untuk tindakan live yang diperlukan.

## PHASE P — Custom domain

Production:

```text
route.domain-kalian.tld
```

Testing branch domain bila digunakan:

```text
testing-route.domain-kalian.tld
```

Ikuti DNS instruction Vercel. Jangan menebak record bila dashboard memberikan target spesifik.

## PHASE Q — CI

[`.github/workflows/quality.yml`](.github/workflows/quality.yml) tersedia lokal: workflow **Quality**, job **quality / Quality Gate**, PR dan push ke testing/main, ubuntu-latest, Node 24, npm lockfile cache, timeout 10 menit, read-only contents. Approved concurrency membatalkan superseded PR run, bukan running push atau unrelated PR.

Sembilan required commands mengikuti PHASE E; full audit menjalankan parser valid-evidence agar advisories tetap visible/nonblocking dan tool/network failure gagal. Tidak ada secret, migration, deployment, DB network, coverage token/upload atau E2E command. Lihat [exact CI contract](docs/12_CI_CD_RELEASE.md) dan [implementation evidence](docs/proses/phase-0/0d/PHASE_0D_CI_IMPLEMENTATION_REPORT.md).

**REMOTE CI + TESTING/MAIN BEHAVIOR VERIFIED.** Required Quality Gate/GitHub Actions app15368 dengan strict freshness aktif pada testing/main. Main required-check behavioral proof CLOSED/VERIFIED pada PR #20. [Evidence](docs/proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md). Evidence existing Vercel Git Integration dan initial deployments dinilai dalam [Gate 1 terkini](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation). CI proof ini tidak memberi izin push/deployment baru atau membuktikan otomatisasi setiap future feature push.

## Reproduksi anggota kedua — Gate 1

**PASS — owner-reported / HUMAN-ATTESTED, diterima 2026-10-24:** Chacha, laptop kedua Windows 10, clean checkout accepted testing `ff95ee70d3a7bf6a68b3376c9622470204e86890`, Node 24.21.0/npm 11.19.0, quality checks dan 301 tests PASS, local dashboard/health/readiness PASS. Owner menegaskan prior Dev APPLICATION authorization dan effective Development/Dev APPLICATION runtime. Detail/batas evidence: [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md). Prosedur bernomor berikut tetap referensi; bukan permintaan mengulang reproduksi.

1. Owner menetapkan anggota dan exact accepted foundation ref/SHA. Gunakan mesin kedua serta clean checkout yang tidak membawa 11 file perubahan verifier atau private files dari workstation pertama; jangan memakai dirty working tree sebagai release baseline.
2. Catat OS, Node 24/npm, commit SHA dan lockfile. Sebelum private env tersedia, jalankan actual quality commands PHASE E dan [docs/12](docs/12_CI_CD_RELEASE.md#3-ci-stages): clean install, lint/typecheck/tests/coverage/db:check/build/post-build typecheck dan audit sesuai kebijakan existing. Full audit advisory berbeda dari tool/network error; catat exit/results aktual termasuk failure.
3. Dengan separate owner authorization untuk local runtime/Dev application access, lakukan private handoff Dev application configuration kepada anggota. Jangan mengirim secret ke chat/report atau memakai Production/Testing/migrator/admin credential. Jangan menjalankan provisioning, db:generate, db:push atau migration sebagai onboarding.
4. Jalankan local application dan bounded root/health/readiness smoke dengan existing Dev application credential. Readiness memakai existing SELECT 1; akses ini harus tercakup dalam izin langkah 3, bukan izin SQL/manual query tambahan. Catat source/waktu, actual status/body predicate dan command exits tanpa private values.
5. Hasil minimum: nama anggota, konfirmasi mesin kedua/clean checkout, versions/SHA, actual checks dan local smoke, limitations serta provenance. Reviewer/owner menilai sekali pada final Gate 1 acceptance; jangan membuat replay capture baru bila evidence yang sama telah diterima.

Final independent assessment dan human acceptance telah selesai pada 24 Oktober 2026; task closure hanya mencatat evidence yang sudah ada. Gate 1 CLOSED tidak otomatis memulai [Gate 2](docs/23_PHASE_GATES_CHECKLISTS.md#gate-2--crud-baseline); CRUD/server validation/DB integration tests dan auth sebelum public mutation tetap memerlukan task terpisah menurut ADR-009.

## EXIT CRITERIA FOUNDATION

Checklist ini memakai arti PASS/PENDING/FAIL dan batas pembuktian pada [Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation); bukan requirement endpoint/debug/key tambahan.

- [x] local Next.js works;
- [x] TiDB Dev works;
- [x] production deploy works;
- [x] Preview deploy works;
- [x] Production uses Prod DB;
- [x] Preview uses Testing DB;
- [x] no secret in Git;
- [x] CI basic works;
- [x] branch model exists;
- [x] team can reproduce setup on second laptop.

**Gate 1 telah lulus; Gate 2/Depot CRUD belum dimulai oleh pekerjaan ini.**

---

# SOURCE: docs/18_ROADMAP_BACKLOG.md

# 18 — ROADMAP & BACKLOG

**Current scope — 2026-11-28.** Phase 4 selesai di Testing melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74). ACO diarsipkan sebagai Future Development melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75). Rencana berikutnya mencakup Multi-Provider OSRM, Run Optimization, Experiments, Results, dan Export untuk Hybrid NN + 2-Opt.

**Historical status — 2026-11-08:** Gate 1 CLOSED dan Gate 2 OPEN. Phase 1A–1C dan Map Phase 2A sudah di `testing`. Bukti yang diterima mencakup Quality Gate baseline UAT, migrasi Development/Testing `0002`, live integration Order CRUD, dan UAT owner untuk alur inti Order dan Map. Browser/security QA masih PARTIAL. [Bukti UAT Testing](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)

Perbaikan verifikasi hostname TLS pada runner migrasi Production sudah masuk ke `testing` pada `1f6cf43`. Migrasi `0001` dan `0002` belum dieksekusi di Production. Preflight dan persetujuan terpisah masih diperlukan. [PR #39](https://github.com/ArdhanKurniawan/courier-route-planner/pull/39)

**Historical status — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif** setelah final human acceptance. [Gate 1 closure](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md)

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## Phase 0 — Foundation

### Phase 0A — Quality Foundation

**CLOSED / merged via PR #7** ke `testing` pada `f73834aa4bb38ada5c289fa30a0b6fb6aa608f26`; [independent verification](docs/proses/phase-0/0a/PHASE_0A_INDEPENDENT_VERIFICATION_REPORT.md) tersedia. Reproduksi anggota kedua tetap Phase 0D:

- [x] repo, Next.js + TypeScript strict;
- [x] TailAdmin Next.js Free provenance/license audit, template baseline build dan cleanup (branding/menu/demo-only code/dependencies);
- [x] controlled Next.js + eslint-config-next patch `16.3.6`;
- [x] Node 24 contract (`engines.node = 24.x`, `.nvmrc = 24`);
- [x] explicit typecheck dengan Next type generation;
- [x] Vitest/RTL/jest-dom/jsdom/V8 coverage, 2 regression test files / 11 tests PASS;
- [x] clean install lint/typecheck/test/coverage/build PASS dan audit delta terdokumentasi.

### Phase 0B — Environment + Health

**CLOSED / merged via PR #8**, independent verification PASS. Evidence: [verification report](docs/proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md).

- [x] strict runtime APP_ENV validation dan `.env.example` tanpa secret;
- [x] app-only GET health, 200/503 minimal JSON + no-store, tanpa DB;
- [x] env/health Node unit tests; Phase 0B baseline 4 files / 48 tests PASS.

### Phase 0C — Database Foundation

**CLOSED / merged via PR #9** ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`; [final independent verification PASS](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md) dan [remote closure/tree evidence](docs/proses/phase-0/0d/PHASE_0D_BASELINE_AUDIT_REPORT.md#c-phase-0c-closure-evidence). Offline implementation dan [independent offline verification PASS](docs/proses/phase-0/0c/PHASE_0C_OFFLINE_INDEPENDENT_VERIFICATION_REPORT.md); [read-only live report](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md).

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
- [x] Testing resource/evidence: deferred dari Phase 0C, kini PROVISIONED, initial migration APPLIED ONCE dan live verification PASS pada 0D-3B; [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md);
- [x] Production resource/evidence: follow-up Checkpoint A/B selesai; independent Starter LIVE, initial migration exactly once dan verified; [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md).

Dev-first tetap menargetkan tiga independent Starter resources (ADR-008), tanpa shared fallback.

### Phase 0D — CI + Vercel Integration

**Phase 0D CLOSED — 2026-10-24.** CI/required Quality Gate, tiga environment database, accepted Vercel deployments/minimum smoke dan composite environment separation telah diterima; reproduksi Chacha dan final human acceptance PASS. [Closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) memuat SHA/CI/provenance dan accepted limitations. Historical preflight/HTTP verdicts dipertahankan; physical runtime SQL identity tetap NOT VERIFIED.

- [x] satu quality-only workflow Quality / quality / Quality Gate, PR dan push testing/main;
- [x] Node 24/npm cache, read-only permissions, approved concurrency, timeout 10 menit;
- [x] existing required commands, coverage tanpa threshold, offline db:check, runtime hard audit/full informational parser;
- [x] real remote Linux Actions verification dan exact Quality Gate/GitHub Actions app15368 required pada testing/main; strict freshness;
- [x] testing behavioral enforcement proof (PR #12); [report](docs/proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md);
- [x] main FOUNDATION PROMOTED via PR #20; latest-head human approval dan strict freshness PASS setelah ancestry sync PR #21; main Quality Gate VERIFIED, main behavioral proof CLOSED/VERIFIED; [Main promotion closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md);
- [x] 0D-3A Testing migration tooling prepared locally: exact guard/TLS/config/script + offline tests; [report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md);
- [x] 0D-3B dedicated Testing resource/roles/private env/read-only verification + separately approved one-time apply; Testing PROVISIONED, migration APPLIED ONCE, live verification PASS; [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md);
- [x] Production tooling verified: explicit exact guard/TLS/config/manual command + offline cross-env tests; [Production tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md);
- [x] Production LIVE independent Starter; separate provisioning/apply approvals selesai; migration exactly once, ledger/schema/ORM read/local handlers verified; [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md);
- [x] Vercel Git Integration dan Production/Preview minimum foundation diterima; historical [preflight NOT READY](docs/proses/phase-0/0d/PHASE_0D_VERCEL_PREVIEW_PREFLIGHT_REPORT.md) tetap snapshot, bukan blocker terkini; lihat closure report.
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

Follow-up setelah release ke `main` dan sebelum Phase 2B: arahkan admin dengan sesi aktif dari `/login` ke home (`/`). Owner mengamati bahwa form login masih dapat tampil pada sesi aktif.

## Phase 2 — Map & dataset

- **Phase 2A Map — implemented di Testing** (#36–#37). Leaflet menampilkan marker Depot dan Order menurut Scenario. Aksi Edit membuka CRUD existing, dan reload Map membaca koordinat terbaru. Owner memverifikasi alur inti dengan satu Order sintetis. [Bukti UAT Testing](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)
- **Phase 2B Dummy Generator — Live Acceptance lulus di Testing.** Generator random deterministik, Preview, Save & Regenerate, Orders, dan Map sudah tersedia. Migrasi `0003_dummy_order_operations`, proteksi Order manual, verifikasi ledger, dan cleanup fixture lulus. Fault injection `COMMIT_UNKNOWN` belum diuji live. Promosi Production masih menunggu persetujuan terpisah. Pola clustered, circular, dan directional bersifat opsional. [Bukti Live Acceptance](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

## Phase 3 — Benchmark Input Foundation

- freeze scenario;
- benchmark case snapshots;
- canonical input hash;
- road routability validation;
- OSRM Table adapter / DistanceProvider infrastructure sesuai [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md);
- directed/asymmetric road-network matrix, meter, stable node order;
- tolak null/unreachable dan catat zero off-diagonal sesuai kontrak matriks;
- matrix hash + immutable distance_matrices storage/freeze;
- validation and freeze/replay tests.
- Phase 3A Scenario Freeze selesai dan migration `0005` Phase 3B terverifikasi di Testing. Multi-Provider OSRM masih direncanakan. Rencana mencakup Operational Mode dengan failover/failback dan Research Mode dengan provider lock. [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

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

- Run Optimization untuk Hybrid NN + 2-Opt;
- Experiments untuk menyimpan run dan frozen input provenance;
- Results untuk jarak NN awal, jarak akhir, perbaikan absolut/persentase, runtime, dan skalabilitas;
- route visualization;
- CSV export.

## Phase 7 — Research runner

- CLI benchmark;
- hardware/environment metadata;
- verification → pilot → evaluasi sesuai [protokol revisi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md);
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

- E2E;
- UAT;
- regression fixes;
- docs;
- final release;
- demo script.

## P2 / Future

- OSRM road geometry;
- N=100 conditional setelah pilot, serta clustered/circular/directional additional experiments bila dipilih;
- courier-facing app;
- realtime tracking;
- multi-depot/VRP.

OSRM **Table matrix** ada di Phase 3 dan merupakan core formal research input. Item OSRM road geometry di atas hanya visualisasi. Roadmap adalah target; [README](README.md#current-implementation-status) mencatat baseline aktual.

## Backlog priority convention

- P0: blocks core project/research.
- P1: required before public/final demo.
- P2: useful but optional.
- P3: future.

---

# SOURCE: docs/19_DEFINITION_OF_DONE.md

# 19 — DEFINITION OF DONE

**Current Gate 1 decision — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif**, setelah final human acceptance. [Closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) mencatat final evidence matrix dan batas pembuktian; kontrak proporsional 18 Oktober tetap berlaku. Verifier Ed25519/custody/ticket tetap ditunda. Snapshot 11 Oktober berikut tetap historis.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

## 1. Task DoD

Task selesai bila:

- [ ] Acceptance Criteria terpenuhi;
- [ ] code reviewed sendiri (`git diff`);
- [ ] lint pass;
- [ ] typecheck pass;
- [ ] relevant tests pass;
- [ ] build pass;
- [ ] docs updated bila contract berubah;
- [ ] no secret;
- [ ] manual check dilakukan;
- [ ] known limitation dicatat.

## 2. Feature DoD

Tambahkan:

- [ ] Preview deployment dapat diuji;
- [ ] error/empty/loading state;
- [ ] security boundary checked;
- [ ] integration test bila menyentuh DB;
- [ ] screenshot/evidence PR;
- [ ] migration reviewed bila ada.

## 3. Algorithm DoD

- [ ] valid closed tour;
- [ ] customer exactly once;
- [ ] depot start/end;
- [ ] recomputed distance same;
- [ ] edge cases;
- [ ] deterministic rerun memberi hasil yang sama pada matriks identik;
- [ ] no framework dependency;
- [ ] complexity/risk documented;
- [ ] parameter contract documented.
- [ ] NN directed minimum, depot=0, lowest-index tie;
- [ ] 2-Opt best improvement, full directed recomputation, asymmetric fixtures pass, <= NN distance;

ACO adalah Future Development di luar DoD solver MVP. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

## 4. Database DoD

**Phase 0C Dev foundation: VERIFIED.** Offline foundation dan independent offline verification PASS; manusia memprovision Dev dan menerapkan initial depots migration sekali. Read-only live verification membuktikan application HTTP read/readiness, migration TCP/TLS SELECT 1, ledger 1 entry dan schema/PK/index sesuai source/SQL. [Dev live evidence](docs/proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md). Testing pada 0D-3B PROVISIONED terpisah, migration APPLIED ONCE setelah approval eksplisit, ledger/schema/app read/health/readiness PASS; [Testing live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE independent Starter, initial migration exactly once/schema-ledger verified; [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). **Initial three-environment database foundation: VERIFIED. Full Database DoD: PENDING**, karena future mutation/rollback requirements belum ditutup. Phase 0C CLOSED/PR #9, final independent verification PASS; Phase 0D/Gate 1 CLOSED secara administratif pada 2026-10-24; deployment Vercel berikutnya mengikuti evidence dan acceptance pada [Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation). Tidak ada production migration automation. TiDB DDL dapat autocommit; migration berikutnya memerlukan review target/history, partial-failure mitigation dan explicit approval.

- [x] initial depots schema migration documented;
- [x] initial depots Dev applied; ledger/schema verified read-only;
- [x] Testing migration tooling prepared locally (0D-3A): explicit Testing guard/config/manual script, TLS verification and offline cross-env tests; [report](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md);
- [x] Testing PROVISIONED / migration APPLIED ONCE; role separation, ledger/schema/application read/health/readiness verified pada approved 0D-3B;
- [x] Production tooling verified: exact environment/database guard, TLS, separate config/manual command, offline cross-env tests; [Production tooling report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md);
- [x] Production LIVE independent Starter, two separate human approvals/private handoff selesai; invocation 1/retry 0/exit 0, identity/scoped grants/TLS/schema/ledger/application read verified; [Production live report](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md);
- [ ] no destructive prod action;
- [ ] indexes justified;
- [ ] rollback/mitigation known.

Initial database foundation evidence di atas tetap historis; full Database DoD untuk future mutation/rollback tetap pending. Production/Preview deployments berikutnya tercatat pada [Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation); acceptance pemisahan environment mengikuti metode gabungan di sana, tanpa mengklaim direct physical runtime SQL identity. main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED adalah historical evidence. Future partial failure tetap memerlukan read-only inspection dan separate remediation approval; tidak automatic retry. [Production contract](docs/07_TIDB_GUIDE.md#production-migration-tooling--phase-0d).

## 5. Release DoD

- [ ] CI green;
- [ ] testing QA green;
- [ ] UAT evidence;
- [ ] prod env checked;
- [ ] prod migration executed safely;
- [ ] smoke test after deploy;
- [ ] release note;
- [ ] no blocker.

## 6. Research benchmark DoD

- [ ] case frozen;
- [ ] input hash;
- [ ] baseline NN dan hasil Hybrid memakai matriks frozen yang sama;
- [ ] OSRM road validation dan Table matrix frozen, meter, directed, no unreachable pair;
- [ ] stable node order, exact matrix hash, Research Provider Lock, dan actual provider provenance terverifikasi;
- [ ] dataset seed dan generator version disimpan jika digunakan;
- [ ] machine info saved;
- [ ] dataset ordinal mapping dan jadwal eksekusi yang disetujui disimpan sesuai [protocol bagian 6](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md#6-environment-and-timer-boundary);
- [ ] commit SHA saved;
- [ ] invalid routes rejected;
- [ ] raw results exported;
- [ ] summary reproducible from raw results.
- [ ] ukuran awal 10, 25, dan 50 customer dikaji dalam pilot;
- [ ] jumlah dataset, repetisi, warm-up, dan analisis disetujui secara akademik sebelum evaluasi formal;
- [ ] timer hanya algoritma, tanpa OSRM/DB/network/serialization/geometry/rendering;
- [ ] jarak awal/akhir, perbaikan absolut/persentase, runtime, dan skalabilitas tercatat;
- [ ] dataset adalah unit observasi, repetitions tidak dihitung sebagai independent datasets;
- [ ] failure/poor valid runs disimpan, incomplete datasets dilabeli.

Detail contract: [docs/32](docs/32_RESEARCH_DECISIONS.md), [docs/33](docs/33_ALGORITHM_SPECIFICATION.md), [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md), [protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md).

## 7. Documentation-only DoD

Untuk perubahan yang tidak menyentuh source/package: audit initial branch/status, review changed docs, diff --check, internal links, contradictions, MASTER_GUIDE parity, dan MANIFEST actual bytes/SHA-256. Jalankan existing lint/build bila environment memungkinkan; missing typecheck/test dilaporkan sebagai foundation gap, bukan hasil PASS. Jangan membuat scripts/dependencies hanya untuk menyatakan documentation task lolos application tests.

## 8. Gate 1 — proportionate evidence and deferred verifier

Keputusan owner 18 Oktober 2026, **YES APPROVE GATE 1 PROPORTIONATE EVIDENCE REVISION**, menetapkan [criterion PASS/PENDING/FAIL Gate 1](docs/23_PHASE_GATES_CHECKLISTS.md#gate-1--foundation) sebagai acceptance foundation. Full Feature, Database, Research dan Release DoD tidak otomatis menjadi seluruh prerequisite Gate 1. Auth/authorization sebelum public mutation tetap wajib menurut ADR-009; keputusan ini tidak mengurangi scope Gate 2 atau security boundary aplikasi.

Ed25519 verifier, diagnostic endpoint, real keys/tickets, dedicated Windows custody/ACL dan checkpoint terkait ditunda. Historical implementation/review reports serta seluruh 11 source/test files WIP tetap dipertahankan. Review dokumentasi ini tidak merilis, men-disable deployment, menghapus, memindahkan atau mengubah source tersebut.

### Prosedur penyimpanan WIP — referensi untuk operasi yang diotorisasi terpisah

Inventory historis berasal dari executor report Phase 0D-8B, 18 Oktober 2026, bagian 2. Referensi audit: `PHASE_0D_RUNTIME_TIDB_ISOLATION_LOCAL_IMPLEMENTATION_REPORT.md` — **NOT PUBLISHED**. Laporan lengkap dipertahankan di arsip lokal eksternal milik owner, di luar repository dan bukan bagian dari normal Git checkout; evidence asli dan verdict historis tidak berubah. Ringkasan terpublikasi berikut mempertahankan provenance, inventory dan keterbatasan yang diperlukan tanpa membutuhkan salinan laporan di repository:

- 9 file baru dalam arsip WIP: `scripts/foundation-sign-ticket.mjs`, `src/app/api/internal/foundation-verify/route.ts`, `src/config/foundation-verifier.ts`, `src/db/foundation-verify.ts`, `src/security/foundation-ticket.ts`, `tests/unit/foundation-ticket.test.ts`, `tests/unit/foundation-verifier-config.test.ts`, `tests/unit/foundation-verify-route.test.ts`, `tests/unit/foundation-verify.test.ts`.
- 2 existing files yang dimodifikasi: `src/db/client.ts` dan `tests/unit/db-client.test.ts`.
- Setelah owner mengotorisasi local preservation, executor memverifikasi arsip lokal pada branch `wip/phase-0d-runtime-isolation-verifier`, commit verifier `f783612ac4f733c6a40e537fef5ff2ee80db4596`. Metadata Git lokal ini bukan bukti publikasi, release atau runtime isolation. Verifier tidak disertakan pada kandidat dokumentasi Gate 1.

1. Inventarisasi tepat 11 file di atas. Perubahan database client dan tests termasuk dalam scope, sehingga mengecualikan file baru saja tidak cukup.
2. Setelah separate explicit Git authorization, buat branch WIP khusus dari exact current base dan commit hanya 11 file tersebut dengan explicit allowlist. Jangan memasukkan normative revision ini, historical untracked reports, skills atau private values secara otomatis. Tidak broad staging, stash/reset atau discard.
3. Verifikasi WIP commit mencakup seluruh intended changes dan hash/diff sesuai snapshot; pertahankan working tree/dokumen lain. Gunakan clean checkout/worktree dari accepted foundation ref untuk pekerjaan aplikasi berikutnya, tanpa menyalin WIP verifier.
4. Publikasi revision normatif dilakukan terpisah setelah scope Git/PR disetujui. Perubahan verifier masuk release hanya melalui keputusan dan review khusus di masa depan. Prosedur ini tidak memberikan izin Git atau cloud; setiap operasi memerlukan otorisasi scope tersendiri.

### Final acceptance

Final human acceptance **YES ACCEPT PHASE 0 GATE 1 FINAL CLOSURE** diberikan owner pada 24 Oktober 2026 setelah independent final assessment READY. Seluruh criterion wajib PASS dalam scope minimum yang disetujui; main `16700a73c37e4c7a3b08cf1ab69c96fd848e5038`, accepted testing `ff95ee70d3a7bf6a68b3376c9622470204e86890`. Evidence, provenance dan limitations ada pada [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md). Historical PARTIAL dan residual uncertainty dipertahankan; exposure credential tidak diubah CLOSED. Physical runtime SQL identity tetap NOT VERIFIED.

Catatan historis: revisi normatif 18 Oktober tidak meregenerasi MASTER_GUIDE/MANIFEST karena scope saat itu terbatas. Closure lokal 24 Oktober menyinkronkan derived documents dan actual bytes/SHA-256 sebagai dokumentasi saja. **Gate 1 CLOSED secara administratif; publikasi Git belum dilakukan.** Full Feature/Database/Release DoD dan Gate 2 tidak ikut ditutup atau dimulai.

---

# SOURCE: docs/20_TEAM_LEARNING_PLAN.md

# 20 — TEAM LEARNING PLAN

Tujuan: tim dapat memahami stack cukup untuk review, bukan hanya copy-paste AI.

## Week/Learning Block 1 — JavaScript/TypeScript bridge

Target:

- `const/let`;
- object/array;
- destructuring;
- modules;
- async/await;
- TypeScript types;
- Promise;
- npm/package.json.

Mini-task: ubah fungsi PHP sederhana ke TypeScript.

## Block 2 — React

Target:

- component;
- props;
- state;
- events;
- render lists;
- form basic.

Mini-task: customer list static + add row local.

## Block 3 — Next.js App Router

Target:

- `app/` routing;
- layout/page;
- Server vs Client Component;
- Route Handler;
- environment variables.

Mini-task: `/learning` page + `/api/health`.

## Block 3A — TailAdmin template literacy

Target:

- bedakan UI template dengan domain architecture;
- tahu lokasi sidebar/layout/form/table components;
- bisa menghapus demo content tanpa merusak app shell;
- paham Free vs Pro asset;
- paham third-party license/provenance;
- tahu kenapa dependency template tetap harus diaudit.

Mini-task: ubah satu menu demo menjadi menu `Depot` tanpa mengimplementasikan CRUD.

## Block 4 — TiDB + Drizzle

Target:

- instance;
- `DATABASE_URL`;
- schema;
- insert/select/update/delete;
- migration concept.

Mini-task: `learning_notes` CRUD.

## Block 5 — Vercel

Target:

- project import;
- Preview;
- Production;
- env scopes;
- logs;
- custom domain.

Mini-task: branch `feature/learning-preview` dan buka Preview URL.

## Block 6 — Project workflow

Target:

- `testing` branch;
- feature branch;
- PR;
- CI;
- review;
- merge.

## Knowledge checkpoint

Setiap anggota harus bisa menjawab tanpa AI:

1. kenapa DB query tidak dilakukan di Client Component?
2. beda Preview dan Production?
3. mengapa `.env.local` tidak boleh commit?
4. apa fungsi Drizzle?
5. mengapa benchmark formal tidak mengandalkan Vercel timing?
6. apa beda scenario editable vs benchmark case immutable?
7. mengapa feature dibuat dari testing?
8. mengapa template gratis tetap harus diaudit dependency dan lisensinya?
9. mengapa TailAdmin hanya UI shell, bukan domain architecture?

Jika belum bisa, jangan memberikan task sensitif production kepada anggota tersebut tanpa pairing.

---

# SOURCE: docs/21_AI_OPERATING_MODEL.md

# 21 — AI OPERATING MODEL

AI boleh membantu coding, tetapi **manusia tetap pemilik keputusan dan verification gate**.

## 1. Golden workflow

```text
CONTEXT
→ AUDIT
→ PLAN
→ IMPLEMENT SMALL
→ AUTOMATED CHECKS
→ AI VERIFICATION
→ HUMAN VERIFICATION
→ PR
→ REVIEW
→ MERGE
```

## 2. Jangan gunakan one-shot mega prompt

Bad:

> “Buat website route planner production grade lengkap.”

Risiko:

- scope drift;
- dependency berlebihan;
- schema salah;
- code sulit direview;
- AI menyelesaikan masalah yang belum disepakati.

## 3. Satu prompt = satu bounded task

Contoh:

> “Implement foundation DB connection only. Jangan membuat CRUD, auth, map, atau algorithm.”

## 4. Mandatory AI prompt clauses

Setiap implementation prompt sebaiknya berisi:

- inspect `AGENTS.md` dulu;
- untuk research: baca docs/32, docs/33, docs/34 dan protocol v1 docs/15; gunakan README untuk membedakan approved target dari implemented state;
- audit existing state dulu;
- scope dan out-of-scope;
- acceptance criteria;
- mandatory checks;
- no commit/push;
- jangan mengubah docs/source-of-truth tanpa alasan;
- laporkan changed files;
- laporkan test results.

## 5. Separate implementer vs verifier

Ideal:

1. AI/model A implement.
2. AI/model B atau sesi baru audit hasil tanpa asumsi implementer.

Verifier harus diminta mencari kegagalan, bukan memuji.

## 6. Evidence, not confidence

Jangan percaya output:

> “Semua sudah benar.”

Percaya evidence:

```text
npm run lint → exit 0
npm run typecheck → exit 0
npm test → 42 passed
npm run build → exit 0
preview smoke → PASS
```

## 7. Ask AI to inspect diff

Prompt reviewer harus meminta:

```bash
git status
git diff --stat
git diff
```

Dan fokus pada perubahan task saja.

## 8. Stop conditions

AI harus berhenti dan meminta manusia jika:

- source-of-truth conflict;
- destructive migration;
- production credential/action;
- requirement ambiguous yang mengubah scope;
- dependency besar baru;
- security design choice;
- research method decision yang belum disetujui;
- test gagal dan fix memerlukan perubahan contract.

## 9. AI-generated docs

AI boleh membuat walkthrough/verification, tetapi data claim harus berasal dari actual commands/files.

## 10. Standard task artifacts

Untuk task besar, simpan:

```text
docs/worklogs/<task>/task.md
docs/worklogs/<task>/walkthrough.md
docs/worklogs/<task>/verification.md
```

Minimal isi:

- requirement;
- changed files;
- decisions;
- tests;
- manual checks;
- unresolved issues.

---

# SOURCE: docs/22_PROMPT_LIBRARY.md

# 22 — AI PROMPT LIBRARY

Prompt di bawah dirancang untuk coding agent seperti Codex/Claude/Gemini/agent IDE. Sesuaikan nama tool bila perlu.

Semua prompt penelitian tunduk pada [docs/32](docs/32_RESEARCH_DECISIONS.md), [docs/33](docs/33_ALGORITHM_SPECIFICATION.md), [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md) dan [protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). Approved target berbeda dari current implementation di README. Prompt adalah template untuk task berikutnya, bukan otorisasi menjalankan seluruh fitur pada task documentation sync.

Semua prompt yang meminta validation commands mengikuti Foundation guard pada master prompts A/B: inspect script aktual sebelum menjalankan command. Phase 0 tetap wajib menyediakan lint/typecheck/test/build; missing scripts sesudah Foundation bukan pengecualian terhadap contract.

---

# A. MASTER IMPLEMENTATION PROMPT

```text
Anda bekerja pada repository Courier Route Planner.

MANDATORY BEFORE ANY CHANGE:
1. Baca AGENTS.md sepenuhnya.
2. Baca README.md dan dokumentasi yang relevan dengan task; untuk research baca docs/15, docs/32, docs/33, docs/34.
3. Audit state repository, kode existing, tests, dan schema terkait.
4. Jangan mengubah kode sebelum audit singkat selesai.

TASK:
<ISI TASK SPESIFIK>

IN SCOPE:
- <scope 1>
- <scope 2>

OUT OF SCOPE:
- <out 1>
- <out 2>

ACCEPTANCE CRITERIA:
- [ ] <AC 1>
- [ ] <AC 2>

ENGINEERING RULES:
- Ikuti architecture boundary di docs/03_SYSTEM_ARCHITECTURE.md.
- Jangan taruh core algorithm di Route Handler/React component.
- Semua input mutation server-side wajib divalidasi.
- Jangan menambah dependency tanpa justifikasi.
- Jangan mengubah production data.
- Jangan commit/push.
- Jangan mengubah scope penelitian.

VALIDATION FOUNDATION GUARD:
- Sebelum validation, inspect scripts actual di package.json dan status Phase 0 Foundation.
- Jangan mengarang command/script yang belum tersedia.
- SEBELUM Phase 0 menyediakan typecheck/test: jalankan hanya scripts actual yang tersedia dan relevan; laporkan missing scripts sebagai FOUNDATION PREREQUISITE / GAP.
- Jangan membuat script/dependency baru kecuali task memang Phase 0 Foundation atau secara eksplisit meminta setup testing/typecheck.
- Jangan mengklaim typecheck/test PASS bila command belum tersedia.
- SETELAH Foundation, jika contract mengharuskan scripts tersebut tetapi script hilang: STOP dan laporkan regression atau unmet prerequisite.

AFTER IMPLEMENTATION, WAJIB RUN SESUAI FOUNDATION GUARD:
- npm run lint
- npm run typecheck
- npm run test
- npm run build

Jika task menyentuh algorithm, tambahkan invariant tests.
Jika task menyentuh DB, audit migration dan environment safety.

OUTPUT AKHIR:
1. Audit awal.
2. Plan yang benar-benar dikerjakan.
3. Changed files.
4. Design decisions.
5. Test/command evidence dengan PASS/FAIL untuk command yang dijalankan; missing script dilaporkan FOUNDATION PREREQUISITE / GAP.
6. Manual checks yang masih diperlukan.
7. Known limitations/risks.
8. Out-of-scope yang sengaja tidak dikerjakan.

Jika ada conflict/ambiguity yang dapat mengubah architecture, schema penting, security, atau research methodology: STOP dan tanya saya.
```

---

# B. MASTER VERIFICATION PROMPT

```text
Lakukan independent verification terhadap pekerjaan terakhir.
Jangan mengasumsikan implementasi benar.

MANDATORY:
1. Baca AGENTS.md.
2. Baca task/acceptance criteria.
3. Inspect git status dan diff.
4. Review hanya perubahan terkait task dan side effect-nya.
5. Cari bug, regression, security issue, architecture violation, schema risk, missing tests, dan scope creep.

VALIDATION FOUNDATION GUARD:
- Inspect scripts actual di package.json dan status Phase 0 Foundation sebelum menjalankan validation commands; jangan mengarang command/script.
- SEBELUM Phase 0 menyediakan typecheck/test: jalankan hanya scripts actual yang tersedia dan relevan; laporkan missing scripts sebagai FOUNDATION PREREQUISITE / GAP, bukan PASS/FAIL command.
- Jangan mengklaim typecheck/test PASS bila command belum tersedia.
- Jangan membuat script/dependency baru dalam verification. Setup hanya boleh pada task implementasi Phase 0 atau task setup testing/typecheck yang eksplisit.
- SETELAH Foundation, jika contract mewajibkan scripts yang hilang: STOP dan laporkan regression atau unmet prerequisite.

WAJIB VALIDATE SESUAI FOUNDATION GUARD:
- acceptance criteria satu per satu;
- lint/typecheck/test/build;
- no secret;
- environment safety;
- error handling;
- docs/contract consistency.

Jika algorithm berubah:
- depot start/end;
- customer exactly once;
- no duplicate/missing;
- recomputed distance;
- fixed-seed reproducibility untuk stochastic code;
- same input semantics.

Jika DB berubah:
- migration safety;
- no destructive prod action;
- immutable benchmark history tetap aman;
- rollback/mitigation.

OUTPUT:
A. VERDICT: PASS / PASS WITH FINDINGS / FAIL.
B. Findings berdasarkan severity: BLOCKER/HIGH/MEDIUM/LOW.
C. Evidence: file + line/command.
D. Acceptance Criteria matrix.
E. Commands dan hasil.
F. Manual verification yang masih perlu.
G. Corrective actions minimal.

Jangan memperbaiki kode kecuali saya minta. Ini audit saja.
```

---

# C0. TEMPLATE ADOPTION & CLEANUP PROMPT

```text
Kerjakan TEMPLATE ADOPTION / CLEANUP ONLY untuk Courier Route Planner.

MANDATORY BEFORE ANY CHANGE:
1. Baca AGENTS.md.
2. Baca docs/30_UI_TEMPLATE_GUIDE.md.
3. Baca THIRD_PARTY_NOTICES.md.
4. Audit source TailAdmin Free yang ada di repository.
5. Audit package.json dan identify demo-only dependencies.
6. Jangan mengambil asset/component Pro.

GOAL:
- gunakan TailAdmin Next.js Free hanya sebagai UI shell;
- ganti branding dasar menjadi Courier Route Planner;
- ubah sidebar/menu ke domain Route Planner;
- hapus e-commerce/demo content yang tidak relevan secara bertahap;
- preserve working responsive layout;
- preserve license/provenance notice;
- remove unused demo dependencies hanya setelah imports/pages bersih;
- targetkan removal apexcharts/react-apexcharts sesuai project guardrail.

DO NOT:
- implement TiDB/domain schema;
- implement depot/order CRUD;
- implement Leaflet route planner;
- implement algorithms;
- implement auth;
- copy TailAdmin Pro asset;
- add second UI framework/template;
- rewrite entire template in one shot;
- commit/push.

MANDATORY VERIFICATION:
- inspect package.json scripts actual dan terapkan Foundation guard pada master prompt A; sesudah Foundation, missing required script berarti STOP/report regression atau unmet prerequisite
- npm run lint
- npm run typecheck (bila script tersedia; sebelum Foundation, missing script dilaporkan FOUNDATION PREREQUISITE / GAP)
- npm run test (bila script tersedia; sebelum Foundation, missing script dilaporkan FOUNDATION PREREQUISITE / GAP)
- npm run build
- npm ls apexcharts react-apexcharts
- manual responsive sidebar/header check
- browser console check
- verify no paid/Pro asset

OUTPUT:
1. upstream/template provenance inspected;
2. pages/components kept;
3. pages/components removed;
4. dependencies removed/kept + reasons;
5. license/provenance status;
6. command evidence;
7. manual checks remaining;
8. risks/out-of-scope.
```

---

# C. PHASE 0 — FOUNDATION PROMPT

```text
Kerjakan FOUNDATION ONLY untuk project Courier Route Planner.

Goal:
- start from the approved TailAdmin Next.js Free baseline after template adoption;
- preserve Next.js App Router + TypeScript + Tailwind foundation;
- standardize Node 24.x;
- normalize project structure without discarding useful TailAdmin UI shell;
- add /api/health;
- prepare env validation pattern;
- prepare scripts lint/typecheck/test/build;
- no business feature yet.

Do NOT:
- implement depot/order/scenario CRUD;
- implement auth;
- implement map;
- implement algorithms;
- connect production DB;
- deploy unless explicitly requested.

Read AGENTS.md first.
After implementation run all mandatory checks.
Create/update docs only if needed to keep actual setup consistent.
Do not commit/push.
```

---

# D. TiDB CONNECTION PROMPT

```text
Implement TiDB development connection only.

Requirements:
- use Drizzle ORM + @tidbcloud/serverless;
- DATABASE_URL server-only;
- fail clearly if env missing;
- no credential logging;
- use development database only;
- add a safe connectivity test/health path;
- add unit/integration coverage where practical.

Do NOT create full domain schema yet.
Do NOT touch production or testing database.
Do NOT put DATABASE_URL under NEXT_PUBLIC_*.

Audit official integration pattern already present in docs before coding.
Run lint/typecheck/test/build.
No commit/push.
```

---

# E. DATABASE SCHEMA PROMPT

```text
Implement database schema according to docs/08_DATABASE_DESIGN.md.

MANDATORY:
- audit current schema first;
- preserve scenario editable vs benchmark immutable boundary;
- use explicit indexes/constraints only when justified;
- generate migration;
- review generated SQL;
- apply only to DEV environment;
- seed minimal safe dev fixtures;
- add repository/service tests.

Do NOT apply to testing/production.
Do NOT use destructive migration.
Do NOT simplify away benchmark snapshots.

At end show migration SQL summary, changed files, test evidence, and manual next steps.
```

---

# F. DEPOT CRUD PROMPT

```text
Implement Depot Management only.

Acceptance Criteria:
- list/create/edit depot;
- server-side Zod validation;
- latitude [-90,90], longitude [-180,180];
- clear success/error states;
- no direct DB call from Client Component;
- integration tests for create/update validation;
- no delete if deletion contract is not yet approved.

Out of scope:
- scenarios;
- orders;
- map;
- algorithms;
- auth beyond existing guards.
```

---

# G. LEAFLET MAP PROMPT

```text
Implement map visualization for depot/customer data that already exists.

Mandatory:
- Leaflet code isolated in Client Component;
- Server Component fetches/serializes data where appropriate;
- OpenStreetMap attribution visible;
- markers for depot and customers;
- fit bounds safely;
- no geocoding API;
- OSRM Table adapter tidak dikerjakan dalam task marker/map ini; formal benchmark tetap memakai frozen OSRM matrix dari infrastructure task;
- no optimization algorithm in map component.

Add tests for data transformation; manual browser verification documented.
```

---

# H. DUMMY GENERATOR PROMPT

```text
Implement seeded Dummy Order Generator.

Primary pattern: random.
Optional engineering patterns sesuai task: clustered, circular, directional.
Optional patterns bukan mandatory primary experiment atau core novelty.
Ukuran awal adalah 10, 25, dan 50 customer. Jumlah dataset per ukuran mengikuti validasi akademik.

Requirements:
- same seed+config => same generated coordinates/order identity;
- coordinate bounds valid;
- generated data editable after save;
- source=dummy;
- overwrite/regenerate requires explicit behavior and tests;
- generator logic pure and unit-tested.

Formal distance input memakai frozen OSRM road-network matrix sesuai docs/34; jangan mengubahnya pada task generator. Coordinate generation tidak menjamin routability; validation dilakukan sebelum freeze matrix.
```

---

# I. DISTANCE ENGINE PROMPT

```text
Implement OSRM road-network matrix infrastructure according to docs/34_OSRM_DISTANCE_CONTRACT.md.

IMPORTANT:
OSRM Table Service is approved core formal input infrastructure. OSRM is NOT the research algorithm. Audit AGENTS.md, docs/03, docs/08, docs/33 and docs/34 first.

Implement:
- DistanceProvider port outside algorithm domain;
- road validation and Table adapter;
- stable node order with depot index 0;
- directed/asymmetric meter matrix validation, no null/unreachable;
- input and matrix hash, provider/profile/provenance;
- immutable matrix builder/storage and tests;
- synthetic matrix fixtures only for unit tests, never substitute formal input.

No OSRM/network/DB in algorithm core or formal timer. Do not claim OSRM distances are mathematical shortest-distance paths. Keep geometry separate. Do not choose open study-area/endpoint methodology silently.
```

---

# I2. OSRM MATRIX PROMPT

```text
Implement only the approved OSRM Table matrix foundation.
Audit AGENTS.md, docs/08, docs/15, docs/32, docs/33, docs/34 and actual code/tests first.

Requirements:
- road coordinate validation/routability and recorded snapping evidence;
- Table Service adapter outside algorithm core; explicitly request distance;
- depot=0 and stable saved customer/node order;
- NxN including depot, unit meter, directed matrix, no symmetry assumption;
- reject null/unreachable, invalid values/shape, no fallback metric;
- report zero off-diagonal without substituting values;
- canonical input hash and matrix hash with versioned serialization;
- immutable snapshot, provider/profile/options/version provenance;
- use the same frozen matrix/hash for NN baseline and Hybrid;
- tests for request/response order, failures, hashing, freeze, and replay;
- no algorithm timing contamination by OSRM/DB/network/serialization.

Do not implement optimizer or geometry UI in this task.
Do not pick final endpoint/study-area/sampling thresholds if still OPEN.
Do not overwrite existing frozen matrices or silently repair unreachable pairs.
No commit/push; follow the task's approved schema/migration scope.
```

---

# J. NEAREST NEIGHBOR PROMPT

```text
Implement Nearest Neighbor as framework-independent domain code.

Input:
- validated directed DistanceMatrix only as geographic input;
- depot fixed index 0; customers inferred as indices 1..n;
- application maps point IDs outside solver.

Output:
- closed route;
- total distance;
- metadata/tie policy.

Mandatory tests:
- 0/1/2 customer contract;
- known small matrix;
- starts/ends depot;
- each customer exactly once;
- choose minimum directed outgoing distance; ties use lowest node index;
- input not mutated.

Do not implement 2-Opt in this task.
```

---

# K. 2-OPT PROMPT

```text
Implement 2-Opt improvement over an existing valid closed route.
Follow docs/33; production pipeline initial route comes from NN.

Mandatory:
- depot remains fixed start/end;
- preserve customer permutation;
- BEST IMPROVEMENT: evaluate all candidate segment reversals before accepting best;
- recompute FULL route distance for each candidate on frozen directed matrix;
- accept strict improvement only; result distance <= NN input distance;
- deterministic candidate order/ties and stop when no strict improvement;
- no UI/DB dependency;
- unit tests including asymmetric cheap-cycle and symmetric-shortcut trap in docs/33;
- reversal must account for directed internal edges as well as boundaries;
- forbid symmetric-only delta shortcut; any later optimization needs mathematical directed-cost proof and contract review.

Do not change NN behavior except integration adapter if necessary.
```

---

# L. ACO PROMPT — historical and deferred

Template historis untuk Future Development. Gunakan hanya jika scope ACO dibuka kembali secara eksplisit. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

```text
Implement Ant Colony Optimization domain module only, variant = Classical Ant System according to docs/33.

Requirements:
- typed parameter object;
- parameter validation;
- seeded deterministic PRNG injectable/versioned, reset for every run;
- directed pheromone initialization with explicit tau0;
- eta_ij=1/d_ij and roulette-wheel probabilistic selection;
- explicit alpha, beta, rho, Q, tau0, antCount, maxIterations;
- evaporation followed by deposit from ALL valid ants, directed return edge included;
- fixed iteration stopping criterion;
- best observed route tracking;
- valid closed tour;
- no framework/DB dependency.

Mandatory tests:
- same seed same result on fixture;
- route invariants;
- invalid parameter rejection;
- no NaN/Infinity probabilities;
- small matrix sanity.

The archived contract keeps Classical Ant System without post-ACO 2-Opt.
Require explicit parameters; do NOT hardcode final scientific numeric defaults.
Fixture values are tests only. Final research values require literature/calibration evidence and one global configuration frozen separately from main evaluation datasets.
```

---

# M. BENCHMARK CASE FREEZE PROMPT

```text
Implement scenario -> immutable benchmark case freeze.

Requirements:
- snapshot depot/customer values;
- canonical serialization;
- SHA-256 input hash;
- metric+version metadata;
- git commit SHA when available;
- transactional creation;
- immutable repository API (no update method for frozen points);
- tests showing later order edits do not alter old benchmark case.
- stable node order, depot index 0, case ready for OSRM matrix foundation in docs/34;
- immutable distance_matrices reference after validated matrix freeze; do not merge editable scenario and immutable snapshot into one dataset table.
```

---

# N. BENCHMARK RUNNER PROMPT

```text
Implement benchmark orchestration according to docs/15_RESEARCH_BENCHMARK_PROTOCOL.md.

Requirements:
- one frozen case -> frozen OSRM directed meter matrix with verified input/matrix hash;
- run Hybrid NN + 2-Opt and record initial NN distance and final distance from the exact same matrix/order/hash;
- use Research Provider Lock and save actual provider provenance;
- initial sizes are 10, 25, and 50 customers;
- evaluate only with an academically reviewed dataset, warm-up, repetition, and statistical plan;
- timing only around algorithm execution;
- OSRM/DB/HTTP/network/serialization/geometry/rendering excluded from execution timer;
- save dataset seed when used and preserve run metadata;
- invalid route rejected;
- raw run results saved before summary;
- summary computed from raw runs.
- keep all poor valid/failed run records, no silent replacements/cherry-picking;
- report before/after distance, absolute/percentage improvement, computation runtime, and scalability;
- aggregate at dataset level and keep timing repetitions within their source dataset;
- mark incomplete planned run sets, preserve attempt identities and failure causes.

Do NOT use Vercel timing as formal scientific benchmark result.
```

---

# O. SECURITY AUDIT PROMPT

```text
Audit the repository security without modifying code.

Check:
- secret exposure;
- NEXT_PUBLIC misuse;
- auth/authorization gaps;
- SQL injection/raw SQL;
- XSS/dangerouslySetInnerHTML;
- unbounded optimization or benchmark requests/resource abuse;
- destructive endpoints;
- production DB reachable from preview;
- error leakage;
- unsafe dependencies/config.

Return severity-ranked findings with evidence and minimal remediations.
Do not make fixes yet.
```

---

# P. RELEASE READINESS PROMPT

```text
Perform release-readiness audit for testing -> main.

Do not change code.

Verify:
- branch diff;
- CI status/equivalent local commands;
- migrations;
- env separation;
- security baseline;
- critical E2E;
- route algorithm invariants;
- preview smoke test evidence;
- docs consistency;
- rollback plan.

Output:
GO / NO-GO / CONDITIONAL GO
with blockers, evidence, and exact human actions before merge.
```

---

# Q. TROUBLESHOOTING PROMPT

```text
Troubleshoot only; do not make broad changes.

Symptom:
<PASTE ERROR>

Context:
- branch:
- environment: local/preview/production
- last known working commit:
- recent changes:

Process:
1. Reproduce/inspect evidence.
2. Classify: code / env / dependency / DB / Vercel / TiDB / data.
3. Give top hypotheses ranked by evidence.
4. Perform lowest-risk diagnostic checks first.
5. Propose minimal fix.
6. State what evidence would falsify each hypothesis.

Do not rotate/delete/redeploy production resources without asking.
```

---

# SOURCE: docs/23_PHASE_GATES_CHECKLISTS.md

# 23 — PHASE GATES & CHECKLISTS

**Current normative decision — 2026-10-24:** Phase 0 / Phase 0D / Gate 1 **CLOSED secara administratif** setelah final human acceptance. Kontrak evidence proporsional 18 Oktober tetap berlaku; [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md) merangkum final evidence. Historical reports dan verdict PARTIAL/NOT READY pada waktunya dipertahankan.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

Jangan pindah phase hanya karena “kelihatannya jalan”.

## Gate 0 — Team readiness

- [ ] semua anggota punya Git;
- [ ] Node 24.x;
- [ ] npm;
- [ ] bisa clone/pull/branch/commit/push;
- [ ] paham Preview vs Production;
- [ ] paham TiDB Dev/Test/Prod;
- [ ] membaca `AGENTS.md`;
- [ ] membaca `docs/30_UI_TEMPLATE_GUIDE.md`;
- [ ] paham template Free vs Pro dan third-party provenance.

## Gate 1 — Foundation

**Status: CLOSED — 2026-10-24 (administratif, dokumentasi lokal).** Owner memberikan **YES ACCEPT PHASE 0 GATE 1 FINAL CLOSURE** berdasarkan seluruh criterion wajib PASS dan independent final assessment. Metode acceptance mengikuti keputusan proporsional 18 Oktober; ADR-002/ADR-008 tetap berlaku: main → Production, testing → stable Preview, tiga independent TiDB resources tanpa shared fallback.

### Kontrak acceptance yang berlaku

Runtime TiDB Isolation Verifier Ed25519, endpoint diagnostik, private key, signed ticket, window/replay checkpoint, serta custody/Windows ACL khusus **ditunda dan bukan prerequisite Gate 1**. Implementasi lokal dipertahankan; tidak otomatis menjadi release candidate. Keputusan ini menggantikan persyaratan verifier pada rencana evidence terdahulu untuk Gate 1, tanpa mengubah historical reports, ADR, atau hasil checkpoint lama.

- **PASS:** evidence cukup untuk criterion dan candidate/environment yang dinyatakan, dengan source/provenance/waktu serta keterbatasannya; hasil historis disebut historis.
- **PENDING:** evidence wajib belum tersedia, candidate belum dapat diikat ke evidence, atau ada UNKNOWN material. UNKNOWN bukan bukti kegagalan.
- **FAIL:** mismatch atau kegagalan teramati, misalnya Preview memakai Production credential/database, required Quality Gate gagal, atau secret terekspos dalam candidate.
- Gate 1 hanya CLOSED setelah seluruh criterion wajib PASS dan final human acceptance eksplisit. Task review dokumentasi bukan acceptance tersebut.

| Criterion wajib | Evidence minimum / kondisi PASS | Status yang telah diterima |
| --- | --- | --- |
| Foundation dan quality | Node 24, TailAdmin Free/provenance/cleanup, local application, scripts quality sesuai docs/12, runtime audit sesuai kebijakan existing, dan required Quality Gate untuk exact accepted commit. | PASS: foundation historis dan exact candidate Quality Gate main/testing; audit runtime 0, full 4 Moderate dev-only diterima; lihat closure report. |
| Database foundation | Dev/Testing/Production independent; schema/ledger initial coherent; dedicated application/migration roles dan credential sesuai environment, tanpa runtime admin/migrator atau shared fallback. | PASS historis: Dev/Testing/Production live foundation. Tidak mengulang initial migration atau provisioning. |
| Pemisahan environment aplikasi | Seluruh rantai evidence gabungan pada bagian berikut lengkap untuk accepted Production/Preview deployments; tidak ada known relevant drift atau conflict. | PASS dalam scope composite evidence historis + owner attestation/configuration preservation; direct physical runtime SQL identity tetap NOT VERIFIED. |
| Deployment dan minimum smoke | main Production dan stable testing Preview READY pada accepted source; shell/root serta health/readiness berhasil sesuai kontrak minimal, APIs no-store. Build/deploy tidak menjalankan migration. | PASS: Production 24 Oktober melalui composite deployment evidence dan owner smoke; Preview minimum historis tetap diterima. Formal Preview HTTP PARTIAL tidak diubah. |
| Reproduksi anggota kedua | Anggota bernama pada mesin kedua, clean accepted checkout, actual quality results dan Dev-only local application/connectivity smoke yang diotorisasi, tanpa secret exposure. | PASS — Chacha, laptop kedua Windows 10, clean accepted testing, Node 24.21.0/npm 11.19.0, 301 tests/quality/local smoke PASS; prior Dev APPLICATION authorization dan runtime Development dikonfirmasi manusia. |
| Final acceptance | Final review atas candidate/evidence matrix, keterbatasan dan konsistensi dokumen; tidak ada unresolved blocking mismatch; owner memberikan final Gate 1 acceptance. | PASS — explicit final owner acceptance 24 Oktober 2026, setelah independent final assessment READY. |

Accepted closure references: main Production `16700a73c37e4c7a3b08cf1ab69c96fd848e5038` dan accepted testing `ff95ee70d3a7bf6a68b3376c9622470204e86890`, dengan provenance/scope pada [closure report](docs/proses/phase-0/0d/PHASE_0D_GATE1_FINAL_CLOSURE_REPORT.md). Historical deployment/source references pada ringkasan berikut tetap historis; WIP verifier tidak menjadi release candidate.

### Ringkasan evidence lokal yang belum dipublikasikan

Ringkasan berikut berasal dari laporan eksekusi/assessment lokal bertanggal, bukan provider read, deployment, HTTP request atau pemeriksaan credential baru pada revisi dokumentasi ini. Semua nama laporan pada tabel adalah referensi evidence historis berstatus **NOT PUBLISHED**. Laporan lengkap dipertahankan di arsip lokal eksternal milik owner, di luar repository dan bukan bagian dari normal Git checkout; evidence asli dan verdict historis tidak berubah. Ringkasan terpublikasi ini mempertahankan provenance, hasil historis yang diterima dan keterbatasannya tanpa membutuhkan salinan laporan di repository.

| Sumber lokal — NOT PUBLISHED | Provenance dan hasil yang diterima | Batas pembuktian |
| --- | --- | --- |
| `PHASE_0D_VERCEL_PRODUCTION_INITIAL_DEPLOYMENT_REPORT.md`, bagian C–J | Executor scoped provider/Dashboard reads: project courier-route-planner, workspace ardhankurniawans-projects, GitHub ArdhanKurniawan/courier-route-planner; deployment `dpl_ixwFvRzsJeoAHduzE7vcsBt7SVmW`, Production/main, SHA `a0a9c291fb980d2ff32b32f2b0fd9c2b3dfc429b`, provider READY 17 Oktober 2026 22:48:03.574 WIB. Native HTTPS smoke pada alias publik courier-route-planner.vercel.app, 22:52:40–22:52:44 WIB: root 200/HTML/Foundation shell; health dan ready 200, Content-Type `application/json`, body `{"status":"ok"}`, Cache-Control no-store. | Status/headers berasal dari Production alias yang dikaitkan ke deployment; protected exact URL hanya mempunyai authenticated body checks. Bounded build logs dan source mendukung no migration pada build path. Readiness SELECT 1 tidak mengidentifikasi resource/account/DB. |
| `PHASE_0D_VERCEL_PREVIEW_INITIAL_DEPLOYMENT_REPORT.md`, bagian C–I | Executor scoped provider reads dan Dashboard: deployment `dpl_CVSfQbFTtyLX6fC9YZvPij96mRSY`, Preview/testing, SHA `906557639bdb3a81b9e9cd7a9d5d9f9cd6e23087`, provider READY 18 Oktober 2026 09:25:02.607 WIB, same project/workspace/Git link. Existing authorized IAB mengamati Foundation shell dan exact ok JSON health/ready pada 09:27 WIB. Metadata empat env assignments, IDs/timestamps dan Production identity dipertahankan pada pre/post guards. | Initial authenticated observations adalah body checks, tanpa live status/headers. Project metadata bukan full immutable settings dump; env IDs/timestamps bukan bukti Secret bytes. Subsequent composite Preview metadata acceptance tetap terpisah dari verdict HTTP PARTIAL. |
| `PHASE_0D_VERCEL_PRIVATE_ENV_CONFIGURATION_REPORT.md`, bagian D–J | Scoped connector metadata dengan decrypt=false dan targeted Dashboard reconciliation, closing guard 17 Oktober 2026 15:06:23 UTC: tepat empat assignments. Production-only dan Preview-only/All Branches masing-masing mempunyai APP_ENV encrypted/config dan DATABASE_URL sensitive/secret; tidak ada Development, branch/custom override atau shared conflict. Intended APP_ENV production/testing dan Production/Testing APPLICATION credential sources dikonfirmasi manusia melalui private handoff. | Agent tidak membaca literal/Secret/private env. Source/role adalah human attestation ditambah historical provisioning records; metadata tidak membuktikan actual stored bytes, SQL grants atau physical runtime binding. Deployment reports di atas mengaitkan preservation metadata dengan actual deployment/source; tidak mengeklaim byte equality. |
| `PHASE_0D_PREVIEW_HTTP_PARTIAL_EVIDENCE_ASSESSMENT_REPORT.md`, bagian 1–5 | Human-reported Chrome Network transcription, 18 Oktober 2026, target Preview deployment di atas dan origin publik courier-route-planner-8f3gc79n1-ardhankurniawans-projects.vercel.app: root 200/HTML/Foundation shell; health dan ready 200, Content-Type `application/json`, body `{"status":"ok"}`, Cache-Control no-store. Reported Date headers root 04:32:52, health 04:32:33, ready 04:03:14 UTC. Executor menilai transkripsi, tanpa capture/request ulang; screenshot tidak diinspeksi pada assessment itu. | Historical verdict tetap PROTECTED PREVIEW HTTP PARTIAL EVIDENCE — CLOSURE NOT VERIFIED. Chrome berbeda dari approved IAB; intentional counts, freshness, capture time, exact response correlation/binding dan procedural compliance belum terbukti. Date headers bukan verified capture timestamps. Owner kemudian menerima technical observations terbatas untuk minimum Gate 1, tanpa mengubah verdict historis. |

Hasil di atas dipakai bersama provisioning/resource mapping dan source review pada kontrak isolasi berikut. Evidence metadata/provisioning/konektivitas gabungan tetap diterima untuk Gate 1; **direct physical runtime SQL identity tetap NOT VERIFIED**. Referensi inventory verifier lokal yang juga NOT PUBLISHED diringkas terpisah pada [DoD](docs/19_DEFINITION_OF_DONE.md#prosedur-penyimpanan-wip--referensi-untuk-operasi-yang-diotorisasi-terpisah).

### Batas pembuktian isolasi

Evidence gabungan yang disetujui terdiri dari **semua** komponen berikut:

1. Independent provider resource/provisioning mapping dan complete application principal/account-host → logical database, dengan provenance tersendiri dari URL yang diuji. A1–A3 historis telah diterima; A2 dilengkapi human-attested provider readback 18 Oktober sekitar 18.55–18.57 WIB, bukan verifikasi agent baru.
2. Private source/role attestation dan scoped assignment: Production menggunakan Production application credential; Preview menggunakan Testing application credential. Metadata key/type/target/override tidak membuktikan bytes secret.
3. Keterkaitan assignment/configuration records dengan actual deployment ID, commit SHA, environment dan waktu deployment yang diterima. Setting project saat ini saja tidak membuktikan snapshot deployment lama.
4. Review application database factory pada accepted source: memakai application DATABASE_URL, tanpa admin/migrator atau alternate caller target. Parser URL runtime memvalidasi format; exact APP_ENV/database guards migrator tidak boleh diklaim sebagai runtime enforcement.
5. Health/readiness smoke pada deployment relevan. Health app-only dan readiness SELECT 1 membuktikan liveness/connectivity; **keduanya sendiri tidak membuktikan identity/resource isolation**.

Label acceptance ini adalah **pemisahan environment berdasarkan evidence gabungan konfigurasi/provisioning dan konektivitas**, bukan direct physical runtime SQL identity VERIFIED. Rantai tidak lengkap → PENDING; cross-environment mismatch teramati → FAIL. Tidak mengarang actual SQL identity dari metadata atau boolean connectivity.

### Evidence yang dipakai kembali dan gap minimum

[0A](docs/proses/phase-0/0a/PHASE_0A_INDEPENDENT_VERIFICATION_REPORT.md), [0B](docs/proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md), [0C](docs/proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md), [main promotion/Quality Gate](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md), [Testing](docs/proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md), [Production](docs/proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md), serta env/deployment summaries pada [ringkasan lokal](docs/23_PHASE_GATES_CHECKLISTS.md#ringkasan-evidence-lokal-yang-belum-dipublikasikan) adalah evidence bertanggal, bukan fresh executions pada revisi ini. Preview metadata composite dan human attestations yang diterima dicatat sesuai provenance; raw private values tidak diperlukan dalam dokumen.

Minimum smoke dan stable testing Preview sudah diterima melalui YES APPROVE GATE1 MINIMUM EVIDENCE PLAN. HTTP assessment PARTIAL pada [ringkasan lokal](docs/23_PHASE_GATES_CHECKLISTS.md#ringkasan-evidence-lokal-yang-belum-dipublikasikan) dan historical process deviations dipertahankan. Password replacement HUMAN-ATTESTED dan reuse UNKNOWN tetap residual uncertainty yang diterima owner; exposure tidak diubah menjadi CLOSED dan tidak memicu triage ulang tanpa risiko baru konkret.

Reproduksi anggota kedua dan final candidate/evidence acceptance kini PASS; tidak ada unresolved mandatory Gate 1 blocker dalam accepted scope. Untuk perubahan berikutnya, evaluasi hanya evidence yang terdampak source/dependency/workflow/configuration/deployment drift dan applicable exact-commit Quality Gate. Jangan mengulang accepted mapping, SQL, screenshot, HTTP atau credential triage demi administrasi. Perubahan dokumen saja tidak otomatis membutuhkan deployment/application probe.

Custody/ACL, system variables untuk ticket binding, dan collector checks khusus verifier tidak memblokir metode baru. Explicit saved spending-limit-0 yang belum terbukti tetap keterbatasan cost metadata, bukan bukti isolation gagal; jangan mengklaim angka fresh atau menjadikan billing edit sebagai syarat Gate 1 baru. Kebijakan resource/cost existing tetap berlaku untuk tindakan cloud berikutnya.

[Reproduksi anggota kedua](docs/17_SETUP_FROM_ZERO.md#reproduksi-anggota-kedua--gate-1), [DoD/WIP boundary](docs/19_DEFINITION_OF_DONE.md#8-gate-1--proportionate-evidence-and-deferred-verifier), independent final assessment dan human acceptance telah dipenuhi. Closure ini tidak memulai Gate 2, endpoint/key/SQL baru, ataupun publikasi Git. Tindakan berikutnya tetap membutuhkan authorization sesuai scope.

## Gate 2 — CRUD baseline

**Historical Phase 1B Testing — 2026-11-01:** PR #31 merged pada `0beb0642b39bdb7194a25a9e72c340fbd07d4a40`; exact-commit [post-merge Quality Gate](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/41269900374) PASS dan stable Testing Preview READY. Existing implementation/review, 548/548 offline, migration Development/Testing dan 1/1 Testing integration dipakai kembali, bukan dijalankan ulang. Owner melaporkan core Scenario Browser CRUD aman: **PASS — OWNER-OBSERVED agregat**. Milestone core CRUD Testing **READY FOR ADMINISTRATIVE CLOSURE** dalam scope tersebut; detail persistence/draft, validation, Depot/FK, auth/logout/session/cookie/Origin/limiter tetap **PENDING untuk Browser QA** pada [matrix evidence](docs/14_TESTING_QA.md#19-phase-1b-testing-post-merge-closure-assessment-2026-11-01). Readiness ini tidak mengeklaim Full Feature/Release DoD selesai atau menutup checklist exit Gate 2 di bawah. Historical receipt tetap tidak lengkap/`STOP_NOT_PASS`; physical runtime SQL identity NOT VERIFIED, FK concurrency race belum diuji, historical login 503 unresolved. Gate 1 CLOSED; Gate 2 OPEN; Order CRUD belum diimplementasikan.

**Current Phase 1C — 2026-11-08:** Order CRUD sudah di `testing`. Migrasi `0002` Development/Testing, Testing Order CRUD live integration 1/1, dan cleanup integrasi PASS. Owner mengamati login, create/edit/delete Order sintetis lewat alur Map/CRUD, dan daftar kembali kosong. Browser/security QA masih PARTIAL dan Gate 2 masih OPEN. [Bukti UAT Testing](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08)

- [ ] depot CRUD accepted;
- [ ] scenario CRUD accepted;
- [ ] order CRUD accepted;
- [ ] server validation;
- [ ] DB integration tests;
- [ ] error/empty states;
- [ ] no production data used in testing.

## Gate 3 — Dataset + map

Phase 2A Map sudah di `testing`. Owner mengamati marker Depot dan Order serta perpindahan marker setelah koordinat Order diedit. Live Acceptance Phase 2B untuk Preview, Save & Regenerate, Orders, Map, dan cleanup fixture sudah lulus di Testing. Keterbatasan fault injection `COMMIT_UNKNOWN` live tercatat dalam bukti Phase 2B. [Bukti UAT Phase 2A](docs/14_TESTING_QA.md#22-uat-testing-phase-1c-dan-2a-2026-11-08) · [Bukti Live Acceptance Phase 2B](docs/14_TESTING_QA.md#23-live-acceptance-phase-2b-di-testing-2026-11-15)

- [ ] markers correct;
- [ ] OSM attribution;
- [ ] seeded generator deterministic;
- [x] edit generated order;
- [ ] primary random generator covered; optional clustered/circular/directional tested if implemented;
- [ ] marker/map component independent of OSRM HTTP client; Table matrix foundation proceeds at Gate 4.

UAT Part E.5 di Testing mengonfirmasi edit dan hapus generated Order serta perpindahan marker setelah edit. Part E.6 mencatat kontrak GET detail setelah cleanup sebagai **PASS — OWNER-OBSERVED**. Fault injection live `COMMIT_UNKNOWN` tetap **NOT TESTED** dan Phase 2B Production tetap **NOT RELEASED**. [Bukti Part E.5 dan E.6](docs/14_TESTING_QA.md#25-kontrak-get-setelah-cleanup-phase-2b-part-e5) · [Bukti offline](docs/14_TESTING_QA.md#24-verifikasi-lokal-phase-2b-part-e-dan-e1) · [Checkpoint aktivasi](docs/12_CI_CD_RELEASE.md#checkpoint-aktivasi-writer-phase-2b)

## Gate 4 — Research input foundation

- [ ] scenario freeze;
- [ ] immutable benchmark snapshots;
- [ ] input hash stable;
- [ ] routability validation dan coordinate/snap evidence;
- [ ] OSRM Table road-network matrix produced, unit meter;
- [ ] directed/asymmetric NxN validation, depot index 0, stable node order;
- [ ] no unreachable/null pair, zero off-diagonal tercatat;
- [ ] matrix hash stable and verified against actual values;
- [ ] matrix frozen in immutable storage;
- [ ] matrix validation/hash/freeze/replay tests.

## Gate 5 — NN + 2-Opt

Solver Phase 4 DONE di Testing melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74). Checklist berikut mencakup scope solver. Acceptance benchmark formal mengikuti Gate 7.

- [x] known fixture pass;
- [x] route valid dan tanpa customer duplikat atau hilang;
- [x] jarak hasil 2-Opt tidak melebihi baseline NN;
- [x] framework-independent;
- [x] NN deterministic directed minimum, lowest-node-index tie;
- [x] best-improvement 2-Opt full directed recomputation dan asymmetric trap tests;
- [x] symmetric-only delta shortcut absent.

## Gate 6 — ACO (deferred)

Classical Ant System dipertahankan pada branch arsip sebagai Future Development melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75). Gate ini bukan prerequisite MVP atau Gate 7.

## Gate 7 — Benchmark engine

- [ ] baseline NN dan hasil Hybrid memakai frozen OSRM matrix values, order, input hash, dan matrix hash yang sama;
- [ ] Research Provider Lock dan actual provider provenance diverifikasi;
- [ ] timing boundary correct;
- [ ] raw runs stored;
- [ ] summary reproducible;
- [ ] CLI runner;
- [ ] urutan eksekusi dan daftar dataset yang disetujui tersimpan sesuai [protocol bagian 6](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md#6-environment-and-timer-boundary);
- [ ] metadata/commit SHA captured.
- [ ] timer excludes OSRM/DB/network/serialization/geometry/rendering;
- [ ] ukuran awal 10, 25, dan 50 customer serta rancangan evaluasi telah divalidasi secara akademik;
- [ ] jumlah dataset, warm-up, repetisi, dan metode statistik disetujui sebelum evaluasi formal;
- [ ] jarak NN awal, jarak Hybrid, perbaikan absolut/persentase, runtime, dan skalabilitas tercatat;
- [ ] raw failures dipertahankan dan level observasi tetap dataset;
- [ ] evidence verification, pilot, dan evaluasi mengikuti [protokol](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md).

## Gate 8 — Public security

- [ ] auth active;
- [ ] authorization active;
- [ ] no anonymous mutation;
- [ ] resource limits;
- [ ] secrets audit;
- [ ] Preview cannot access Prod DB.

## Gate 9 — Release

- [ ] full CI;
- [ ] E2E critical flow;
- [ ] UAT evidence;
- [ ] DB migration safe;
- [ ] backup/export if needed;
- [ ] release notes;
- [ ] rollback plan;
- [ ] post-deploy smoke plan.

---

# SOURCE: docs/24_TROUBLESHOOTING.md

# 24 — TROUBLESHOOTING GUIDE

## Next.js local tidak jalan

Check:

```bash
node -v
npm -v
npm ci
npm run dev
```

Jika `node_modules` corrupt:

```bash
rm -rf node_modules
npm ci
```

Pada Windows, gunakan command equivalent dengan hati-hati; jangan hapus folder project.

## Build lokal sukses, Vercel gagal

Check:

- Node version setting;
- env variables;
- case-sensitive import path;
- dependency ada di `package.json`;
- code yang bergantung filesystem/local-only.

## Preview membaca production data

**BLOCKER.**

1. stop testing mutation;
2. cek Vercel Preview `DATABASE_URL` scope;
3. rotate production credential bila exposure dicurigai;
4. verify branch-specific overrides;
5. document incident.

## TiDB connection error

Check:

- connection string;
- generated password;
- database name;
- serverless driver connection mode;
- quota/status instance;
- env formatting/quotes.

Jangan log full `DATABASE_URL`.

## Leaflet error `window is not defined`

Kemungkinan Leaflet diimport pada server context.

Solusi architecture:

- isolate into Client Component;
- dynamic import if necessary;
- jangan mengubah seluruh page menjadi client tanpa alasan.

## Migration mismatch

Symptoms:

- column not found;
- table missing;
- preview works for one branch only.

Check migration history dan DB environment. Jangan manually patch production dulu.

## ACO NaN — historis

Bagian ini untuk implementasi arsip, yang ditunda melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

Check:

- zero distance handling;
- probability denominator;
- pheromone initialization/evaporation dan numerical validity sesuai Classical Ant System; jangan menambah clipping/minimum yang mengubah varian diam-diam;
- invalid alpha/beta;
- duplicate coordinates;
- random selection edge cases.

Fail run instead of silently substituting value.

## Route duplicate/missing customer

Treat as correctness blocker.

Run route validator and smallest reproducible fixture. Jangan “dedupe hasil” setelah algorithm karena itu menyembunyikan bug.

## Formal benchmark inconsistent

Check:

- seed;
- input hash;
- frozen matrix hash, stable node order, provider/profile provenance (jangan request ulang OSRM untuk mereproduksi run);
- Node version;
- machine load;
- warm-up policy;
- parameter JSON;
- commit SHA;
- apakah timer memasukkan DB/network.

---

# SOURCE: docs/25_COST_GUARDRAILS.md

# 25 — ZERO-BUDGET COST GUARDRAILS

## Goal

Project tidak boleh menghasilkan biaya tak terduga.

## 1. Vercel

- gunakan Hobby/free selama memenuhi kebutuhan akademik;
- jangan mengaktifkan paid feature tanpa persetujuan tim;
- monitor usage dashboard;
- hindari endpoint polling terus-menerus;
- batasi beban Hybrid dan benchmark yang dipicu dari web.

## 2. TiDB

Per baseline 2026-09-26, docs TiDB menyatakan hingga lima Starter instance pertama per organization mendapat monthly free quota. **Free tier dapat berubah**.

Checklist provisioning:

- [ ] baca pricing/free quota terbaru;
- [ ] no card/paid spending bila target zero-cost;
- [ ] spending limit sesuai target Rp0;
- [ ] monitor RU/storage;
- [ ] jangan load-test production free instance.

## 3. GitHub

CI harus hemat:

- trigger pada PR, bukan setiap event tidak penting;
- cache npm bila sesuai;
- jangan menjalankan full E2E berkali-kali untuk docs-only change jika workflow bisa path-filter dengan aman.

## 4. OpenStreetMap

Leaflet library gratis, OSM data terbuka. Tetapi public tile server bukan unlimited commercial CDN.

Untuk project akademik low traffic:

- attribution wajib;
- jangan tile scraping;
- jangan prefetch massal;
- monitor usage.

Jika trafik besar, evaluasi tile provider sesuai policy/budget.

## 5. No paid map API

Jangan menambahkan Google Maps/Mapbox paid dependency tanpa ADR + budget approval.

## 6. Resource limits

Web endpoint algorithm harus punya cap agar user tidak mengirim:

```text
10,000 customers × 50,000 iterations × 5,000 ants
```

Formal heavy benchmark dilakukan controlled local runner.


## 7. UI template & dependency licensing

- gunakan **TailAdmin Next.js Free** saja; jangan copy Pro/paid asset;
- preserve license/provenance;
- dependency bawaan template tetap harus diaudit; “template free” tidak otomatis berarti seluruh transitive/dependency policy cocok untuk project;
- ApexCharts bukan core dependency yang disetujui karena current licensing menggunakan community/revenue-based model; targetkan removal saat cleanup;
- bila perlu chart penelitian, pilih dependency berlisensi sederhana/open-source yang disetujui (preferensi awal Recharts MIT) melalui task/ADR.

---

# SOURCE: docs/26_GLOSSARY.md

# 26 — GLOSSARY

**App Router** — routing model modern Next.js berbasis folder `app/`.

**Server Component** — React component yang dirender server-side dan dapat mengakses server resources tanpa dikirim seluruh logic-nya ke browser.

**Client Component** — component dengan `'use client'`, diperlukan untuk browser API/interactivity tertentu.

**Route Handler** — HTTP endpoint pada Next.js App Router.

**Vercel Preview** — deployment non-production untuk branch/PR.

**Production Deployment** — deployment branch production (`main`).

**TiDB Cloud Starter** — managed TiDB entry tier dengan free quota sesuai kebijakan saat ini.

**Drizzle ORM** — typed TypeScript data access/schema tooling.

**Distance Matrix** — formal input optimizer berupa frozen OSRM road-network costs dalam meter, NxN termasuk depot, stable node order.

**Directed / Asymmetric** — d(i,j) dapat berbeda dari d(j,i); jangan mengasumsikan symmetric costs pada road network.

**Closed Tour** — route yang mulai dan berakhir di depot.

**Nearest Neighbor (NN)** — deterministic greedy heuristic dari depot index 0, memilih minimum directed distance; tie memakai lowest node index.

**2-Opt** — local search segment reversal; project memakai best improvement dengan full directed route recomputation, depot fixed, strict improvement saja.

**ACO** — Ant Colony Optimization, metaheuristic stochastic berbasis pheromone/heuristic information.

**Classical Ant System** — varian ACO yang diarsipkan sebagai Future Development: directed pheromone, roulette-wheel selection, fixed iterations, evaporation dan deposit dari semua valid ants, tanpa post-ACO 2-Opt.

**Seed** — nilai awal RNG agar data/run stochastic dapat direproduksi.

**Benchmark Case** — snapshot input immutable untuk eksperimen.

**Input Hash** — fingerprint dataset/config untuk memastikan input sama.

**Matrix Hash** — SHA-256 canonical content yang mengikat input hash, node order, provider/config/unit dan matrix values; dipakai untuk memverifikasi same-matrix fairness.

**Calibration Dataset (historis)** — input tuning yang terpisah dari main evaluation dalam rancangan ACO terdahulu.

**CV** — coefficient of variation, SD/mean (atau persen bila dilabeli); tidak ada threshold baik/buruk tanpa source.

**CI** — Continuous Integration; automated quality checks.

**CD** — Continuous Delivery/Deployment.

**ADR** — Architecture Decision Record.

**DoD** — Definition of Done.

**UAT** — User Acceptance Testing.

**OSRM** — Open Source Routing Machine. Table Service adalah core input infrastructure formal road-network matrix, bukan research algorithm. Route Service/geometry adalah concern visualisasi terpisah.

Kontrak lengkap: [docs/32](docs/32_RESEARCH_DECISIONS.md), [docs/33](docs/33_ALGORITHM_SPECIFICATION.md), [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md).

---

# SOURCE: docs/27_SOURCE_REFERENCES.md

# 27 — SOURCE REFERENCES & VERIFICATION BASELINE

**Platform baseline web verification:** 2026-09-26 (historical, tidak diperiksa ulang oleh documentation sync).
**OSRM API contract verification:** 2026-10-02, versioned official API v5.24.0; ini bukan klaim versi server yang nanti dipakai.

Dokumen project harus diperbarui bila platform mengubah plan/feature/runtime.

## Internal project sources

Current source-of-truth:

- [Research Decisions](docs/32_RESEARCH_DECISIONS.md): keputusan scope 2026-11-28, usulan RQ, dan keputusan historis.
- [Algorithm Specification](docs/33_ALGORITHM_SPECIFICATION.md): NN, directed 2-Opt, dan kontrak ACO historis.
- [OSRM Distance Contract](docs/34_OSRM_DISTANCE_CONTRACT.md): frozen directed matrix dan infrastructure boundary.
- [Benchmark Protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md): experiment procedure.
- [ADR-012](docs/04_TECH_STACK_ADRS.md#adr-012--osrm-road-network-distance-matrix-for-formal-research-benchmark): supersedes historical ADR-010.

Legacy external/workspace source names (tidak ditemukan sebagai file tracked pada audit branch 2026-10-02; jangan menganggap isinya tersedia atau sudah diverifikasi):

- `HANDOFF_RISET_WEB_KURIR_ROUTE_PLANNER(1).md`
- `PROMPT_PENCARIAN_20_JURNAL_ROUTE_PLANNER_4_TAHUN_BAHASA_INDONESIA(1).md`
- `Proyek Informatika.pdf` (RPS)
- materi metodologi/literature review project USM yang tersedia di workspace.

### Research literature TODO

TODO-LIT-01. Petakan literatur evaluasi kualitas NN sebelum dan sesudah 2-Opt, biaya berarah, dan skala dataset. Wording gap dan metode evaluasi memerlukan validasi akademik. TODO-LIT-02 untuk parameter atau kalibrasi Classical Ant System adalah catatan historis yang ditunda melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75). Dokumentasi platform melengkapi evidence engineering.

## OSRM technical sources

- [Versioned Table Service API](https://project-osrm.org/docs/v5.24.0/api/#table-service): distance annotation, meter units dan semantics jarak pada fastest routes, bukan otomatis shortest-distance path.
- [Route Service API](https://project-osrm.org/docs/v5.24.0/api/#route-service): geometry sesuai supplied coordinate order.
- [General request format](https://project-osrm.org/docs/v5.24.0/api/#general-options): longitude,latitude dan profile/options.

Eligibility, compatibility, policy, dan provenance provider dalam rencana Multi-Provider perlu diverifikasi sebelum generasi formal. [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

## Official Next.js sources

- Next.js Docs: https://nextjs.org/docs
- App Router Learn: https://nextjs.org/learn/dashboard-app
- Installation / Node minimum: https://nextjs.org/learn/react-foundations/installation

Key verified facts used:

- Next.js adalah full-stack React framework.
- App Router adalah router modern.
- official learning path assumes React/JavaScript foundations.
- current minimum Node documented >=20.9 for modern course/docs.

## Official Vercel sources

- Preview Deployments: https://vercel.com/academy/svelte-on-vercel/preview-deployments
- Environment Variables: https://vercel.com/academy/vercel-foundations/vercel-settings
- Branch-specific env vars: https://vercel.com/changelog/environments-variables-per-git-branch
- Branch Domains: https://vercel.com/blog/branch-domains
- Node 24 support: https://vercel.com/changelog/node-js-24-lts-is-now-generally-available-for-builds-and-functions

Key verified facts used:

- non-production branches can receive Preview deployments;
- Preview variables can be scoped/overridden by branch;
- branch domains exist;
- Node 24 is supported and default for new Vercel projects as of late 2025.

## Official TiDB sources

- Starter FAQ: https://docs.pingcap.com/tidbcloud/serverless-faqs/
- Select plan: https://docs.pingcap.com/tidbcloud/select-cluster-tier/
- TiDB + Vercel: https://docs.pingcap.com/tidbcloud/integrate-tidbcloud-with-vercel/
- Drizzle tutorial: https://docs.pingcap.com/developer/serverless-driver-drizzle-example/
- Starter limitations: https://docs.pingcap.com/tidbcloud/serverless-limitations/

Key verified facts used:

- TiDB Starter current free allowance applies to up to five instances per organization;
- each current free quota includes row/columnar storage and RUs per documented policy;
- `@tidbcloud/serverless` + Drizzle is officially documented;
- connection URL uses MySQL-style format;
- Vercel integration is officially documented.

## Drizzle

- TiDB connector: https://orm.drizzle.team/docs/mysql/connect-tidb

## GitHub

- Rulesets: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## OpenStreetMap

Sebelum public traffic besar, verifikasi tile usage policy terbaru:

- https://operations.osmfoundation.org/policies/tiles/

## Verification rule

Jika AI membuat claim tentang:

- free tier quota;
- Vercel plan feature;
- Node runtime;
- framework requirement;
- TiDB limitation;

AI wajib memeriksa official source terbaru sebelum mengubah architecture/cost assumption.


## UI template baseline — TailAdmin

- Official Next.js page: https://tailadmin.com/nextjs
- Free download page: https://tailadmin.com/download
- Official GitHub: https://github.com/TailAdmin/free-nextjs-admin-dashboard
- GitHub package snapshot: https://raw.githubusercontent.com/TailAdmin/free-nextjs-admin-dashboard/main/package.json

Verified baseline facts:

- free/open-source Next.js admin template;
- upstream free repository declares MIT License;
- current stack is Next.js + React + TypeScript + Tailwind;
- downloadable via GitHub/official download page;
- upstream dependency snapshot includes ApexCharts, therefore project performs separate dependency/license cleanup.

## Chart licensing references

- ApexCharts license: https://apexcharts.com/license/
- ApexCharts GitHub LICENSE: https://github.com/apexcharts/apexcharts.js/blob/main/LICENSE
- Recharts GitHub: https://github.com/recharts/recharts

Project policy:

- ApexCharts current license is community/revenue-based; not approved as core baseline dependency.
- Recharts upstream declares MIT and is the preferred future candidate if chart visualization is needed.

---

# SOURCE: docs/28_COACHING_SEQUENCE.md

# 28 — COACHING SEQUENCE: Cara Saya Membimbing Tim Langkah demi Langkah

Dokumen ini bukan sekadar referensi. Ini urutan kerja yang disarankan ketika tim meminta bantuan AI/ChatGPT.

## Prinsip utama

Jangan meminta 10 langkah sekaligus lalu menjalankan semuanya tanpa verifikasi.

Pola sesi:

```text
Saya jelaskan 1 checkpoint
→ tim menjalankan
→ tim kirim output/screenshot
→ saya verifikasi
→ baru lanjut checkpoint berikutnya
```

## Session 0 — Readiness

Tim kirim:

```text
node -v
npm -v
git --version
```

Lalu konfirmasi:

- siapa repo owner;
- repo public/private;
- domain yang akan dipakai (tidak perlu credential);
- apakah akun Vercel sudah dibuat;
- apakah akun TiDB sudah dibuat.

**Jangan kirim password/token/connection string ke chat.**

### Prompt ke saya

```text
Kita mulai Phase 0 Courier Route Planner.
Bimbing saya satu checkpoint per satu checkpoint.
Jangan lanjut sebelum saya kirim hasil command/checkpoint sebelumnya.

Environment saya:
node -v: <hasil>
npm -v: <hasil>
git --version: <hasil>

Repo: belum/sudah dibuat
Vercel: belum/sudah
TiDB: belum/sudah
```

## Session 1 — GitHub + Next.js local

Goal:

- repo ada;
- Next.js local berjalan;
- `npm run build` berhasil.

Human evidence:

```text
npm run dev
npm run build
```

Kirim:

- terminal output error bila ada;
- screenshot browser halaman awal;
- `git status`.

Jangan kirim seluruh `node_modules` atau secret.

## Session 2 — TiDB Dev only

Goal:

- create TiDB Dev;
- local app dapat melakukan safe select;
- `.env.local` tidak tracked.

Human checks:

```bash
git status
```

Pastikan `.env.local` tidak muncul sebagai staged/tracked.

Kirim ke saya hanya:

```text
TiDB instance status: Active
DB connection test: PASS/FAIL
```

Jika error, redaksi username/host/token bila perlu.

## Session 3 — Git branches + Vercel Preview

Goal:

```text
main
└── testing
    └── feature/test-preview
```

Verify:

- main Production URL;
- feature Preview URL;
- deployment logs clean.

## Session 4 — Environment isolation

Ini **checkpoint paling penting sebelum coding bisnis**.

Buat safe environment marker, misalnya app menampilkan:

```text
APP_ENV = development/testing/production
```

Tidak menampilkan DB URL.

Verify:

- Local = development.
- Preview = testing.
- Production = production.

Kemudian lakukan controlled data marker:

- insert `ENV_TEST_PREVIEW` pada Testing DB;
- pastikan tidak muncul di Production;
- hapus marker setelah verifikasi.

## Session 5 — CI

Goal:

PR ke testing menunjukkan quality check.

Kirim:

- screenshot PR checks;
- command local;
- error log jika gagal.

## Session 6 — First real feature: Depot

Baru setelah foundation gate PASS.

Gunakan prompt `DEPOT CRUD` dari `22_PROMPT_LIBRARY.md`.

Setelah AI implement:

1. jangan langsung merge;
2. gunakan MASTER VERIFICATION PROMPT;
3. cek Preview manual;
4. buka PR.

## Session 7 onward

Ikuti roadmap:

```text
Scenario
→ Orders
→ Map
→ Dummy generator
→ Freeze benchmark
→ Road routability validation
→ OSRM Table directed matrix (meter) + hash + freeze
→ deterministic NN (depot=0, lowest-index tie)
→ best-improvement 2-Opt (full directed recomputation)
→ Verification → pilot → evaluasi setelah validasi akademik
```

Sebelum algorithm checkpoint, baca [docs/32](docs/32_RESEARCH_DECISIONS.md), [docs/33](docs/33_ALGORITHM_SPECIFICATION.md), dan [docs/34](docs/34_OSRM_DISTANCE_CONTRACT.md). Evidence input sebelum integrasi algoritma: immutable case/matrix, stable node order, no unreachable pair, input/matrix hashes. Saat checkpoint 2-Opt selesai, tunjukkan symmetric-shortcut trap fixture PASS.

Benchmark checkpoint mengikuti [protokol revisi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md). Ukuran awal 10, 25, dan 50 customer. Jumlah dataset, warm-up, repetisi, dan analisis menunggu validasi akademik.

Verifikasi timer mengecualikan OSRM/DB/network/serialization/geometry/rendering. Review raw failure retention, jarak sebelum/sesudah, improvement, dan ringkasan per dataset. Current UI Template Baseline belum berarti checkpoint riset ini sudah dikerjakan.

## Bagaimana bertanya saat bingung

Berikan **state**, bukan hanya “kok error?”.

Template:

```text
Saya sedang di Phase <x>, checkpoint <y>.
Goal checkpoint: <goal>.

Command yang saya jalankan:
<command>

Output:
<output>

Yang saya harapkan:
<expected>

Yang terjadi:
<actual>

Perubahan terakhir:
<apa yang berubah>

Jangan kasih saya 20 langkah sekaligus. Bimbing diagnosis satu per satu.
```

## Kapan perlu screenshot?

Screenshot berguna untuk:

- Vercel Settings;
- Vercel Deployment error;
- TiDB UI;
- GitHub branch rules;
- browser UI bug.

Terminal error sebaiknya **copy-paste text**, bukan screenshot, agar dapat dianalisis akurat.

## Kapan STOP

Stop dan minta review sebelum:

- membuat production DB;
- memasukkan production `DATABASE_URL`;
- membuat custom domain production;
- menjalankan migration production;
- merge testing → main;
- mengubah distance methodology;
- menetapkan rancangan evaluasi atau metode statistik penelitian;
- mengaktifkan paid/billing setting.

---

# SOURCE: docs/29_HUMAN_REVIEW_GUIDE.md

# 29 — HUMAN REVIEW GUIDE: Cara Mengecek Pekerjaan AI

AI verification penting, tetapi reviewer manusia tetap perlu melakukan pemeriksaan sederhana yang konsisten.

## 1. Jangan mulai dari membaca 1.000 baris code

Mulai dari scope:

1. task meminta apa?
2. file apa yang berubah?
3. apakah ada file yang tidak semestinya berubah?

Command:

```bash
git status
git diff --stat
git diff
```

Red flags:

- package besar baru tanpa alasan;
- config deployment berubah padahal task UI;
- schema berubah padahal task map;
- `.env` muncul;
- ribuan baris generated file tidak dijelaskan.

## 2. Check acceptance criteria satu per satu

Jangan menerima kalimat “semua AC terpenuhi”.

Buat tabel:

| AC | Cara check | Hasil |
|---|---|---|
| depot can create | manual form + DB | PASS |
| invalid lat rejected | input 100 | PASS |

## 3. Automated evidence

Jalankan sendiri minimal sebelum merge penting:

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
```

Jika AI hanya mengklaim command run tanpa output/evidence, ulangi di mesin kalian atau CI.

## 4. Preview test

Test URL Vercel Preview:

- buka incognito bila relevan;
- cek browser console;
- lakukan happy path;
- lakukan invalid input;
- reload page;
- cek empty/error state.

## 5. Database change review

Tanya:

- tabel/column apa berubah?
- data existing aman?
- migration reversible/mitigatable?
- apakah migration hanya Dev/Test?
- apakah benchmark history immutable tetap terjaga?

Jangan pernah “coba saja migration ke prod” untuk mengetahui aman atau tidak.

## 6. Security review sederhana

Search:

```bash
git grep -n "DATABASE_URL"
git grep -n "NEXT_PUBLIC_"
git grep -n "dangerouslySetInnerHTML"
```

Tujuannya bukan bahwa kata-kata ini selalu salah; reviewer memeriksa penggunaan.

Check GitHub staged diff untuk secret.

## 7. Algorithm review

Tidak perlu membaca formula dulu. Mulai dari behavioral checks:

### Route validity

Input:

```text
Depot D
Customers A B C D
```

Output harus seperti:

```text
Depot → A/C/... → ... → Depot
```

Dan set customer output = set customer input.

### Distance

Recompute route distance secara fungsi terpisah. Jangan mempercayai `totalDistance` yang dikembalikan algoritma sendiri.

Gunakan frozen OSRM directed matrix dalam meter; cocokkan input hash, node order dan matrix hash pada baseline NN dan hasil Hybrid. Jangan hanya mencocokkan coordinates atau nama scenario. Matrix/benchmark case tetap immutable setelah orders diedit.

### NN and 2-Opt

NN: depot=0, nearest directed cost, tie-break lowest node index. 2-Opt: best improvement setelah semua candidates, reverse segment dan full directed recomputation. Jalankan asymmetric fixtures di [docs/33](docs/33_ALGORITHM_SPECIFICATION.md); jangan menerima symmetric-only two-boundary-edge delta. Hasil final harus <= NN distance.

### ACO reproducibility — historical review criteria

Kriteria ini berlaku pada implementasi arsip yang ditunda melalui [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).

Run dua kali dengan same seed + same matrix + same params.

Expected untuk test deterministic RNG path:

```text
same result
```

Pastikan varian Classical Ant System: directed pheromone, semua valid ants deposit, fixed iterations, state reset per run, tidak ada post-ACO 2-Opt. Parameter numerik ilmiah harus berasal dari literature/calibration, bukan tebakan AI.

### Benchmark evidence

Periksa usulan ukuran 10, 25, dan 50 customer, exact frozen matrix, provenance, dan metrik jarak NN awal, jarak Hybrid, improvement, runtime, serta skalabilitas. RQ, jumlah dataset, repetisi, warm-up, dan statistik memerlukan validasi akademik. Simpan raw attempts dan gunakan dataset sebagai unit observasi. [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)

Timer harus mengecualikan OSRM/DB/network/serialization/geometry/rendering dan dijalankan terkontrol di luar runtime Vercel. Untuk task dokumentasi, periksa keselarasan sumber dengan MASTER_GUIDE/MANIFEST; application lint/build tidak membuktikan metodologi penelitian.

Periksa pemetaan dataset dan jadwal eksekusi yang disetujui terhadap [protocol bagian 6](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md#6-environment-and-timer-boundary).

## 8. AI review trap

Jangan bertanya:

> “Apakah kode ini sudah bagus?”

Tanya:

> “Cari minimal 5 cara implementasi ini bisa gagal. Buktikan dengan code path/test. Jangan berikan pujian.”

## 9. Merge decision

### PASS

Semua blocker/high resolved, CI green, AC green.

### PASS WITH FINDINGS

Hanya low/known limitation yang disepakati dan tidak mengganggu release.

### FAIL

- correctness issue;
- production safety issue;
- secret exposure;
- migration unsafe;
- core test gagal;
- scope tidak terpenuhi.

## 10. Reviewer sign-off text

```text
Reviewed by: <nama>
Scope checked: yes
Diff checked: yes
Automated checks: green
Preview manual test: pass
DB impact: none/reviewed
Security quick check: pass
Known limitations: ...
Decision: APPROVE / REQUEST CHANGES
```


## 11. UI template review

Jika task menyentuh TailAdmin/template:

- pastikan hanya Free/open-source source yang dipakai;
- cek tidak ada asset/component Pro;
- cek `THIRD_PARTY_NOTICES.md` tetap ada dan benar;
- cek menu/demo e-commerce yang tidak relevan tidak kembali masuk;
- cek dependency baru punya alasan dan license jelas;
- jalankan `npm ls apexcharts react-apexcharts`; target normal setelah cleanup adalah tidak ada;
- cek sidebar desktop/mobile, header, empty state, console, dan Vercel Preview;
- jangan approve hanya karena UI “terlihat bagus” jika build/test/license/dependency review gagal.

---

# SOURCE: docs/30_UI_TEMPLATE_GUIDE.md

# 30 — UI TEMPLATE GUIDE: TailAdmin Next.js Free

**Status:** Accepted baseline UI template  
**Decision date:** 2026-09-26  
**Scope:** presentation/UI shell only; business logic, database, algorithms, research protocol, and architecture remain governed by this project's own docs.

## 1. Decision

Gunakan **TailAdmin Next.js Free** sebagai baseline admin template.

Official sources:

- Website: https://tailadmin.com/nextjs
- Free download page: https://tailadmin.com/download
- GitHub: https://github.com/TailAdmin/free-nextjs-admin-dashboard
- Direct GitHub ZIP pattern: https://github.com/TailAdmin/free-nextjs-admin-dashboard/archive/refs/heads/main.zip

Alasan dipilih:

- free dan open-source;
- repository menyatakan **MIT License**;
- stack sangat dekat dengan project: Next.js, React, TypeScript, Tailwind CSS;
- tersedia sidebar, forms, tables, alerts, modal, dark mode, dashboard shell;
- source code bisa di-download/clone sehingga tidak membuat project tergantung builder/proprietary runtime;
- cocok untuk Web Admin Route Planner yang butuh dashboard, CRUD, table, form, status card, dan layout konsisten.

## 2. Kandidat yang dibandingkan

| Template | Stack | Lisensi | Download | Kelebihan | Kenapa bukan baseline |
|---|---|---|---|---|---|
| **TailAdmin Next.js Free** | Next.js + TS + Tailwind | MIT | GitHub/ZIP | sederhana, exact fit, banyak komponen dasar | **SELECTED** |
| NextAdmin | Next.js + Tailwind | open-source | GitHub | AI-friendly, modern | membawa Prisma/PostgreSQL/auth assumptions yang bertabrakan dengan TiDB + Drizzle baseline |
| next-shadcn-dashboard-starter | Next.js 16 + shadcn + TS + Tailwind | MIT | GitHub | sangat lengkap dan production-oriented | dependency jauh lebih banyak; Clerk/Sentry/AI/billing bukan kebutuhan project dan menambah cognitive overhead |
| Mosaic Lite | React + Tailwind | open-source | GitHub | ringan dan rapi | bukan baseline Next.js App Router |

## 3. Template bukan arsitektur aplikasi

TailAdmin hanya menjadi **visual/UI starting point**.

Jangan biarkan struktur demo template menentukan domain architecture.

Tetap ikuti:

```text
UI / React Components
        ↓
Route Handler / Server Action
        ↓
Application Service
        ↓
Repository / DB
        ↓
TiDB
```

Untuk algoritma:

```text
UI
 ↓
Benchmark/Application Service
 ↓
Algorithm Module
 ↓
Pure input → result
```

Core algorithm tidak boleh ditempatkan di komponen TailAdmin.

## 4. Komponen TailAdmin yang boleh dipertahankan

Prioritas reuse:

- app shell;
- sidebar;
- header/top navigation;
- breadcrumbs;
- cards/stat cards;
- table presentation;
- form controls;
- badges/status indicators;
- alerts;
- modal/dialog patterns;
- pagination pattern;
- loading/skeleton patterns bila tersedia;
- error/404 layout;
- dark mode bila tidak menambah bug/complexity.

## 5. Demo yang harus dibersihkan

Template gratis memiliki konten contoh. Jangan biarkan project akhir tampak seperti template e-commerce.

Hapus/replace secara bertahap:

- e-commerce mock data;
- fake revenue/sales metrics;
- product examples;
- customer demographic examples;
- demo pages yang tidak digunakan;
- sample images yang tidak relevan;
- authentication demo sebelum auth phase diputuskan;
- calendar/chat/mail/demo app yang tidak relevan;
- dependency yang hanya dipakai halaman demo yang sudah dihapus.

Jangan melakukan mass delete sebelum `npm run build` baseline berhasil.

## 6. License & third-party rule

### TailAdmin

Repository free TailAdmin menyatakan MIT License.

WAJIB:

- jangan mengambil komponen Pro/paid;
- jangan copy asset dari demo Pro;
- pertahankan license/copyright notice yang diwajibkan;
- catat provenance pada `THIRD_PARTY_NOTICES.md`;
- record source revision/commit saat template benar-benar diadopsi.

### ApexCharts warning

Snapshot dependency TailAdmin saat dokumen ini diverifikasi memiliki `apexcharts` dan `react-apexcharts`.

ApexCharts 2026 menggunakan **revenue-based/community license**, bukan MIT sederhana. Walaupun educational use dapat memenuhi Community License, project ini memilih guardrail yang lebih sederhana:

> **ApexCharts tidak menjadi dependency core project.**

Pada cleanup template:

1. identifikasi semua page/component yang membutuhkan ApexCharts;
2. hapus demo charts yang tidak diperlukan;
3. remove `apexcharts` dan `react-apexcharts` setelah tidak ada import;
4. jika visualisasi chart dibutuhkan pada Results/Benchmark, gunakan library MIT yang disetujui melalui task/ADR, preferensi awal **Recharts**.

Jangan sekadar `npm uninstall` sebelum source import dibersihkan dan build diverifikasi.

## 7. Recommended adoption strategy

Karena tim masih belajar Git/Next.js, gunakan **Download ZIP**, bukan fork template sebagai repository utama.

### Step 1 — download

Buka official GitHub repository:

```text
https://github.com/TailAdmin/free-nextjs-admin-dashboard
```

Pilih:

```text
Code → Download ZIP
```

Atau gunakan official TailAdmin download page.

### Step 2 — extract

Extract ke folder sementara, contoh:

```text
C:\projects\tailadmin-source
```

Jangan langsung rename repo upstream menjadi repo kelompok sebelum audit.

### Step 3 — audit source sebelum copy

Check:

```bash
node -v
npm -v
npm install
npm run build
```

Expected: build template upstream berhasil sebelum kita modifikasi.

### Step 4 — record provenance

Jika Git tersedia:

```bash
git ls-remote https://github.com/TailAdmin/free-nextjs-admin-dashboard.git HEAD
```

Simpan SHA hasilnya ke `THIRD_PARTY_NOTICES.md` saat adoption.

Catat juga tanggal download.

### Step 5 — copy ke project repository

Copy source template ke repository project kosong.

Jangan membawa `.git` upstream jika menggunakan clone.

Pastikan source license ikut tercatat.

### Step 6 — project bootstrap commit

Sebelum cleanup besar:

```bash
npm install
npm run lint
npm run build
```

Commit pertama project sebaiknya merepresentasikan **unmodified/minimally modified template baseline** agar diff cleanup mudah diaudit.

### Step 7 — cleanup branch

Buat dari `testing` atau foundation branch sesuai Git workflow:

```text
feature/template-cleanup
```

Cleanup satu kelompok concern per commit/PR jika memungkinkan.

## 8. Route Planner menu mapping

Sidebar final tidak memakai menu e-commerce.

Target awal:

```text
Dashboard

Master Data
├── Depot
└── Orders

Simulation
├── Scenarios
├── Dummy Generator
└── Map

Optimization
├── Run Optimization
├── Experiments
└── Results

Research
├── Benchmark Batches
└── Export Results

System
└── About / Environment Info
```

`Auth/User Management` tidak muncul sampai phase auth disetujui.

`Benchmark Batches` pada contoh menu adalah optional/future design consideration, bukan kewajiban membuat tabel `benchmark_batches`. Main experiment dan comparison mengikuti [docs/32](docs/32_RESEARCH_DECISIONS.md) dan [protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md); jangan menurunkan schema penelitian dari contoh menu.

## 9. Dashboard mapping

Contoh widget yang relevan:

```text
Total Orders
Active Scenario
Customer Count
Latest Benchmark
```

Chart/visual yang mungkin dipakai nanti:

- jarak baseline NN dan hasil Hybrid;
- perbaikan absolut dan persentase;
- runtime dan efektivitas perbaikan berdasarkan jumlah customer sesuai rancangan evaluasi yang disetujui.

Jangan tampilkan statistik palsu hanya agar dashboard terlihat penuh.

## 10. Design principles

- Admin-first, bukan marketing site.
- Desktop/tablet priority; tetap responsive.
- Map mendapatkan ruang besar.
- Tables harus nyaman untuk data eksperimen.
- Semua status memakai text + icon/badge, jangan warna saja.
- Hindari animasi dekoratif berat.
- Jangan custom branding besar sebelum workflow utama stabil.
- Accessibility dasar: labels, keyboard focus, contrast, semantic HTML.

## 11. Required checks after template adoption

Automated:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Jika `typecheck`/`test` belum tersedia pada upstream template, tambahkan sesuai project foundation sebelum template adoption dianggap selesai.

Manual:

- sidebar desktop;
- sidebar mobile;
- header;
- light/dark mode bila dipertahankan;
- no broken image;
- no dead menu;
- no TailAdmin Pro-only component;
- no e-commerce mock metric tersisa pada route-planner dashboard;
- browser console clean;
- responsive basic check;
- Vercel Preview build succeeds.

Dependency/license:

```bash
npm ls apexcharts react-apexcharts
```

Final target setelah cleanup:

```text
(no ApexCharts dependency)
```

kecuali manusia secara eksplisit mengubah keputusan melalui ADR.

## 12. AI prompt untuk template adoption

Gunakan prompt dedicated di `docs/22_PROMPT_LIBRARY.md`.

AI tidak boleh:

- mengganti template sendiri;
- menarik Pro assets;
- menambahkan UI framework kedua;
- rewrite semua component sekaligus;
- menghapus license notice;
- mengubah research architecture karena struktur TailAdmin.

## 13. Exit criteria

Template phase PASS jika:

- [ ] TailAdmin Free source origin tercatat;
- [ ] license/provenance tercatat;
- [ ] baseline build berhasil;
- [ ] project branding dasar sudah diganti;
- [ ] menu sudah cocok Route Planner;
- [ ] demo page tidak relevan dibersihkan;
- [ ] unused dependency penting dibersihkan;
- [ ] ApexCharts tidak menjadi dependency core;
- [ ] lint/typecheck/test/build green;
- [ ] preview deployment sukses;
- [ ] tidak ada Pro/paid asset;
- [ ] human review PASS.

## 14. Change policy

Mengganti TailAdmin dengan template lain setelah development dimulai membutuhkan:

1. alasan konkret;
2. impact analysis;
3. migration cost;
4. dependency/license audit;
5. ADR baru;
6. approval tim.

Jangan mengganti template hanya karena menemukan desain yang “lebih keren”.

---

# SOURCE: docs/31_BRANCH_PROTECTION_AND_PUSH_GUARDS.md

# 31 — BRANCH PROTECTION & ACCIDENTAL PUSH GUARDS

**Promotion evidence 2026-10-11:** [PR #20 closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

**Status:** Required baseline control  
**Goal:** mencegah anggota tim, maintainer, atau AI agent tidak sengaja mengubah dan mendorong perubahan langsung ke `main` atau `testing`.

> Prinsip: perlindungan tidak boleh hanya mengandalkan ingatan manusia. Gunakan beberapa lapisan: GitHub server-side protection, local Git guards, AI guardrails, CI, dan deployment isolation.

---

## 1. Threat model

Skenario yang harus dicegah:

1. developer lupa masih berada di `main`;
2. developer mengedit file dan melakukan commit;
3. developer menjalankan `git push` tanpa mengecek branch;
4. developer salah target, misalnya `git push origin HEAD:main`;
5. AI coding agent mengubah file saat current branch adalah `main` atau `testing`;
6. force-push merusak history branch penting;
7. feature yang belum direview masuk production.

Target kita:

```text
feature/* / fix/* / chore/*
        ↓
     Pull Request
        ↓
      testing
 (no approval required)
        ↓
 integration / QA / UAT
        ↓
     Pull Request
        ↓
 minimum 1 human approval
        ↓
       main
```

Tidak ada direct code change ke `main` atau `testing`.

---

## 2. Protection layers

Kita memakai minimum lima lapisan.

### Current Phase 0D-6C CI / enforcement state

[Quality workflow](.github/workflows/quality.yml) **REMOTE VERIFIED**; main FOUNDATION PROMOTED melalui PR #20. Testing behavioral proof VERIFIED pada PR #12; **main required-check behavioral proof CLOSED/VERIFIED** pada PR #20 setelah ancestry sync PR #21, latest-head human approval, dan successful post-merge main Quality run 38125682617. [Main promotion closure](docs/proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md).

Fresh protect-main 24061641/protect-testing 24061672 tetap active, exact branch targets, deletion/non-fast-forward/PR required. Keduanya require **Quality Gate / GitHub Actions integration15368**, strict freshness=true, creation exemption=false, bypass actors=[]; connector caller bypass=never. Main approval1, dismiss stale=true, last-push approval=true, review-thread resolution=true. Testing approval0, stale/last-push/thread=false. Tidak ada rule yang dilemahkan atau diubah.

PR #20 sempat blocked meski check green karena strict freshness dan review belum satisfied. Sync mempertahankan testing file tree dan menghasilkan fresh current-candidate PR check; annisabara1810 APPROVED pada latest head sebelum human merge. Unresolved threads 0. Pending/disabled observation memiliki simultaneous check/review/freshness blocks; tidak membuktikan check sebagai satu-satunya penyebab atau setiap administrator mechanism. Historical CI/configuration reports tetap dated snapshots.

Workflow quality-only: PR/push testing/main, contents read, no project/cloud/DB secrets, no deploy/migration. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN. Local hook activation/acceptance per clone dan Vercel isolation tetap checks terpisah. [CI contract](docs/12_CI_CD_RELEASE.md).

### Layer A — GitHub server-side branch protection (authoritative)

Protected branch:

```text
main
testing
```

### Important GitHub plan note

Pada GitHub saat ini, protected branches/rulesets tersedia untuk public repository pada GitHub Free. Untuk private repository, enforcement branch protection/ruleset tersedia pada GitHub Pro/Team/Enterprise.

Untuk mahasiswa terverifikasi, GitHub Student Developer Pack menyediakan GitHub Pro secara gratis selama status mahasiswa memenuhi syarat. Karena project ini adalah project mahasiswa, tim sebaiknya mengecek GitHub Education lebih dulu bila repository ingin tetap private tanpa biaya.

Jika repository private + GitHub Free tanpa Pro, local guards di bawah tetap wajib tetapi **bukan pengganti sempurna** server-side enforcement.

---

## 3. Local guard 1 — block commits on protected branches

Git hooks tidak otomatis ikut aktif hanya karena file hook ada di repository. Setelah repository siap, tim akan menyimpan hooks pada:

```text
.githooks/
├── pre-commit
└── pre-push
```

Lalu setiap clone harus mengaktifkan:

```bash
git config core.hooksPath .githooks
```

### `.githooks/pre-commit`

```sh
#!/bin/sh

branch="$(git symbolic-ref --quiet --short HEAD 2>/dev/null || true)"

case "$branch" in
  main|testing)
    echo ""
    echo "BLOCKED: commit langsung pada branch '$branch' tidak diizinkan."
    echo "Buat feature/fix/hotfix/chore branch terlebih dahulu."
    echo "Contoh: git switch -c feature/nama-fitur"
    echo ""
    exit 1
    ;;
esac

exit 0
```

Hasilnya:

```text
main + git commit
        ↓
      BLOCKED
```

Ini mencegah kesalahan lebih awal sebelum push terjadi.

> Hook dapat dilewati secara sengaja dengan opsi Git tertentu. Karena itu server-side GitHub protection tetap menjadi otoritas utama.

---

## 4. Local guard 2 — block any push targeting main/testing

### `.githooks/pre-push`

```sh
#!/bin/sh

while read local_ref local_sha remote_ref remote_sha
do
  case "$remote_ref" in
    refs/heads/main|refs/heads/testing)
      echo ""
      echo "BLOCKED: direct push ke '$remote_ref' tidak diizinkan."
      echo "Gunakan Pull Request."
      echo ""
      exit 1
      ;;
  esac
done

exit 0
```

Guard ini tidak hanya menangkap:

```bash
git push origin main
```

melainkan juga salah target seperti:

```bash
git push origin HEAD:main
```

Normal push yang diizinkan:

```bash
git push -u origin feature/depot-crud
```

---

## 5. Required developer setup command

Setelah hooks dibuat di repository, setiap anggota menjalankan satu kali per clone:

```bash
git config core.hooksPath .githooks
```

Verify:

```bash
git config --get core.hooksPath
```

Expected:

```text
.githooks
```

Sebelum anggota dianggap onboarding-complete, tes berikut wajib dilakukan:

```bash
git switch main
# buat perubahan dummy yang aman atau gunakan dry-run test procedure
```

Jangan meninggalkan perubahan dummy di history.

Tim harus membuktikan bahwa commit/push protected branch diblokir.

---

## 6. Optional automated setup

Setelah `package.json` stabil, buat script repository misalnya:

```json
{
  "scripts": {
    "setup:git-hooks": "git config core.hooksPath .githooks"
  }
}
```

Developer baru cukup menjalankan:

```bash
npm run setup:git-hooks
```

Boleh juga digabung ke onboarding/bootstrap script, tetapi jangan membuat install dependency diam-diam mengubah Git global config.

---

## 7. AI agent guard

Sebelum AI mengubah file, AI wajib menjalankan:

```bash
git branch --show-current
git status --short
```

Rules:

- jika branch = `main`: **STOP**;
- jika branch = `testing`: **STOP** untuk coding biasa;
- AI hanya boleh melanjutkan setelah manusia membuat branch kerja;
- AI tidak boleh otomatis membuat branch jika task tidak mengizinkannya;
- AI tidak boleh push, merge, force-push, atau mengubah protections tanpa instruksi eksplisit manusia.

Recommended first line pada prompt implementasi:

```text
MANDATORY SAFETY CHECK:
Sebelum mengubah file apa pun, jalankan `git branch --show-current` dan `git status --short`.
Jika current branch adalah `main` atau `testing`, STOP dan laporkan. Jangan lakukan perubahan kode.
```

---

## 8. Vercel deployment isolation

Git safety diperkuat deployment safety:

```text
main       → Vercel Production
testing    → persistent Preview/Testing
feature/*  → Preview Deployment
```

Feature branch tidak boleh menjadi Production Branch.

Dengan demikian feature push normal tidak langsung menjadi production release.

Tetapi Vercel **bukan pengganti Git protection**. Jika seseorang berhasil memasukkan commit ke `main`, deployment production dapat berjalan. Karena itu `main` harus dilindungi dari sumbernya.

---

## 9. Recovery — lupa branch tetapi belum commit

Misalnya sedang di:

```text
main
```

dan sudah mengedit beberapa file tetapi belum commit.

JANGAN hapus perubahan.

Langsung buat branch baru:

```bash
git switch -c feature/nama-fitur
```

Working tree biasanya ikut pindah ke branch baru.

Kemudian:

```bash
git status
git add ...
git commit ...
git push -u origin feature/nama-fitur
```

---

## 10. Recovery — sudah commit di main, push ditolak

Misalnya:

```text
main
A -- B -- C
          ^ accidental local commit
```

Jangan langsung `reset --hard`.

Pertama selamatkan commit:

```bash
git switch -c feature/nama-fitur
```

Pastikan commit terlihat:

```bash
git log --oneline -5
```

Kemudian kembalikan local `main` ke remote:

```bash
git switch main
git fetch origin
git reset --hard origin/main
```

Lalu lanjutkan pekerjaan di feature branch.

**Warning:** `git reset --hard` destructive. Jalankan hanya setelah memastikan perubahan penting sudah tersimpan pada branch/commit lain.

---

## 11. Recovery — accidental push benar-benar sudah masuk main

Jika server-side protection belum aktif dan direct push terlanjur berhasil:

1. **STOP** deployment/change berikutnya;
2. jangan force-push untuk “menghapus jejak”;
3. catat commit SHA yang salah;
4. review apakah sudah terdeploy production;
5. gunakan `git revert <sha>` melalui recovery branch + PR bila memungkinkan;
6. smoke-test production;
7. aktifkan/fix branch protection;
8. tulis incident note singkat agar tidak berulang.

Default recovery adalah **revert**, bukan rewrite history.

---

## 12. Daily branch sanity habit

Sebelum coding:

```bash
git branch --show-current
git status --short
git fetch origin
```

Expected branch untuk feature work:

```text
feature/*
fix/*
hotfix/*
chore/*
```

Bukan:

```text
main
testing
```

Optional: tampilkan current Git branch pada terminal prompt agar branch selalu terlihat.

---

## 13. Pre-PR checklist

Sebelum PR:

- [ ] current branch bukan `main`/`testing`;
- [ ] branch berasal dari base yang benar;
- [ ] `git status` bersih;
- [ ] tidak ada `.env*` atau secret;
- [ ] diff sudah dibaca;
- [ ] lint lulus;
- [ ] typecheck lulus;
- [ ] tests lulus;
- [ ] build lulus;
- [ ] PR target benar (`feature/* → testing` atau `testing → main`).

---

## 14. Repository admin checklist

Sebelum coding tim dimulai:

- [ ] repository visibility ditentukan;
- [ ] jika private, eligibility GitHub Pro/Student dicek;
- [ ] `main` protected;
- [ ] `testing` protected;
- [ ] PR required;
- [ ] required status checks configured;
- [ ] force-push blocked;
- [ ] deletion blocked;
- [ ] bypass seminimal mungkin;
- [ ] Vercel Production Branch = `main`;
- [ ] local hooks masuk repository;
- [ ] seluruh anggota telah mengaktifkan `core.hooksPath`;
- [ ] test accidental commit/push sudah dilakukan;
- [ ] AI instructions memiliki branch safety check.

---

## 15. Acceptance criteria

Protection dianggap benar jika:

1. commit langsung di local `main` ditolak hook;
2. commit langsung di local `testing` ditolak hook;
3. push yang menargetkan remote `main` ditolak local hook;
4. push yang menargetkan remote `testing` ditolak local hook;
5. jika hook dilewati/missing, GitHub tetap menolak direct protected-branch push bila server-side protection tersedia;
6. feature push berhasil;
7. perubahan ke protected branch hanya melalui PR;
8. CI wajib hijau sebelum merge;
9. production deployment hanya berasal dari `main`;
10. tim tahu recovery procedure jika salah branch.

---

## 16. Final policy

Kita tidak menggunakan model keamanan:

> “Ingat ya, jangan push ke main.”

Kita menggunakan model:

```text
Human habit
    +
Local pre-commit guard
    +
Local pre-push guard
    +
GitHub branch protection
    +
CI required checks
    +
Vercel production isolation
```

Human error diasumsikan **akan terjadi**. Sistem harus membuat human error sulit berubah menjadi production incident.

---

# SOURCE: docs/32_RESEARCH_DECISIONS.md

# 32 — RESEARCH DECISIONS & OPEN QUESTIONS

**Status — 2026-11-28.** Keputusan owner menetapkan lingkup aktif proyek. RQ, research gap, dan rancangan evaluasi di bawah masih berupa proposal untuk validasi akademik. [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md) · [Kontrak algoritma](docs/33_ALGORITHM_SPECIFICATION.md) · [Kontrak matriks](docs/34_OSRM_DISTANCE_CONTRACT.md)

## 1. Keputusan scope MVP

- Hybrid Nearest Neighbor + 2-Opt menjadi satu-satunya metode optimasi aktif. Rute awal NN menjadi baseline untuk mengukur perbaikan 2-Opt dalam pipeline yang sama.
- Problem tetap single-depot closed-tour TSP. Rute berangkat dari Depot, mengunjungi setiap customer tepat sekali, lalu kembali ke Depot.
- Input formal berasal dari frozen Benchmark Case dan satu frozen OSRM Table distance matrix yang immutable. Matriks berarah dalam meter, dengan Depot indeks 0, node order stabil, input hash, dan matrix hash.
- Run Optimization, Experiments, Results, dan Export tetap menjadi target pengembangan.
- ACO Classical Ant System ditunda sebagai Future Development. Implementasi offline tersimpan pada [commit arsip](https://github.com/ArdhanKurniawan/courier-route-planner/commit/259533e20e926ddc65188c1bd71ae920652d2f55). Integrasi berada di luar scope MVP dan kelanjutan pengembangan tidak bergantung padanya. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

## 2. Posisi penelitian dan research gap

Studi yang diusulkan mengukur perubahan kualitas rute dari baseline NN setelah best-improvement 2-Opt diterapkan pada biaya jaringan jalan berarah. Kontribusi yang ditargetkan adalah hasil empiris terkontrol, input serta hasil yang dapat diaudit, dan Web Admin untuk menyiapkan dan menampilkan eksperimen.

Research gap masih memerlukan validasi literatur dan akademik. Petakan studi yang relevan berdasarkan problem, data, metode jarak, ukuran, pendekatan 2-Opt, metrik, dan keterulangan hasil. Hindari klaim novelty, keunggulan, atau optimum global tanpa bukti yang sesuai. [Source references](docs/27_SOURCE_REFERENCES.md)

## 3. Usulan research questions

- **RQ1:** Seberapa besar pengurangan total jarak setelah penerapan 2-Opt pada rute awal Nearest Neighbor?
- **RQ2:** Bagaimana waktu komputasi Hybrid NN + 2-Opt pada jumlah customer yang berbeda?
- **RQ3:** Bagaimana pengaruh jumlah customer terhadap efektivitas perbaikan rute menggunakan 2-Opt?

## 4. Rancangan evaluasi awal

| Unsur | Usulan |
|---|---|
| Ukuran awal | 10, 25, dan 50 customer, di luar Depot. |
| Input berpasangan | Rute awal NN dan tur hasil 2-Opt memakai Benchmark Case, node order, dan matriks yang sama. |
| Kualitas rute | Jarak NN awal, jarak Hybrid, perbaikan absolut dalam meter, dan persentase perbaikan. |
| Skalabilitas | Waktu komputasi Hybrid dan perubahan efektivitas perbaikan menurut jumlah customer. |
| Kontrol | Depot/study area, prosedur generator, provider lock, profil jaringan, versi solver, hardware/runtime, dan timer boundary. |

Dataset adalah unit observasi. Pengulangan timing pada dataset identik dapat membantu mengukur variasi runtime dan tetap dihitung sebagai pengukuran dari dataset yang sama. Data valid dengan perbaikan kecil atau nol, serta percobaan gagal, dipertahankan.

Runner formal memakai environment terkontrol di luar runtime Vercel. OSRM, DB, HTTP/network, serialization, geometry, dan rendering berada di luar timer solver. OSRM Table membentuk input, sedangkan OSRM Route/geometry tetap terpisah untuk visualisasi.

## 5. Keputusan yang masih memerlukan validasi

- Research gap berbasis literatur dan wording final RQ.
- Jumlah dataset independen per ukuran, prosedur sampling, lokasi studi, dan kriteria routability.
- Jumlah warm-up dan repetisi, urutan eksekusi, ringkasan statistik, serta metode analisis.
- Format pelaporan perubahan efektivitas berdasarkan jumlah customer dan kebutuhan eksperimen tambahan.
- Provider yang memenuhi kontrak, profil, dan provenance yang cukup untuk pengumpulan data formal. Prioritas provider adalah rencana engineering. [Kontrak OSRM](docs/34_OSRM_DISTANCE_CONTRACT.md)

## 6. Keputusan historis

Rancangan 2026-10-02 membandingkan NN + 2-Opt dan Classical Ant System. Rancangan itu mencatat 10 dataset per ukuran, kalibrasi ACO terpisah, 30 seeded runs ACO, 30 timing repetitions NN + 2-Opt, dan 5 warm-up. Rancangan itu **superseded untuk evaluasi aktif**. Riwayat keputusan dan spesifikasi ACO tetap tersedia. [Keputusan 2026-10-02](https://github.com/ArdhanKurniawan/courier-route-planner/blob/c5b8684b57141da0ccf196533e3a4bf25de4c5b8/docs/32_RESEARCH_DECISIONS.md) · [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75)

---

# SOURCE: docs/33_ALGORITHM_SPECIFICATION.md

# 33 — ALGORITHM SPECIFICATION

**Status — 2026-11-28.** Phase 4 Hybrid NN + 2-Opt selesai di Testing melalui [PR #74](https://github.com/ArdhanKurniawan/courier-route-planner/pull/74). ACO merupakan kontrak historis yang ditunda sebagai [Future Development](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75).
Rujukan: [research decisions](docs/32_RESEARCH_DECISIONS.md), [protocol v1](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md), [matrix contract](docs/34_OSRM_DISTANCE_CONTRACT.md).

## 1. Common optimizer input contract

Input solver aktif adalah **DistanceMatrix** tervalidasi. Tidak ada coordinates, provider, HTTP, DB, atau UI dalam core. Metadata ID/hash dipetakan application layer di luar solver.

```ts
type DistanceMatrix = ReadonlyArray<ReadonlyArray<number>>;
type Route = ReadonlyArray<number>;
type NNTwoOptDiagnostics = Readonly<{
  nnInitialDistanceM?: number;
  twoOptPasses?: number;
  acceptedImprovements?: number;
}>;
type OptimizerResult = Readonly<{
  route: Route;
  totalDistanceM: number;
  algorithm: 'NN_2OPT';
  diagnostics: NNTwoOptDiagnostics;
}>;
```

Implementasi ada di [solver Hybrid](src/domain/nn-two-opt.ts) dan [validator](src/domain/route-validator.ts). Core tidak boleh import `next/*`, React, Leaflet, Drizzle/TiDB, OSRM HTTP client, atau session/cookies. Tidak boleh memutasi matrix atau initial route milik caller.

## 2. Directed matrix and route distance

Untuk n customer, N=n+1 node, depot index **0**, customer indices **1..n**. Matrix NxN, N>=1, diagonal 0, off-diagonal finite dan nonnegative, tanpa null/unreachable. Matrix kosong ditolak. Symmetric fixtures boleh, tetapi symmetry bukan syarat input: d(i,j) dapat berbeda dari d(j,i).

Untuk route R=(r0,...,r(n+1)), r0=r(n+1)=0:

```text
L(R) = sum(k=0..n) D[r_k][r_(k+1)]     [meter]
```

Gunakan seluruh directed edges, termasuk return edge ke depot. Jangan round matrix sebelum optimasi; pembulatan hanya display. Penjumlahan yang overflow/non-finite adalah error.

Laporkan zero off-diagonal sebagai bukti kualitas data dan tetapkan penanganannya sebelum pengumpulan formal. Biaya tetap sesuai matriks frozen, termasuk nilai nol. [Kontrak matriks](docs/34_OSRM_DISTANCE_CONTRACT.md)

## 3. Nearest Neighbor (NN)

1. Mulai dengan route [0] dan semua customer unvisited.
2. Dari current i, pilih unvisited j dengan **D[i][j] minimum**.
3. Jika distance sama persis, pilih **lowest node index**.
4. Append j, hapus dari unvisited, ulangi sampai habis.
5. Append 0 dan hitung L(R).

Tidak ada random start atau multi-start. Same matrix/node order → same route. Untuk n=0, route [0,0], distance 0. n=1 menghasilkan [0,1,0]. n=2 tetap mengikuti directed nearest distance dan tie rule. NN route menjadi initial route 2-Opt.

## 4. Best-improvement 2-Opt

Input: valid closed NN route dan matrix yang sama. Depot tetap di posisi awal/akhir.

Pada tiap pass, enumerasi seluruh pasangan posisi customer 1 <= i < j <= n secara lexicographic (i dahulu, lalu j), termasuk seluruh segmen customer. Untuk tiap candidate:

1. Salin route saat ini.
2. Reverse segmen inclusive R[i..j].
3. **Recompute FULL route distance** dari directed matrix, termasuk internal reversed edges dan return edge.
4. Pilih candidate dengan distance terkecil yang merupakan **strict improvement** terhadap route saat ini. Bila beberapa candidate sama baik, pertahankan pasangan (i,j) pertama dalam urutan enumerasi.
5. Setelah semua candidate dievaluasi, accept satu best strict improvement dan mulai pass berikutnya. Berhenti bila tidak ada candidate yang lebih kecil.

Tidak accept equal/worse route, dan tidak berhenti pada improvement pertama. Toleransi assertion test tidak boleh menjadi izin menerima route lebih panjang. Tidak ada batas iterasi tersembunyi pada main method; resource interruption dilaporkan sebagai failure.

**Dilarang memakai symmetric-only delta shortcut** yang hanya menghitung dua boundary edges dan mengasumsikan biaya reversed internal edges tidak berubah. Adaptasi optimasi lain memerlukan pembuktian directed-cost equivalence dan review contract; baseline yang disetujui tetap full recomputation.

Invariant: **distance(NN + 2-Opt) <= distance(NN)**. n=0/1 tidak punya reversal candidate. Strict decrease pada jumlah permutation terbatas memastikan berhenti. Full recomputation sengaja memprioritaskan correctness; tiap pass mempunyai O(n²) candidates dengan O(n) evaluasi route.

## 5. ACO variant: Classical Ant System

**Historis dan deferred.** Bagian ini menyimpan kontrak varian Classical Ant System sebagai referensi. ACO tidak menjadi prerequisite MVP, Run Optimization, Experiments, Results, atau Export. [Issue #75](https://github.com/ArdhanKurniawan/courier-route-planner/issues/75) · [Implementasi arsip](https://github.com/ArdhanKurniawan/courier-route-planner/commit/259533e20e926ddc65188c1bd71ae920652d2f55)

### Explicit parameters and validation

- alpha, beta: finite >=0;
- rho (evaporation fraction): finite, 0<rho<1;
- Q, tau0: finite >0;
- antCount, maxIterations: positive safe integers;
- seed: eksplisit dalam format yang didukung seeded PRNG version yang dicatat.

Tidak ada nilai numerik final/default ilmiah di specification ini. Rancangan ACO historis menetapkan parameter eksplisit dari satu konfigurasi global setelah justifikasi literatur dan kalibrasi. Numeric unit-test values harus diberi label fixture, bukan rekomendasi penelitian.

### Initialization and transition

Set tau[i][j]=tau0 untuk i!=j; diagonal tidak dipakai. Semua ant mulai dari depot 0. Tiap ant menyimpan visited set sendiri.

```text
eta[i][j] = 1 / D[i][j]
w[i][j] = tau[i][j]^alpha * eta[i][j]^beta
p[i][j] = w[i][j] / sum(h in unvisited) w[i][h]
```

p=0 untuk visited nodes. Enumerasi unvisited dalam ascending node index dan pilih dengan roulette-wheel menggunakan uniform u dalam [0,1). Pilih cumulative probability pertama yang >u; residual floating-point hanya boleh jatuh ke candidate terakhir yang memiliki bobot positif. Denominator/bobot invalid tidak boleh disamarkan menjadi uniform selection. Normalisasi yang stabil secara numerik boleh jika mempertahankan distribusi formula; jika tetap non-finite/zero, fail run.

Setelah semua customer dikunjungi, append depot 0 dan recompute L_k. Semua ant pada satu iterasi membangun tour menggunakan pheromone snapshot yang sama sebelum update.

### Evaporation and deposit

Setelah semua ant selesai pada iterasi t:

```text
deltaTau_k[i][j] = Q / L_k   jika ant k melewati directed edge i→j
                  0         selain itu
tau_next[i][j] = (1-rho) * tau[i][j] + sum(k in all valid ants) deltaTau_k[i][j]
```

Deposit mencakup return edge ke depot. Edge i→j tidak otomatis memberi deposit pada j→i. Semua valid ants berpartisipasi; bukan hanya best ant. Invalid ant adalah correctness/numerical failure yang menggagalkan run, bukan alasan mengurangi jumlah ant diam-diam. Jangan melaporkan run parsial sebagai success.

### Best route, stopping, and reproducibility

Track best observed valid route pada seluruh ant/iterasi; pada equal cost pertahankan yang pertama ditemukan dengan urutan ant/iterasi tetap. Stopping criterion adalah **fixed maxIterations**, bukan elapsed-time atau stagnation stop. Setiap run memulai PRNG dan pheromone dari awal; tidak ada state carry-over dari warm-up/run lain.

Same matrix + parameters + seed + PRNG/algorithm version + compatible runtime → route, cost, dan iteration count yang reproducible; execution time tidak diwajibkan identik. Jangan gunakan Math.random/timestamp seed untuk formal run. Seed list predetermined dicatat runner.

n=0 adalah trivial result [0,0], distance 0 tanpa division/deposit; bila diagnostic ACO disertakan, iterationsCompleted=0 dan bestIteration tidak ada. n=1/2 dengan positive off-diagonal tetap menggunakan fixed iteration contract; return edge dihitung.

## 6. Output and RouteValidator

Hasil Hybrid mengembalikan route indices, `totalDistanceM`, `algorithm`, dan `diagnostics`. `nnInitialDistanceM` menyediakan baseline untuk menghitung perbaikan absolut dan persentase dengan matriks yang sama.

| Algorithm | Optional diagnostic | Arti bila disertakan |
|---|---|---|
| NN_2OPT | nnInitialDistanceM | Full directed distance hasil NN sebelum 2-Opt, dalam meter |
| NN_2OPT | twoOptPasses | Jumlah pass evaluasi candidate yang selesai, termasuk pass terakhir tanpa improvement; 0 bila tidak ada candidate (n=0/1) |
| NN_2OPT | acceptedImprovements | Jumlah penggantian route dengan best strict improvement yang diterima; tidak menghitung pass terakhir tanpa improvement |
| ACO (historis) | iterationsCompleted | Jumlah iterasi Ant System yang selesai pada implementasi arsip. |
| ACO (historis) | bestIteration | Iterasi ketika best route pertama ditemukan pada implementasi arsip. |

`iterationsCompleted` berbeda dari `twoOptPasses` dan `acceptedImprovements`. Application layer menambahkan matrix/input hash, actual provider provenance, node mapping, versi, identitas pengukuran, timer, status, dan metadata environment.

RouteValidator independen memeriksa:

- panjang n+2, integer indices dalam 0..n;
- depot 0 hanya start/end (trivial [0,0] valid);
- setiap customer tepat sekali, tanpa hilang/duplikat;
- full directed distance dapat direkomputasi dan finite;
- reported distance cocok dengan recomputation; bila floating tolerance digunakan untuk assertion, document precision dan jangan menggunakannya untuk menerima worsening 2-Opt;
- caller input tidak berubah.

Route invalid tidak boleh diperbaiki dengan dedupe/reordering setelah solver lalu dilaporkan sebagai hasil asli.

## 7. Timer boundaries

Runner controlled local environment melakukan matrix load/hash verification, external validation dan penyusunan parameter sebelum timer. Timer monotonic high-resolution membungkus pemanggilan algoritma saja. NN + 2-Opt diukur sebagai satu pipeline. Tidak ada cached solver state antar repetition.

Independent post-run RouteValidator, persistence, aggregation, serialization, OSRM/HTTP/network, DB, geometry generation, dan Leaflet/rendering berada di luar timer. Pemeriksaan internal yang memang dilakukan solver tetap termasuk computation. Warm-up dan repetisi mengikuti keputusan setelah validasi akademik. [Protokol evaluasi](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)

## 8. Error taxonomy

| Code | Boundary / meaning |
|---|---|
| DISTANCE_MATRIX_INVALID | Shape, diagonal, range, non-finite, null/unreachable invalid |
| ALGORITHM_PARAMETER_ERROR | Historis ACO. Parameter/seed di luar kontrak arsip. |
| ALGORITHM_DISTANCE_DOMAIN_ERROR | Historis ACO. Input nontrivial mengandung zero off-diagonal. |
| ALGORITHM_NUMERICAL_ERROR | Non-finite route sum. Dalam ACO arsip juga mencakup invalid probability/pheromone. |
| ALGORITHM_INVALID_ROUTE | RouteValidator gagal atau initial 2-Opt route invalid |
| BENCHMARK_INPUT_MISMATCH | Runner menemukan input/node order/matrix hash berbeda |
| BENCHMARK_RUN_FAILED | Run interrupted/exception; simpan cause dan run identity |

OSRM/network/storage errors adalah infrastructure errors, tidak dibuat seolah hasil algoritma valid. Tidak ada distance/time=0 palsu sebagai pengganti failure.

## 9. Unit-test fixtures

### Directed cheap cycle

Synthetic costs dalam meter, hanya unit-test fixture:

```text
D = [[0, 1, 9, 9],
     [9, 0, 1, 9],
     [9, 9, 0, 1],
     [1, 9, 9, 0]]
```

NN [0,1,2,3,0] memiliki cost 4; reverse [0,3,2,1,0] cost 36. 2-Opt harus mempertahankan cost 4. Reverse segment [1..2] menghasilkan [0,2,1,3,0] cost 28; full recomputation harus memasukkan perubahan internal edge 1→2 menjadi 2→1.

### Trap untuk symmetric-only shortcut

```text
D = [[0, 5, 1, 20],
     [20, 0, 1, 1],
     [20, 20, 0, 5],
     [5, 20, 20, 0]]
```

Valid initial route [0,1,2,3,0] cost 16. Reversal [1..2] memberi [0,2,1,3,0] cost 27 walau boundary-only shortcut mengira improvement 8. Candidate tersebut harus ditolak; fixture ini untuk standalone 2-Opt, tidak mengklaim initial route berasal dari NN fixture ini.

### Additional fixtures

- All off-diagonal=1 untuk lowest-index NN tie: [0,1,2,...,n,0].
- 0/1/2 customer, empty matrix rejected, invalid route, asymmetric/symmetric inputs.
- Best-improvement fixture: enumerasi semua candidates secara independen, pastikan accepted move terbaik, bukan sekadar yang pertama membaik.
- Fixture ACO historis tersedia pada [commit arsip](https://github.com/ArdhanKurniawan/courier-route-planner/commit/259533e20e926ddc65188c1bd71ae920652d2f55).

## 10. Property/invariant tests

Generated finite matrices, termasuk matriks asimetris, harus menghasilkan valid closed tours dan mempertahankan input. Recompute directed cost secara independen dan verifikasi jarak Hybrid tidak melebihi baseline NN. Exhaustive enumeration pada fixture kecil dapat dipakai sebagai test oracle.

---

# SOURCE: docs/34_OSRM_DISTANCE_CONTRACT.md

# 34 — OSRM DISTANCE CONTRACT

**Status — 2026-11-28.** Phase 3B menyediakan adapter dan penyimpanan frozen snapshot. Migration `0005` berstatus SUCCESS + VERIFIED di Testing. Generasi tetap nonaktif. Arsitektur Multi-Provider OSRM masih berupa rencana.
Keputusan: [ADR-012](docs/04_TECH_STACK_ADRS.md#adr-012--osrm-road-network-distance-matrix-for-formal-research-benchmark), [research decisions](docs/32_RESEARCH_DECISIONS.md).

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
- Laporkan zero-cost pair dan pertahankan nilainya pada matriks. Kriteria sampling dan routability formal masih menunggu validasi akademik. [Kontrak algoritma](docs/33_ALGORITHM_SPECIFICATION.md)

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

Serializer `distance-matrix/v1` mengikat versi, provider, profile, URL endpoint, opsi, unit, directed semantics, input hash, node order, nilai matriks, dan bukti snapping dalam urutan key tetap. Timestamp generate dan metadata provenance observasional berada di luar preimage. [Golden vector dan integrity tests](tests/unit/distance-matrix-domain.test.ts)

## 12. Freeze / immutability

Editable Scenario → immutable Benchmark Case/points → validated, frozen distance_matrices snapshot. Minimal metadata: id, benchmark_case_id, provider, profile, node_order_json, distance_matrix_json, input_hash, matrix_hash, generated_at. Detail konseptual di [database design](docs/08_DATABASE_DESIGN.md).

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

- **Phase 3A UAT di Testing lulus menurut konfirmasi owner.** Baseline `8fecbb0` mencakup [PR #72](https://github.com/ArdhanKurniawan/courier-route-planner/pull/72). Benchmark Case Testing #90001 menyimpan satu Depot dan 10 Order untuk total 11 titik. [Bukti acceptance persistence](docs/14_TESTING_QA.md#26-live-acceptance-benchmark-case-persistence-di-testing-2026-11-25)
- **Phase 3B offline lulus.** Kandidat mencatat 284/284 tes terfokus dan 1.297/1.297 tes penuh. ESLint, typecheck, `db:check`, dan `git diff --check` lulus. Mock OSRM mencakup 11, 26, dan 51 titik. Build Turbopack lokal dihentikan saat kompilasi. Percobaan webpack gagal pada loader `icon.svg` yang tetap sama. Build standar diperiksa lewat Quality Gate.
- **Kompatibilitas sebelum `0005` berdasarkan review kode.** Detail Benchmark Case memakai pembacaan Phase 3A. Panel riwayat matriks memuat secara terpisah dan menampilkan status tidak tersedia saat tabel belum ada. Tombol generasi tetap nonaktif. Endpoint baru dapat mengembalikan `503 UNAVAILABLE` pada lookup storage sebelum sempat memanggil OSRM.

Urutan rilis historis mencatat verifikasi Quality Gate, migrasi `0005` dengan persetujuan tersendiri, verifikasi ledger/schema, dan generasi default nonaktif. PR #73 sudah merged dan migration `0005` terverifikasi di Testing. Aktivasi provider menunggu bukti kesiapan.

## 19. Evaluasi awal FOSSGIS — historis dan superseded

Catatan berikut menyimpan evaluasi saat FOSSGIS masih menjadi kandidat utama. Prioritas tersebut diganti oleh rencana pada bagian 20. Bukti teknis, kebijakan, dan pertanyaan kepada operator tetap relevan jika FOSSGIS dipilih sebagai provider opsional.

Kandidat gratis adalah layanan FOSSGIS dengan base URL `https://routing.openstreetmap.de/routed-car`. `router.project-osrm.org` memakai backend mobil FOSSGIS yang sama. API upstream mendokumentasikan `annotations=distance` dalam meter pada rute tercepat. Konfigurasi publik FOSSGIS memakai CH. Batas default upstream adalah 100 titik, tetapi kapasitas Table aktif untuk 11, 26, dan 51 titik, opsi `radiuses`, dan bukti waypoint yang dibutuhkan aplikasi masih perlu dikonfirmasi ke operator. [Wiki demo OSRM](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) · [Konfigurasi FOSSGIS](https://github.com/fossgis-routing-server/ansible_openstreetmap.de/blob/master/group_vars/osrm.yml#L98-L116) · [API OSRM v5.27.1](https://github.com/Project-OSRM/osrm-backend/blob/v5.27.1/docs/http.md#table-service) · [Default Table OSRM](https://github.com/Project-OSRM/osrm-backend/blob/v5.27.1/src/tools/routed.cpp#L120-L132)

Rancangan historis menghitung 30 Table request sukses dari 10 kasus per ukuran, dengan pilot, kalibrasi terpisah, dan percobaan gagal di luar hitungan. Volume sebenarnya mengikuti rancangan revisi setelah validasi akademik. Pengulangan algoritma membaca matriks yang sudah disimpan. Penggunaan demo harus ringan dan nonkomersial. Kebijakan umum menetapkan maksimum satu request per detik dan satu koneksi untuk skrip. Konfigurasi publik Nginx menetapkan 6 request per menit per IP untuk kelompok Table, Match, dan Trip. Batas teknis itu tidak menetapkan jatah penelitian. Konfirmasi jadwal, volume, dan ukuran matriks ke operator sebelum uji. Kirim hanya koordinat sintetis atau titik referensi publik yang disetujui karena server mencatat request. [Protokol penelitian](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md) · [Ketentuan FOSSGIS](https://github.com/fossgis/fossgis-webseite/blob/master/content/arbeitsgruppen/osm-server/nutzungsbedingungen.md#english-version) · [Rate limit Table](https://github.com/fossgis-routing-server/ansible_openstreetmap.de/blob/master/roles/osrm/templates/nginx-ratelimit.conf.jinja#L10-L38) · [Kontak dan privasi layanan](https://routing.openstreetmap.de/about.html)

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
| Primary | Just Routing Free | Dokumentasi mencakup Indonesia, satu negara per request, 100 × 100 sel per matriks, 100 request/hari, dan 5 request/detik. Satu matriks memakai satu request. Ukuran 11/26/51 berada dalam batas yang dipublikasikan. Reset harian dan ketentuan publikasi hasil perlu dikonfirmasi sebelum aktivasi. |
| Secondary | OSRMPlus Free | Owner mengamati Table 3 × 3 dan Route Semarang pada Playground serta kuota akun 50.000 elemen dan 1.000 routing calls per bulan. Satu Table menggunakan satu routing call dan N × N elemen. Dokumentasi memakai reset awal bulan kalender dan menyebut batas harian serta burst per detik/menit. Timezone reset, angka batas harian/burst, kapasitas per request Free, dan dukungan `radiuses` dengan `annotations=distance` saja masih memerlukan bukti akun atau pilot. |
| Optional | FOSSGIS | Tetap nonaktif untuk matriks formal. |

Just Routing memakai `https://api.justrouting.tech/table/v1/driving/{coordinates}` dengan `Authorization: Bearer`. Dokumentasinya mendukung jarak berarah dalam meter, `radiuses` per titik, waypoint sumber/tujuan, dan caching matriks. Batas Directions yang dipublikasikan adalah 100 koordinat. Konfirmasi retensi koordinat dan hak publikasi hasil terpisah dari dukungan caching. [Table](https://docs.justrouting.tech/api-reference/distance-matrix) · [Directions](https://docs.justrouting.tech/api-reference/directions) · [Coverage](https://docs.justrouting.tech/coverage) · [Limit Free](https://justrouting.tech/#pricing)

OSRMPlus memakai `https://api.osrmplus.com/table/v1/driving/{coordinates}` dengan `x-api-key`. API memakai satu region berlisensi per request dan mendokumentasikan bentuk OSRM dengan jarak meter, termasuk contoh distance bersama duration. Batas numerik koordinat Route pada Free belum terverifikasi. Ketentuan mengizinkan penggunaan hasil routing dan menyatakan koordinat request tidak dicatat. Pertahankan kredit OpenStreetMap pada panel dan keluaran riset yang relevan. [API OSRMPlus](https://osrmplus.com/docs) · [Terms](https://osrmplus.com/terms) · [Atribusi OSM](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines#Routing_engines)

### Operational Mode

Manager memprioritaskan Just Routing dan hanya mempertimbangkan konfigurasi terverifikasi yang mampu menangani ukuran matriks. Capacity dari Redis, respons kuota/rate limit, timeout, jaringan, dan HTTP 5xx dapat memilih OSRMPlus. Kegagalan autentikasi, lisensi region, validasi input atau respons, pair unreachable, snapping, dan storage menghentikan operasi. Setiap provider mendapat paling banyak satu percobaan, dengan batas 8 detik per Table dan anggaran manager 20 detik.

Redis mereservasi setiap percobaan secara atomik setelah input dan lookup UUID lolos. Reservasi tetap dihitung jika hasil upstream ambigu. Just Routing memakai jendela bergulir 24 jam. OSRMPlus memakai jendela aplikasi 31 hari yang konservatif untuk kuota bulanan, disertai batas harian dan burst. Hitungan Redis hanya mencakup aplikasi. Akun yang juga dipakai dari Playground atau client lain mungkin mencapai kuota vendor lebih awal. Respons vendor dan `Retry-After` diutamakan. Redis yang tidak dapat diverifikasi menghentikan dispatch. Request baru mengevaluasi ulang primary setelah cooldown atau kuota bergulir kembali tersedia. Failback tidak mengubah request berjalan atau snapshot historis.

### Research Mode

Operator memilih **Research Provider Lock** sebelum generasi. Seluruh sel berasal dari satu provider dan kegagalan provider terkunci menghentikan operasi. Sebelum dispatch, Redis mengikat mode dan provider riset ke pasangan Benchmark Case dan UUID secara atomik. Pengikatan tetap disimpan setelah kegagalan dan tidak memakai TTL kuota. Preview harus memakai Redis Testing bersama yang mempertahankan key pengikatan. Replay dengan pilihan berbeda ditolak, termasuk bila snapshot pertama belum tersimpan. Snapshot baru mencatat `provenance.actualProvider` dan `provenance.generationMode`. Kolom database `provider` tetap `osrm` dan `distance-matrix/v1` tetap mengikat endpoint provider pada hash. Readback memeriksa kecocokan endpoint dengan identitas provider ketika tersedia, dan tetap menerima snapshot legacy tanpa field baru. Pada hasil penyimpanan ambigu, gunakan UUID yang sama di endpoint recovery read-only. Baseline NN dan Hybrid memakai frozen matrix, hash, dan node order yang sama. Operator harus mempertahankan pilihan yang sama sepanjang batch riset. Penyimpanan lock untuk formal batch masih menunggu Experiments.

Estimasi satu matriks sukses per Benchmark Case adalah `d11 + d26 + d51` request dan `121 × d11 + 676 × d26 + 2.601 × d51` elemen. Sebagai contoh historis, 10 kasus per ukuran memerlukan 30 request dan 33.980 elemen, sebelum pilot, kegagalan, atau regenerasi. Jumlah dataset evaluasi tetap mengikuti validasi akademik. Repetisi solver tidak menambah request OSRM. [Protokol penelitian](docs/15_RESEARCH_BENCHMARK_PROTOCOL.md)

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

---

# SOURCE: templates/ADR_TEMPLATE.md

# ADR-XXX — Decision Title

**Status:** Proposed / Accepted / Superseded / Rejected  
**Date:** YYYY-MM-DD

## Context

Masalah/constraint apa yang mendorong keputusan?

## Options considered

### Option A

Pros:

- 

Cons:

- 

### Option B

Pros:

- 

Cons:

- 

## Decision

Apa yang dipilih?

## Rationale

Mengapa?

## Consequences

Positive:

- 

Negative:

- 

## Migration / rollback impact

## Review date

---

# SOURCE: templates/BUG_REPORT_TEMPLATE.md

# Bug Report

## Summary

## Environment

- [ ] Local
- [ ] Preview branch:
- [ ] Testing
- [ ] Production

## Version

- Commit SHA:
- Deployment URL:

## Steps to reproduce

1.
2.
3.

## Expected

## Actual

## Evidence

- screenshot/log/error:

## Frequency

- always / intermittent

## Severity

- BLOCKER / HIGH / MEDIUM / LOW

## Suspected area

- UI / API / DB / algorithm / environment / deployment

## Regression?

- Last known good commit:

## Safety note

Apakah bug menyentuh production data/secret?

---

# SOURCE: templates/FEATURE_TASK_TEMPLATE.md

# Feature Task

## Title

`feature/...`

## Problem

Apa masalah yang ingin diselesaikan?

## Goal

Apa outcome spesifik?

## In Scope

- 

## Out of Scope

- 

## Acceptance Criteria

- [ ] 
- [ ] 

## Technical Notes

Relevant docs:

- `AGENTS.md`
- `docs/...`

## Security considerations

- 

## Data/schema impact

- none / describe

## Test plan

- unit:
- integration:
- manual:

## Done evidence

- CI:
- Preview:
- screenshot:

---

# SOURCE: templates/PULL_REQUEST_TEMPLATE.md

# Pull Request

## Summary

<!-- Apa yang berubah dan mengapa? -->

## Related task/issue

- Task:
- Requirement/FR:

## Scope

### In scope

- 

### Out of scope

- 

## Changed areas

- [ ] UI
- [ ] API/server
- [ ] Database/schema
- [ ] Algorithm
- [ ] Tests
- [ ] Docs
- [ ] CI/config

## Database migration

- [ ] No migration
- [ ] Migration added and reviewed
- [ ] Applied to Dev
- [ ] Applied to Testing
- [ ] Production migration plan documented

## Evidence

```text
npm run lint      : PASS/FAIL
npm run typecheck : PASS/FAIL
npm run test      : PASS/FAIL
npm run build     : PASS/FAIL
```

## Manual test

- [ ] Preview URL tested
- [ ] Empty/error state tested
- [ ] Browser console checked

## Algorithm checklist (if applicable)

- [ ] Starts at depot
- [ ] Ends at depot
- [ ] Every customer exactly once
- [ ] Distance independently recomputed
- [ ] Seed reproducibility tested

## Security

- [ ] No secret
- [ ] No production DB in Preview
- [ ] Server validation
- [ ] Authorization checked where relevant

## Screenshots / evidence

<!-- attach -->

## Risks / limitations

- 

## Rollback

-

---

# SOURCE: templates/VERIFICATION_REPORT_TEMPLATE.md

# Verification Report — <Task>

## Verdict

PASS / PASS WITH FINDINGS / FAIL

## Scope verified

## Acceptance Criteria matrix

| AC | Evidence | Status |
|---|---|---|
| | | |

## Automated checks

| Command | Result |
|---|---|
| npm run lint | |
| npm run typecheck | |
| npm run test | |
| npm run build | |

## Findings

### BLOCKER

- none

### HIGH

- none

### MEDIUM

- none

### LOW

- none

## Security / environment review

## Database review

## Algorithm invariants review

## Manual checks still required

## Corrective actions

---

# SOURCE: templates/WORKLOG_TEMPLATE.md

# Worklog — <Task>

## Context

## Audit before change

- files inspected:
- tests inspected:
- schema inspected:

## Plan

1.
2.
3.

## Implementation

## Changed files

| File | Reason |
|---|---|
| | |

## Commands run

```text
command -> result
```

## Manual verification

## Decisions

## Risks / limitations

## Next actions
