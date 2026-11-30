import type { Meta, StoryObj } from '@storybook/tanstack-react'
import Sidebar from './Sidebar'
import { sidebarStore } from '../store/sidebar-store'

const docs = [
  { slug: 'getting-started', title: 'Getting started' },
  { slug: 'plugins', title: 'Plugins' },
  { slug: 'skills', title: 'Skills' },
  { slug: 'hooks', title: 'Hooks' },
]

const meta = {
  title: 'Layout/Sidebar',
  component: Sidebar,
  parameters: { layout: 'fullscreen' },
  args: { docs },
  decorators: [
    (Story) => {
      sidebarStore.setState(() => ({ isOpen: true }))
      return <Story />
    },
  ],
} satisfies Meta<typeof Sidebar>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
