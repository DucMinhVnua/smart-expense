import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", ".codex/**", "next-env.d.ts", "out/**"] },
  ...next,
  ...typescript,
];

export default config;
