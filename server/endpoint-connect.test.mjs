import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import WebSocket, { WebSocketServer } from "ws";

test("lobby endpoints with a root slash or explicit /ws reach the same upgrade route", async () => {
  const client = { PRPG: {}, URL };
  vm.runInNewContext(await readFile(new URL("../multiplayer.js", import.meta.url), "utf8"), client);
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0, path: "/ws" });
  await once(server, "listening");
  try {
    const host = "127.0.0.1:" + server.address().port;
    for (const input of ["http://" + host + "/", "ws://" + host + "/ws"]) {
      const socket = new WebSocket(client.PRPG.netURL(input));
      const closed = new Promise(resolve => socket.once("close", resolve));
      try {
        await once(socket, "open");
        assert.equal(socket.url, "ws://" + host + "/ws");
      } finally {
        socket.close();
        await closed;
      }
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
