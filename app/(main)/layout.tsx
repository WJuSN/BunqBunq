import BottomNav from "@/components/bottom-nav";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    /**
     * Mobile  – full-screen black, native feel.
     * Desktop – centred 390 × 844 "phone" with a dark hardware frame.
     */
    <div className="min-h-screen bg-black md:bg-[#0A0A0A] md:flex md:items-center md:justify-center md:py-10">
      {/* Phone shell */}
      <div
        className="
          relative w-full bg-black flex flex-col
          min-h-screen
          md:w-[390px] md:h-[844px] md:min-h-0
          md:rounded-[46px] md:overflow-hidden
          md:shadow-[0_0_0_10px_#1A1A1A,0_0_0_11px_#2A2A2A,0_40px_120px_rgba(0,0,0,0.9)]
        "
      >
        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar">
          {children}
        </div>

        {/* Bottom navigation */}
        <BottomNav />
      </div>
    </div>
  );
}
