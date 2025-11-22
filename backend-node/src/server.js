import express from "express";
import cors from "cors";
import uploadRoutes from "./routes/upload.routes.js";
import parseRoutes from "./routes/parse.routes.js";
import processRoutes from "./routes/process.routes.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Node backend running!" });
});

app.use("/api", uploadRoutes);
app.use("/api/parse", parseRoutes);
app.use("/api/process", processRoutes);

app.listen(5001, () => {
  console.log("Node server running on http://localhost:5001");
});
