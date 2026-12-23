import { createContext, useContext } from 'react';
import type { Game } from '../app-shell/game';

export const GameCtx = createContext<Game | null>(null);
export const useGame = (): Game => useContext(GameCtx)!;
export const Portrait = ({ type, className = '' }: { type: number; className?: string }) => {
  const src = useGame().icons.get(type);
  return src ? <img className={`portrait ${className}`} src={src} alt="" draggable={false} /> : <span className={`portrait ${className}`} />;
};
