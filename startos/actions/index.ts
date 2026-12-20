import { sdk } from '../sdk'
import { configureAdvanced } from './configureAdvanced'
import { configureFees } from './configureFees'
import { configureMintInfo } from './configureMintInfo'
import { configureOnchain } from './configureOnchain'
import { selectLightningBackend } from './selectLightningBackend'
import { setAdminPassword } from './setAdminPassword'
import { setLnbitsKey } from './setLnbitsKey'
import { showMintInfo } from './showMintInfo'

export const actions = sdk.Actions.of()
  .addAction(selectLightningBackend)
  .addAction(setLnbitsKey)
  .addAction(configureMintInfo)
  .addAction(configureFees)
  .addAction(configureOnchain)
  .addAction(configureAdvanced)
  .addAction(setAdminPassword)
  .addAction(showMintInfo)
