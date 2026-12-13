import { crearApp } from "./app.js";

const app = crearApp();
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(
    `Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`
  );
});
