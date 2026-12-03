"use client";

export default function WhatsAppButton({ phone, message, className = "" }) {
  const handleClick = () => {
    const cleanPhone = (phone || "").replace(/\D/g, "");
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message || "")}`
      : `https://wa.me/?text=${encodeURIComponent(message || "")}`;
    window.open(url, "_blank");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={
        className ||
        "inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
      }
    >
      WhatsApp
    </button>
  );
}