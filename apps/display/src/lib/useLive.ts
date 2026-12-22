import { useEffect, useRef, useState } from "react";
import { emptyViewState, type LiveMessage, type PageMessage, type ViewState } from "@smartcampus/faculty-local";

const RECONNECT_MS = 1_000;

/**
 * The state the local agent pushes over `ws://localhost/live`. The page only listens: it never sends anything, holds
 * no key and does not know the server's address. When the agent restarts the last state stays on screen.
 */
export function useLive(onAudio: (m: Extract<LiveMessage, { type: "audio" }>) => void, onLive: (m: Extract<LiveMessage, { type: "live" }>) => void = () => undefined, onFrame: (m: Extract<LiveMessage, { type: "frame" }>) => void = () => undefined, onRtc: (m: Extract<LiveMessage, { type: "rtc" }>) => void = () => undefined): { state: ViewState; connected: boolean; send: (message: PageMessage) => void } {
  const [state, setState] = useState<ViewState>(emptyViewState);
  const [connected, setConnected] = useState(false);
  const audio = useRef(onAudio);
  audio.current = onAudio;
  const live = useRef(onLive);
  live.current = onLive;
  const frame = useRef(onFrame);
  frame.current = onFrame;
  const rtc = useRef(onRtc);
  rtc.current = onRtc;
  const socketRef = useRef<WebSocket | null>(null);
  const build = useRef<string | null>(null);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const open = () => {
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${location.host}/live`);
      socketRef.current = socket;
      socket.onopen = () => setConnected(true);
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as LiveMessage;
          if (message.type === "state") {
            // A new agent comes with new page code: reload once, so a kiosk left open for days is never behind its agent.
            if (message.build && build.current && build.current !== message.build) return location.reload();
            if (message.build) build.current = message.build;
            setState(message.state);
          }
          else if (message.type === "audio") audio.current(message);
          else if (message.type === "live") live.current(message);
          else if (message.type === "frame") frame.current(message);
          else if (message.type === "rtc") rtc.current(message);
        } catch {
          // a message that does not parse is ignored: the page keeps what it has
        }
      };
      socket.onclose = () => {
        setConnected(false);
        if (!closed) timer = setTimeout(open, RECONNECT_MS);
      };
    };
    open();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      socket?.close();
    };
  }, []);

  const send = (message: PageMessage) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(message));
  };
  return { state, connected, send };
}
