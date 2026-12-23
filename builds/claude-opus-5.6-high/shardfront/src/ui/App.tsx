import { Component, useEffect, type ReactNode } from 'react';
import type { Game } from '../app-shell/game';
import { useStore } from '../app-shell/store';
import { GameCtx, useGame } from './ctx';
import { DevPanel } from './DevPanel';
import { Hud } from './Hud';
import { PostGame } from './Post';
import { Archive, Credits, MainMenu, Pause, Replays, SettingsScreen, Setup } from './Screens';

class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' };
  static getDerivedStateFromError(e: unknown): { error: string } { return { error: e instanceof Error ? e.message : String(e) }; }
  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return <Trouble title="The interface stopped working" text={`${this.state.error}. Your saved matches are safe. Reload to continue.`} />;
  }
}
function Trouble({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="modal solid" role="alertdialog" aria-label={title}><div className="panel pad pausebox"><h1>{title}</h1><p>{text}</p>{action}<button className="primary" onClick={() => location.reload()}>Reload</button></div></div>;
}

function Body() {
  const game = useGame();
  const ui = useStore(game.ui);
  useEffect(() => {
    if (!ui.notice || ui.pause) return;
    const t = setTimeout(() => game.ui.patch({ notice: '' }), 9000);
    return () => clearTimeout(t);
  }, [ui.notice, ui.pause, game]);
  useEffect(() => {
    // Escape walks back through menu screens.
    const f = (e: KeyboardEvent) => { if (e.code === 'Escape' && ['setup', 'archive', 'replays', 'settings', 'credits'].includes(game.ui.get().screen)) { e.preventDefault(); game.go('menu'); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [game]);
  const S = { menu: MainMenu, setup: Setup, archive: Archive, replays: Replays, settings: SettingsScreen, credits: Credits, game: Hud, post: PostGame }[ui.screen];
  return (
    <>
      {ui.screen !== 'game' && <div className={`veil ${ui.screen}`} />}
      <S />
      {ui.screen === 'game' && ui.pause && <Pause />}
      {game.dev && <DevPanel />}
      {ui.notice && <div className={`notice ${ui.screen === 'game' ? 'top' : ''}`} role="status">{ui.notice}<button aria-label="Dismiss" onClick={() => game.ui.patch({ notice: '' })}>×</button></div>}
      {ui.gpu === 'lost' && <div className="modal" role="alert"><div className="panel pad pausebox"><h1>Graphics connection lost</h1><p>The browser reset the graphics device. The match is paused and still in memory. Restoring…</p></div></div>}
      {ui.gpu === 'stuck' && <Trouble title="Graphics did not come back" text="The match simulation is intact, but the browser has not returned the graphics device. Close other heavy tabs, then reload. This match will not be saved." />}
      {ui.fatal && <Trouble title="The match simulation stopped" text={`${ui.fatal} Settings and past matches are safe.`} action={<button onClick={() => { game.ui.patch({ fatal: '' }); game.leave(); }}>Return to menu</button>} />}
    </>
  );
}

export function App({ game }: { game: Game }) {
  return <GameCtx.Provider value={game}><Boundary><Body /></Boundary></GameCtx.Provider>;
}
