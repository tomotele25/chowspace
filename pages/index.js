"use client";

import { BACKENDURL } from "@/lib/api";
import Head from "next/head";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import Carousel from "@/components/Carousel";
import ScrollToTopBtn from "@/components/ScrollToTopBtn";
import LocationButton from "@/components/LocationButton";
import WrappedBanner from "@/components/WrappedBanner";
import PromoBanner from "@/components/PromoBanner";
import Faq from "@/components/Faq";
import ContactSupport from "@/components/ContactSupport";
import Categories from "@/components/Categories";
import VendorSkeletonCard from "@/components/VendorSkeletonCard";
import ErrorState from "@/components/ErrorState";
import { cloudinaryResize } from "@/utils/captcha";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import {
  Heart,
  Clock,
  Star,
  StarHalf,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/router";
import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useCategory } from "@/context/CategoryContext";

export default function Home() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [loginModal, setLoginModal] = useState(false);
  const [isFavorite, setIsFavorite] = useState(null);

  // New Vendor Carousel state
  const [newActiveIndex, setNewActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState(0);
  const autoPlayRef = useRef(null);
  const trackRef = useRef(null);

  const { data: session } = useSession();
  const { selectedCategory } = useCategory();
  const router = useRouter();
  const vendorsPerPage = 8;

  const {
    data: vendorsData,
    error: vendorsError,
    isLoading: vendorsLoading,
    mutate: retryVendors,
  } = useSWR(`${BACKENDURL}/api/vendor/getVendors`, fetcher);
  const { data: locationsData } = useSWR(
    `${BACKENDURL}/api/getLocations`,
    fetcher,
  );
  const vendors = vendorsData?.vendors || [];
  const locations = locationsData?.locations || [];
  const loading = vendorsLoading;

  // Restore the visitor's last chosen delivery area (set via the floating
  // LocationButton). Runs once on mount so SSR markup stays "All".
  useEffect(() => {
    try {
      const saved = localStorage.getItem("chowspace_location");
      if (saved) setSelectedLocation(saved);
    } catch {
      /* storage blocked — leave the default */
    }
  }, []);

  const chooseLocation = (loc) => {
    setSelectedLocation(loc);
    setCurrentPage(1);
    try {
      localStorage.setItem("chowspace_location", loc);
    } catch {
      /* ignore */
    }
  };

  // New vendors sorted by createdAt (latest 10)
  const newVendors = [...vendors]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  // Auto-advance carousel
  useEffect(() => {
    if (!newVendors.length) return;
    autoPlayRef.current = setInterval(() => {
      setNewActiveIndex((prev) => (prev + 1) % newVendors.length);
    }, 3500);
    return () => clearInterval(autoPlayRef.current);
  }, [newVendors.length]);

  const pauseCarousel = () => clearInterval(autoPlayRef.current);
  const resumeCarousel = () => {
    autoPlayRef.current = setInterval(() => {
      setNewActiveIndex((prev) => (prev + 1) % newVendors.length);
    }, 3500);
  };

  const carouselPrev = () => {
    setNewActiveIndex((p) => (p - 1 + newVendors.length) % newVendors.length);
  };
  const carouselNext = () => {
    setNewActiveIndex((p) => (p + 1) % newVendors.length);
  };

  const onPointerDown = (e) => {
    setIsDragging(true);
    setDragStart(e.clientX ?? e.touches?.[0]?.clientX);
    pauseCarousel();
  };
  const onPointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    const end = e.clientX ?? e.changedTouches?.[0]?.clientX;
    const delta = dragStart - end;
    if (Math.abs(delta) > 40) delta > 0 ? carouselNext() : carouselPrev();
    resumeCarousel();
  };

  const getCarouselPosition = (idx) => {
    const total = newVendors.length;
    const diff = (idx - newActiveIndex + total) % total;
    if (diff === 0) return "center";
    if (diff === 1) return "right";
    if (diff === total - 1) return "left";
    return "hidden";
  };

  const getRelativeAge = (dateStr) => {
    const diff = Date.now() - new Date(dateStr);
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  };

  const renderStars = (rating = 0) =>
    Array.from({ length: 5 }).map((_, i) => {
      if (rating >= i + 1)
        return <Star key={i} size={13} fill="currentColor" stroke="none" />;
      if (rating > i)
        return <StarHalf key={i} size={13} fill="currentColor" stroke="none" />;
      return <Star key={i} size={13} className="text-gray-300" fill="none" />;
    });

  // The rating shown on a card: the backend's blended displayRating (real
  // reviews + recent order volume, floored at 4.0). Falls back to the raw
  // average, then to the same 4.3 default the backend seeds.
  const vendorRating = (vendor) =>
    vendor?.displayRating ?? vendor?.averageRating ?? 4.3;

  // Main vendor grid logic
  const filteredVendors = vendors
    .filter((vendor) => {
      const matchSearch =
        vendor.businessName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vendor.category?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchLocation =
        selectedLocation === "All" || vendor.location === selectedLocation;
      const matchCategory =
        !selectedCategory || selectedCategory === "All"
          ? true
          : vendor.category?.toLowerCase() === selectedCategory.toLowerCase();
      return matchSearch && matchLocation && matchCategory;
    })
    .sort((a, b) => {
      const aPromo =
        a.promotionExpiresAt && new Date(a.promotionExpiresAt) > new Date();
      const bPromo =
        b.promotionExpiresAt && new Date(b.promotionExpiresAt) > new Date();
      if (aPromo !== bPromo) return bPromo - aPromo;
      if (a.status === "opened" && b.status === "closed") return -1;
      if (a.status === "closed" && b.status === "opened") return 1;
      return 0;
    });

  const totalPages = Math.ceil(filteredVendors.length / vendorsPerPage);
  const paginated = filteredVendors.slice(
    (currentPage - 1) * vendorsPerPage,
    currentPage * vendorsPerPage,
  );

  const goToNext = () =>
    currentPage < totalPages && setCurrentPage((p) => p + 1);
  const goToPrev = () => currentPage > 1 && setCurrentPage((p) => p - 1);

  const toggleFav = () => setIsFavorite(!isFavorite);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#fffdfa] font-sans text-[#211b18] selection:bg-[#AE2108]/15">
      <Head>
        <title>ChowSpace | Order Meals from Trusted Vendors</title>
        <meta
          name="description"
          content="Order delicious meals from trusted vendors near you on ChowSpace. Discover great food from trusted local vendors on ChowSpace."
        />

        {/* Open Graph */}
        <meta
          property="og:title"
          content="ChowSpace | Order Meals from Trusted Vendors"
        />
        <meta
          property="og:description"
          content="Order delicious meals from trusted vendors near you. Discover great food from trusted local vendors on ChowSpace."
        />
        <meta
          property="og:image"
          content="https://chowspace.ng/images/og-preview.jpg"
        />
        <meta
          property="og:image:secure_url"
          content="https://chowspace.ng/images/og-preview.jpg"
        />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta
          property="og:image:alt"
          content="ChowSpace - Order Meals from Trusted Vendors"
        />
        <meta property="og:url" content="https://chowspace.ng" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="ChowSpace" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="twitter:title"
          content="ChowSpace | Order Meals from Trusted Vendors"
        />
        <meta
          name="twitter:description"
          content="Order delicious meals from trusted vendors near you."
        />
        <meta
          name="twitter:image"
          content="https://chowspace.ng/images/og-preview.jpg"
        />
        <meta
          name="twitter:image:alt"
          content="ChowSpace - Order Meals from Trusted Vendors"
        />

        {/* Favicon */}
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/images/og-preview.jpg" />
      </Head>
      <ScrollToTopBtn />
      <ContactSupport />
      <LocationButton
        locations={locations}
        value={selectedLocation}
        onSelect={chooseLocation}
      />
      <main className="relative">
        <Navbar />

        {/* Subtle Christmas-season accent: festive, without changing the core brand. */}
        <div
          className="relative isolate overflow-hidden bg-[#174936] px-4 py-3 text-center text-white"
          role="note"
          aria-label="ChowSpace Christmas season message"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-5 -top-8 h-20 w-20 rounded-full border-[10px] border-[#d7b56d]/20"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -bottom-10 h-24 w-24 rounded-full border-[10px] border-white/10"
          />
          <p className="relative flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium tracking-wide sm:text-sm">
            <span aria-hidden="true" className="text-[#e8c879]">
              ✦
            </span>
            <span className="font-semibold">
              The season tastes better together.
            </span>
            <span className="hidden text-white/75 sm:inline">
              Discover something delicious and make every gathering special.
            </span>
            <span aria-hidden="true" className="text-[#e8c879]">
              ✦
            </span>
          </p>
        </div>

        <Hero />
        <WrappedBanner />
        <Categories />
        <Carousel />

        {/* ── New Vendors Carousel ── */}
        {!loading && newVendors.length > 0 && (
          <section className="relative mx-auto max-w-[1440px] overflow-hidden px-4 py-14 sm:px-8 lg:px-14">
            {/* Header */}
            <div className="mb-8 flex items-end justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex items-center justify-center w-10 h-10 rounded-2xl bg-[#AE2108]/10">
                  <Sparkles size={20} className="text-[#AE2108]" />
                </span>
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-[#211b18] sm:text-3xl">
                    New <span className="text-[#AE2108]">Vendors</span>
                  </h2>
                  <p className="mt-1 text-sm text-[#81766f]">
                    Fresh additions to ChowSpace
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={carouselPrev}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e9dfd9] bg-white text-[#51443e] shadow-sm transition hover:border-[#AE2108] hover:bg-[#AE2108] hover:text-white"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  onClick={carouselNext}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e9dfd9] bg-white text-[#51443e] shadow-sm transition hover:border-[#AE2108] hover:bg-[#AE2108] hover:text-white"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            {/* Track */}
            <div
              ref={trackRef}
              className="relative flex h-[390px] select-none items-center justify-center rounded-[2rem] border border-[#d9e6dc] bg-[linear-gradient(135deg,#f7f0eb_0%,#f4f7f0_100%)] sm:h-[410px]"
              onMouseDown={onPointerDown}
              onMouseUp={onPointerUp}
              onTouchStart={onPointerDown}
              onTouchEnd={onPointerUp}
              onMouseEnter={pauseCarousel}
              onMouseLeave={() => {
                setIsDragging(false);
                resumeCarousel();
              }}
              style={{ cursor: isDragging ? "grabbing" : "grab" }}
            >
              {newVendors.map((vendor, idx) => {
                const pos = getCarouselPosition(idx);
                const isPromoted =
                  vendor.promotionExpiresAt &&
                  new Date(vendor.promotionExpiresAt) > new Date();

                const posStyles = {
                  center: "z-20 scale-100 opacity-100 translate-x-0 shadow-2xl",
                  left: "z-10 scale-90 opacity-60 -translate-x-[72%] shadow-md",
                  right: "z-10 scale-90 opacity-60 translate-x-[72%] shadow-md",
                  hidden:
                    "z-0 scale-75 opacity-0 translate-x-0 pointer-events-none",
                };

                return (
                  <div
                    key={vendor._id}
                    onClick={() => pos !== "center" && setNewActiveIndex(idx)}
                    className={`absolute w-72 overflow-hidden rounded-[1.6rem] border border-black/[0.04] bg-white shadow-[0_18px_55px_-25px_rgba(55,30,20,0.35)] transition-all duration-500 ease-[cubic-bezier(.34,1.56,.64,1)] ${posStyles[pos]}`}
                    style={{ willChange: "transform, opacity" }}
                  >
                    {/* Image */}
                    <div className="relative h-48 w-full">
                      <Image
                        src={cloudinaryResize(vendor.logo, 300) || "/logo.jpg"}
                        alt={vendor.businessName}
                        fill
                        className="object-cover"
                        priority={pos === "center"}
                      />
                      {/* NEW badge */}
                      <div className="absolute top-3 left-3 bg-[#AE2108] text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-lg tracking-wide uppercase">
                        ✦ New
                      </div>
                      {/* Promo badge */}
                      {isPromoted && (
                        <div className="absolute top-3 right-3 bg-yellow-400 text-[#AE2108] text-[10px] font-bold px-2.5 py-1 rounded-full shadow animate-pulse">
                          ⭐ Promoted
                        </div>
                      )}
                      {/* Closed overlay */}
                      {vendor.status === "closed" && (
                        <div className="absolute inset-0 backdrop-blur-sm bg-black/40 flex items-center justify-center">
                          <span className="text-white text-sm font-semibold tracking-wide">
                            Closed
                          </span>
                        </div>
                      )}
                      {/* Joined chip */}
                      <div className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm text-gray-700 text-[10px] font-semibold px-2.5 py-1 rounded-full shadow flex items-center gap-1">
                        <Clock size={10} className="text-[#AE2108]" />
                        {getRelativeAge(vendor.createdAt)}
                      </div>
                    </div>

                    {/* Info */}
                    <div className="space-y-3 p-5">
                      <h3 className="font-bold text-gray-900 text-sm truncate">
                        {vendor.businessName}
                      </h3>
                      <div className="text-xs text-gray-500 flex gap-1.5 truncate">
                        <span>{vendor.category}</span>
                        <span>•</span>
                        <span>{vendor.location}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-yellow-500">
                          {renderStars(vendorRating(vendor))}
                          <span className="ml-1 text-xs text-gray-500">
                            {vendorRating(vendor).toFixed(1)}
                            {vendor.reviewCount
                              ? ` · ${vendor.reviewCount}`
                              : ""}
                          </span>
                        </div>
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock size={12} className="text-[#AE2108]" />
                          {vendor.deliveryDuration}m
                        </span>
                      </div>
                      <Link
                        href={`/vendors/menu/${encodeURIComponent(vendor.slug)}`}
                        className={`block w-full text-center text-sm font-semibold px-4 py-2 rounded-xl transition-all duration-200 ${
                          vendor.status === "opened"
                            ? "bg-[#AE2108] text-white hover:bg-[#941B06]"
                            : "bg-gray-300 text-gray-600"
                        }`}
                      >
                        View Menu
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dot indicators */}
            <div className="flex justify-center gap-1.5 mt-6">
              {newVendors.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setNewActiveIndex(idx)}
                  className={`rounded-full transition-all duration-300 ${
                    idx === newActiveIndex
                      ? "w-6 h-2 bg-[#AE2108]"
                      : "w-2 h-2 bg-gray-300 hover:bg-gray-400"
                  }`}
                />
              ))}
            </div>
          </section>
        )}

        {/* ── Main Vendor Section ── */}
        <section
          id="vendors"
          className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-14"
        >
          <div className="mb-10 text-center">
            <h2 className="mb-3 text-3xl font-black tracking-tight text-[#211b18] sm:text-4xl">
              Discover Top Vendors
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-6 text-[#81766f] sm:text-base">
              Explore food vendors around you, discover something delicious and
              order with ease.
            </p>
          </div>

          {/* Filters */}
          <div className="mb-10 flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-[#eee5df] bg-white p-3 shadow-[0_8px_30px_-24px_rgba(55,30,20,0.4)] sm:flex-row sm:items-center sm:p-4">
            <input
              type="text"
              placeholder="Search vendors or categories..."
              className="w-full rounded-xl border border-[#eee5df] bg-[#fffdfa] px-4 py-3.5 text-sm outline-none transition focus:border-[#AE2108] focus:ring-4 focus:ring-[#AE2108]/10 sm:flex-1 sm:text-base"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
            <select
              value={selectedLocation}
              onChange={(e) => chooseLocation(e.target.value)}
              className="w-full rounded-xl border border-[#eee5df] bg-[#fffdfa] px-4 py-3.5 text-sm text-[#332923] outline-none transition focus:border-[#AE2108] focus:ring-4 focus:ring-[#AE2108]/10 sm:w-64 sm:text-base"
            >
              <option value="All">All Locations</option>
              {locations.map((loc, i) => (
                <option key={i} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Vendor Grid */}
          {vendorsError ? (
            <ErrorState
              title="Couldn't load vendors"
              message="Something went wrong fetching vendors. Please try again."
              onRetry={() => retryVendors()}
            />
          ) : loading ? (
            <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 animate-pulse">
              {[...Array(8)].map((_, i) => (
                <VendorSkeletonCard key={i} />
              ))}
            </div>
          ) : paginated.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {paginated.map((vendor) => {
                const isPromoted =
                  vendor.promotionExpiresAt &&
                  new Date(vendor.promotionExpiresAt) > new Date();
                return (
                  <div
                    key={vendor._id}
                    className="group relative overflow-hidden rounded-[1.5rem] border border-[#eee5df] bg-white shadow-[0_8px_30px_-20px_rgba(55,30,20,0.4)] transition duration-300 hover:-translate-y-1 hover:border-[#e4c7bb] hover:shadow-[0_22px_45px_-25px_rgba(55,30,20,0.4)]"
                  >
                    {isPromoted && (
                      <div className="absolute top-3 right-3 z-10 bg-yellow-400 text-[#AE2108] px-3 py-1 text-xs font-bold rounded-full shadow-md animate-pulse ring-2 ring-yellow-300/50">
                        ⭐ Promoted
                      </div>
                    )}
                    <div className="relative h-56 w-full overflow-hidden bg-[#f4ece7]">
                      <Image
                        src={vendor.logo || "/logo.jpg"}
                        alt={vendor.businessName}
                        fill
                        className="object-cover transition duration-700 group-hover:scale-105"
                        priority
                      />
                      {vendor.status === "closed" && (
                        <div className="absolute inset-0 backdrop-blur-sm bg-black/40 flex items-center justify-center rounded-t-3xl">
                          <span className="text-white text-sm font-semibold">
                            Closed
                          </span>
                        </div>
                      )}
                      <div className="absolute top-3 left-3 bg-white p-2 rounded-full shadow cursor-pointer">
                        <Heart
                          size={20}
                          onClick={toggleFav}
                          color="#AE2108"
                          fill={isFavorite ? "#AE2108" : "none"}
                        />
                      </div>
                    </div>
                    <div className="space-y-3 p-5">
                      <h3 className="truncate text-base font-extrabold tracking-tight text-[#211b18]">
                        {vendor.businessName}
                      </h3>
                      <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-[#81766f] sm:text-sm">
                        <span className="truncate">{vendor.category}</span>
                        <span>•</span>
                        <span className="truncate">{vendor.location}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#766b64] sm:text-sm">
                        <Clock size={16} className="text-[#AE2108]" />
                        <span>{vendor.deliveryDuration} mins delivery</span>
                      </div>
                      <div className="flex items-center justify-between flex-wrap gap-y-2">
                        <div className="flex items-center gap-1 text-yellow-500">
                          {Array.from({ length: 5 }).map((_, index) => {
                            const rating = vendorRating(vendor);
                            if (rating >= index + 1)
                              return (
                                <Star
                                  key={index}
                                  size={14}
                                  fill="currentColor"
                                  stroke="none"
                                />
                              );
                            else if (rating > index && rating < index + 1)
                              return (
                                <StarHalf
                                  key={index}
                                  size={14}
                                  fill="currentColor"
                                  stroke="none"
                                />
                              );
                            else
                              return (
                                <Star
                                  key={index}
                                  size={14}
                                  className="text-gray-300"
                                  fill="none"
                                />
                              );
                          })}
                          <span className="ml-1 text-xs text-gray-600">
                            {vendorRating(vendor).toFixed(1)}
                            {vendor.reviewCount
                              ? ` · ${vendor.reviewCount}`
                              : ""}
                          </span>
                        </div>
                        <span
                          className={`text-xs px-2 py-1 rounded-full font-semibold ${
                            vendor.status === "opened"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {vendor.status}
                        </span>
                      </div>
                      <Link
                        href={
                          vendor.status === "opened"
                            ? `/vendors/menu/${vendor.slug}`
                            : ""
                        }
                        className={`block w-full text-center text-sm font-semibold px-4 py-2 rounded-xl transition-all duration-200 ${
                          vendor.status === "opened"
                            ? "bg-[#AE2108] text-white hover:bg-[#941B06]"
                            : "bg-gray-300 text-gray-600 cursor-not-allowed"
                        }`}
                      >
                        View Menu
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-gray-500 text-base sm:text-lg">
              No vendors match your filters.
            </p>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-14 flex flex-wrap items-center justify-center gap-3 sm:gap-6">
              <button
                onClick={goToPrev}
                disabled={currentPage === 1}
                className="px-6 py-2.5 border-2 border-gray-300 rounded-xl font-semibold text-gray-700 hover:border-[#AE2108] hover:text-[#AE2108] hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
              >
                ← Previous
              </button>

              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentPage(idx + 1)}
                    className={`w-10 h-10 rounded-lg font-semibold transition-all duration-200 ${
                      currentPage === idx + 1
                        ? "bg-[#AE2108] text-white shadow-lg"
                        : "border-2 border-gray-300 text-gray-700 hover:border-[#AE2108] hover:text-[#AE2108]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <button
                onClick={goToNext}
                disabled={currentPage === totalPages}
                className="px-6 py-2.5 border-2 border-gray-300 rounded-xl font-semibold text-gray-700 hover:border-[#AE2108] hover:text-[#AE2108] hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
              >
                Next →
              </button>
            </div>
          )}

          {/* Login Modal */}
          {loginModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-md bg-black/20 p-4">
              <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl p-6 w-full max-w-xs text-center border border-white/30">
                <p className="mb-4 text-gray-800 font-medium">
                  Please login or sign up to add to favourites.
                </p>
                <button
                  onClick={() => router.push("/Login")}
                  className="bg-[#AE2108] text-white px-6 py-2 rounded-xl hover:bg-[#941B06] transition"
                >
                  Login
                </button>
              </div>
            </div>
          )}
        </section>

        <PromoBanner />

        <Faq />
        <Footer />
      </main>
    </div>
  );
}
