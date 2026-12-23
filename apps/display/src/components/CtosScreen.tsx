import { useEffect, useRef, useState } from "react";
import type { CtosScreenView } from "@smartcampus/faculty-local";
import { t } from "../lib/i18n";

/**
 * The wordmark of ctOS, drawn here so it needs no file. Its letters are cut out of the block, so the colour is the one of
 * the surrounding text (`currentColor`) and the small diamond is the accent.
 */
function CtosMark() {
  return (
    <svg className="ctos-mark" viewBox="0 0 204 52" role="img" aria-label={t("ctOS")}>
      <mask id="ctos-cut">
        <path d="M10 0H120V52H0V10Z" fill="#fff" />
        <g transform="translate(65 6)" fill="none" stroke="#000" strokeWidth="8">
          <path d="M22 14H10a6 6 0 0 0-6 6v10a6 6 0 0 0 6 6h12" />
          <path d="M34 2v28a6 6 0 0 0 6 6h8M27 14h20" />
        </g>
        <path d="M22 26h32" stroke="#000" strokeWidth="3" />
        <path d="M17 19l7 7-7 7-7-7z" fill="#000" />
      </mask>
      <path d="M10 0H120V52H0V10Z" fill="currentColor" mask="url(#ctos-cut)" />
      <path d="M17 22.5l3.5 3.5-3.5 3.5-3.5-3.5z" fill="currentColor" />
      <g transform="translate(130 6)" fill="none" stroke="currentColor" strokeWidth="8">
        <rect x="4" y="4" width="24" height="32" rx="7" />
        <path d="M68 4H49a6 6 0 0 0-6 6v4a6 6 0 0 0 6 6h12a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6H41" />
      </g>
    </svg>
  );
}

/** The two icons of the emergency screens of the robot: a closed padlock for the lockdown, a cut chain for the isolation of the AI network. */
const ICONS = {
  lockdown: "M18,8h-1V6c0,-2.76 -2.24,-5 -5,-5S7,3.24 7,6v2H6c-1.1,0 -2,0.9 -2,2v10c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2V10c0,-1.1 -0.9,-2 -2,-2zM12,17c-1.1,0 -2,-0.9 -2,-2s0.9,-2 2,-2 2,0.9 2,2 -0.9,2 -2,2zM15.1,8H8.9V6c0,-1.71 1.39,-3.1 3.1,-3.1 1.71,0 3.1,1.39 3.1,3.1v2z",
  shutdown: "M17,7h-4v1.9h4c1.71,0 3.1,1.39 3.1,3.1 0,1.43 -0.98,2.63 -2.31,2.98l1.46,1.46C20.88,15.61 22,13.95 22,12c0,-2.76 -2.24,-5 -5,-5zM2,4.27l3.11,3.11C3.29,8.12 2,9.91 2,12c0,2.76 2.24,5 5,5h4v-1.9H7c-1.71,0 -3.1,-1.39 -3.1,-3.1 0,-1.59 1.21,-2.9 2.76,-3.07L8.73,11H8v2h2.73L13,15.27V17h1.73l4.01,4L20,19.74 3.27,3 2,4.27zM16,11h-1.37l1.37,1.37V11z",
} as const;

function HudIcon({ alarm }: { alarm: CtosScreenView["alarm"] }) {
  const path = alarm === "lockdown" ? ICONS.lockdown : alarm === "shutdown" ? ICONS.shutdown : null;
  if (!path) return null;
  return (
    <svg className="ctos-icon" viewBox="0 0 24 24" aria-hidden>
      <path d={path} fill="currentColor" />
    </svg>
  );
}

/** A video that has not drawn a frame for this long is not showing anything new. */
const VIDEO_STALE_MS = 1500;

/**
 * A live source over a direct link. The picture sent alongside is shown until the video has really drawn frames, and again whenever it
 * stops: a track exists from the moment the link is answered, long before (or without) any video arriving, and an empty video
 * element must never cover the pictures that do. The video is muted (a screen has its own sounds).
 */
