import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

const config: ForgeConfig = {
  // Every user-visible identifier here is deliberately bland. The public brand is
  // Riposta; the installed artifact is "Notes". Nothing that ships to disk — exe
  // name, bundle id, file properties — may carry the brand, or the disguise is
  // pointless. See BRAND.md § Name architecture.
  packagerConfig: {
    asar: true,
    name: 'Notes',
    executableName: 'Notes',
    appBundleId: 'com.notes.app',
    appCopyright: 'Copyright © 2026',
    icon: './assets/icon', // Forge appends .ico / .icns
    // Without this the exe's Properties → Details tab reads "Electron".
    win32metadata: {
      CompanyName: 'Notes',
      FileDescription: 'Notes',
      ProductName: 'Notes',
      OriginalFilename: 'Notes.exe',
      InternalName: 'Notes',
    },
  },
  rebuildConfig: {},
  makers: [
    // Squirrel's `name` must be a valid identifier — no spaces.
    new MakerSquirrel({
      name: 'Notes',
      setupExe: 'Notes-Setup.exe',
      setupIcon: './assets/icon.ico',
    }),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'src/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
