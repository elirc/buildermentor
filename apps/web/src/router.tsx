import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import { Layout } from "./components/Layout.js";
import { LoginPage, RegisterPage } from "./pages/Auth.js";
import { DashboardPage } from "./pages/Dashboard.js";
import { StudyPage } from "./pages/Study.js";
import { SummaryPage } from "./pages/Summary.js";
import { LibraryPage } from "./pages/Library.js";
import { SourceReaderPage } from "./pages/SourceReader.js";
import { TopicPage } from "./pages/Topic.js";
import { SimulatorPage } from "./pages/Simulator.js";
import { SimRunnerPage } from "./pages/SimRunner.js";
import { SettingsPage } from "./pages/Settings.js";

const rootRoute = createRootRoute({ component: () => <Outlet /> });

const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: "/login", component: LoginPage });
const registerRoute = createRoute({ getParentRoute: () => rootRoute, path: "/register", component: RegisterPage });

const appRoute = createRoute({ getParentRoute: () => rootRoute, id: "app", component: Layout });

const dashboardRoute = createRoute({ getParentRoute: () => appRoute, path: "/", component: DashboardPage });
const studyRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/study/$sessionId",
  component: StudyPage,
});
const summaryRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/session/$sessionId/summary",
  component: SummaryPage,
});
const libraryRoute = createRoute({ getParentRoute: () => appRoute, path: "/library", component: LibraryPage });
const sourceReaderRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/library/$sourceId",
  component: SourceReaderPage,
  validateSearch: (s: Record<string, unknown>): { chunk?: string } => ({
    chunk: typeof s.chunk === "string" ? s.chunk : undefined,
  }),
});
const topicRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/topics/$topicId",
  component: TopicPage,
});
const simulatorRoute = createRoute({ getParentRoute: () => appRoute, path: "/simulator", component: SimulatorPage });
const simRunnerRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "/simulator/$sessionId",
  component: SimRunnerPage,
});
const settingsRoute = createRoute({ getParentRoute: () => appRoute, path: "/settings", component: SettingsPage });

const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  appRoute.addChildren([
    dashboardRoute,
    studyRoute,
    summaryRoute,
    libraryRoute,
    sourceReaderRoute,
    topicRoute,
    simulatorRoute,
    simRunnerRoute,
    settingsRoute,
  ]),
]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
