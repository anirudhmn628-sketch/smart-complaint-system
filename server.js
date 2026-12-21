const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));
app.use(express.static("."));

if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");
if (!fs.existsSync("complaints.json"))
  fs.writeFileSync("complaints.json", "[]");

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

function getScore(severity) {
  if (severity === "Critical") return 40;
  if (severity === "High") return 30;
  if (severity === "Medium") return 20;
  return 10;
}

// GET - SORTED BY PRIORITY
app.get("/api/complaints", (req, res) => {
  let data = JSON.parse(fs.readFileSync("complaints.json", "utf8"));
  data.sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));
  res.json(data);
});

// POST - SAME FIELDS AS YOUR FRONTEND
app.post("/api/complaints", upload.single("photo"), (req, res) => {
  const complaints = JSON.parse(fs.readFileSync("complaints.json", "utf8"));
  const severity = req.body.severity || "Medium";

  const newComplaint = {
    id:
      complaints.length === 0
        ? 1
        : Math.max(...complaints.map((c) => Number(c.id))) + 1,
    name: req.body.name,
    issueType: req.body.issueType,
    issueDesc: req.body.issueDesc,
    gps: req.body.gps || "",
    address: req.body.address || "",
    severity: severity,
    priorityScore: getScore(severity),
    photo: req.file ? "/uploads/" + req.file.filename : "",
    status: "Pending",
    date: new Date().toLocaleString(),
  };

  complaints.push(newComplaint);

  // Prioritise by severity: High first
  const order = { High: 1, Medium: 2, Low: 3 };
  complaints.sort(
    (a, b) => (order[a.severity] || 4) - (order[b.severity] || 4),
  );

  fs.writeFileSync("complaints.json", JSON.stringify(complaints, null, 2));
  res.json({ success: true, complaint: newComplaint });
});

const PORT = process.env.PORT || 3000;
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "frontend.html"));
});
// UPDATE STATUS - for Admin Update button
app.patch("/api/complaints/:id/status", (req, res) => {
  // If status is Resolved, delete it automatically
  if (req.body.status === "Resolved") {
    complaints = complaints.filter((c) => c.id != req.params.id);
  }

  fs.writeFileSync("complaints.json", JSON.stringify(complaints));
  complaints = JSON.parse(fs.readFileSync("complaints.json", "utf8"));
  const fs = require("fs");
  const DATA_FILE = "complaints.json";

  // Load on start
  let complaints = [];
  if (fs.existsSync(DATA_FILE)) {
    complaints = JSON.parse(fs.readFileSync(DATA_FILE));
  }

  // Save function
  function saveComplaints() {
    fs.writeFileSync(DATA_FILE, JSON.stringify(complaints, null, 2));
  }
  const id = parseInt(req.params.id);
  const c = complaints.find((x) => Number(x.id) === id);
  if (!c) return res.status(404).json({ success: false });
  c.status = req.body.status;
  fs.writeFileSync("complaints.json", JSON.stringify(complaints, null, 2));
  res.json({ success: true });
});
// DELETE ONE COMPLAINT - for Admin Delete button
app.delete("/api/complaints/:id", (req, res) => {
  let complaints = JSON.parse(fs.readFileSync("complaints.json", "utf8"));
  const id = parseInt(req.params.id);
  complaints = complaints.filter((c) => Number(c.id) !== id);
  fs.writeFileSync("complaints.json", JSON.stringify(complaints, null, 2));
  res.json({ success: true });
});
app.listen(PORT, "0.0.0.0", () =>
  console.log("Server running on http://localhost:3000"),
);
