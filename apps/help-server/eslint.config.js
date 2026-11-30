//  @ts-check

import storybook from 'eslint-plugin-storybook'
import sharedConfig from '@repo/eslint-config'

export default [...sharedConfig, ...storybook.configs['flat/recommended']]
