const express = require('express');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');


const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });


// Serve static files from /public
app.use(express.static(path.join(__dirname, 'public')));


wss.on('connection', function connection(ws) {
console.log('Client connected');


ws.on('message', function incoming(message) {
// Broadcast received message to all connected clients
wss.clients.forEach(function each(client) {
if (client.readyState === WebSocket.OPEN) {
client.send(message);
}
});
});


ws.on('close', () => console.log('Client disconnected'));
});


const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0',() => {
console.log(`Server listening on http://localhost:${PORT}`);
});