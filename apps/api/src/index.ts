
import express from "express";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    estado: "ok",
    mensaje: "API de SeñaCasa funcionando correctamente"
  });
});

app.listen(PORT, () => {
  console.log(
    `Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`
  );
});
