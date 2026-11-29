import js from "@eslint/js";
import react from "@eslint-react/eslint-plugin";
import tailwind from "eslint-plugin-better-tailwindcss";
import boundaries from "eslint-plugin-boundaries";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import vibelang from "vibelang/eslint";
import { vibestackConfig } from "vibestack/eslint";

export default vibestackConfig({
  root: import.meta.dirname,
  ignores: ["**/*.d.vibe.ts"],
  design: "packages/design-system",
  plugins: { js, tseslint, vibelang, react, reactHooks, boundaries, tailwind },
  extra: [{
    files: ["packages/cli/src/**/*.ts"],
    rules: {
      "boundaries/dependencies": ["error", {
        default: "disallow",
        policies: [
          { from: { element: { type: "package" } }, allow: { to: { element: { type: "package", captured: { name: "{{ from.element.captured.name }}" } } } } },
          { from: { element: { type: "package", captured: { name: "cli" } } }, allow: { to: { element: { type: "package", captured: { name: "app" } } } } },
        ],
      }],
    },
  }],
  commented: {
    "packages/ui/.storybook/preview.ts": 1, "packages/ui/src/components/Button.meta.tsx": 4, "packages/ui/src/components/Button.tsx": 1,
    "packages/ui/src/components/Card.meta.tsx": 1, "packages/ui/src/components/Dialog.meta.tsx": 2,
    "packages/ui/src/lib/cn.ts": 2, "packages/ui/vite.config.ts": 1, "packages/ui/vitest.config.ts": 1,
  },
});
