export type Variant = 'reference' | 'proposal'
export interface PageRef {
  kind: 'component' | 'screen'
  name: string
}

/**
 * The URL of a page file: a reference, or a proposal version (`a`, the default, is the proposal itself). `base` is where
 * the design/ folder is served.
 */
export const renderPath = (
  { kind, name }: PageRef,
  variant: Variant,
  version = 'a',
  base = '/render',
) => {
  const dir =
    variant === 'reference'
      ? kind === 'component'
        ? 'components'
        : 'screens'
      : kind === 'component'
        ? 'proposals'
        : 'proposals/screens'
  const suffix = variant === 'proposal' && version !== 'a' ? `.${version}` : ''
  return `${base}/${dir}/${name}${suffix}.html`
}
