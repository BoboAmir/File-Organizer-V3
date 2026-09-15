const fs = require("fs");
const path = require("path");

function nowStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function sanitizeName(name) {
  return name
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\w\-.]/g, "");
}

function isGenericBase(base) {
  const b = base.toLowerCase();
  if (b.length <= 4) return true;
  const tokens = ["img", "img_", "scan", "document", "doc", "file", "untitled", "screenshot", "image", "photo"];
  return tokens.some((t) => b.includes(t));
}

function extractYear(str) {
  const m = str.match(/(20\d{2})/);
  return m ? m[1] : null;
}

function extractCourse(str) {
  // IST301, ist 301, CS 132, etc.
  const m = str.match(/\b(ist|cs|math|engl)\s*([0-9]{2,3})\b/i);
  return m ? `${m[1].toUpperCase()} ${m[2]}` : null;
}

function guessCategoryHierarchy(fileName) {
  const lower = fileName.toLowerCase();
  const ext = path.extname(fileName).toLowerCase();
  const year = extractYear(lower);
  const course = extractCourse(lower);

  // Images
  if ([".jpg", ".jpeg", ".png", ".gif", ".heic", ".bmp", ".webp"].includes(ext)) {
    return ["Images", year ?? "Unlabeled"];
  }

  // Audio
  if ([".mp3", ".wav", ".flac", ".m4a"].includes(ext)) {
    return year ? ["Audio", year] : ["Audio"];
  }

  // Video
  if ([".mp4", ".mov", ".avi", ".mkv"].includes(ext)) {
    return year ? ["Videos", year] : ["Videos"];
  }

  // Code
  if ([".js", ".ts", ".jsx", ".tsx", ".py", ".java", ".c", ".cpp", ".html", ".css", ".json"].includes(ext)) {
    return year ? ["Code", year] : ["Code"];
  }

  // Documents
  if ([".pdf", ".doc", ".docx", ".ppt", ".pptx", ".txt", ".md", ".xlsx", ".xls"].includes(ext)) {
    // School
    if (
      course ||
      ["homework", "assignment", "lecture", "notes", "essay", "quiz", "exam", "project"].some((k) => lower.includes(k))
    ) {
      const parts = ["School", course ?? "General"];
      if (year) parts.push(year);
      return parts;
    }

    // Career
    if (["resume", "cv", "cover_letter", "cover-letter"].some((k) => lower.includes(k))) {
      const parts = ["Career", "Resumes"];
      if (year) parts.push(year);
      return parts;
    }

    // Taxes
    if (lower.includes("tax") || lower.includes("w2") || lower.includes("1099")) {
      const parts = ["Documents", "Taxes"];
      if (year) parts.push(year);
      return parts;
    }

    // Finance
    if (["receipt", "bill", "invoice", "statement"].some((k) => lower.includes(k))) {
      const parts = ["Documents", "Finance"];
      if (year) parts.push(year);
      return parts;
    }

    return year ? ["Documents", year] : ["Documents"];
  }

  // Fallback
  return year ? ["Misc", year] : ["Misc"];
}

function ensurePath(rootDir, segments) {
  let cur = rootDir;
  for (const seg of segments) {
    const safe = sanitizeName(seg);
    cur = path.join(cur, safe);
    fs.mkdirSync(cur, { recursive: true });
  }
  return cur;
}

function resolveFileNameAuto(targetDir, originalName) {
  const ext = path.extname(originalName);
  let base = sanitizeName(path.basename(originalName, ext));

  if (isGenericBase(base)) {
    base = `file_${nowStamp()}`;
  }

  let candidate = `${base}${ext}`;
  let outPath = path.join(targetDir, candidate);

  if (fs.existsSync(outPath)) {
    let idx = 2;
    while (true) {
      const next = `${base}_${idx}${ext}`;
      const p = path.join(targetDir, next);
      if (!fs.existsSync(p)) {
        candidate = next;
        outPath = p;
        break;
      }
      idx += 1;
    }
  }

  return { finalName: candidate, finalPath: outPath };
}

function writeLog(rootDir, entry) {
  const logPath = path.join(rootDir, "file_log.json");
  let arr = [];
  try {
    if (fs.existsSync(logPath)) arr = JSON.parse(fs.readFileSync(logPath, "utf-8"));
  } catch {
    arr = [];
  }
  arr.push(entry);
  fs.writeFileSync(logPath, JSON.stringify(arr, null, 2), "utf-8");
}

async function organizeOne(filePath, rootDir) {
  // Ensure file exists
  const st = fs.statSync(filePath);
  if (!st.isFile()) throw new Error("Dropped item is not a file.");

  const originalName = path.basename(filePath);
  const hierarchy = guessCategoryHierarchy(originalName);
  const targetDir = ensurePath(rootDir, hierarchy);

  const { finalName, finalPath } = resolveFileNameAuto(targetDir, originalName);

  // Move file (cross-device safe)
  try {
    fs.renameSync(filePath, finalPath);
  } catch {
    // fallback copy+delete
    fs.copyFileSync(filePath, finalPath);
    fs.unlinkSync(filePath);
  }

  const categoryPath = hierarchy.join("/");

  const entry = {
    timestamp: new Date().toISOString(),
    original_path: filePath,
    final_path: finalPath,
    original_name: originalName,
    final_name: finalName,
    category_path: categoryPath,
    action: finalName === originalName ? "moved" : "moved_renamed"
  };

  writeLog(rootDir, entry);

  return {
    originalName,
    finalName,
    categoryPath,
    finalPath
  };
}

module.exports = { organizeOne };
