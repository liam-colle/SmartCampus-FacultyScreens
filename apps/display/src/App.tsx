import { VolumeX, WifiOff } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRtcReceiver } from "./lib/rtcReceiver";
import { showsBoard, visibleEndNotice, type LiveMessage, type PageMessage } from "@smartcampus/faculty-local";
import { CtosScreen } from "./components/CtosScreen";
import { EmergencyScreen } from "./components/Emergency";
import { EndNotice } from "./components/EndNotice";
import { FallbackBoundary } from "./components/FallbackBoundary";
import { Enrolling } from "./components/Enrolling";
import { Header } from "./components/Header";
import { Scene } from "./components/Scene";
import { alarmLevel, createAlarm } from "./lib/alarm";
import { ctosAlarmFor } from "./lib/ctosAlarm";
import { SilenceProvider } from "./lib/silence";
import { onUrgentSound, playSound, silenceSounds, soundBlocked, subscribeBlocked } from "./lib/sounds";
import { createLivePlayer } from "./lib/liveVoice";
import { useLive } from "./lib/useLive";
import { useNow } from "./lib/useNow";
import { useRotation } from "./lib/useRotation";
import { useTheme } from "./lib/useTheme";
import { setLocale, t } from "./lib/i18n";

const inWindow = (w: { enabled: boolean; from: string; to: string }, at: Date) => {
  if (!w.enabled) return false;
  const m = at.getHours() * 60 + at.getMinutes();
  const t = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  return t(w.from) <= t(w.to) ? m >= t(w.from) && m < t(w.to) : m >= t(w.from) || m < t(w.to);
};

/** Said on the screen when the browser keeps sound from it, so a silent alarm is never a mystery. The kiosk is never in that state. */
function SoundNotice() {
  const blocked = useSyncExternalStore(subscribeBlocked, soundBlocked);
  return blocked ? (
    <div className="sound-notice" role="alert">
      <VolumeX aria-hidden />{t("Sound is blocked by the browser. Touch the screen to turn it on.")}</div>
  ) : null;
}

export function App() {
  return (
    <>
      <Screen />
      <SoundNotice />
    </>
  );
}

