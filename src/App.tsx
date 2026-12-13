import { useCallback, useEffect, useRef, useState } from 'react';
import { EndModal } from './components/EndModal';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';
import { GameEngine } from './game/engine';
import type { HudSnapshot, UpgradeId } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1 for automated testing and quick launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const seedParam = params.get('seed');
      const parsedSeed = seedParam ? Number(seedParam) : undefined;
      engine.startNewRun(Number.isFinite(parsedSeed) ? parsedSeed : undefined);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStartNewRun = useCallback(() => {
    engineRef.current?.startNewRun();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.selectUpgrade(id);
  }, []);

  const handleTeleportRoom = useCallback((roomKey: string) => {
    engineRef.current?.teleportToRoom(roomKey);
  }, []);

  const handleSelectWeapon = useCallback((slotIndex: number) => {
    engineRef.current?.selectWeaponSlot(slotIndex);
  }, []);

  const handleToggleDamageNumbers = useCallback(() => {
    engineRef.current?.toggleDamageNumbers();
  }, []);

  const isPlaying = hud?.phase === 'playing';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090b10]">
      {/* Isolated Canvas mount */}
      <div className={`w-full h-full ${isPlaying ? 'cursor-none' : 'cursor-default'}`}>
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full"
        />
      </div>

      {/* Title Screen */}
      {hud?.phase === 'title' && <TitleScreen onStart={handleStartNewRun} />}

      {/* Active Playing HUD */}
      {hud && hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onTeleportRoom={handleTeleportRoom}
          onSelectWeapon={handleSelectWeapon}
          onToggleDamageNumbers={handleToggleDamageNumbers}
        />
      )}

      {/* Upgrade Selection Modal */}
      {hud?.phase === 'upgrade' && hud.upgradeChoices.length > 0 && (
        <UpgradeModal choices={hud.upgradeChoices} onSelect={handleSelectUpgrade} />
      )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStartNewRun}
          onTitle={handleReturnToTitle}
        />
      )}

      {/* Game Over / Victory Modal */}
      {hud && (hud.phase === 'gameover' || hud.phase === 'victory') && (
        <EndModal
          victory={hud.phase === 'victory'}
          stats={hud.runStats}
          onNewRun={handleStartNewRun}
          onTitle={handleReturnToTitle}
        />
      )}
    </div>
  );
}
