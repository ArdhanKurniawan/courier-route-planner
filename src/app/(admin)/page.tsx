import type { Metadata } from "next";
import Link from "next/link";
import { getDummyGeneratorMode } from "@/config/dummy-generator-mode";

export const metadata: Metadata = { title: "Dashboard" };

const card =
  "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3";
const heading = "text-lg font-semibold text-gray-900 dark:text-white";
const focus =
  "scroll-mt-24 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600 dark:focus-visible:outline-brand-300";
const shortcut = `rounded-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current dark:text-brand-300 dark:decoration-brand-500 ${focus}`;

const stops = ["Gudang", "A", "B", "C", "Gudang"];

function RouteExample() {
  return (
    <figure className="rounded-xl bg-brand-25 px-2 py-4 text-center sm:px-4 dark:bg-brand-500/10">
      <ol
        role="list"
        className="grid grid-cols-5 text-xs font-medium text-gray-800 dark:text-gray-100"
      >
        {stops.map((stop, index) => (
          <li key={index} className="relative">
            <span
              className={`relative z-10 mx-auto mb-2 grid size-8 place-items-center rounded-full sm:size-10 ${
                stop === "Gudang"
                  ? "bg-brand-600 text-white"
                  : "border border-brand-200 bg-white text-brand-700 dark:border-brand-500 dark:bg-gray-900 dark:text-brand-300"
              }`}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {stop === "Gudang" ? (
                  <path d="M3 21V8l9-5 9 5v13H3Zm4 0V11h10v10M7 15h10M7 18h10" />
                ) : (
                  <>
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 7 0 0 1 16 0" />
                  </>
                )}
              </svg>
            </span>
            {index < stops.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-4 left-1/2 w-full border-t border-brand-400 sm:top-5"
              >
                <span className="absolute top-0 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-t-2 border-r-2 border-brand-600 dark:border-brand-300" />
              </span>
            )}
            {stop !== "Gudang" && (
              <span className="sr-only sm:not-sr-only">Pelanggan </span>
            )}
            {stop}
          </li>
        ))}
      </ol>
      <figcaption className="mt-3 text-xs leading-5 text-gray-600 dark:text-gray-300">
        Ilustrasi urutan kunjungan ke tiga pelanggan, bukan jalur di jalan
        sebenarnya.
      </figcaption>
    </figure>
  );
}