function Screen() {
  const alarm = useRef(createAlarm());
  // Whoever is speaking (an emergency read-out or a live announcement) is heard over the alarm, which steps back meanwhile.
  const speakers = useRef(new Set<string>());
  const duckFor = (who: string, speaking: boolean) => {
    if (speaking) speakers.current.add(who);
    else speakers.current.delete(who);
    alarm.current.duck(speakers.current.size > 0);
  };
  const livePlayer = useRef<ReturnType<typeof createLivePlayer> | undefined>(undefined);
  livePlayer.current ??= createLivePlayer((speaking) => duckFor("live", speaking));
  // The latest picture of a live ctOS screen. It is a data URL, so the browser keeps no file of it.
  const [frame, setFrame] = useState<{ screenId: string; src: string } | null>(null);
  // WebRTC to a live ctOS screen: the answer goes up through the same socket the page listens on.
  const sendRef = useRef<(message: PageMessage) => void>(() => undefined);
  const rtc = useRef<ReturnType<typeof createRtcReceiver> | undefined>(undefined);
  const [video, setVideo] = useState<{ screenId: string; stream: MediaStream } | null>(null);
  rtc.current ??= createRtcReceiver((message) => sendRef.current(message), setFrame, setVideo);
  const { state, connected, send } = useLive(
    (message: Extract<LiveMessage, { type: "audio" }>) => playSound(message.src, message.volume, message.urgent === true),
    (message) => {
      if (message.event === "start") livePlayer.current!.start(message.streamId);
      else if (message.event === "chunk") livePlayer.current!.chunk(message.streamId, message.data);
      else livePlayer.current!.end(message.streamId);
    },
    (message) => setFrame({ screenId: message.screenId, src: `data:image/jpeg;base64,${message.data}` }),
    (message) => rtc.current!.handle(message),
  );
  sendRef.current = send;
  // Before anything is drawn, so every string of this render is in the language of the campus.
  setLocale(state.locale);
  const now = useNow(state.clockOffsetMs);
  const page = useRotation(state.config, state.scenes, now);
  // While an emergency or its end notice is on screen the theme is off, except what it says about alerts (fonts, frame, corners, dark backgrounds).
  useTheme(state.theme, Boolean(state.emergency) || visibleEndNotice(state.endNotice, now) !== null);

  // The alarm follows the emergency: it starts when one appears and stops when it ends.
  const emergency = state.emergency;
  const alarmKey = emergency ? `${emergency.emergencyId}:${emergency.testMode}:${emergency.testVolume}` : "";
  // Nothing else may make a sound while it does: what plays stops, and nothing starts (see `lib/silence.tsx` for the tiles).
  useEffect(() => {
    silenceSounds(Boolean(emergency));
    return () => silenceSounds(false);
  }, [Boolean(emergency)]);
  // The read-out of the emergency itself is heard over the alarm: the alarm steps back while it speaks.
  useEffect(() => {
    onUrgentSound((speaking) => duckFor("urgent", speaking));
    return () => onUrgentSound(() => undefined);
  }, []);
  useEffect(() => {
    if (!emergency) return alarm.current.stop();
    const quiet = inWindow(state.audio.quietHours, new Date(Date.now() + state.clockOffsetMs));
    alarm.current.start(emergency.kind, alarmLevel(emergency, quiet));
    return () => alarm.current.stop();
  }, [alarmKey]);

  // A screen of ctOS may sound an alarm of its own while it is open. An emergency of the campus above has the alarm and wins.
  const ctosAlarm = state.ctosScreen?.alarm;
  const ctosVolume = state.ctosScreen?.alarmVolume;
  const ctosAlarmKey = !emergency && ctosAlarm ? `${state.ctosScreen!.screenId}:${ctosAlarm}:${ctosVolume ?? ""}` : "";
  useEffect(() => {
    if (!ctosAlarmKey) return;
    const quiet = inWindow(state.audio.quietHours, new Date(Date.now() + state.clockOffsetMs));
    const wanted = ctosAlarmFor(ctosAlarm, quiet, ctosVolume);
    if (!wanted) return;
    alarm.current.start(wanted.kind, wanted.level);
    return () => alarm.current.stop();
  }, [ctosAlarmKey]);

  if (state.phase === "enrolling" && state.enrollment) return <Enrolling enrollment={state.enrollment} />;

  const notice = visibleEndNotice(state.endNotice, now);
  if (notice) {
    const plain = <EndNotice notice={notice} config={state.config} />;
    return (
      <FallbackBoundary key={notice.shownAt} fallback={plain}>
        <EndNotice notice={notice} config={state.config} theme={state.theme} />
      </FallbackBoundary>
    );
  }

  // The header (logo, clock, weather) goes with the information board; a full-bleed picture or stream has none.
  const board = showsBoard(page.scene);
  const screen = (
    <div className={`screen ${board ? "page-board" : "page-media"}`}>
      {board && <Header config={state.config} logoUrl={state.logoUrl} weather={state.weather} now={now} />}
      <Scene scene={page.scene} state={state} now={now} />
      {(!state.online || !connected) && (
        <div className="offline" role="status">
          <WifiOff aria-hidden /> {connected ? t("Offline, showing the last known content") : t("Waiting for the screen agent")}
        </div>
      )}
    </div>
  );

  // An alert opens over the normal screen, which stays visible but blurred behind it, instead of replacing it.
  if (emergency) {
    const plain = <EmergencyScreen emergency={emergency} config={state.config} />;
    return (
      <>
        <div className="alert-backdrop" aria-hidden inert>
          <SilenceProvider value>{screen}</SilenceProvider>
        </div>
        <FallbackBoundary key={emergency.emergencyId} fallback={plain}>
          <EmergencyScreen emergency={emergency} config={state.config} theme={state.theme} />
        </FallbackBoundary>
      </>
    );
  }
  // A screen of ctOS opens over the board, and gives way to every alert of the campus above.
  if (state.ctosScreen) {
    return (
      <>
        {screen}
        <FallbackBoundary key={state.ctosScreen.screenId} fallback={null}>
          <CtosScreen screen={state.ctosScreen} frame={frame?.screenId === state.ctosScreen.screenId ? frame.src : null} stream={video?.screenId === state.ctosScreen.screenId ? video.stream : null} />
        </FallbackBoundary>
      </>
    );
  }
  return screen;
}
