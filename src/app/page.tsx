import Link from "next/link";
export default function Home() {
  return <main className="home-screen flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
    <div className="home-house" aria-hidden>⌂</div>
    <div><div className="mb-2 text-xs font-black uppercase tracking-[.35em] text-[#b48b6b]">A place to call our own</div><h1 className="text-4xl font-black tracking-tight text-[#654a36] sm:text-6xl">Our Dream House</h1><p className="mx-auto mt-3 max-w-sm text-sm text-[#987b62]">A little home, a thousand memories. Build it together.</p></div>
    <Link href="/game" className="home-cta">Enter our home <span>→</span></Link>
    <div className="text-[10px] font-bold tracking-widest text-[#ad9278]">DECORATE · EXPLORE · DREAM</div>
    <style>{`.home-screen{background:radial-gradient(ellipse at 50% 40%,#fff9ee,#f1dfca 72%,#e4c9ac)}.home-house{display:grid;place-items:center;width:112px;height:112px;border:1px solid #fff;border-radius:35px;background:linear-gradient(145deg,#edc5b4,#dba08e);box-shadow:0 12px 28px #805b3b25,inset 0 2px #fff8;color:#fff;font-size:76px}.home-cta{display:flex;align-items:center;gap:22px;border-radius:999px;background:linear-gradient(180deg,#f4c5b8,#e8a89d);padding:14px 25px;color:#70483d;font-size:14px;font-weight:950;box-shadow:0 5px 0 #c9877e,0 10px 22px #805b3b25}.home-cta span{font-size:20px}`}</style>
  </main>;
}
