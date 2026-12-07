import { Amplify } from "aws-amplify";
import * as Auth from "aws-amplify/auth";
import { createBrowserRouter, Link, RouterProvider } from "react-router-dom";
import {
  Account,
  Audit,
  Audits,
  Blocker,
  BuildAudit,
  Home,
  Log,
  Login,
  Logout,
  Logs,
  QuickScans,
  Signup,
  SsoCallback,
  TagReport,
} from "#src/routes";
import { Navigation } from "#src/components";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CookieStorage } from "aws-amplify/utils";
import { cognitoUserPoolsTokenProvider } from "aws-amplify/auth/cognito";
import { registerSW } from "virtual:pwa-register";
import { useGlobalStore } from "./utils/useGlobalStore";
import { isJwtExpiredError, handleJwtExpiration } from "./utils/jwtErrorHandler";
import { setupQueryTelemetry, CloudWatchReporter, ConsoleReporter } from "./telemetry";
registerSW({ immediate: true });

import { Toaster } from "sonner";
import { IconContext } from "react-icons";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        // Don't retry on JWT expiration errors
        if (isJwtExpiredError(error)) {
          handleJwtExpiration();
          return false;
        }
        return failureCount < 3;
      },
    },
    mutations: {
      retry: (failureCount, error: any) => {
        // Don't retry on JWT expiration errors
        if (isJwtExpiredError(error)) {
          handleJwtExpiration();
          return false;
        }
        return failureCount < 3;
      },
    },
  },
});

const _telemetryEnv =
  import.meta.env.VITE_BRANCH === 'main'
    ? 'production'
    : import.meta.env.VITE_BRANCH === 'staging'
    ? 'staging'
    : 'development';

setupQueryTelemetry(queryClient, {
  enabled: import.meta.env.VITE_TELEMETRY_ENABLED === 'true',
  environment: _telemetryEnv,
  reporters: import.meta.env.VITE_TELEMETRY_ENDPOINT
    ? [new CloudWatchReporter({ endpoint: import.meta.env.VITE_TELEMETRY_ENDPOINT })]
    : [new ConsoleReporter()],
  // filter: (key) => key[0] !== 'user',   // example: exclude a query by name
});

import { PublicClientApplication } from '@azure/msal-browser';

// Create MSAL instance for token refresh
export const msalInstance = new PublicClientApplication({
  auth: {
    clientId: import.meta.env.VITE_SSO_CLIENT_ID,
    authority: import.meta.env.VITE_SSO_AUTHORITY,
    redirectUri: window.location.origin + '/redirect.html',
  },
  cache: {
    cacheLocation: "localStorage"
  }
});

Amplify.configure(
  {
    Auth: {
      Cognito: {
        userPoolId: import.meta.env.VITE_USERPOOLID,
        userPoolClientId: import.meta.env.VITE_USERPOOLWEBCLIENTID,
      },
    },
    API: {
      GraphQL: {
        endpoint: `${import.meta.env.VITE_GRAPHQL_URL}/v1/graphql`,
        defaultAuthMode: "none",
      },
      REST: {
        public: {
          endpoint: `${import.meta.env.VITE_API_URL}/public`,
        },
        auth: {
          endpoint: `${import.meta.env.VITE_API_URL}/auth`,
        },
      },
    },
  },
  {
    API: {
      GraphQL: {
        headers: async () => {
          // Check for SSO token first
          const ssoToken = localStorage.getItem('sso_token');
          if (ssoToken) {
            return { Authorization: `Bearer ${ssoToken}` };
          }
          // Fallback to Cognito
          const jwtToken = (
            await Auth.fetchAuthSession()
          ).tokens?.idToken?.toString();
          return { ...(jwtToken && { Authorization: `Bearer ${jwtToken}` }) };
        },
      },
      REST: {
        headers: async ({ apiName }) => {
          if (apiName === "auth") {
            // Check for SSO token first
            const ssoToken = localStorage.getItem('sso_token');
            if (ssoToken) {
              return { Authorization: `Bearer ${ssoToken}` } as any;
            }
            // Fallback to Cognito
            return {
              Authorization: `Bearer ${(await Auth.fetchAuthSession()).tokens?.idToken?.toString()}`,
            } as any;
          }
          return { "X-Api-Key": "1" } as any;
        },
        retryStrategy: { strategy: "no-retry" },
      },
    },
  }
);

cognitoUserPoolsTokenProvider.setKeyValueStorage(
  new CookieStorage({
    domain: (() => { const d = import.meta.env.VITE_APP_DOMAIN ?? "equalify.uic.edu"; return location.hostname.endsWith(d) ? d : location.hostname; })(),
    secure: false,
    sameSite: "lax",
  })
);

const router = createBrowserRouter([
  {
    path: "",
    element: <Navigation />,
    children: [
      { path: "", element: <Home /> },
      { path: "login", element: <Login /> },
      { path: "signup", element: <Signup /> },
      { path: "sso", element: <SsoCallback /> },
      { path: "audits", element: <Audits /> },
      { path: "audits/:auditId", element: <Audit /> },
      { path: "shared/:auditId", element: <Audit /> },
      { path: "shared/:auditId/:blockerId", element: <Blocker /> },
      { path: "audits/build", element: <BuildAudit /> },
      { path: "quick-scans", element: <QuickScans /> },
      { path: "quick-scans/:auditId", element: <Audit /> },
      { path: "tags/:tagId", element: <TagReport /> },
      { path: "logs", element: <Logs /> },
      { path: "log/:logId", element: <Log /> },
      { path: "account", element: <Account /> },
      { path: "logout", element: <Logout /> },
    ],
    errorElement: (
      <>
        <Navigation />
        <Link
          to="/"
          className="absolute top-[calc(50%_-_100px)] left-[calc(50%_-_200px)] text-text text-center w-[400px] hover:opacity-50"
        >
          404 - Page not found!
        </Link>
      </>
    ),
  },
]);

import { MsalProvider } from '@azure/msal-react';

// Icons are decoration next to text that already says what they mean, so
// hide them from screen readers everywhere. Without this, each inline SVG is
// an unlabelled image: VoiceOver read headings such as the Audit Builder's
// "General Info" as an image followed by the text. An icon that has to be
// read out on its own can pass aria-hidden={false} and its own label.
const ICON_DEFAULTS = { attr: { "aria-hidden": true, focusable: "false" as const } };

export const App = () => {
  const { announceMessage } = useGlobalStore();
  return (
  <MsalProvider instance={msalInstance}>
      <div aria-live="assertive" aria-atomic className="sr-only">
        {announceMessage}
      </div>
      <IconContext.Provider value={ICON_DEFAULTS}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </IconContext.Provider>
      <Toaster
        theme="dark"
      />
  </MsalProvider>
  );
};
