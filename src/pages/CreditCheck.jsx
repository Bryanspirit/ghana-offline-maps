import { useSearchParams } from "react-router-dom";
import CreditCheckTool from "../components/CreditCheckTool";

const CreditCheck = () => {
  // ?district=Name pre-fills the district (links from the maps and the Lending Planner).
  const [params] = useSearchParams();
  return (
    <div className="h-[calc(100vh-2.5rem)] overflow-y-auto bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">AgriPulse · Green farm-credit check</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">What should this farmer be offered next?</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">
            For loan officers and field agents. Enter a farmer&apos;s profile, today&apos;s finances and farm practices.
            AgriPulse recommends the next financial product and shows what sustainable practices unlock. Everything is
            calculated on this device: nothing is sent or stored.
          </p>
        </header>
        <div className="mt-3">
          <CreditCheckTool stickyScore initialDistrict={params.get("district") ?? ""} />
        </div>
      </div>
    </div>
  );
};

export default CreditCheck;
