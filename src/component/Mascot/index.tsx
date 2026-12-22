import { useEffect, useRef } from "react";
import logoUrl from "@/asset/logo.ico";
import { DISSOLVE_SECONDS } from "./dissolve";
import { INHALE_SECONDS } from "./pose";
import { createMascotScene, MascotScene } from "./scene";
import { MascotWrapper } from "./style";

const DEFAULT_SIZE = 150;
const FULL_LOOK = { dotSpacing: 2, dotRadius: 0.85, canvasRatio: 3 };
const COMPACT_LOOK = { dotSpacing: 1, dotRadius: 0.75, canvasRatio: 1.5 };
export const UNLOCK_SECONDS = INHALE_SECONDS + DISSOLVE_SECONDS;

type MascotProps = {
  size?: number;
  className?: string;
  // change it (e.g. a counter) to make the bird flinch
  shakeKey?: number;
  // turn it on to make the bird break into smoke
  isDissolving?: boolean;
  // for a small bird
  isCompact?: boolean;
  // the smoke opening, the cursor push, and the flap
  hasOpening?: boolean;
  isInteractive?: boolean;
  isFlapping?: boolean;
};

const Mascot = ({
  size = DEFAULT_SIZE,
  className,
  shakeKey = 0,
  isDissolving = false,
  isCompact = false,
  hasOpening = true,
  isInteractive = true,
  isFlapping = true,
}: MascotProps) => {
  const { dotSpacing, dotRadius, canvasRatio } = isCompact
    ? COMPACT_LOOK
    : FULL_LOOK;
  const canvasSize = size * canvasRatio;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const smokeCanvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<MascotScene | null>(null);
  const isFirstShakeKeyRef = useRef(true);

  // must stay the first effect: the ones below use the scene it creates
  useEffect(() => {
    const canvas = canvasRef.current;
    const smokeCanvas = smokeCanvasRef.current;
    if (!canvas || !smokeCanvas) {
      return;
    }
    const scene = createMascotScene({
      canvas,
      smokeCanvas,
      logoUrl,
      size,
      canvasSize,
      dotSpacing,
      dotRadius,
      hasOpening,
      isInteractive,
      isFlapping,
    });
    sceneRef.current = scene;
    scene?.start();

    return () => {
      scene?.stop();
      sceneRef.current = null;
    };
  }, [size, canvasSize, dotSpacing, dotRadius, hasOpening, isInteractive]);

  useEffect(() => {
    sceneRef.current?.setFlapping(isFlapping);
  }, [isFlapping]);

  useEffect(() => {
    if (isFirstShakeKeyRef.current) {
      isFirstShakeKeyRef.current = false;
      return;
    }
    if (!isDissolving) {
      sceneRef.current?.flinch();
    }
  }, [shakeKey]);

  useEffect(() => {
    if (isDissolving) {
      sceneRef.current?.dissolve();
    }
  }, [isDissolving]);

  return (
    <MascotWrapper className={className} style={{ width: size, height: size }}>
      <canvas
        ref={smokeCanvasRef}
        className="mascot-canvas"
        style={{ width: canvasSize, height: canvasSize }}
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="mascot-canvas"
        style={{ width: canvasSize, height: canvasSize }}
        aria-label="Keeper Agent"
        role="img"
      />
    </MascotWrapper>
  );
};

export default Mascot;
