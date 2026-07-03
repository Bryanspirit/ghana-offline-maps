import { Link } from "react-router-dom";

const MapboxTokenNotice = ({ title }) => {
  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 py-10 bg-slate-950 text-white">
      <div className="max-w-xl w-full rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur">
        <p className="text-sm uppercase tracking-[0.3em] text-sky-300">Mapbox setup required</p>
        <h1 className="mt-3 text-3xl font-bold">{title}</h1>
        <p className="mt-4 text-slate-200 leading-7">
          This page needs a valid Mapbox access token before it can load a map.
          Add <span className="font-semibold text-white">VITE_MAPBOX_ACCESS_TOKEN</span> to your environment and restart the dev server.
        </p>
        <p className="mt-4 text-sm text-slate-400">
          Example: create a <span className="font-semibold text-slate-200">.env.local</span> file in the project root with your token, then run the app again.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/" className="rounded-lg bg-sky-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-sky-400">
            Go home
          </Link>
          <Link to="/general-map" className="rounded-lg border border-white/15 px-4 py-2 font-semibold text-white transition hover:bg-white/10">
            Open map pages
          </Link>
        </div>
      </div>
    </div>
  );
};

export default MapboxTokenNotice;