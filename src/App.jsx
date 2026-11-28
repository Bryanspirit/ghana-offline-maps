import { lazy, Suspense } from "react"
import { createBrowserRouter, RouterProvider, useRouteError } from "react-router-dom"
import AppLayout from "./pages/AppLayout"
import LandingPage from "./pages/LandingPage"

// Lazy-loaded directly from their own files (not the ./pages barrel) so each
// becomes its own chunk — importing through the barrel would pull every page
// (and maplibre-gl, pulled in by most of them) into one bundle regardless.
const GeneralPurposeMap = lazy(() => import("./pages/GeneralPurposeMap"));
const BasicInteractionsMap = lazy(() => import("./pages/BasicInteractionsMap"));
const AdvancedInteractionsMap = lazy(() => import("./pages/AdvancedInteractionsMap"));
const MapboxLayersMap = lazy(() => import("./pages/MapboxLayersMap"));
const LayeredLayers = lazy(() => import("./pages/LayeredLayers"));
const GssStatsDashboard = lazy(() => import("./pages/GssStatsDashboard"));
const InsightsMap = lazy(() => import("./pages/InsightsMap"));
const CountryComparison = lazy(() => import("./pages/CountryComparison"));
const CreditCheck = lazy(() => import("./pages/CreditCheck"));
const LendingPlanner = lazy(() => import("./pages/LendingPlanner"));

const RouteErrorPage = () => {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : "Something went wrong while loading this page.";

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 text-white">
      <div className="max-w-xl rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl">
        <p className="text-sm uppercase tracking-[0.3em] text-rose-300">Application error</p>
        <h1 className="mt-3 text-3xl font-bold">This route could not load</h1>
        <p className="mt-4 text-slate-200 leading-7">{message}</p>
      </div>
    </div>
  );
};

// Shown briefly while a lazy page's chunk downloads (fast on repeat visits — cached).
const RouteLoading = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-950">
    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-500" />
  </div>
);

const lazyRoute = (Component) => (
  <Suspense fallback={<RouteLoading />}>
    <Component />
  </Suspense>
);

const mapRouter = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        element: <LandingPage />
      },
      {
        path: "/general-map",
        element: lazyRoute(GeneralPurposeMap)
      },
      {
        path: "/basic-interactions-map",
        element: lazyRoute(BasicInteractionsMap)
      },
      {
        path: "/advanced-interactions-map",
        element: lazyRoute(AdvancedInteractionsMap)
      },
      {
        path: "/mapbox-layers-map",
        element: lazyRoute(MapboxLayersMap)
      },
      {
        path: "/mapbox-layered-layers-map",
        element: lazyRoute(LayeredLayers)
      },
      {
        path: "/gss-stats",
        element: lazyRoute(GssStatsDashboard)
      },
      {
        path: "/insights",
        element: lazyRoute(InsightsMap)
      },
      {
        path: "/countries",
        element: lazyRoute(CountryComparison)
      },
      {
        path: "/credit-check",
        element: lazyRoute(CreditCheck)
      },
      {
        path: "/plan",
        element: lazyRoute(LendingPlanner)
      },
    ]
  },
], {
  // Matches vite's `base`, so deep links work when hosted under a sub-path.
  basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/",
});

const App = () => {
  return <RouterProvider router={mapRouter} />
}

export default App
