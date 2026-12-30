import { PartySocket } from "partysocket";
import { supabase } from "../supabase";
import {
  CLOSE_CODES,
  PROTOCOL_VERSION,
  type ClientMessage,
  type ServerMessage,
} from "./protocol";

/** Adresa serverului live. Cât timp lipsește, lobby-ul e închis. */
export const LIVE_URL = import.meta.env.VITE_LIVE_URL as string | undefined;

export type LiveStatus =
  | "connecting"
  | "online"
  | "signed_out" // contul nu mai e valid: login din nou
  | "outdated" // pagina e mai veche decât serverul: reîncărcare
  | "match_gone"; // meciul nu există sau s-a încheiat de mult

interface RoomOptions {
  party: string;
  room: string;
  onStatus: (status: LiveStatus) => void;
  onMessage: (message: ServerMessage) => void;
}

export interface LiveRoom {
  send: (message: Exclude<ClientMessage, { t: "auth" }>) => void;
  /** Serverul recitește profilul, de exemplu după schimbarea bazei. */
  renew: () => void;
  close: () => void;
}

/** Intră într-o cameră live. Se reconectează singură și reînnoiește token-ul. */
export function joinRoom({ party, room, onStatus, onMessage }: RoomOptions): LiveRoom {
  const socket = new PartySocket({ host: LIVE_URL as string, party, room });
  let entered = false;
  let refusals = 0;
  let done = false;

  function stop(status?: LiveStatus) {
    if (done) return;
    done = true;
    listener.subscription.unsubscribe();
    socket.close();
    if (status) onStatus(status);
  }

  async function authenticate() {
    // getSession reînnoiește singur un token expirat (ex.: laptop trezit din somn).
    const { data } = await supabase.auth.getSession();
    if (done || socket.readyState !== WebSocket.OPEN) return;
    if (!data.session) return stop("signed_out");
    socket.send(JSON.stringify({ t: "auth", token: data.session.access_token, v: PROTOCOL_VERSION }));
  }

  const { data: listener } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") stop("signed_out");
    // Supabase cere să nu-i apelăm funcțiile direct din acest callback.
    else if (event === "TOKEN_REFRESHED" && entered) setTimeout(() => void authenticate());
  });

  socket.addEventListener("open", () => void authenticate());
  socket.addEventListener("message", (event) => {
    if (done) return;
    const message = JSON.parse(event.data as string) as ServerMessage;
    if (message.t === "error") return; // urmează închiderea, cu același motiv
    if (!entered) {
      entered = true;
      refusals = 0;
      onStatus("online");
    }
    onMessage(message);
  });
  socket.addEventListener("close", (event) => {
    if (done) return;
    entered = false;
    if (event.code === CLOSE_CODES.outdated || event.code === CLOSE_CODES.bad_message) return stop("outdated");
    if (event.code === CLOSE_CODES.match_gone) return stop("match_gone");
    // Primul refuz poate fi un token expirat între timp; al doilea la rând e definitiv.
    if (event.code === CLOSE_CODES.unauthorized && ++refusals > 1) return stop("signed_out");
    onStatus("connecting");
  });

  return {
    send: (message) => {
      if (entered) socket.send(JSON.stringify(message));
    },
    renew: () => {
      if (entered) void authenticate();
    },
    close: () => stop(),
  };
}
