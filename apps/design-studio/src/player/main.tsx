import { createRoot } from 'react-dom/client'
import type { PlayData } from './play-data'
import { Player } from './player'
import './player.css'

const root = document.getElementById('root')
const data = JSON.parse(
  document.getElementById('play-data')?.textContent ?? 'null',
) as PlayData | null

if (root && data) createRoot(root).render(<Player data={data} />)
