const express = require("express");
const http = require("http");
const path = require("path");
const { createReadStream, statSync, watchFile } = require("fs");
const { open } = require("fs").promises;
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.resolve("./public")));

app.get("/", (req, res) => {
  return res.sendFile(path.resolve("./public/index.html"));
});

const LOG_FILE = "./log.txt";
let lastSize = 0;

try {
  lastSize = statSync(LOG_FILE).size;
} catch (err) {
  console.log("Log file doesn't exist yet, will be created");
}

async function readLastNLines(filePath, n, chunkSize = 1024) {
  const file = await open(filePath, "r");
  try {
    const stats = await file.stat();
    let fileSize = stats.size;
    let buffer = Buffer.alloc(chunkSize); 
    let position = fileSize;
    let lines = [];
    let leftover = "";

    while (position > 0 && lines.length <= n) {
      const readLength = Math.min(chunkSize, position);
      position -= readLength;

      await file.read(buffer, 0, readLength, position);
      const chunk = buffer.toString("utf8", 0, readLength);
      const parts = chunk + leftover;

      const splitLines = parts.split("\n");
      leftover = splitLines.shift();

      lines = splitLines.concat(lines);
    }

    if (leftover) {
      lines.unshift(leftover);
    }

    return lines.slice(-n).filter(line => line.trim() !== "");
  } catch (err) {
    console.error("Error reading last N lines:", err);
    return [];
  } finally {
    await file.close();
  }
}

// Watch for new log entries
watchFile(LOG_FILE, { interval: 1000 }, (curr, prev) => {
  if (curr.size > lastSize) {
    const stream = createReadStream(LOG_FILE, {
      start: lastSize,
      end: curr.size - 1,
      encoding: "utf8",
    });

    let newContent = "";
    stream.on("data", (chunk) => {
      newContent += chunk;
    });

    stream.on("end", () => {
      const lines = newContent.split("\n").filter(line => line.trim() !== "");
      lines.forEach(line => {
        console.log("Emitting new line:", line);
        io.emit("file-line", line);
      });
    });

    stream.on("error", (err) => {
      console.error("Error reading file stream:", err);
      io.emit("file-error", "Error reading file");
    });

    lastSize = curr.size;
  } else if (curr.size < prev.size) {
    // ✅ Handle log rotation or truncation
    console.log("Log file truncated or rotated, resetting...");
    lastSize = 0;
  }
});

// Handle client connections
io.on("connection", async (socket) => {
  console.log("User connected:", socket.id);

  try {
    const lines = await readLastNLines(LOG_FILE, 10); // ✅ Efficient custom tail
    socket.emit("init-lines", lines);
  } catch (err) {
    console.error("Error sending initial lines:", err);
    socket.emit("file-error", "Error reading file");
  }

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(3000, () => {
  console.log("Server is listening on port 3000");
});
