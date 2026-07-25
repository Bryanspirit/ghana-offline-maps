import { createBrowserRouter, RouterProvider, useRouteError } from "react-router-dom"
import { AdvancedInteractionsMap, AppLayout, BasicInteractionsMap, GeneralPurposeMap, LandingPage, LayeredLayers, MapboxLayersMap, GssStatsDashboard, InsightsMap } from "./pages";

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
        element: <GeneralPurposeMap />
      },
      {
        path: "/basic-interactions-map",
        element: <BasicInteractionsMap />
      },
      {
        path: "/advanced-interactions-map",
        element: <AdvancedInteractionsMap />
      },
      {
        path: "/mapbox-layers-map",
        element: <MapboxLayersMap />
      },
      {
        path: "/mapbox-layered-layers-map",
        element: <LayeredLayers />
      },
      {
        path: "/gss-stats",
        element: <GssStatsDashboard />
      },
      {
        path: "/insights",
        element: <InsightsMap />
      },
    ]
  },
]);

const App = () => {
  return <RouterProvider router={mapRouter} />
}

export default App