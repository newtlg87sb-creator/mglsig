import { createServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";

const server = createServer();
const webSocketServer = new WebSocketServer({ server });

webSocketServer.on("connection", (client, request) => {
  const configuredVpsUrl = (process.env.CANDLE_VPS_URL || "").trim();
  if (!configuredVpsUrl) {
    client.close(1011, "CANDLE_VPS_URL is not configured");
    return;
  }

  let upstreamUrl;
  try {
    const vpsUrl = new URL(configuredVpsUrl);
    if (vpsUrl.protocol !== "http:" && vpsUrl.protocol !== "https:") {
      throw new Error("CANDLE_VPS_URL must use http:// or https://");
    }

    upstreamUrl = new URL("/ws/candles", vpsUrl);
    upstreamUrl.protocol = vpsUrl.protocol === "https:" ? "wss:" : "ws:";
    upstreamUrl.search = new URL(request.url, "http://localhost").search;
  } catch (error) {
    console.error("Invalid CANDLE_VPS_URL for WebSocket proxy:", error);
    client.close(1011, "Invalid upstream WebSocket URL");
    return;
  }

  const upstream = new WebSocket(upstreamUrl);
  const closeUpstream = () => {
    if (upstream.readyState === WebSocket.CONNECTING) upstream.terminate();
    else if (upstream.readyState === WebSocket.OPEN) upstream.close();
  };
  client.on("message", (data, isBinary) => {
    if (upstream.readyState === WebSocket.OPEN) {
      upstream.send(data, { binary: isBinary });
    }
  });
  client.on("close", closeUpstream);
  client.on("error", (error) => {
    console.error("Client WebSocket error:", error);
    closeUpstream();
  });

  upstream.on("message", (data, isBinary) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data, { binary: isBinary });
    }
  });
  upstream.on("close", () => {
    if (client.readyState === WebSocket.OPEN) {
      client.close(1011, "Upstream candle stream closed");
    }
  });
  upstream.on("error", (error) => {
    console.error("Upstream WebSocket error:", error);
    if (client.readyState === WebSocket.OPEN) {
      client.close(1011, "Upstream candle stream unavailable");
    }
  });
});

export default server;
