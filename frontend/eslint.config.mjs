import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const clientBoundaryRule = {
  meta: {
    type: "problem",
    docs: {
      description: "Prevent importing server-side modules in client components",
    },
    schema: [],
  },
  create(context) {
    let isClientComponent = false;
    return {
      Program(node) {
        const sourceCode = context.sourceCode || context.getSourceCode();
        isClientComponent =
          node.directives?.some((d) => d.value?.value === "use client") ||
          /['"]use client['"]/.test(sourceCode.text);
      },
      ImportDeclaration(node) {
        if (!isClientComponent) return;
        const source = node.source.value;
        if (
          source.startsWith("@/server/clients/") ||
          /^@\/features\/[^/]+\/server\//.test(source)
        ) {
          context.report({
            node,
            message: `Importing server-only module "${source}" is not allowed in client components.`,
          });
        }
      },
    };
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    plugins: {
      "client-boundary": {
        rules: {
          "no-server-imports": clientBoundaryRule,
        },
      },
    },
    rules: {
      "client-boundary/no-server-imports": "error",
    },
  },
]);

export default eslintConfig;