function LiveSource({ stream, frame }: { stream: MediaStream | null; frame: string | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || !stream) return setPlaying(false);
    video.srcObject = stream;
    let lastFrameAt = 0;
    let handle = 0;
    // A browser that cannot tell when a frame is drawn is asked when the playing time moves, which it does for every new frame.
    const exact = typeof video.requestVideoFrameCallback === "function";
    const onFrame = () => {
      lastFrameAt = Date.now();
      if (exact) handle = video.requestVideoFrameCallback(onFrame);
    };
    if (exact) handle = video.requestVideoFrameCallback(onFrame);
    else video.addEventListener("timeupdate", onFrame);
    const timer = window.setInterval(() => setPlaying(Date.now() - lastFrameAt < VIDEO_STALE_MS), 400);
    return () => {
      if (exact) video.cancelVideoFrameCallback(handle);
      else video.removeEventListener("timeupdate", onFrame);
      window.clearInterval(timer);
    };
  }, [stream]);
  return (
    <>
      {frame ? <img className="ctos-media" src={frame} alt="" /> : !playing && <div className="ctos-wait">{t("Waiting for the picture…")}</div>}
      {stream && <video ref={ref} className="ctos-media" style={{ opacity: playing ? 1 : 0 }} autoPlay muted playsInline />}
    </>
  );
}

/** A picture, a video or the latest frame of a live source, filling the panel. Nothing until the file or the first frame is there. */
function Picture({ screen, frame, stream }: { screen: CtosScreenView; frame: string | null; stream: MediaStream | null }) {
  if (screen.kind === "live") return <LiveSource stream={stream} frame={frame} />;
  if (!screen.mediaUrl) return null;
  return screen.kind === "video" ? <video className="ctos-media" src={screen.mediaUrl} autoPlay loop muted playsInline /> : <img className="ctos-media" src={screen.mediaUrl} alt="" />;
}

/**
 * A screen of ctOS over the board. The board stays visible around it: the box has a margin of about a fifth of the screen on
 * every side, and the logo of ctOS with the name of the tab sits outside it at the top right, where the margin leaves room.
 * What an AI drew is shown as lines on a page whose points are shares of its width and height.
 */
export function CtosScreen({ screen, frame = null, stream = null }: { screen: CtosScreenView; frame?: string | null; stream?: MediaStream | null }) {
  return (
    <div className={`ctos-overlay ctos-${screen.kind}${screen.fullscreen ? " ctos-full" : ""}`} role="dialog" aria-label={screen.tab}>
      <div className="ctos-frame">
        <div className="ctos-tab">
          <span className="ctos-tab-name">{screen.tab}</span>
          <CtosMark />
        </div>
        <div className="ctos-panel">
          {["tl", "tr", "bl", "br"].map((corner) => (
            <span key={corner} className={`ctos-bracket ${corner}`} aria-hidden />
          ))}
          <Picture screen={screen} frame={frame} stream={stream} />
          <svg className="ctos-canvas" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden>
            {screen.strokes.map((stroke, index) => (
              <polyline
                key={index}
                points={stroke.points.map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {screen.header && (
            <div className="ctos-header">
              <b>{screen.header.name}</b>
              {screen.header.info && <span>{screen.header.info}</span>}
              {screen.header.location && <span className="ctos-where">{screen.header.location}</span>}
            </div>
          )}
          {(screen.title || screen.lines.length > 0) && (
            <div className="ctos-text">
              {screen.title && (
                <div className="ctos-title">
                  {screen.kind === "emergency" && <HudIcon alarm={screen.alarm} />}
                  <h2>{screen.title}</h2>
                  {screen.kind === "emergency" && <HudIcon alarm={screen.alarm} />}
                </div>
              )}
              {screen.lines.map((line, index) =>
                screen.kind === "emergency" && index === 0 ? (
                  // The first line of an emergency sits in a red box between two slashes, as on the robot.
                  <p key={index} className="ctos-tag">
                    <b aria-hidden>{"//"}</b>
                    <span>{line}</span>
                    <b aria-hidden>{"//"}</b>
                  </p>
                ) : (
                  <p key={index}>{line}</p>
                ),
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
