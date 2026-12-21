import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Portability contract and import boundaries: docs/TECHNICAL_ARCHITECTURE.md.
const provider = {
  regex: "^(firebase|@google-cloud/|@aws-sdk/|@vercel/)",
  message: "No cloud provider SDK in src/ (portability contract).",
};

// Matches "@/server/x" and "../../server/x" alike.
const area = (path, message) => ({
  regex: `^(@/|(\\.\\.?/)+)${path}(/|$)`,
  message,
});

const app = area("app", "Nothing imports from app/.");
const server = area("server", "server/ is not available to browser code.");
const local = area("lib/local", "Only features/*/data uses the browser store.");
const components = area("components", "This layer must not depend on UI.");
const features = area("features", "Shared code must not depend on a feature.");
const featureUi = area(
  "(features/[^/]+/)?(components|hooks)",
  "This layer must not depend on UI.",
);
const pool = area("(server/)?(db/)?pool", "Use withUser() from server/db.");

// A later match replaces an earlier one, so each layer lists all its limits.
const layer = (files, patterns, ignores = []) => ({
  files,
  ignores,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [provider, ...patterns] },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name=/^NEXT_PUBLIC_/]",
          message: "NEXT_PUBLIC_* is fixed into the image at build time.",
        },
        {
          selector: "ExpressionStatement[directive='use server']",
          message: "Server Actions need state shared between instances.",
        },
      ],
    },
  },
  layer(["src/**/*.{ts,tsx}"], [pool]),
  layer(["src/app/api/health/**"], []),
  layer(["src/components/**"], [app, server, local, features]),
  layer(["src/lib/**"], [app, server, components, features]),
  layer(
    ["src/features/*/domain/**"],
    [
      {
        regex: "^@/(?!lib/dates(/|$))",
        message: "domain/ may import only lib/dates.",
      },
      {
        regex: "^(\\.\\./)+(data|components|hooks|app|server|features|lib/(?!dates))",
        message: "domain/ may import only lib/dates.",
      },
      {
        regex: "^(react|react-dom|next)(/|$)",
        message: "domain/ is plain TypeScript.",
      },
    ],
  ),
  layer(["src/features/*/data/**"], [app, server, featureUi]),
  layer(["src/features/*/{components,hooks}/**"], [app, server, local]),
  layer(
    ["src/server/**"],
    [
      app,
      components,
      local,
      pool,
      area("features/[^/]+/(?!domain(/|$))[^/]+", "server/ may import only a feature's domain."),
    ],
    ["src/server/db/**", "src/server/auth/**"],
  ),
  layer(
    ["src/server/{db,auth}/**"],
    [
      app,
      components,
      local,
      area("features/[^/]+/(?!domain(/|$))[^/]+", "server/ may import only a feature's domain."),
    ],
  ),
  globalIgnores([
    ".next/**",
    "dist/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
