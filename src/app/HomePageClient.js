"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  getDocsFromServer,
  limit,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { districtGroups } from "@/lib/locations";
import DoctorPhoto from "@/components/DoctorPhoto";
import { specialties, getSpecialtyLabel } from "@/lib/specialties";

const PAGE_SIZE = 10;
const FETCH_LIMIT = 50;

export default function HomePageClient({ initialDoctors = [] }) {
  const [district, setDistrict] = useState("সিলেট");
  const [specialty, setSpecialty] = useState("");
  const [search, setSearch] = useState("");
  const [doctors, setDoctors] = useState(initialDoctors);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);

  const loadedKey = useRef("সিলেট:0");
  const resultsRef = useRef(null);

  useEffect(() => {
    const requestKey = `${district}:${retry}`;

    if (loadedKey.current === requestKey) return;

    let active = true;

    async function loadDoctors() {
      setLoading(true);
      setDoctors([]);
      setError("");
      setPage(1);

      try {
        const doctorsQuery = query(
          collection(db, "doctors"),
          where("status", "==", "published"),
          where("districts", "array-contains", district),
          limit(FETCH_LIMIT)
        );

        const snapshot = await getDocsFromServer(doctorsQuery);

        if (!active) return;

        setDoctors(
          snapshot.docs.map((document) => ({
            ...document.data(),
            id: document.id,
          }))
        );

        loadedKey.current = requestKey;
      } catch (err) {
        console.error("Docly doctors query failed", err);

        if (active) {
          setError("ডাক্তারদের তালিকা আনা যায়নি। আবার চেষ্টা করুন।");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDoctors();

    return () => {
      active = false;
    };
  }, [district, retry]);

  const searchText = search.trim().toLocaleLowerCase();

  const filteredDoctors = doctors.filter((doctor) => {
    const chambers = Array.isArray(doctor.chambers)
      ? doctor.chambers.filter(
          (chamber) => chamber && chamber.district === district
        )
      : [];

    const text = [
      doctor.name,
      doctor.specialty,
      getSpecialtyLabel(doctor.specialty),
      doctor.qualifications,
      ...chambers.flatMap((chamber) => [
        chamber.name,
        chamber.area,
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();

    return (
      (!specialty || doctor.specialty === specialty) &&
      text.includes(searchText)
    );
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDoctors.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;

  const visibleDoctors = filteredDoctors.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const hasFilters = Boolean(search || specialty);
  const bn = (value) => value.toLocaleString("bn-BD");

  function clearFilters() {
    setSearch("");
    setSpecialty("");
    setPage(1);
  }

  function changePage(nextPage) {
    if (nextPage < 1 || nextPage > totalPages) return;

    setPage(nextPage);
    resultsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <main className="min-h-screen bg-white text-[#203c30]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <header className="flex items-center justify-between border-b border-[#edf1ee] py-4">
          <Link href="/" className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#16735d] text-2xl text-white"
            >
              +
            </span>
            <span className="text-2xl font-bold tracking-tight">
              Docly
            </span>
          </Link>

          <nav
            aria-label="ডেস্কটপ নেভিগেশন"
            className="hidden items-center gap-5 text-sm md:flex"
          >
            <Link href="/saved" className="hover:underline">
              সেভ করা
            </Link>
            <Link href="/profile" className="hover:underline">
              প্রোফাইল
            </Link>
          </nav>

          <p className="text-sm text-[#66766e] md:hidden">
            ডাক্তার খুঁজুন
          </p>
        </header>

        <section aria-label="ডাক্তার খুঁজুন" className="py-5">
          <h1 className="text-xl font-bold">
            কোথায় ডাক্তার খুঁজছেন?
          </h1>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="min-w-0">
              <span className="text-sm font-medium">জেলা</span>

              <select
                value={district}
                onChange={(event) => {
                  setDistrict(event.target.value);
                  clearFilters();
                }}
                className={inputClass}
              >
                {Object.entries(districtGroups).map(
                  ([division, districts]) => (
                    <optgroup
                      key={division}
                      label={`${division} বিভাগ`}
                    >
                      {districts.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </optgroup>
                  )
                )}
              </select>
            </label>

            <label className="min-w-0">
              <span className="text-sm font-medium">
                বিশেষজ্ঞতা
              </span>

              <select
                value={specialty}
                onChange={(event) => {
                  setSpecialty(event.target.value);
                  setPage(1);
                }}
                className={inputClass}
              >
                <option value="">সব বিশেষজ্ঞ</option>

                {specialties.map((item) => (
                  <option key={item} value={item}>
                    {getSpecialtyLabel(item)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-3 block">
            <span className="sr-only">
              ডাক্তারের নাম, চেম্বার বা এলাকা দিয়ে খুঁজুন
            </span>

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="ডাক্তারের নাম, চেম্বার বা এলাকা…"
              className={inputClass}
            />
          </label>
        </section>

        <section
          ref={resultsRef}
          aria-label="ডাক্তারদের তালিকা"
          className="scroll-mt-4 border-t border-[#edf1ee] pt-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {district} জেলার ডাক্তার
            </h2>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-11 px-2 text-sm text-[#16735d] underline"
              >
                ফিল্টার মুছুন
              </button>
            )}
          </div>

          {loading ? (
            <p role="status" className="py-8 text-[#66766e]">
              ডাক্তারদের তালিকা আসছে…
            </p>
          ) : error ? (
            <div className="my-5 rounded-2xl bg-[#f7f9f8] p-5">
              <p role="alert">{error}</p>
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="mt-4 rounded-xl bg-[#16735d] px-5 py-3 text-white"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          ) : (
            <>
              <p
                role="status"
                className="mt-2 text-sm leading-6 text-[#66766e]"
              >
                {filteredDoctors.length > 0
                  ? `${bn(filteredDoctors.length)}টি প্রোফাইলের মধ্যে ${bn(
                      startIndex + 1
                    )}–${bn(
                      Math.min(
                        startIndex + PAGE_SIZE,
                        filteredDoctors.length
                      )
                    )} দেখাচ্ছে`
                  : "কোনো প্রোফাইল পাওয়া যায়নি"}
              </p>

              {filteredDoctors.length === 0 ? (
                <div className="my-5 rounded-2xl border border-[#e4eae7] bg-[#f7f9f8] p-5">
                  <h3 className="font-semibold">
                    {doctors.length === 0
                      ? "এই জেলায় তথ্য এখনো যোগ করা হয়নি"
                      : "এই সার্চে ডাক্তার পাওয়া যায়নি"}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-[#66766e]">
                    {doctors.length === 0
                      ? "অন্য জেলা নির্বাচন করে দেখতে পারেন।"
                      : "নাম বা এলাকা বদলে খুঁজুন, অথবা ফিল্টার মুছুন।"}
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {visibleDoctors.map((doctor) => {
                      const profileUrl = `/doctors/${encodeURIComponent(
                        doctor.id
                      )}`;

                      return (
                        <article
                          key={doctor.id}
                          className="min-w-0 rounded-2xl border border-[#e4eae7] p-4"
                        >
                          <div className="flex items-start gap-3">
                            <DoctorPhoto
                              src={doctor.photoUrl}
                              name={doctor.name}
                              size={64}
                            />

                            <div className="min-w-0 flex-1">
                              <h3 className="break-words text-lg font-semibold leading-7">
                                <Link
                                  href={profileUrl}
                                  className="hover:text-[#16735d] hover:underline"
                                >
                                  {doctor.name}
                                </Link>
                              </h3>

                              <p className="mt-1 break-words text-sm font-medium text-[#16735d]">
                                {doctor.specialty}
                              </p>

                              {doctor.qualifications && (
                                <p className="mt-1 break-words text-sm leading-6 text-[#66766e]">
                                  {doctor.qualifications}
                                </p>
                              )}
                            </div>
                          </div>

                          <Link
                            href={profileUrl}
                            className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-[#edf6f1] px-4 py-3 text-sm font-semibold text-[#16735d] hover:bg-[#e0f0e7]"
                          >
                            প্রোফাইল ও সিরিয়ালের তথ্য
                          </Link>
                        </article>
                      );
                    })}
                  </div>

                  {totalPages > 1 && (
                    <nav
                      aria-label="ডাক্তারদের তালিকার পেজ"
                      className="my-6"
                    >
                      <p
                        aria-live="polite"
                        className="mb-3 text-center text-sm text-[#66766e]"
                      >
                        পেজ {bn(currentPage)} / {bn(totalPages)}
                      </p>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => changePage(currentPage - 1)}
                          disabled={currentPage === 1}
                          className="min-h-12 rounded-xl border border-[#d7e1db] px-3 py-3 text-sm font-semibold text-[#16735d] hover:bg-[#f7f9f8] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          ← আগের পেজ
                        </button>

                        <button
                          type="button"
                          onClick={() => changePage(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          className="min-h-12 rounded-xl bg-[#16735d] px-3 py-3 text-sm font-semibold text-white hover:bg-[#115b49] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {currentPage === totalPages
                            ? "শেষ পেজ"
                            : "See more →"}
                        </button>
                      </div>
                    </nav>
                  )}
                </>
              )}

              {doctors.length === FETCH_LIMIT && (
                <p className="my-4 text-sm leading-6 text-[#66766e]">
                  এই জেলার প্রথম ৫০টি প্রোফাইল আনা হয়েছে।
                  সার্চ ও পেজ এই তালিকার মধ্যে কাজ করছে।
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

const inputClass =
  "mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-[#d7e1db] bg-[#f7f9f8] px-3 py-3 text-base text-[#203c30] focus:outline-2 focus:outline-[#16735d]";