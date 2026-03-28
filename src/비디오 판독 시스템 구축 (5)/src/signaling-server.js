// very-simple-signaling-server.js (Node.js, install ws: npm i ws)
const WebSocket = require("ws");
const wss = new WebSocket.Server({ port: 3000 });

/*
Simple behavior:
- Clients send {"type":"register","role":"phone"|"pc","roomId":"room1"}
- Server will forward messages (offer/answer/candidate) to other clients in same room
*/

const rooms = new Map();

wss.on("connection", (ws) => {
  console.log("New client connected");

  ws.on("message", (msgRaw) => {
    try {
      const msg = JSON.parse(msgRaw.toString());
      
      if (msg.type === "register") {
        ws.role = msg.role;
        ws.roomId = msg.roomId;
        
        if (!rooms.has(msg.roomId)) {
          rooms.set(msg.roomId, []);
        }
        
        rooms.get(msg.roomId).push(ws);
        ws.send(JSON.stringify({ type: "info", message: "registered" }));
        
        console.log(`Client registered: role=${msg.role}, roomId=${msg.roomId}`);
        return;
      }
      
      // Forward message to others in same room
      const peers = rooms.get(ws.roomId) || [];
      let forwarded = 0;
      
      for (const peer of peers) {
        if (peer !== ws && peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify(msg));
          forwarded++;
        }
      }
      
      console.log(`Forwarded ${msg.type} to ${forwarded} peer(s) in room ${ws.roomId}`);
      
    } catch (e) {
      console.warn("Bad message:", e);
    }
  });

  ws.on("close", () => {
    const r = ws.roomId;
    if (!r) return;
    
    const arr = rooms.get(r) || [];
    rooms.set(r, arr.filter((s) => s !== ws));
    
    console.log(`Client disconnected from room ${r}`);
    
    // Clean up empty rooms
    if (rooms.get(r)?.length === 0) {
      rooms.delete(r);
      console.log(`Room ${r} deleted (empty)`);
    }
  });

  ws.on("error", (err) => {
    console.error("WebSocket error:", err);
  });
});

console.log("Signaling server running on ws://localhost:3000");
console.log("Press Ctrl+C to stop");
