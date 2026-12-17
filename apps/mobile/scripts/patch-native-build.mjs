/**
 * Windows-only build helper for the native Android project.
 *
 * React Native's generated CMake object paths can exceed MAX_PATH (260) when
 * the repo lives in a deep folder. This script:
 *   1. points AGP's CMake staging directory to a short path;
 *   2. limits the build to arm64-v8a (the ABI of modern Android phones).
 *
 * It edits generated files under android/, which are not versioned.
 *
 * Usage:
 *   node scripts/patch-native-build.mjs <app/build.gradle> <gradle.properties> [stagingDir] [abis]
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [gradlePath, propsPath, staging = 'C:/b', abis = 'arm64-v8a'] = process.argv.slice(2);
if (!gradlePath || !propsPath) {
  console.error('Informe o caminho de app/build.gradle e gradle.properties.');
  process.exit(1);
}

let gradle = readFileSync(gradlePath, 'utf8');
if (!gradle.includes('buildStagingDirectory')) {
  const next = gradle.replace(
    /(androidResources \{[\s\S]*?\n    \})/,
    `$1\n    externalNativeBuild {\n        cmake {\n            buildStagingDirectory "${staging}"\n        }\n    }`,
  );
  if (next === gradle) {
    console.error('Não encontrei o bloco androidResources para inserir o staging directory.');
    process.exit(1);
  }
  gradle = next;
  writeFileSync(gradlePath, gradle);
}

const props = readFileSync(propsPath, 'utf8').replace(/reactNativeArchitectures=.*/, `reactNativeArchitectures=${abis}`);
writeFileSync(propsPath, props);

console.log(`staging=${staging} abis=${abis} ok`);
