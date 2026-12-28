import { useCallback, useState } from 'react'
import { CommandPalette, RulesDrawer, Shell, Toast, useHotkeys } from './components/Shell'
import { CoolPage } from './pages/CoolPage'
import { DumpPage } from './pages/DumpPage'
import { HomePage } from './pages/HomePage'
import { SettingsPage } from './pages/SettingsPage'
import { WhoPage } from './pages/WhoPage'
import { StoreProvider, useStore } from './store'

function AppInner() {
  const { view } = useStore()
  const [rulesOpen, setRulesOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const openPalette = useCallback(() => setPaletteOpen(true), [])
  useHotkeys(openPalette)

  return (
    <>
      <Shell onOpenRules={() => setRulesOpen(true)} onOpenPalette={openPalette}>
        {view === 'home' ? <HomePage /> : null}
        {view === 'dump' ? <DumpPage /> : null}
        {view === 'cool' ? <CoolPage /> : null}
        {view === 'who' ? <WhoPage /> : null}
        {view === 'settings' ? <SettingsPage /> : null}
      </Shell>
      {rulesOpen ? <RulesDrawer onClose={() => setRulesOpen(false)} /> : null}
      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} /> : null}
      <Toast />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AppInner />
    </StoreProvider>
  )
}
