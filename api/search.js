import fs from "fs";
import path from "path";

export default function handler(req, res) {
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: "Missing query" });
  }

  try {
    const filePath = path.join(process.cwd(), "carrefour_full.json");
    const raw = fs.readFileSync(filePath);
    const data = JSON.parse(raw);

    const results = data
      .filter(p =>
        p.name.toLowerCase().includes(q.toLowerCase())
      )
      .filter(p => p.available)
      .sort((a, b) => a.price - b.price)
      .slice(0, 8);

    res.status(200).json(results);

  } catch (error) {
    res.status(500).json({ error: "Error reading data" });
  }
}