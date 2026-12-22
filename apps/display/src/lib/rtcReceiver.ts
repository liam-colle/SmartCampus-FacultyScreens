import type { LiveMessage, PageMessage } from "@smartcampus/faculty-local";

type Offer = Extract<LiveMessage, { type: "rtc"; event: "offer" }>;
export interface Picture {
  screenId: string;
  src: string;
}

/** How long the page waits for its own network addresses before it answers. There is no STUN server, so this is quick. */
const GATHER_MS = 1500;

/**
 * Takes the WebRTC data channel ctOS offers to a live screen. The pictures come straight from ctOS over UDP, so there is no
 * ICE server: both sides use their own addresses on the network. The two sides check each other's DTLS fingerprint,
 * which was only ever sent over the authenticated links, so nobody else can take part. Each message of the channel is one JPEG.
 */
export function createRtcReceiver(send: (message: PageMessage) => void, onPicture: (picture: Picture) => void, onVideo: (video: { screenId: string; stream: MediaStream } | null) => void = () => undefined) {
  const peers = new Map<string, RTCPeerConnection>();
  let shown: string | null = null;

  const show = (screenId: string, jpeg: ArrayBuffer) => {
    const src = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" }));
    if (shown) URL.revokeObjectURL(shown);
    shown = src;
    onPicture({ screenId, src });
  };

  const close = (castId: string) => {
    if (peers.has(castId)) onVideo(null);
    peers.get(castId)?.close();
    peers.delete(castId);
  };

  const offer = async (message: Offer) => {
    close(message.castId);
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      peers.set(message.castId, pc);
      pc.ondatachannel = (event) => {
        event.channel.binaryType = "arraybuffer";
        event.channel.onmessage = (frame) => {
          if (frame.data instanceof ArrayBuffer) show(message.screenId, frame.data);
        };
      };
      // Real video: the screen plays the track as it arrives.
      pc.ontrack = (event) => onVideo({ screenId: message.screenId, stream: event.streams[0] ?? new MediaStream([event.track]) });
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") peers.delete(message.castId);
      };
      await pc.setRemoteDescription({ type: "offer", sdp: message.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === "complete") return resolve();
        const done = () => { if (pc.iceGatheringState === "complete") { pc.removeEventListener("icegatheringstatechange", done); resolve(); } };
        pc.addEventListener("icegatheringstatechange", done);
        setTimeout(resolve, GATHER_MS);
      });
      send({ type: "rtc.answer", castId: message.castId, sdp: pc.localDescription?.sdp ?? "" });
    } catch (error) {
      close(message.castId);
      send({ type: "rtc.failed", castId: message.castId, reason: error instanceof Error ? error.message : "WebRTC failed" });
    }
  };

  return {
    handle(message: Extract<LiveMessage, { type: "rtc" }>) {
      if (message.event === "offer") void offer(message);
      else close(message.castId);
    },
    closeAll() {
      for (const id of [...peers.keys()]) close(id);
    },
  };
}