const steps = [
  {
    title: "Tentukan titik berangkat dan pulang",
    description: (
      <>
        Di{" "}
        <Link className={shortcut} href="/depots">
          Depot
        </Link>
        , cari gudang aktif. Jika belum terdaftar, isi nama dan koordinatnya,
        lalu pilih <strong>Tambah depot</strong>. Gudang ini menjadi titik
        berangkat dan pulang.
      </>
    ),
  },
  {
    title: "Buat rencana pengiriman",
    description: (
      <>
        Di{" "}
        <Link className={shortcut} href="/scenarios">
          Scenarios
        </Link>
        , beri nama rencana, pilih gudang aktif, dan isi{" "}
        <strong>Target Pelanggan</strong>. Pilih <strong>Tambah Scenario</strong>{" "}
        untuk menyimpan rencana pengiriman.
      </>
    ),
  },
  {
    title: "Masukkan tujuan pengiriman",
    description: (
      <>
        Di{" "}
        <Link className={shortcut} href="/orders">
          Orders
        </Link>
        , pilih Scenario tadi. Isi kode pesanan, nama samaran, dan koordinat
        yang disetujui. Pilih <strong>Tambah Order</strong> untuk mencatat tujuan.
      </>
    ),
    enabledHint: (
      <>
        {" "}Untuk titik sintetis, gunakan{" "}
        <Link className={shortcut} href="/dummy-generator">
          Dummy Generator
        </Link>{" "}
        pada Scenario yang masih draft dan berpola acak.
      </>
    ),
  },
  {
    title: "Periksa letak semua titik",
    description: (
      <>
        Di{" "}
        <Link className={shortcut} href="/scenarios">
          Scenarios
        </Link>
        , pastikan rencana memakai gudang aktif yang benar. Di{" "}
        <Link className={shortcut} href="/depots">
          Depot
        </Link>{" "}
        dan di{" "}
        <Link className={shortcut} href="/orders">
          Orders
        </Link>{" "}
        untuk rencana itu, cocokkan latitude dan longitude dengan sumber yang
        disetujui. Perbaiki jika ada yang keliru. Kembali ke Scenarios dan
        pilih <strong>Tinjau &amp; Simpan Salinan</strong>. Periksa gudang
        dan semua tujuan di pratinjau.
      </>
    ),
  },
  {
    title: "Simpan salinan dan siapkan jarak jalan",
    description: (
      <>
        Jika gudang dan koordinat sudah benar, pilih <strong>Simpan Salinan</strong>{" "}
        di halaman pratinjau agar salinan data tetap sama meski rencana diedit. Di{" "}
        <Link className={shortcut} href="/benchmark-cases">
          Benchmark Cases
        </Link>
        , buka salinan itu dan gunakan tabel jarak jalan (Distance Matrix)
        yang tersimpan. Jika belum ada dan pembuatan matriks diaktifkan di
        lingkungan ini, pastikan koordinat boleh dikirim ke penyedia jarak.
        Setelah itu, pilih <strong>Buat distance matrix</strong>.
      </>
    ),
  },
  {
    title: "Hitung urutan kunjungan",
    description: (
      <>
        Di{" "}
        <Link className={shortcut} href="/optimization">
          Run Optimization
        </Link>
        , pilih Benchmark Case dan Distance Matrix yang tersimpan, lalu tekan
        tombol <strong>Run Optimization</strong>. Anda akan melihat rute awal
        (NN) dan hasil perbaikan (Hybrid NN + 2-Opt) dari matriks beku yang sama.
      </>
    ),
  },
  {
    title: "Baca hasil perjalanan",
    description: (
      <>
        Lihat urutan kunjungan, total jarak dan penghematan langsung di{" "}
        <Link className={shortcut} href="/optimization">
          Run Optimization
        </Link>{" "}
        tanpa file JSONL. Pilih <strong>Tampilkan visualisasi rute</strong>{" "}
        untuk melihat garis antartitik. Jika tersedia, pilih{" "}
        <strong>Tampilkan geometri jalan (online)</strong> untuk melihat
        jalurnya di jalan. Pilihan ini mengirim koordinat rute ke JustRouting.
        Jarak tetap berasal dari matriks tersimpan. Gunakan{" "}
        <Link className={shortcut} href="/experiments">
          Experiments
        </Link>{" "}
        untuk meninjau eksperimen formal secara terpisah.
      </>
    ),
  },
];

const glossary = [
  ["Depot", "Gudang tempat kurir memulai dan mengakhiri perjalanan."],
  ["Order", "Pesanan yang memiliki satu titik tujuan pengiriman."],
  [
    "Scenario",
    "Rencana yang berisi satu gudang dan daftar pesanan.",
  ],
  [
    "Freeze",
    "Menyimpan salinan rencana dan semua titik yang tidak ikut berubah saat rencana diedit.",
  ],
  ["Benchmark Case", "Salinan hasil Freeze yang menjadi acuan perhitungan."],
  [
    "Distance Matrix",
    "Tabel jarak jalan dalam meter. Jarak pergi dan pulang bisa berbeda.",
  ],
  [
    "NN",
    "Nearest Neighbor memilih tujuan terdekat yang belum dikunjungi dari posisi saat ini.",
  ],
  [
    "2-Opt",
    "Mencoba membalik bagian dari urutan kunjungan. Perubahan dipakai jika total jarak berkurang.",
  ],
  [
    "Hybrid NN + 2-Opt",
    "Menyusun rute awal dengan NN, lalu mencoba memperbaikinya dengan 2-Opt.",
  ],
  [
    "Improvement",
    "Persentase penghematan dari jarak awal.",
  ],
  ["JSONL", "Format file yang menyimpan satu catatan data per baris."],
];

const dummyGeneratorDescription = {
  enabled: "Buat titik pelanggan sintetis untuk Scenario draft berpola acak.",
  recovery: "Hanya verifikasi operasi yang tertunda yang tersedia.",
  disabled: "Fitur ini belum diaktifkan di lingkungan ini.",
};

