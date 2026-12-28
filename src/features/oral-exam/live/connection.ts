import { fromBase64, toBase64 } from "./audio";

/** What the Live API sends, as far as the examination uses it. */
interface ServerMessage {
  setupComplete?: unknown;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data?: string }; thought?: boolean }[] };
    generationComplete?: boolean;
    turnComplete?: boolean;
    interrupted?: boolean;
    inputTranscription?: { text?: string };
    interimInputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
  };
  toolCall?: { functionCalls?: { id?: string; name?: string; args?: Record<string, unknown> }[] };
  goAway?: unknown;
}

export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

interface Handlers {
  onAudio(pcm: Int16Array): void;
  onExaminerText(text: string): void;
  onStudentText(text: string, isInterim: boolean): void;
  onToolCall(call: ToolCall): void;
  /** Everything of this turn was sent. The turn itself lasts until it was heard. */
  onGenerated?(): void;
  onTurnComplete(): void;
  /** The server closes this connection soon. */
  onGoAway(): void;
  onClose(reason: string): void;
}

/**
 * Transcripts arrive in pieces that bring their own spaces, and sometimes with a remark of the
 * service in the place of words, such as "<no speech detected>" or "<!-- no further actions -->".
 */
export function joinTranscript(before: string, piece: string) {
  return (before + piece)
    .replace(/<!--.*?-->|<[a-z][a-z _-]*>/gi, " ")
    .replace(/\s+/g, " ")
    .trimStart();
}

const OPEN_TIMEOUT_MS = 12_000;

/** One connection to the live examiner. It lasts about 10 minutes at most. */
export class LiveConnection {
  private closed = false;

  private constructor(
    private socket: WebSocket,
    private handlers: Handlers,
  ) {}

  /** Resolves when the examiner is ready to listen. */
  static open(url: string, model: string, handlers: Handlers) {
    return new Promise<LiveConnection>((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.binaryType = "arraybuffer";
      const connection = new LiveConnection(socket, handlers);
      let isReady = false;
      const timer = setTimeout(() => fail("timeout"), OPEN_TIMEOUT_MS);
      const fail = (reason: string) => {
        clearTimeout(timer);
        connection.close();
        reject(new Error(reason));
      };
      // The other settings are locked in the token of the address.
      socket.onopen = () => socket.send(JSON.stringify({ setup: { model } }));
      socket.onclose = ({ code, reason }) => {
        if (!isReady) return fail(`${code} ${reason}`);
        if (connection.closed) return;
        connection.closed = true;
        handlers.onClose(`${code} ${reason}`);
      };
      socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
        if (connection.closed) return;
        const text = typeof data === "string" ? data : new TextDecoder().decode(data);
        let message: ServerMessage;
        try {
          message = JSON.parse(text) as ServerMessage;
        } catch {
          return;
        }
        if (message.setupComplete && !isReady) {
          isReady = true;
          clearTimeout(timer);
          resolve(connection);
        }
        connection.receive(message);
      };
    });
  }

  private receive({ serverContent, toolCall, goAway }: ServerMessage) {
    const { handlers } = this;
    if (serverContent) {
      const student = serverContent.inputTranscription?.text;
      if (student) handlers.onStudentText(student, false);
      const interim = serverContent.interimInputTranscription?.text;
      if (interim) handlers.onStudentText(interim, true);
      for (const part of serverContent.modelTurn?.parts ?? []) {
        if (part.inlineData?.data && !part.thought) {
          handlers.onAudio(fromBase64(part.inlineData.data));
        }
      }
      const examiner = serverContent.outputTranscription?.text;
      if (examiner) handlers.onExaminerText(examiner);
      if (serverContent.generationComplete) handlers.onGenerated?.();
      if (serverContent.turnComplete) handlers.onTurnComplete();
    }
    for (const call of toolCall?.functionCalls ?? []) {
      handlers.onToolCall({ id: call.id ?? "", name: call.name ?? "", args: call.args ?? {} });
    }
    if (goAway) handlers.onGoAway();
  }

  private send(message: unknown) {
    if (!this.closed && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  sendAudio(frame: Int16Array) {
    this.send({
      realtimeInput: { audio: { data: toBase64(frame), mimeType: "audio/pcm;rate=16000" } },
    });
  }

  /** The student said that the answer is finished, so there is no need to wait for silence. */
  endAudio() {
    this.send({ realtimeInput: { audioStreamEnd: true } });
  }

  /** A stage direction for the examiner, such as [start]. */
  sendCue(text: string) {
    this.send({
      clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true },
    });
  }

  /** Gives several calls the same answer. */
  answerTools(calls: ToolCall[], response: Record<string, unknown>) {
    this.send({
      toolResponse: { functionResponses: calls.map(({ id, name }) => ({ id, name, response })) },
    });
  }

  close() {
    this.closed = true;
    this.socket.onclose = null;
    this.socket.close();
  }
}
