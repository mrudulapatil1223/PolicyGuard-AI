import ts from "typescript-eslint";
export default [
  {
    ignores: [
      ".python/**",
      ".venv/**",
      ".npm-cache/**",
      "reports/**",
      "test-results/**",
    ],
  },
  ...ts.configs.recommended,
];