export default function Dashboard() {
  const dummyGeneratorMode = getDummyGeneratorMode();

  return (
    <div className="space-y-5 text-sm leading-6 text-gray-700 md:space-y-6 dark:text-gray-300">
      <div>
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">
          Courier Route Planner
        </h1>
        <p className="mt-1 text-gray-600 sm:text-base dark:text-gray-300">
          Sistem Perencanaan dan Optimasi Rute Pengiriman Kurir
        </p>
      </div>
      <section className={card}>
        <div className="grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-2">
          <div>
            <h2 className={heading}>Apa itu Courier Route Planner?</h2>
            <p className="mt-2">
              Aplikasi ini membantu satu kurir menentukan urutan pengiriman dari
              gudang ke beberapa pelanggan hingga kembali ke gudang. Dengan
              membandingkan dua urutan kunjungan, Anda bisa melihat berapa
              kilometer yang bisa dihemat.
            </p>
          </div>
          <RouteExample />
        </div>
        <div className="border-t border-gray-100 px-4 py-3 sm:px-6 dark:border-gray-800">
          <p>
            Dashboard terbuka untuk publik. Masuk sebagai admin untuk mengelola
            data dan menjalankan optimasi.
          </p>
          <p>
            Production khusus admin untuk penggunaan akademik nonkomersial dan
            tidak menyediakan layanan rute publik.
          </p>
        </div>
      </section>

      <div className="grid items-start gap-5 md:gap-6 lg:grid-cols-3">
        <section className={`${card} min-w-0 p-4 sm:p-6 lg:col-span-2`}>
          <h2 id="guide" className={heading}>
            Cara menggunakan aplikasi
          </h2>
          <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 dark:bg-gray-800">
            Gunakan hanya titik sintetis atau titik publik non-sensitif yang
            telah disetujui. Jangan masukkan data pribadi pelanggan.
          </p>
          <ol role="list" aria-labelledby="guide" className="mt-5">
            {steps.map(({ title, description, enabledHint }, index) => (
              <li
                key={title}
                className="group relative flex gap-3 pb-5 last:pb-0 sm:gap-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-8 bottom-0 left-4 border-l border-gray-200 group-last:hidden dark:border-gray-700"
                />
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="pt-1 text-base font-semibold text-gray-900 dark:text-white">
                    {title}
                  </h3>
                  <p className="mt-1">
                    {description}
                    {dummyGeneratorMode === "enabled" && enabledHint}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="min-w-0 space-y-5 md:space-y-6">
          <section aria-labelledby="example" className={`${card} p-4 sm:p-6`}>
            <h2 id="example" className={heading}>
              Cara membaca hasil
            </h2>
            <p className="mt-1">
              Contoh ilustrasi, bukan hasil penelitian atau data aktual.
            </p>
            <div className="my-3 rounded-xl bg-success-50 p-4 text-success-800 dark:bg-success-500/10 dark:text-success-300">
              <p>
                Rute awal (NN) <strong>10 km</strong>
              </p>
              <p>
                Rute perbaikan (Hybrid NN + 2-Opt) <strong>8 km</strong>
              </p>
              <p className="mt-1 font-medium">
                Hemat 2 km atau 20% dari jarak awal.
              </p>
            </div>
            <p>
              Penghematan bisa nol jika jaraknya tetap sama. Metode ini tidak
              menjamin rute terpendek dari semua kemungkinan.
            </p>
          </section>
          <section aria-labelledby="extras" className={`${card} p-4 sm:p-6`}>
            <h2 id="extras" className={heading}>
              Fitur tambahan
            </h2>
            <ul className="mt-3 space-y-4">
              <li>
                <Link href="/dummy-generator" className={shortcut}>
                  Dummy Generator
                </Link>
                <p>{dummyGeneratorDescription[dummyGeneratorMode]}</p>
              </li>
              <li>
                <Link href="/results" className={shortcut}>
                  Results
                </Link>
                <p>
                  Buka file JSONL lokal di browser untuk analisis tanpa
                  unggahan. Hasil akademik masih awal (preliminary).
                </p>
              </li>
              <li>
                <Link href="/experiments#riwayat-formal" className={shortcut}>
                  Riwayat formal
                </Link>
                <p>
                  Riwayat eksperimen tersimpan dan unduhan CSV dari halaman
                  detail memakai data di lingkungan ini. Impor formal dan penyimpanan
                  riwayat dari browser dinonaktifkan.
                </p>
              </li>
            </ul>
          </section>
          <details className={card}>
            <summary
              className={`${heading} ${focus} cursor-pointer rounded-2xl p-4 marker:text-brand-600 sm:px-6 dark:marker:text-brand-300`}
            >
              Kamus istilah
            </summary>
            <dl className="space-y-3 border-t border-gray-100 p-4 sm:px-6 dark:border-gray-800">
              {glossary.map(([term, meaning]) => (
                <div key={term}>
                  <dt className="font-semibold text-gray-900 dark:text-white">
                    {term}
                  </dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </details>
          <Link
            href="/about"
            className={`${shortcut} inline-flex min-h-11 items-center`}
          >
            Lihat informasi aplikasi
          </Link>
        </div>
      </div>
    </div>
  );
}
