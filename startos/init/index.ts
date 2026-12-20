import { actions } from '../actions'
import { restoreInit } from '../backups'
import { dependencies } from '../dependencies'
import { setInterfaces } from '../interfaces'
import { sdk } from '../sdk'
import { versionGraph } from '../versions'
import { generateMintSeed } from './generateMintSeed'
import { lightningBackend } from './lightningBackend'
import { seedFiles } from './seedFiles'
import { watchAdminPassword } from './watchAdminPassword'

export const init = sdk.setupInit(
  restoreInit,
  versionGraph,
  seedFiles,
  setInterfaces,
  actions,
  // After actions, so its tasks name registered actions; before dependencies.
  lightningBackend,
  dependencies,
  generateMintSeed,
  watchAdminPassword,
)

export const uninit = sdk.setupUninit(versionGraph)
