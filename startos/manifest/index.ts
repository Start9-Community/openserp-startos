import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'openserp',
  title: 'OpenSERP',
  license: 'MIT',
  packageRepo: 'https://github.com/Start9-Community/openserp-startos',
  upstreamRepo: 'https://github.com/karust/openserp',
  marketingUrl: 'https://openserp.org',
  donationUrl: null,
  description: { short, long },
  // OpenSERP keeps no application state; this volume holds the API password
  // (store.json) and is backed up. It is never mounted into a container.
  volumes: ['main'],
  images: {
    openserp: {
      source: {
        dockerBuild: {
          buildArgs: {
            OPENSERP: 'karust/openserp:0.8.22',
            HEADLESS_SHELL:
              'chromedp/headless-shell:stable@sha256:fe9b51771f64909f53ecc9386f2b459ffc671a829f780d8d55ae2b898ab2291f',
          },
        },
      },
      arch: ['x86_64', 'aarch64'],
    },
    mcp: {
      source: {
        dockerBuild: {
          workdir: 'mcp',
        },
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
  hardwareRequirements: { ram: 2 * 1024 ** 3 },
})
