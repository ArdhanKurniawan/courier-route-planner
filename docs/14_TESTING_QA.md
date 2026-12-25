# 14 — TESTING & QA STRATEGY

**Rilis akademik — 13 Desember 2026.** Lihat [migrasi, smoke dan UAT Production](#44-rilis-dan-uat-production-akademik). Catatan sebelumnya mempertahankan status pada saat masing-masing pemeriksaan dilakukan.

**Historical promotion evidence 2026-10-11:** [PR #20 closure](proses/phase-0/0d/PHASE_0D_MAIN_FOUNDATION_PROMOTION_REPORT.md); current-candidate PR Quality and post-merge main Quality PASS. Vercel NOT integrated; public Production/Preview NOT deployed; Phase 0D/Gate 1 OPEN.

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
- zero off-diagonal dilaporkan tanpa mengubah nilai matrix sesuai [docs/34](34_OSRM_DISTANCE_CONTRACT.md).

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

Phase 0B CLOSED/merged via PR #8, [independent verification PASS](proses/phase-0/0b/PHASE_0B_INDEPENDENT_VERIFICATION_REPORT.md). Historical baseline: **4 files / 48 tests PASS**; V8 statements 4.95%, branches 3.68%, functions 6%, lines 5.36%.

Phase 0C Stage 1 offline suite: **9 files / 147 tests PASS**, seluruh 48 tests lama dipertahankan. Lima file baru: `db-env` (53), `db-schema` (1), `db-client` (7), `db-readiness` (27), `ready` (11). TDD RED/GREEN memeriksa pure Zod parser + safe errors + Dev guard/TLS, schema import safety, lazy real ORM/HTTP driver dengan fake transport, fresh 5000 ms signal, abort sebelum headers dan saat body pending, no retry, provider/malformed/unexpected result, serta exact 200/503 JSON/no-store. Route menggunakan real readiness logic dengan scoped acquisition boundary; unexpected acquisition bugs tidak dilaporkan sukses. Tidak ada real network/DB credential.

Vitest membutuhkan test-only alias/fixture untuk Next `server-only` marker; production boundary tetap aktif. Coverage mencakup seluruh src TS/TSX termasuk DB, tanpa threshold/exclusion baru. Metrics aktual dan full/runtime audit delta tercatat pada [Stage 1 report](proses/phase-0/0c/PHASE_0C_IMPLEMENTATION_REPORT.md). `npm run db:check` memeriksa offline migration history, bukan live schema/status. Independent offline verification PASS. [Dev live read-only verification](proses/phase-0/0c/PHASE_0C_DEV_LIVE_VERIFICATION_REPORT.md) mencatat health/readiness HTTP 200, application SELECT COUNT(*) FROM depots, migrator SELECT 1/TLS dan ledger/schema/PK/index checks PASS; initial migration diterapkan manusia sebelum verification. DB integration/CRUD tests tetap pending. [Final independent verification PASS](proses/phase-0/0c/PHASE_0C_FINAL_INDEPENDENT_VERIFICATION_REPORT.md); Phase 0C CLOSED/PR #9 merged ke testing pada `e1c36988e588e397af312a140677c3f71bd451d2`. Fresh quality tetap memakai salinan source dengan lockfile yang sama tanpa env privat.

Scripts aktual: `npm run typecheck` menghasilkan Next route types sebelum `tsc --noEmit`; `npm run test`, `npm run test:watch` dan `npm run test:coverage` tersedia. Clean install lint/typecheck/test/coverage/build PASS. Coverage V8 menghasilkan text, HTML dan JSON summary untuk seluruh `src/**/*.{ts,tsx}`, termasuk modules yang belum diuji; **NO COVERAGE THRESHOLD**, angka hanya baseline informasi. Generated reports di `coverage/` ignored oleh Git dan ESLint. Vite memberi warning future native config loader pada config TypeScript yang ada; current runner PASS.

Playwright/E2E, DB integration tests dan domain algorithm/matrix tests di atas masih pending sampai implementation target tersedia. Detail evidence: [Phase 0A report](proses/phase-0/0a/PHASE_0A_QUALITY_FOUNDATION_REPORT.md). Untuk task documentation-only, periksa diff, internal links, source/derived parity, actual manifest hashes, dan research contract consistency tanpa menambah implementation di luar scope.

## 11. Phase 0D-1 quality-only CI

[Quality workflow](../.github/workflows/quality.yml) implemented dan remote Linux verified; required Quality Gate configuration verified pada testing/main. Testing behavioral enforcement VERIFIED, main required-check behavioral proof CLOSED/VERIFIED. [Behavioral proof](proses/phase-0/0d/PHASE_0D_ENFORCEMENT_BEHAVIOR_PROOF_REPORT.md). Required order: npm ci → lint → typecheck → test → test:coverage → db:check → build → typecheck → runtime audit. Full audit terakhir informational untuk valid advisories; invalid/tool/transport result gagal, tanpa blanket ignore. [Exact CI contract](12_CI_CD_RELEASE.md) dan [fresh local implementation evidence](proses/phase-0/0d/PHASE_0D_CI_IMPLEMENTATION_REPORT.md).

Coverage tanpa numeric threshold. Workflow tidak memakai secret, real DB, migration, deploy atau live readiness check. YAML/static review dan probe perilaku audit memakai tooling existing/TEMP; tidak menambah dependency atau mengubah application tests. Local reproduction tidak membuktikan GitHub remotely green. Gate 1 tetap OPEN.

## 12. Testing migration guard — Phase 0D-3A

`tests/unit/db-migration.test.ts` menguji pure Testing credential output, TLS verification, default/explicit port, exact APP_ENV dan database, safe malformed-URL rejection, explicit-input purity, serta Dev/Testing/Production cross-env matrix. Dev guard dan semua tests lama dipertahankan; no real network/URL/private env. TDD RED sebelum helper tersedia, GREEN setelah implementasi. Fresh count/coverage/quality ada pada [tooling report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_TOOLING_REPORT.md). Coverage tanpa threshold tetap berlaku.

Fresh local quality 0D-3A memakai byte-identical candidate source di TEMP tanpa ignored private env dan tanpa inherited APP_ENV/DATABASE_URL. `db:check` hanya history consistency; tidak ada apply/config-migrate command dalam suite. Tooling merged melalui PR #14. Pada 0D-3B, Testing PROVISIONED terpisah, migration APPLIED ONCE setelah human approval; read-only ledger/schema/application read dan GET health/readiness (200, exact JSON, no-store) PASS. Tidak ada DML test, second migration/idempotence test atau live DB dalam CI. [Testing live report](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md). Production LIVE pada independent Starter, migration exactly once dan schema/ledger verified; Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight NOT READY; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 OPEN. [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md).

## 13. Production migration guard — Phase 0D

**Production LIVE; independent Starter; migration APPLIED EXACTLY ONCE; schema/ledger VERIFIED.** Dev LIVE/established dan Testing LIVE/migrated once/verified. Vercel NOT integrated; public Production/Preview NOT deployed; historical Preview preflight **NOT READY**; main FOUNDATION PROMOTED (PR #20), main Quality Gate VERIFIED, main required-check behavioral proof CLOSED/VERIFIED; Phase 0D/Gate 1 **OPEN**. `tests/unit/db-production-migration.test.ts` menambah offline credential/TLS/default-port/encoding tests, exact env/database rejection, generic safe errors, explicit-input purity, 27 combinations untuk tiga helpers × tiga environments × tiga databases, serta actual config import/rejection. Fixtures hanya `.invalid`, tanpa real DB/DNS/private env; tidak menjalankan migration CLI. Existing tests dipertahankan. TDD RED/GREEN dan fresh full suite/coverage/audits dicatat pada [Production tooling report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_TOOLING_REPORT.md).

Quality menggunakan salinan public source byte-identical dengan lockfile yang sama, tanpa ignored env atau inherited target/TLS bypass env. `db:check` tetap offline. Production live Checkpoint B sudah verified: invocation 1/retry 0/exit 0, exact scoped grants/TLS, ledger satu row, delapan kolom depots/PK parity dan source ORM read PASS. Local unchanged health/readiness handlers PASS memakai app credential; public deployed HTTP belum diverifikasi. [Production live report](proses/phase-0/0d/PHASE_0D_TIDB_PRODUCTION_LIVE_FOUNDATION_REPORT.md). Coverage tetap informational tanpa perubahan threshold/exclusion.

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

Kontrak historis [Testing live foundation, bagian H](proses/phase-0/0d/PHASE_0D_TIDB_TESTING_LIVE_FOUNDATION_REPORT.md#h-application-role) telah memverifikasi dedicated APPLICATION dengan SELECT/INSERT/UPDATE/DELETE pada exact escaped database scope `courier_route_planner_testing`. Scope ini mencakup tabel Scenario baru; flow tidak memerlukan CREATE/ALTER/INDEX/REFERENCES, grants baru atau credential migrator. Tidak ada missing privilege yang terbukti dari kontrak tersebut; current credential validity/effective access belum diuji pada task ini.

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

Snapshot koreksi lokal/offline sebelum rerun; verdict dan rencana run pada bagian ini tetap historis. Hasil rerun aktual berikutnya tercatat pada [bagian 18](#18-scenario-integration-rerun--actual-evidence-2026-10-31).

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
- **Draft and merge** — a Draft PR to `testing` can be opened with pending QA recorded. [Quality Gate](../.github/workflows/quality.yml) is offline and required on the current PR candidate. Before merge, satisfy applicable acceptance criteria, verify Preview access and required QA, and obtain a green check on a current base. Live DB integration remains part of [Feature DoD](19_DEFINITION_OF_DONE.md#2-feature-dod). Production apply and release require separate approval.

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

**Browser/security QA PASS untuk acceptance rilis Phase 1C dan 2A.** Empat kategori yang sebelumnya tertunda telah dikonfirmasi owner melalui Chrome pada Testing Preview. Bukti akhir diterima pada 2026-11-13. Tes offline yang sudah diterima mencakup autentikasi, expiry dan cookie sesi, penolakan Origin dan mutasi tanpa sesi, serta limiter dengan transport Redis sintetis. [Kontrak keamanan](13_SECURITY.md#single-admin-mvp-contract) · [Tes sesi](../tests/unit/admin-auth.test.ts) · [Tes autentikasi](../tests/unit/admin-access.test.ts) · [Tes API Order](../tests/unit/order-api.test.ts) · [Tes limiter](../tests/unit/login-rate-limit.test.ts)

### Migrasi Production dan status rilis (2026-11-13)

Snapshot Production berstatus `Succeeded`, masih berlaku saat eksekusi, dan dapat dipilih di Snapshot Restore. Pemeriksaan pemulihan berhenti pada pemilihan snapshot.

Setelah preflight read-only dan persetujuan owner, runner mysql2 dan Drizzle dari baseline Testing `eba494b` menerapkan `0001_scenarios` lalu `0002_orders` dalam satu eksekusi dengan exit code `0`. Runner memverifikasi sertifikat dan hostname sebelum menjalankan query. [PR #39](https://github.com/ArdhanKurniawan/courier-route-planner/pull/39)

Verifikasi read-only pascamigrasi mengonfirmasi tepat tiga entri ledger dengan hash dan timestamp yang sesuai, termasuk hash historis `0000`. Kolom dan primary key `depots`, `scenarios`, dan `orders` sesuai. Foreign key Scenario → Depot dan Order → Scenario memakai `RESTRICT` untuk update dan delete. Indeks, keunikan kode Order per Scenario, dan collation `utf8mb4_unicode_ci` terverifikasi.

Tahap berikutnya adalah review PR `testing` → `main`, Quality Gate PR, dan smoke test setelah deployment.

Temuan UX owner: `/login` masih dapat menampilkan form pada sesi admin aktif. Redirect ke home (`/`) dijadwalkan setelah release ke `main` dan sebelum Phase 2B. [Roadmap](18_ROADMAP_BACKLOG.md#phase-1--admin-baseline)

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
| TIDAK DIUJI LIVE | Fault injection `COMMIT_UNKNOWN` belum dijalankan di Vercel Testing karena mekanisme terisolasi tidak tersedia. Penanganan kehilangan ACK COMMIT tercakup dalam [tes offline writer](../tests/unit/dummy-order-writer.test.ts). |

Pengujian transaksi terisolasi sebelumnya di TiDB Testing mencakup rollback setelah INSERT ditolak dan konflik kunci antarkoneksi. Bukti UAT di atas mencakup alur admin di Vercel Testing. Edit Order dummy belum diobservasi pada sesi 15 November ini. Sesi Part E.5 berikutnya mencatat bukti edit dan hapus pada [bagian 25](#25-kontrak-get-setelah-cleanup-phase-2b-part-e5).

## 24. Verifikasi lokal Phase 2B Part E dan E.1

Testing Live Acceptance pada bagian sebelumnya tetap tercatat sebagai bukti untuk baseline `287ec06`. Part E dan E.1 menambahkan mode Production dan guard PUT/DELETE Order dummy pada kandidat lokal. [Kontrak mode dan guard](04_TECH_STACK_ADRS.md#addendum-part-e--production-safe-writer)

| Pemeriksaan lokal Part E dan E.1 | Hasil yang tercatat |
|---|---|
| Focused tests | 158/158 PASS |
| Full offline suite dan coverage | 938/938 PASS pada masing-masing run |
| ESLint, typecheck, `db:check`, build dan post-build typecheck | PASS. Build standar lulus pada percobaan akhir setelah kegagalan worker CSS Turbopack. |

Tes offline mencakup penolakan berdasarkan mode, guard saat ledger aktif, mutasi manual yang dibatasi `source` pada SQL, perubahan `source` di antara pembacaan dan penulisan, dan penanganan kehilangan respons COMMIT tanpa retry mutasi otomatis. Fault injection `COMMIT_UNKNOWN` live tetap **NOT TESTED**. Bukti UAT edit dan hapus generated Order pada Part E.5 tercatat di [bagian 25](#25-kontrak-get-setelah-cleanup-phase-2b-part-e5).

Tombol Edit dan Hapus masih dapat muncul untuk Order dummy di mode `disabled` dan `recovery`. Server menolak mutasinya. Ini temuan UI Minor yang tidak memblokir Draft PR.

Phase 2B di Production tetap **NOT RELEASED**, aktivasi writer belum dilakukan, dan identitas database fisik dari deployment kandidat **NOT VERIFIED**. Migrasi `0003` di Production dan aktivasi writer memerlukan persetujuan terpisah. Isolasi deployment lama yang masih dapat menulis sebelum aktivasi. [Checklist rilis](12_CI_CD_RELEASE.md#checkpoint-aktivasi-writer-phase-2b)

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

Lookup UUID yang sudah committed memvalidasi hash sumber terkini. Unique constraint tetap menangani benturan saat request bersamaan. Jika INSERT header gagal, repository hanya melaporkan conflict setelah rollback terkonfirmasi dan pembacaan independen menemukan UUID committed yang valid. [Tes regresi offline](../tests/unit/benchmark-case-persistence.test.ts) · [Harness Testing opt-in](../tests/integration/benchmark-case-persistence.integration.test.ts)

Validasi lokal mencatat 95/95 focused tests, 1.191/1.191 unit tests, ESLint, typecheck, dan `git diff --check` lulus. Build lokal berhenti pada kompilasi Turbopack dan belum terverifikasi pada sesi acceptance. Race antar-request tercakup offline. Fault injection kehilangan ACK untuk `COMMIT_UNKNOWN` dan `ROLLBACK_UNKNOWN` belum dilakukan live. Bukti ini mencakup persistence dan menjadi dasar untuk pekerjaan Scenario Freeze API dan UI berikutnya.

## 27. Phase 6C Run Optimization API dan UI

Phase 6A dan 6B sudah merged ke Testing melalui [PR #78](https://github.com/ArdhanKurniawan/courier-route-planner/pull/78) dan [PR #79](https://github.com/ArdhanKurniawan/courier-route-planner/pull/79). Migration `0006_optimization_results` **SUCCESS + VERIFIED** di Testing. Phase 6C dikembangkan offline. Live Result Persistence Acceptance **PENDING/BLOCKED** sampai tersedia snapshot OSRM yang sah dan ada persetujuan terpisah. Live Distance Matrix generation tetap **DISABLED**.

Halaman `/optimization` menggunakan Benchmark Case dan Distance Matrix yang telah dibekukan. Pemilihan matriks memeriksa detail snapshot yang tersimpan. Run memakai service NN + 2-Opt dan persistence existing. Hasil menyertakan baseline NN, Hybrid, metrik serta urutan kunjungan. Waktu komputasi berlabel `operational-demo`. Persentase dengan baseline nol ditampilkan sebagai tidak berlaku.

| Endpoint | Kontrak |
|---|---|
| `POST /api/experiments` | UUID request, ID Benchmark Case dan Distance Matrix, serta expected input hash dan matrix hash. |
| `GET /api/experiments?requestId=…` | Recovery eksperimen berdasarkan UUID. |
| `GET /api/experiments/[id]` | Baca definisi eksperimen tersimpan. |
| `POST /api/experiments/[id]/attempts` | UUID request, nomor run, dan nomor percobaan. |
| `GET /api/experiments/[id]/attempts` | Baca berdasarkan UUID atau pasangan nomor run dan percobaan. |

Semua endpoint memerlukan admin dan merespons dengan `Cache-Control: private, no-store`. Mutasi memeriksa Origin dan Host. ID BIGINT dikirim sebagai string desimal. Jika hasil mutasi belum pasti, browser mempertahankan UUID dalam sesi dan menyediakan pemeriksaan ulang melalui GET. Respons kosong mempertahankan status belum pasti. UI hanya melanjutkan attempt setelah recovery eksperimen melalui tindakan eksplisit.

Jika sesi berakhir sebelum attempt diterima, UI mempertahankan eksperimen tersimpan dan UUID attempt untuk dilanjutkan secara manual setelah login. Pesan konflik attempt menyebutkan ID eksperimen untuk pemeriksaan hasil tersimpan.

Fixture sintetis dipakai dalam pengujian offline dengan repository mock. [Tes API dan solver](../tests/unit/optimization-api-flow.test.ts) mencakup matriks berarah NN 27 m, Hybrid 24 m, replay, readback, dan penolakan snapshot yang salah. [Tes UI](../tests/unit/optimization-ui.test.tsx) memeriksa tampilan metrik, kondisi tanpa matriks, conflict, sesi kedaluwarsa, dan recovery tanpa mengulang mutasi.

**OFFLINE PASS.** Validasi final mencatat 113/113 focused tests, 1.473/1.473 unit dan component tests, ESLint, typecheck setelah build, dan `db:check` lulus. Build Turbopack lulus dengan CSS font mock. Browser visual **NOT TESTED**.

## 28. Phase 6D Visualisasi rute frozen

Visualisasi `/optimization` hanya tersedia untuk attempt sukses yang telah tersimpan. Endpoint admin `GET /api/experiments/[id]/attempts/[requestId]/visualization` memakai `private, no-store` dan menerima identitas attempt melalui path. Server memeriksa relasi experiment/attempt/Benchmark Case/Distance Matrix, hash, node order, closed tour, dan biaya leg berarah termasuk leg kembali ke Depot.

Tombol **Tampilkan visualisasi rute** membaca snapshot untuk peta Leaflet. Toggle NN dan Hybrid memakai peta yang sama, koordinat asli snapshot, marker Depot `D` dan nomor kunjungan. Garis lurus dilabeli sebagai ilustrasi urutan. Secara default peta snapshot tidak memuat tile. Kunjungan pada titik berimpit tetap tercantum di daftar. Angka biaya, perbaikan, dan waktu `operational-demo` tetap berasal dari hasil tersimpan. Pembukaan dan pergantian rute tidak menjalankan solver atau menyimpan data.

**Basemap opsional pasca-MVP.** Peta frozen dimulai tanpa tile. Kontrol **Tampilkan peta jalan (online)** memerlukan persetujuan server untuk environment, origin, ID dan SHA-256 Benchmark Case serta ID dan SHA-256 Distance Matrix dari hasil yang diverifikasi. Snapshot privat, sensitif, belum terklasifikasi atau belum disetujui tetap offline. Persetujuan routing terpisah dari izin tile.

Set `OSM_BASEMAP_APPROVALS` secara privat pada Preview branch Testing dan Production masing-masing setelah approval deployment. Gunakan array JSON dengan `environment`, `origin` yang sama dengan `AUTH_ORIGIN`, `benchmarkCaseId`, `distanceMatrixId`, `inputHash`, `matrixHash`, `classification` (`synthetic` atau `public-road-reference`), `evidenceRef`, `ownerApprovalRef`, `reviewedAllPoints: true`, `reviewedRouteContext: true`, `expiresAtMs` (Unix ms), `policyVersion: 1`, `version` (integer positif), dan `status: "approved"`. Naikkan `version` setiap keputusan diperbarui atau diaktifkan kembali. Referensi bukti tetap di server. JR51 tetap mengikuti tuple dan bukti persetujuan existing dengan origin serta expiry yang sah. Konfigurasi kosong membuat semua snapshot tetap offline.

Untuk pencabutan, hapus entri, redeploy target yang disetujui dan tutup akses deployment immutable lama yang masih dapat menerbitkan permit. Masa berlaku 60 detik berlaku per permit dan issuer lama yang masih aktif dapat menerbitkan permit baru. Minta reload untuk tab dengan JavaScript allowlist lama. Rollback memakai konfigurasi kosong pada versi yang fail closed, dengan containment deployment lama. Untuk QA gunakan tile mock tanpa prefetch.

Pengguna memilih basemap per tampilan setelah membaca bahwa area, zoom, dan IP dapat diketahui penyedia. Persetujuan direset ketika snapshot atau attempt berubah. Tile OpenStreetMap punya atribusi dan memakai referer origin saja. Jika tile gagal atau muatan tile melampaui delapan detik, layer dilepas dan ilustrasi serta daftar kunjungan tetap tersedia. Percobaan baru memerlukan klik baru. [Kebijakan tile OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)

Kontrak Route diuji offline dengan transport berkuota yang diinjeksi. Kontrak mengikat provider dan profil yang tercatat, membatasi waypoint termasuk Depot kembali, dan memeriksa geometri terhadap snapped waypoints yang dibekukan. Runtime visualisasi hanya membaca snapshot dan menampilkan status geometri tidak tersedia. Aktivasi memerlukan capability Route, reservasi kuota yang dibatasi waktu, dan persetujuan terpisah untuk provider yang sesuai. Graf jalan dapat berubah setelah matriks dibekukan.

**OFFLINE PASS.** 209/209 focused tests dan 1.502/1.502 tests lulus. ESLint, build Turbopack dengan CSS font mock, typecheck setelah build, dan `db:check` lulus. Bukti mencakup [integritas API](../tests/unit/optimization-visualization-api.test.ts), [kontrak Route mock](../tests/unit/frozen-route-geometry.test.ts), dan [regresi Leaflet dan respons usang](../tests/unit/optimization-route-visualization.test.tsx).

Live Result Persistence Acceptance dan acceptance OSRM matrix/geometri tetap **PENDING**. Live Distance Matrix generation tetap **DISABLED**. Browser visual **NOT TESTED**.

**Post-MVP Route Geometry — validasi lokal.** Endpoint admin POST `road-geometry` terpisah dari GET visualisasi dan opt-in basemap. Capability default nonaktif. `ROAD_GEOMETRY_JUST_ROUTING_VERIFIED=1` adalah satu-satunya flag tambahan untuk Testing Preview branch `testing` dengan konfigurasi Testing dan key JustRouting server yang sudah ada. Pada rilis Testing tersebut, Production masih nonaktif. Server memverifikasi experiment dan attempt tersimpan, identitas dan hash Case serta Matrix, provenance JustRouting, profil driving, dan tur tertutup dengan 3–52 waypoint. Reservasi memakai kuota JustRouting bersama Table dan satu slot per experiment, attempt, dan jenis tur. Slot yang sudah dicatat dapat tetap terpakai setelah timeout, abort, atau hasil reservasi ambigu. Geometri disimpan hanya dalam memori tampilan. Refresh dapat menghilangkannya, sementara slot tetap terpakai. Metrik riset tetap berasal dari hasil tersimpan.

**OFFLINE PASS.** Full suite dan coverage masing-masing 1.885/1.885 pada 88 file. Chrome dengan fixture sintetis lulus pada tiga viewport dan dua tema, termasuk NN/Hybrid, cache hit, fokus keyboard, basemap terpisah, fallback, abort, respons usang, dan hash mismatch. Tes endpoint mock memverifikasi 52 waypoint dan 51 legs. Tidak ada dispatch Route atau tile publik. UAT Route live **NOT RUN**. Sebelum pilot, konfirmasi kontrak Directions, izin koordinat, kuota, retensi dan kebijakan cache. Batasi pilot hingga satu dispatch per tur dan siapkan containment untuk setiap hostname Preview yang pernah aktif. UAT visual basemap PR #105 dari owner tetap tercatat terpisah. Network privacy, timeout di deployment, dan readback independen masih terbuka.

**Kontrol geometri pada visualisasi tersimpan.** GET visualisasi admin melaporkan ketersediaan geometri untuk attempt yang sudah diverifikasi. Nilai hilang, tidak dikenal, atau nonaktif mempertahankan ilustrasi garis lurus dan pilihan basemap yang terpisah. Pergantian attempt membatalkan permintaan yang masih berjalan dan menonaktifkan handler lama. POST memeriksa ulang izin dan identitas data sebelum reservasi kuota. Pilot Directions tetap memerlukan persetujuan terpisah.

**Persiapan rilis Directions Production akademik.** Road Geometry perlu `ROAD_GEOMETRY_JUST_ROUTING_VERIFIED=1` dan, pada Production, opt-in akademik existing `DISTANCE_MATRIX_PRODUCTION_ACADEMIC=1`, metadata Vercel Production branch `main`, binding database Production, key JustRouting server, dan batas titik existing `DISTANCE_MATRIX_JUST_ROUTING_MAX_POINTS`. Jika batas Production adalah 11 titik beku, tur paling panjang memakai 12 waypoint termasuk kembali ke Depot. Kuota gabungan tetap 40 per 24 jam bergulir dan 2 per detik. Klik admin menyetujui pengiriman titik sintetis atau referensi jalan publik yang disetujui untuk akademik nonkomersial. Ketentuan spesifik Directions masih belum dikonfirmasi.

**Bukti visual owner di Testing.** Owner menerima Hybrid JR51 yang mengikuti jalan. Bukti ini belum memverifikasi geometri NN, pencatatan kuota provider, atau kesetaraan graf Directions dan Table secara independen. Directions Production belum diuji live.

## 29. Phase 6E.1 Controlled formal benchmark runner

Runner Node.js lokal menerima detail Benchmark Case dan matriks beku dari bundle privat. Semua input diverifikasi sebelum solver pertama. Tes offline memeriksa provider tunggal, profil dan opsi, identitas dan hash snapshot, jadwal pilot/evaluation, pemisahan warm-up/measured, serta penolakan data rusak. [Tes runner](../tests/unit/formal-benchmark-runner.test.ts) memakai biaya berarah sintetis dan clock terinjeksi untuk memastikan validasi independen berada di luar timer. Tes juga mencakup baseline nol, tanpa perbaikan, kegagalan, determinisme dan hasil parsial. [Protokol dan pemakaian CLI](15_RESEARCH_BENCHMARK_PROTOCOL.md#runner-lokal-phase-6e1)

**OFFLINE PASS.** Validasi mencatat 251/251 focused tests dan 1.524/1.524 tests pada suite offline. ESLint, build Turbopack dengan CSS font mock, typecheck setelah build, dan `db:check` lulus. CLI menolak bundle invalid dengan exit code 2 sebelum membuat file hasil.

Live Result Persistence Acceptance dan acceptance OSRM matrix/geometri tetap **PENDING**. Live Distance Matrix generation tetap **DISABLED**. Formal benchmark dan Browser UAT **NOT TESTED**.

## 30. Phase 6E.2 Formal experiment import dan histori

[Tes import](../tests/unit/formal-benchmark-import.test.ts) memakai record hasil runner v1 pada fixture offline. Bukti mencakup bounds, prefix dan tail, slot serta counter, verifikasi biaya berarah, replay, konflik, dan commit ambigu. [Tes komponen](../tests/unit/formal-experiments-ui.test.tsx) memeriksa pembacaan file hanya setelah tindakan pengguna, preview awal, status interupsi, sanitasi error dan tombol simpan nonaktif. `/experiments` memakai pemeriksaan admin existing dan memproses file di browser.

**OFFLINE PASS.** Validasi akhir mencatat 273/273 focused tests dan 1.543/1.543 tes offline melalui Vitest dengan `envDir: false`, serta ESLint, `db:check`, build Turbopack dengan mock CSS font dan post-build typecheck. Smoke CLI tetap menolak bundle invalid dengan exit code 2. Dua putaran awal Vitest memakai loader env default Vite yang bisa membaca file lokal. Output tes tidak menampilkan nilai env.

Histori dan append diuji dengan repository mock. Repository fisik, import durabel dan verifikasi browser visual belum tersedia pada tahap ini. Live Result Persistence Acceptance, acceptance OSRM, dan evaluasi akademik tetap **PENDING**. [Rancangan persistence](08_DATABASE_DESIGN.md#16-proposal-persistence-eksperimen-formal-phase-6e2)

## 31. Phase 6E.3A Formal storage feasibility

[Tes codec](../tests/unit/formal-artifact-storage.test.ts) mencakup 128 KiB, batas ditambah satu byte, UTF-8 lintas chunk, LF/CRLF, tail, 12 MiB dan overflow, penyalinan byte, urutan, panjang dan SHA-256. [Tes driver](../tests/unit/formal-storage-driver.test.ts) memuat versi dependency terpasang dan menggunakan `fetch` mock untuk memeriksa payload, decoding, token sesi, ACK, readback dan hasil ambigu. Angka ukuran mengukur byte yang diserialisasi tanpa koneksi jaringan TiDB. Model respons mock tidak menetapkan kapasitas atau durabilitas TiDB. [Rincian driver](07_TIDB_GUIDE.md#11-formal-experiment-storage--phase-6e3a)

Focused suite lulus 196/196 dan full suite serial lulus 1.575/1.575 dengan Vitest `envDir: false`. ESLint, `db:check` offline, build Turbopack dengan mock CSS font, dan typecheck setelah build lulus. Tes UI Distance Matrix existing sempat gagal pada putaran paralel karena dua alert setelah remount. File tersebut lulus tiga kali saat dijalankan sendiri dan lulus pada full suite serial. Implementasi UI dan fixture existing tetap utuh.

Repository dan migration `0007` masih proposal. Save History tetap nonaktif. Round-trip byte fisik, kapasitas, atomicity lintas sesi, dan recovery live **NOT VERIFIED**. Live Result Persistence Acceptance, penerimaan provider dan evaluasi akademik tetap **PENDING**.


## 32. Phase 6E.3B Physical formal experiment storage

Migration `0007_formal_experiment_storage.sql` **PREPARED, NOT APPLIED**. Verifikasi offline mencakup DDL additive dan hasil mock runner dengan hanya `0007` pending, tidak ada DDL ulang jika sudah tercatat, dan ACK ledger hilang tanpa retry. Schema check memeriksa PK, collation ASCII binary, indeks child, FK RESTRICT, serta SQL dan snapshot historis. [Desain penyimpanan](08_DATABASE_DESIGN.md#16-proposal-persistence-eksperimen-formal-phase-6e2)

Repository diuji memakai HTTP SDK terpasang dan transport tiruan. Tes mencakup byte asli CRLF/UTF-8/tail, posisinya lintas chunk, BIGINT tanpa konversi ke number, ukuran 128 KiB + 1 dan 12 MiB, proyeksi histori tanpa payload, korupsi metadata/referensi/payload, batas halaman, rollback dan outcome ambigu, serta konfirmasi commit dan replay dengan readback penuh. CLI diuji lewat Node.js 24 dengan file sementara. Validasi mencetak ringkasan preliminary dan kedua jalur live tetap diblokir. [Beban mock dan urutan acceptance](07_TIDB_GUIDE.md#12-formal-experiment-repository--phase-6e3b)

Round-trip fisik, visibilitas dan durabilitas transaksi, kapasitas instance, latensi, RU dan batas gateway masih NOT VERIFIED. Apply migration Testing dan live storage acceptance memerlukan persetujuan terpisah. Operational Live Result Persistence Acceptance, formal live import, frozen OSRM input sungguhan, dan persetujuan akademik tetap pending.

## 33. Phase 6E.3C migration 0007 Testing

**SUCCESS + VERIFIED — 29 November 2026.** Menurut laporan eksekusi yang dirujuk owner, baseline `790798cb9c79586389711383eae9377ddb32af40` mencakup [PR #85](https://github.com/ArdhanKurniawan/courier-route-planner/pull/85) dan [post-merge Quality Gate SUCCESS](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/46234729985). Setelah approval owner, runner resmi `npm run db:migrate:testing` dipanggil tepat sekali dengan exit code `0`. Resource `route-planner-testing`, logical DB `courier_route_planner_testing`, fingerprint resource dan principal migrator, chain serta hostname TLS 1.3 terverifikasi.

Ledger berisi **8/8** entri. Hash dan timestamp `0000`–`0006` tetap cocok. `0007_formal_experiment_storage.sql` tercatat sekali dengan timestamp `1795932102794` dan SHA-256 `7641fe438e409f061743bd31053418340506b742bdf5d53ce3f439737b587318`. Verifikasi read-only mengonfirmasi ketiga tabel formal kosong, 25 kolom, enam kolasi `ascii_bin`, tiga PK, dua unique key, empat FK `RESTRICT`, dan dua indeks child eksplisit. TiDB turut membuat `formal_datasets_case_fk` dan `formal_datasets_matrix_fk` secara implisit. Pertahankan kedua indeks pada evaluasi biaya penyimpanan.

Saat verifikasi migrasi ini dicatat, repository fisik berstatus **CODE/OFFLINE PASS**. Round-trip artefak, atomic visibility, durabilitas, latensi, RU, kapasitas, dan outcome fault live masih **NOT VERIFIED**. CLI `import` dan `readback` berstatus `ACTIVATION_DISABLED`. Save History, live generation, dan live Route geometry masih nonaktif, sedangkan pilot frozen matrix, Operational Live Result Persistence Acceptance, dan persetujuan akademik masih pending. Hasil probe Just Routing dan acceptance penyimpanan berikutnya tercatat di [bagian 34](#34-probe-justrouting-11-titik) dan [bagian 36](#36-acceptance-penyimpanan-formal-di-testing). [Readiness dan batas pilot](34_OSRM_DISTANCE_CONTRACT.md#21-izin-akademik-just-routing-dan-rencana-pilot-11-titik)

## 34. Probe JustRouting 11 titik

**29 November 2026 — ADAPTER PASS, RECEIPT INCOMPLETE.** Fragmen receipt owner mencatat respons genuine JustRouting yang diterima adapter existing untuk 11 titik Semarang. Hasil mencakup 0 unreachable, 0 invalid, 0 zero off-diagonal, 42 pasangan tak simetris, dan 11 snap source serta 11 snap destination dalam radius 20 m. Kedua hash probe dan waktu `generatedAt` tersedia. Field awal receipt, latensi dan kuota sesudah probe belum tersedia. Owner mencatat 100 request tersisa sebelum probe. [Evidence dan field yang terpotong](34_OSRM_DISTANCE_CONTRACT.md#22-bukti-probe-justrouting-dan-aktivasi-testing)

Probe berjalan nonpersisten. Aktifnya generation, pilot app, pengujian 26/51 titik, serta acceptance operasional dan formal masing-masing memerlukan approval. Aktivasi Testing tetap **PARTIAL** sampai target Preview dan mekanisme penutupan URL lama terverifikasi. Route geometry, CLI import/readback, dan Save History tetap nonaktif.

## 35. Hotfix riwayat Distance Matrix pada Testing

**29 November 2026 — OWNER-OBSERVED.** Benchmark Case #90001 terbuka pada Testing Preview setelah PR #88. GET `/api/benchmark-cases/90001/distance-matrices` mengembalikan `UNAVAILABLE` dengan pesan `Distance Matrix storage unavailable.` UI menampilkan `Riwayat distance matrix belum dapat dimuat.` Kontrak API memetakan error tersebut ke HTTP 503, sementara evidence browser hanya mencakup body respons. Tombol generation terlihat nonaktif. GET yang gagal belum memberi bukti `generationAvailable` pada runtime.

**Mismatch SQL terkonfirmasi offline.** SELECT riwayat membaca `provenance`, sedangkan schema Drizzle dan migration `0005` mendefinisikan kolom `provenance_json`. Hotfix memakai kolom dari schema dengan alias `provenance` untuk mempertahankan proyeksi `page.provenance`. Tes dengan driver TiDB HTTP dan transport mock menolak SQL lama, lalu memverifikasi riwayat legacy, JustRouting, dan OSRMPlus pada SQL yang dikoreksi. Riwayat kosong, paginasi, data rusak, serta kegagalan eksekusi tetap mengikuti kontrak existing. Error asli dari TiDB live belum teramati. [Tes regresi repository](../tests/unit/distance-matrix-persistence.test.ts)

**PENDING LIVE VERIFICATION.** Setelah review, merge, dan redeploy Testing Preview yang disetujui, cocokkan SHA serta target alias. Dengan admin yang berwenang, verifikasi GET memberi HTTP 200, `generationAvailable: false`, dan hasil riwayat yang valid. `data: []` hanya berlaku bila riwayat benar-benar kosong. Periksa pesan UI dan pastikan blok WAF untuk URL immutable lama masih efektif. Jika GET gagal lagi, hentikan tahap acceptance untuk diagnosis read-only Testing dengan principal aplikasi melalui approval terpisah.

## 36. Acceptance penyimpanan formal di Testing

**PASS — penyimpanan fisik Testing.** Laporan acceptance live mencatat Batch #1 (4.930 byte, satu chunk) dan Batch #30001 (131.073 byte, dua chunk). Batch #60001 menyimpan tepat 5 MiB (5.242.880 byte, 40 chunk). Readback independen menghasilkan byte dan SHA-256 identik, termasuk UTF-8 lintas chunk, CRLF, dan tail parsial satu byte. Run 5 MiB memakai 94 request HTTP, satu COMMIT, dan nol retry write. Penyimpanan 12 MiB dan 64 sumber asli masih **NOT VERIFIED** secara live.

**PASS — rekonsiliasi terarah.** Observer independen pada run awal melihat nol baris sebelum COMMIT. Satu COMMIT dan satu ROLLBACK terkonfirmasi. Rekonsiliasi Batch #90001 menemukan tepat satu header, satu dataset, dan satu chunk. Winner 2.486 byte cocok persis, dengan Case #120001 dan Matrix #1. Service mengembalikan `replayed` untuk SHA identik dan `CONFLICT` untuk SHA berbeda. Rekonsiliasi memakai 11 request HTTP dan nol append atau SQL write.

**NOT VERIFIED — konflik paralel dan kehilangan ACK.** Contender mencapai INSERT. Bukti live tidak memuat kode terstruktur `1062`, dan akar penyebabnya belum terbukti. Kehilangan ACK COMMIT/ROLLBACK tercakup oleh mock. Owner menyetujui penundaan verifikasi live hanya untuk rancangan CLI Testing dengan satu host, satu writer aktif, tanpa retry write, serta readback dan rekonsiliasi atas execution key yang sama. Gate penyimpanan tanpa pembatasan masih terbuka. Artefak acceptance kapasitas dan pilot integrasi berada di luar evaluasi akademik utama.

**BLOCKED — Windows trust bootstrap.** Mock offline menunjukkan bahwa caller dapat menentukan path executable sebelum otoritas host, SID, dan path terverifikasi. Launcher native, provisioning administrator, dan aktivasi operator berstatus **DEFERRED**. Acceptance penyimpanan ini tidak memberikan izin mengaktifkan CLI. [Status aktivasi dan urutan lanjutan](15_RESEARCH_BENCHMARK_PROTOCOL.md#status-penyimpanan-formal-dan-aktivasi-operator)

## 37. Formal History list read-only

**OFFLINE IMPLEMENTATION.** `/experiments` memisahkan preview JSONL lokal dari riwayat batch tersimpan. `GET /api/formal-experiments` memerlukan sesi admin, Vercel Preview branch `testing`, `APP_ENV=testing`, dan konfigurasi database aplikasi Testing. Respons memakai `Cache-Control: private, no-store`. Satu SELECT header mengambil hingga 25 batch terbaru. Evidence daftar tetap `preliminary`, tanpa membaca chunk atau merekonstruksi artefak. Respons kosong hanya berlaku untuk bacaan kosong yang berhasil. [Kontrak dan batas daftar](15_RESEARCH_BENCHMARK_PROTOCOL.md#formal-history-list-read-only)

**Kandidat Production parity.** Guard baca daftar dan detail mendukung Testing Preview branch `testing` dan Production branch `main`, masing-masing dengan sesi admin dan binding database environment yang sama. Ekspor CSV memakai detail tervalidasi pada browser. Verifikasi runtime Production dan ketersediaan batch dilakukan saat acceptance. Jika list berhasil dan kosong, tampilkan empty state. Save History dan CLI import/readback tetap deferred.

**LIVE PASS — OWNER UAT, 6 Desember 2026.** Pada alias Testing dari PR #91, owner mengonfirmasi konfigurasi Testing dan menunjukkan GET HTTP 200 pada 10:20:05 GMT, `Cache-Control: private, no-store`, `Content-Type: application/json`, dan Vercel cache MISS. Empat baris tampil dengan evidence `preliminary`. Label `release-gate`, `storage-5mib`, dan `storage-two-chunk` sesuai bukti batch parsial dengan satu attempt direncanakan, nol aktual, dan satu belum lengkap. `case120001-pilot` lengkap dengan satu attempt aktual dan berhasil. Label eksekusi ini berbeda dari ID fisik batch. Preview lokal 12 MiB tetap tampil dan Save History nonaktif. Ukuran, durasi, dan hitungan SQL live tidak diukur. Binding konfigurasi berasal dari konfirmasi owner. Bukti satu SELECT berasal dari mock offline.

## 38. Formal History Detail read-only

**OFFLINE IMPLEMENTATION.** Detail dibuka dengan memilih batch. GET memakai label dan UUID eksekusi, sesi admin, dan guard Testing Preview yang sama dengan daftar. Header melebihi 5 MiB atau 40 chunk ditolak sebelum pembacaan sumber dan chunk. Baca ulang memakai satu header, satu query referensi batched, dan paling banyak sepuluh query halaman chunk. Batas SQL keseluruhan 20 detik, timeout HTTP yang sudah ada 5 detik per request, dan anggaran handler 30 detik. Pembatalan menghentikan penjadwalan SQL berikutnya dan diteruskan ke fetch serta pembacaan body. Status penghentian SQL yang sudah diterima server TiDB tidak dibuktikan.

Respons detail memakai proyeksi JSON paling banyak 1 MiB termasuk envelope. UI menampilkan metadata sumber serta metrik skalar yang tersedia dengan 25 attempt per halaman lokal. Bukti `snapshot-and-routes-verified` mengikuti verifikasi snapshot/rute saat impor dan integritas artefak saat readback. Import, recovery, dan parser 12 MiB mengikuti kontrak existing. **Detail live acceptance belum dijalankan.** [Kontrak detail read-only](15_RESEARCH_BENCHMARK_PROTOCOL.md#formal-history-detail-read-only)

## 39. Ringkasan hasil formal per dataset

**Phase 6F.1 — implementasi offline.** Formal History Detail merangkum setiap dataset dari satu respons yang sudah ada. Tes mencakup pemisahan warm-up dan attempt terukur, denominator setiap metrik, batch parsial tanpa pengukuran berhasil, nilai nol dan nilai absen, presisi mentah, serta pembacaan detail dan paginasi lokal tanpa request tambahan. Batas baca Testing Preview, sesi admin, dan Save History nonaktif tetap berlaku. [Kontrak ringkasan dan format tampilan](15_RESEARCH_BENCHMARK_PROTOCOL.md#ringkasan-hasil-formal-per-dataset)

Owner mengamati INP sekitar 1.962,7 ms pada Freeze dan 1.844,3 ms pada generasi 51×51. Durasi interaksi ini dicatat terpisah dari waktu solver dan provider. Penyebabnya belum diukur.

**Kapasitas JustRouting.** Case #120001 / Matrix #1 lulus live pada 11×11. Generasi Case #150001 / Matrix #30001 pada 26×26 berhasil menurut bukti owner. JSON lengkap, UUID, dan validasi hash matriks 26×26 masih tertunda. Respons 51×51 dari owner untuk Case #180001 / Matrix #60001 lulus validasi integritas hash dengan `restoreDistanceMatrixSnapshot`. Seluruh 2.601 sel valid dan `comparisonEligible=true`. Bukti GET independen, jumlah dispatch historis, dan penggunaan kuota belum tersedia. Shutdown serta containment WAF ditunda oleh owner. Risiko request generasi tambahan, penggunaan kuota, dan penyimpanan matriks tambahan tetap terbuka hingga containment terverifikasi. Ketiga ukuran merupakan pilot teknis, di luar evaluasi akademik utama.

## 40. Ekspor CSV attempt formal

**Phase 6F.2 — implementasi offline.** Tes mencakup CSV satu batch dengan semua slot terencana, termasuk batch parsial tanpa hasil dan batch dengan lebih dari 25 slot. Kasus mencakup hitungan dan identitas yang tidak konsisten, field berbahaya, presisi mentah, BIGINT, nilai kosong, dan atribusi. Tes UI memeriksa Blob, nama file, pelepasan object URL, pergantian pilihan, pencegahan unduhan ganda saat klik ganda atau Enter ditahan, percobaan ulang setelah gagal, serta jumlah request yang tetap. Tes jalur baca juga mencocokkan proyeksi versi algoritma dan sumber timer dengan artefak yang sudah tersedia serta memeriksa batas respons dan jumlah SELECT yang berlaku. [Skema dan batas ekspor](15_RESEARCH_BENCHMARK_PROTOCOL.md#ekspor-csv-attempt-formal)

## 41. Results artefak lokal

**Phase 6F.3 — implementasi offline.** Halaman admin Results memakai parser yang sama dengan preview Experiments. Tes dengan data sintetis mencakup file invalid, batas 12 MiB, pemilihan ulang, pembacaan kedaluwarsa, ketiadaan unggahan dan penyimpanan, tabel serta grafik, dan paginasi audit kegagalan lokal. Tes agregasi mencakup bobot dataset yang sama saat jumlah percobaan berhasil berbeda, denominator per metrik, slot parsial, nol dan nilai absen, Pilot, serta penolakan agregasi saat hash matriks atau ID Order berulang. [Kontrak Results](15_RESEARCH_BENCHMARK_PROTOCOL.md#results-artefak-lokal)

Satu eksperimen lokal pada 12 Desember 2026 memakai enam dataset, 12 warm-up, dan 60 percobaan terukur. Seluruh 72 slot berhasil. Validator CLI offline selesai dengan exit code 0 dan tingkat bukti `preliminary`. Pemeriksaan lokal terpisah mencocokkan 144 tur dan biaya berarah dengan matriks beku. Artefak asli tetap privat dan dipakai untuk smoke test pembacaan tanpa menjalankan ulang eksperimen. Evaluasi bersifat deskriptif dan umpan balik dosen masih tertunda.

## 42. UAT Results dan penerimaan Phase 6G

[PR #95](https://github.com/ArdhanKurniawan/courier-route-planner/pull/95) sudah merged ke Testing pada `58c1a42279212ae88d56c18f645ccf5d37525a0d`. [Quality Gate PR](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/48993651862) dan [Quality Gate pascamerge](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/48993997118) lulus. Deployment Testing `dpl_GxL5UtY96jdgcDk4z8BKj8zvSJM8` berstatus READY pada SHA tersebut. Owner menerima UAT visual dan fungsional Results dengan JSONL asli. Enam dataset, 12 warm-up, 60 percobaan terukur, dan seluruh 72 slot berhasil tampil bersama provenance, metrik, grafik, serta ringkasan ukuran dengan bobot dataset sama. Aktivitas jaringan browser tidak direkam pada UAT ini. Pemrosesan lokal tanpa transfer atau persistensi ditopang review sumber dan tes offline. Bukti tetap `preliminary` dan artefak eksperimen utama tetap privat serta belum tersimpan di basis data.

Setelah perubahan finalisasi masuk ke Testing, cakupan minimum Phase 6G menggunakan kembali bukti alur Depot/Scenario/Order, Map, Freeze, matriks beku, optimasi, History/CSV, dan Results yang sudah diterima. Pemeriksaan baru dibatasi pada perubahan finalisasi.

1. Pastikan Dashboard dan About menjelaskan akses dan kemampuan saat ini. Buka tautan ke Scenario, Map, Benchmark Cases, Run Optimization, Results, dan Riwayat Formal. Periksa navigasi desktop, seluler, dan keyboard.
2. Pastikan dua menu placeholder sudah keluar dari sidebar. Buka URL lama `/benchmark-batches` dan `/export-results`. Keduanya harus menuju Riwayat Formal di Experiments dengan login admin yang tetap berlaku. Di Testing, detail batch tersimpan tetap menjadi jalur unduh CSV. Gunakan batch yang sudah tersedia. Kondisi di luar Testing ditopang tes guard offline.
3. Masuk sebagai admin dari header, buka dua halaman terlindungi termasuk satu halaman selain Depot, lalu gunakan Keluar di header. Pastikan kembali ke login. Uji tombol Back dan buka langsung halaman terlindungi untuk memastikan keduanya meminta sesi baru. Verifikasi Depot hanya memiliki aksi Keluar dari header. Cakupan kegagalan request dan penekanan berulang tersedia di tes offline.

**Hasil Phase 6G.** Owner menerima 9/9 pemeriksaan di Testing, termasuk aksi Keluar di header admin lintas halaman. Regresi Testing setelah [PR #97](https://github.com/ArdhanKurniawan/courier-route-planner/pull/97) juga lulus. [Status rilis](18_ROADMAP_BACKLOG.md#phase-6g--penerimaan-mvp-dan-rilis)

## 43. Kandidat Production akademik

Koreksi privilege MIGRATOR Production diterima berdasarkan bukti owner. Scope literal Production mempertahankan `CREATE`, `SELECT`, `INSERT`, `ALTER`, `INDEX`, dan `REFERENCES`, dengan `USAGE` global. Grant `ALTER` dan `INDEX` pada scope tambahan telah dicabut. Saat review kandidat, ledger Production baru mencapai `0002`.

Validasi offline kandidat mencakup guard Production yang default tertutup, scope admin riset JustRouting dan persetujuan koordinat, parameter tetap 40/2 yang diteruskan ke reservasi, reaksi saat Redis tidak tersedia atau kuota habis, serta pembacaan dan recovery snapshot. Tes Redis mock memeriksa satu reservasi atomik dan key yang konsisten antar-klien. PR #97 lulus 166/166 tes terfokus, 1.840/1.840 tes penuh dalam 85 file, 111/111 tes akhir dan CI resmi.

## 44. Rilis dan UAT Production akademik

**13 Desember 2026 — diterima.** Runner Production menerapkan migrasi `0003`–`0007` sekali pada 18.56.50–18.57.08 WIB, exit code 0 tanpa retry. Verifikasi mencatat ledger `0000`–`0007` lengkap 8/8 dengan digest historis CRLF `0000` tetap utuh, 13 tabel aplikasi ditambah ledger, 113 kolom baru dan nol ketidaksesuaian skema.

[PR #98](https://github.com/ArdhanKurniawan/courier-route-planner/pull/98) merilis isi sumber yang sama dari `testing` (`f84ea07`) ke `main` (`66afefe`). [Quality Gate PR](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/49107072377) dan [Quality Gate pascamerge](https://github.com/ArdhanKurniawan/courier-route-planner/actions/runs/49114542905) lulus. Kedua alias menunjuk redeploy READY pada commit masing-masing. Smoke Production setelah redeploy lulus untuk `GET /api/health` (HTTP 200, 567 ms) dan `GET /api/ready` (HTTP 200, 1.043 ms).

Owner menunjukkan akses admin di kedua lingkungan dengan data Depot berbeda. Di Production, owner membuat satu Depot, Scenario **UAT AKADEMIK — SEMARANG 03** dan tiga Order manual. Setelah preview, Freeze menyimpan empat titik sebagai Benchmark Case #1.

| Bukti Production | Hasil yang diterima |
|---|---|
| Riwayat dan detail Distance Matrix #1 | JustRouting `driving`, berarah 4×4, tersimpan 2026-12-13 15:12:38.596 UTC. Semua pasangan terjangkau, jarak antartitik positif, radius snapping 20 m. UI menampilkan persetujuan koordinat akademik dan atribusi OpenStreetMap. |
| Experiment #1, Run 1, Attempt 1 | `operational-demo` tersimpan. NN dan Hybrid NN + 2-Opt sama-sama menempuh 0 → 3 → 1 → 2 → 0. Ketiga pelanggan dikunjungi tepat sekali dan tur valid. |
| Biaya berarah | Penjumlahan independen dari matriks tersimpan menghasilkan 205,7 + 110,4 + 266,7 + 234,2 = **817 m** untuk kedua tur. Penghematan **0 m (0%)** sah. Waktu komputasi Hybrid 0,307 ms, satu iterasi 2-Opt tanpa perubahan rute yang diterima. |
| Visualisasi NN dan Hybrid | Kedua pilihan menampilkan Depot, tiga marker kunjungan dan urutan tur. Latar abu-abu tanpa tile sesuai [kontrak visualisasi](#28-phase-6d-visualisasi-rute-frozen). Geometri Route live nonaktif. Garis hanya menunjukkan urutan. Jarak berasal dari matriks jalan beku. |

Bukti UI mendukung satu matriks dan satu hasil optimasi tersimpan. Batas persetujuan adalah sembilan POST mutasi aplikasi di luar autentikasi, satu permintaan JustRouting dan satu eksekusi solver. Tangkapan layar tidak membuktikan jumlah request aktual, jejak HTTP mentah atau autentikasi ulang dengan kata sandi. Demo fungsional ini terpisah dari [evaluasi utama 72/72](#41-results-artefak-lokal). [Batas operasi dan risiko yang diterima](34_OSRM_DISTANCE_CONTRACT.md#23-production-akademik-dengan-satu-key-justrouting)

### Basemap otomatis untuk sumber akademik yang ditinjau

Mode ini default nonaktif. Atur OSM_ACADEMIC_BASEMAP=1 dan OSM_ACADEMIC_SOURCES secara server-only di environment yang disetujui. Sumber berisi array JSON dengan version unik, bounds { south, west, north, east }, dan points berisi { kind, latitude, longitude }. Gunakan version baru untuk revisi sumber. kind membedakan depot dari order. Bounds harus mewakili area publik yang sudah ditinjau secara keseluruhan, termasuk konteks rute dan ukuran tile pada zoom peta. Pakai katalog referensi publik yang dapat digunakan ulang lintas skenario. Jangan menambahkan sumber berdasarkan nama skenario, label dummy, ID Case/Matrix, atau persetujuan JustRouting.

Buat skenario dengan depot dan titik dari katalog, melalui Orders atau titik Dummy Generator yang telah dicocokkan dengan katalog. Pratinjau Freeze menampilkan titik untuk dikonfirmasi. Saat menyimpan, server memeriksa setiap titik, perannya, alamat kosong, versi katalog, area dan hash pratinjau. Jika titik berubah, pratinjau lama ditolak. Jika bukti tidak tersedia, Freeze biasa masih dapat tersimpan tanpa basemap. Satu katalog dapat mendukung banyak skenario dan hasil baru tanpa perubahan konfigurasi per snapshot. Versi sumber baru memerlukan pembaruan konfigurasi environment dan deployment yang berlaku.

Pada hasil baru dengan bukti valid, visualisasi meminta izin otomatis maksimal 60 detik dan memperbaruinya hanya saat tampilan aktif. Tile yang melampaui batas area ditahan, termasuk tile yang hanya sebagian berada dalam batas. Geometri jalan yang keluar dari area membuat visualisasi kembali tanpa tile. Pastikan area sumber cukup luas untuk memuat tile pada zoom awal. Jika katalog, izin, atau tile gagal, marker dan rute tetap tersedia. Koordinat, rute, dan reservasi JustRouting mengikuti alur yang sudah ada. Penghapusan katalog atau mematikan mode berlaku pada deployment baru, sehingga deployment lama harus mengikuti prosedur containment yang sama dengan PR #117.

Mode akademik menggantikan lookup PR #117 pada environment tempat mode diaktifkan. Snapshot lama yang tidak mempunyai bukti tetap offline dalam mode ini. Mode legacy berlaku ketika mode akademik tidak aktif dan OSM_BASEMAP_APPROVALS disetel. Untuk rollback offline, pastikan keduanya tidak aktif pada deployment yang melayani alias. Pengujian menggunakan katalog sintetis dan mock tile.
